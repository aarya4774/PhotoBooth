"use client";

import { createClient, type RealtimeChannel } from "@supabase/supabase-js";
import { io } from "socket.io-client";
import type { ParticipantRole, RoomSnapshot } from "@/lib/types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type BoothListener = (...args: any[]) => void;

export interface BoothSocketLike {
  on(event: string, listener: BoothListener): void;
  off(event: string, listener: BoothListener): void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  emit(event: string, payload?: unknown, ack?: (res: any) => void): void;
  connect(): void;
  disconnect(): void;
}

interface ScheduledShotPayload {
  seq?: string;
  shotIndex: number;
  serverCaptureAt: number;
  countdownSeconds?: number;
  posePrompt: string;
}

type VersionedSnapshot = RoomSnapshot & {
  _rev?: number;
  _scheduled?: ScheduledShotPayload | null;
};

class SupabaseBoothTransport implements BoothSocketLike {
  private listeners = new Map<string, Set<BoothListener>>();
  private channel: RealtimeChannel | null = null;
  private participantId = "";
  private myRole: ParticipantRole | null = null;
  private myDisplayName = "";
  private timers: number[] = [];
  private reconcileTimer: number | null = null;
  private pullPromise: Promise<void> | null = null;
  private lastRev = 0;
  private lastStatus: RoomSnapshot["status"] | null = null;
  private triggeredSeqs = new Set<string>();
  private disconnected = false;
  private supabase;

  constructor(
    private roomId: string,
    private inviteToken: string,
    supabaseUrl: string,
    supabaseAnonKey: string
  ) {
    this.supabase = createClient(supabaseUrl, supabaseAnonKey, {
      realtime: {
        params: {
          eventsPerSecond: 20,
        },
      },
    });
  }

  private started = false;

  on(event: string, listener: BoothListener) {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener);
    if (event === "connect" && this.started) {
      window.setTimeout(() => listener(), 0);
    }
  }

  off(event: string, listener: BoothListener) {
    this.listeners.get(event)?.delete(listener);
  }

  private triggerLocal(event: string, ...args: unknown[]) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of Array.from(set)) {
      fn(...args);
    }
  }

  private broadcast(event: string, payload: unknown): boolean {
    if (!this.channel) return false;
    if (
      event === "room:state" ||
      event === "shot:complete" ||
      event === "session:completed"
    ) {
      try {
        if (JSON.stringify(payload).length > 120_000) {
          void this.channel.send({
            type: "broadcast",
            event: "room:sync",
            payload: { reason: event },
          });
          return true;
        }
      } catch {
        // fallback to normal broadcast
      }
    }
    void this.channel.send({
      type: "broadcast",
      event,
      payload,
    });
    return false;
  }

  private emitCaptureOnce(payload: ScheduledShotPayload) {
    if (payload.seq) {
      if (this.triggeredSeqs.has(payload.seq)) return;
      this.triggeredSeqs.add(payload.seq);
    }
    this.triggerLocal("capture:scheduled", {
      shotIndex: payload.shotIndex,
      serverCaptureAt: payload.serverCaptureAt,
      countdownSeconds: payload.countdownSeconds ?? 3,
      posePrompt: payload.posePrompt,
    });
  }

  private applyIncomingSnapshot(raw: RoomSnapshot, fromReconcile = false) {
    const snap = raw as VersionedSnapshot;
    const rev = typeof snap._rev === "number" ? snap._rev : 0;
    if (rev > 0 && this.lastRev > 0 && rev < this.lastRev) {
      return;
    }

    const revChanged = rev === 0 || rev !== this.lastRev;
    if (rev > this.lastRev) this.lastRev = rev;

    const prevStatus = this.lastStatus;
    this.lastStatus = snap.status;

    if (revChanged) {
      this.triggerLocal("room:state", snap);
      if (snap.status === "completed" && prevStatus !== "completed") {
        this.triggerLocal("session:completed", { shots: snap.shots });
      }
    }

    // Reconcile missed capture:scheduled broadcasts if the scheduled countdown is already active
    if (
      fromReconcile &&
      snap.status === "shooting" &&
      snap._scheduled &&
      snap._scheduled.serverCaptureAt - Date.now() <= 4200 &&
      snap._scheduled.serverCaptureAt - Date.now() > -1200
    ) {
      this.emitCaptureOnce(snap._scheduled);
    }

    if (prevStatus !== snap.status) {
      this.scheduleReconcileLoop();
    }
  }

  private scheduleReconcileLoop() {
    if (this.disconnected || !this.participantId) return;
    if (this.reconcileTimer !== null) {
      clearInterval(this.reconcileTimer);
      this.reconcileTimer = null;
    }
    const intervalMs =
      this.lastStatus === "shooting" || this.lastStatus === "ready"
        ? 1600
        : this.lastStatus === "completed"
        ? 6000
        : 3200;

    this.reconcileTimer = window.setInterval(() => {
      void this.pullFullRoomSnapshot(true);
    }, intervalMs);
  }

  private async pullFullRoomSnapshot(checkRev = false) {
    if (!this.participantId || this.disconnected) return;
    if (this.pullPromise) return this.pullPromise;

    this.pullPromise = (async () => {
      try {
        const revParam =
          checkRev && this.lastRev > 0 ? `&sinceRev=${this.lastRev}` : "";
        const res = await fetch(
          `/api/rooms/${encodeURIComponent(this.roomId)}?invite=${encodeURIComponent(
            this.inviteToken
          )}&full=1&participantId=${encodeURIComponent(this.participantId)}${revParam}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          unchanged?: boolean;
          snapshot?: RoomSnapshot;
        };
        if (data.unchanged || !data.snapshot) return;
        this.applyIncomingSnapshot(data.snapshot, checkRev);
      } catch {
        // ignore transient sync fetch error
      } finally {
        this.pullPromise = null;
      }
    })();

    return this.pullPromise;
  }

  // Connect only after BoothRoom has attached all listeners so no handshake event is missed
  connect() {
    if (this.started) return;
    this.started = true;
    window.setTimeout(() => this.triggerLocal("connect"), 0);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  emit(event: string, payload?: unknown, ack?: (res: any) => void) {
    const data = (payload ?? {}) as Record<string, unknown>;

    if (event === "time:ping") {
      const clientSentAt =
        typeof data.clientSentAt === "number" ? data.clientSentAt : Date.now();
      void fetch(`/api/time?clientSentAt=${clientSentAt}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((res) => ack?.(res))
        .catch(() => ack?.({ clientSentAt, serverNow: Date.now() }));
      return;
    }

    if (event === "room:join") {
      void this.handleJoin(data, ack);
      return;
    }

    if (event === "webrtc:signal") {
      this.broadcast("webrtc:signal", {
        fromRole: this.myRole,
        type: data.type,
        data: data.data,
      });
      return;
    }

    if (event === "reaction:hug") {
      const p = {
        fromRole: this.myRole,
        fromName: this.myDisplayName || "Your person",
        timestamp: Date.now(),
      };
      this.triggerLocal("reaction:hug", p);
      this.broadcast("reaction:hug", p);
      return;
    }

    if (event === "reaction:heart") {
      const p = {
        fromRole: this.myRole,
        fromName: this.myDisplayName || "Your person",
        timestamp: Date.now(),
      };
      this.triggerLocal("reaction:heart", p);
      this.broadcast("reaction:heart", p);
      return;
    }

    if (event === "shot:captured") {
      void this.handleShotCaptured(data);
      return;
    }

    // All authoritative state transitions persist in Postgres + broadcast to partner
    void this.handleAction(event, data);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async handleJoin(data: Record<string, unknown>, ack?: (res: any) => void) {
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(this.roomId)}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteToken: this.inviteToken,
          passcode: data.passcode,
          participantId: data.participantId,
          displayName: data.displayName,
          city: data.city,
          preferredRole: data.preferredRole,
          userId: data.userId ?? null,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        role?: ParticipantRole;
        participantId?: string;
        snapshot?: RoomSnapshot;
      };

      if (!res.ok || !json.ok || !json.role || !json.participantId || !json.snapshot) {
        ack?.({ ok: false, error: json.error || "Unable to join booth." });
        return;
      }

      this.participantId = json.participantId;
      this.myRole = json.role;
      this.myDisplayName = String(data.displayName || "");

      const ch = this.supabase.channel(`booth:${this.roomId}`, {
        config: {
          broadcast: { self: false },
          presence: { key: this.participantId },
        },
      });
      this.channel = ch;

      const forwardEvents = [
        "webrtc:signal",
        "shot:complete",
        "session:completed",
        "session:reset",
        "retake:declined",
        "reaction:hug",
        "reaction:heart",
        "partner:left",
      ];

      ch.on("broadcast", { event: "room:state" }, (msg) => {
        if (msg.payload) {
          this.applyIncomingSnapshot(msg.payload as RoomSnapshot);
        }
      });

      ch.on("broadcast", { event: "capture:scheduled" }, (msg) => {
        if (msg.payload) {
          this.emitCaptureOnce(msg.payload as ScheduledShotPayload);
        }
      });

      for (const evt of forwardEvents) {
        ch.on("broadcast", { event: evt }, (msg) => {
          this.triggerLocal(evt, msg.payload);
        });
      }

      ch.on("broadcast", { event: "room:sync" }, () => {
        void this.pullFullRoomSnapshot(false);
      });

      ch.on("presence", { event: "leave" }, () => {
        void this.handleAction("presence:media", {});
      });

      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        const safety = window.setTimeout(finish, 3500);
        ch.subscribe((status) => {
          if (status === "SUBSCRIBED") {
            clearTimeout(safety);
            void ch.track({
              participantId: this.participantId,
              role: this.myRole,
              onlineAt: Date.now(),
            });
            finish();
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            clearTimeout(safety);
            finish();
          }
        });
      });

      const snap = json.snapshot as VersionedSnapshot;
      this.lastRev = typeof snap._rev === "number" ? snap._rev : 0;
      this.lastStatus = snap.status;
      this.scheduleReconcileLoop();

      this.broadcast("room:state", json.snapshot);
      ack?.(json);
    } catch {
      ack?.({ ok: false, error: "Network error joining booth." });
    }
  }

  private dispatchServerEvents(
    snapshot: RoomSnapshot,
    events: { event: string; payload: unknown; delayMs?: number }[]
  ) {
    this.applyIncomingSnapshot(snapshot);
    const alreadySyncedViaHttpPull = this.broadcast("room:state", snapshot);

    for (const item of events) {
      const send = () => {
        if (item.event === "capture:scheduled") {
          this.emitCaptureOnce(item.payload as ScheduledShotPayload);
          this.broadcast(item.event, item.payload);
          return;
        }
        this.triggerLocal(item.event, item.payload);
        if (
          alreadySyncedViaHttpPull &&
          (item.event === "shot:complete" || item.event === "session:completed")
        ) {
          return;
        }
        this.broadcast(item.event, item.payload);
      };
      if (item.delayMs && item.delayMs > 0) {
        const id = window.setTimeout(send, item.delayMs);
        this.timers.push(id);
      } else {
        send();
      }
    }
  }

  private async handleAction(action: string, payload: Record<string, unknown>) {
    if (!this.participantId || this.disconnected) return;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(this.roomId)}/action`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            inviteToken: this.inviteToken,
            participantId: this.participantId,
            action,
            payload,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            snapshot: RoomSnapshot;
            events: { event: string; payload: unknown; delayMs?: number }[];
          };
          this.dispatchServerEvents(json.snapshot, json.events ?? []);
          return;
        }
        if (res.status !== 409 && res.status < 500) return;
      } catch {
        // retry on transient network error
      }
      await new Promise((r) => setTimeout(r, 120 + attempt * 180));
    }
  }

  private async handleShotCaptured(payload: Record<string, unknown>) {
    if (!this.participantId || this.disconnected) return;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(this.roomId)}/shot`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            inviteToken: this.inviteToken,
            participantId: this.participantId,
            shotIndex: payload.shotIndex,
            dataUrl: payload.dataUrl,
            filterId: payload.filterId,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            snapshot: RoomSnapshot;
            events: { event: string; payload: unknown; delayMs?: number }[];
          };
          this.dispatchServerEvents(json.snapshot, json.events ?? []);
          return;
        }
        if (res.status !== 409 && res.status < 500) return;
      } catch {
        // retry on transient network error
      }
      await new Promise((r) => setTimeout(r, 140 + attempt * 200));
    }
  }

  disconnect() {
    this.disconnected = true;
    if (this.reconcileTimer !== null) {
      clearInterval(this.reconcileTimer);
      this.reconcileTimer = null;
    }
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    if (this.channel) {
      void this.channel.untrack();
      void this.supabase.removeChannel(this.channel);
      this.channel = null;
    }
    this.triggerLocal("disconnect");
  }
}

export async function createBoothTransport(options: {
  roomId: string;
  inviteToken: string;
}): Promise<BoothSocketLike> {
  const res = await fetch("/api/booth/transport", { cache: "no-store" });
  const info = (await res.json()) as {
    mode: "socketio" | "supabase" | "unconfigured";
    realtimeUrl?: string;
    supabaseUrl?: string;
    supabaseAnonKey?: string;
  };

  if (info.mode === "unconfigured") {
    throw new Error(
      "Connect Supabase in Vercel Project Settings (or set NEXT_PUBLIC_REALTIME_URL) to enable live rooms."
    );
  }

  if (info.mode === "supabase" && info.supabaseUrl && info.supabaseAnonKey) {
    return new SupabaseBoothTransport(
      options.roomId,
      options.inviteToken,
      info.supabaseUrl,
      info.supabaseAnonKey
    );
  }

  const realtimeUrl = info.realtimeUrl || undefined;
  const socketOptions = {
    path: "/socket.io",
    transports: ["websocket", "polling"] as string[],
    withCredentials: Boolean(realtimeUrl),
    autoConnect: false,
  };
  return realtimeUrl ? io(realtimeUrl, socketOptions) : io(socketOptions);
}
