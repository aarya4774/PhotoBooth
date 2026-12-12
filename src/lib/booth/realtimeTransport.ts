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

class SupabaseBoothTransport implements BoothSocketLike {
  private listeners = new Map<string, Set<BoothListener>>();
  private channel: RealtimeChannel | null = null;
  private participantId = "";
  private myRole: ParticipantRole | null = null;
  private myDisplayName = "";
  private timers: number[] = [];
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

  private broadcast(event: string, payload: unknown) {
    if (!this.channel) return;
    if (
      event === "room:state" ||
      event === "shot:complete" ||
      event === "session:completed"
    ) {
      try {
        if (JSON.stringify(payload).length > 140_000) {
          void this.channel.send({
            type: "broadcast",
            event: "room:sync",
            payload: { reason: event },
          });
          return;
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
  }

  private async pullFullRoomSnapshot() {
    if (!this.participantId) return;
    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(this.roomId)}?invite=${encodeURIComponent(
          this.inviteToken
        )}&full=1&participantId=${encodeURIComponent(this.participantId)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = (await res.json()) as { snapshot?: RoomSnapshot };
      if (data.snapshot) {
        this.triggerLocal("room:state", data.snapshot);
        if (data.snapshot.status === "completed") {
          this.triggerLocal("session:completed", { shots: data.snapshot.shots });
        }
      }
    } catch {
      // ignore transient sync fetch error
    }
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
        "room:state",
        "webrtc:signal",
        "capture:scheduled",
        "shot:complete",
        "session:completed",
        "session:reset",
        "retake:declined",
        "reaction:hug",
        "reaction:heart",
        "partner:left",
      ];

      for (const evt of forwardEvents) {
        ch.on("broadcast", { event: evt }, (msg) => {
          this.triggerLocal(evt, msg.payload);
        });
      }

      ch.on("broadcast", { event: "room:sync" }, () => {
        void this.pullFullRoomSnapshot();
      });

      ch.on("presence", { event: "leave" }, () => {
        void this.handleAction("presence:media", {});
      });

      await new Promise<void>((resolve) => {
        ch.subscribe((status) => {
          if (status === "SUBSCRIBED") {
            void ch.track({
              participantId: this.participantId,
              role: this.myRole,
              onlineAt: Date.now(),
            });
            resolve();
          }
        });
      });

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
    this.triggerLocal("room:state", snapshot);
    this.broadcast("room:state", snapshot);

    for (const item of events) {
      const send = () => {
        this.triggerLocal(item.event, item.payload);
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
    if (!this.participantId) return;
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
      if (!res.ok) return;
      const json = (await res.json()) as {
        snapshot: RoomSnapshot;
        events: { event: string; payload: unknown; delayMs?: number }[];
      };
      this.dispatchServerEvents(json.snapshot, json.events ?? []);
    } catch {
      // ignore transient network error
    }
  }

  private async handleShotCaptured(payload: Record<string, unknown>) {
    if (!this.participantId) return;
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
      if (!res.ok) return;
      const json = (await res.json()) as {
        snapshot: RoomSnapshot;
        events: { event: string; payload: unknown; delayMs?: number }[];
      };
      this.dispatchServerEvents(json.snapshot, json.events ?? []);
    } catch {
      // ignore
    }
  }

  disconnect() {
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
