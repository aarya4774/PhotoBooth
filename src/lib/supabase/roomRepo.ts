import crypto from "crypto";
import { EXPRESSION_CHALLENGES, POSE_SUGGESTIONS } from "@/lib/constants";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type {
  CapturedShotPair,
  FilterId,
  ParticipantRole,
  ParticipantState,
  RoomPublicSummary,
  RoomSnapshot,
} from "@/lib/types";

const VALID_FILTERS = new Set<FilterId>([
  "original",
  "classic-bw",
  "vintage-kodak",
  "disposable",
  "soft-pink",
  "dreamy-blur",
  "retro-90s",
  "film-grain",
  "high-contrast",
  "sepia",
]);

interface SupabaseRoomRow {
  id: string;
  invite_token_hash: string;
  passcode_hash: string | null;
  surprise_mode: boolean;
  teaser_note: string;
  host_user_id: string | null;
  host_participant_id: string | null;
  guest_participant_id: string | null;
  booth_state: RoomSnapshot | null;
  status: string;
  expires_at: string;
  created_at: string;
}

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function generateRoomId(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(8);
  let out = "tb-";
  for (let i = 0; i < 8; i += 1) {
    if (i === 4) out += "-";
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

function pickRandom<T>(items: T[], exclude?: T): T {
  const pool = items.length > 1 && exclude ? items.filter((item) => item !== exclude) : items;
  return pool[Math.floor(Math.random() * pool.length)];
}

function recomputeSnapshotStatus(snap: RoomSnapshot) {
  if (snap.shots.every((s) => s !== null)) {
    snap.status = "completed";
    return;
  }
  if (snap.status === "shooting") {
    return;
  }
  const host = snap.participants.host;
  const guest = snap.participants.guest;
  if (!host || !guest || !host.connected || !guest.connected) {
    snap.status = "waiting";
    return;
  }
  if (host.ready && guest.ready) {
    snap.status = "ready";
    return;
  }
  if (host.streamActive && guest.streamActive) {
    snap.status = "cameras_connected";
    return;
  }
  snap.status = "arrived";
}

function validateRoomRow(
  row: SupabaseRoomRow | null,
  inviteToken: string | null | undefined,
  passcode?: string | null
): { ok: true; row: SupabaseRoomRow } | { ok: false; code: number; error: string } {
  if (!row) {
    return {
      ok: false,
      code: 404,
      error: "This photobooth room does not exist or has already closed.",
    };
  }
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return {
      ok: false,
      code: 410,
      error: "This booth invitation has expired.",
    };
  }
  if (!inviteToken || !safeEqualHex(sha256Hex(inviteToken), row.invite_token_hash)) {
    return {
      ok: false,
      code: 403,
      error: "Private booth — a valid invitation link is required to enter.",
    };
  }
  if (passcode !== undefined && row.passcode_hash) {
    const provided = (passcode ?? "").trim();
    if (!provided || !safeEqualHex(sha256Hex(`${row.id}:${provided}`), row.passcode_hash)) {
      return {
        ok: false,
        code: 401,
        error: "Passcode required to open this private booth.",
      };
    }
  }
  return { ok: true, row };
}

async function fetchRoomRow(roomId: string): Promise<SupabaseRoomRow | null> {
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("rooms")
    .select("*")
    .eq("id", roomId)
    .maybeSingle();
  return (data as SupabaseRoomRow | null) ?? null;
}

function ensureRoomSnapshot(row: SupabaseRoomRow): RoomSnapshot {
  if (row.booth_state && row.booth_state.roomId) {
    return row.booth_state;
  }
  return {
    roomId: row.id,
    status: "waiting",
    surpriseMode: row.surprise_mode,
    teaserNote: row.teaser_note ?? "",
    expiresAt: new Date(row.expires_at).getTime(),
    createdAt: new Date(row.created_at).getTime(),
    sessionStartedAt: null,
    participants: {},
    syncFilter: true,
    sharedFilterId: "vintage-kodak",
    currentShotIndex: 0,
    activePose: POSE_SUGGESTIONS[0],
    activeChallenge: EXPRESSION_CHALLENGES[0],
    shots: [null, null, null, null],
    pendingRetake: null,
    quiz: { questionIndex: 0 },
    messages: [],
  };
}

type ScheduledShotMeta = {
  seq: string;
  shotIndex: number;
  serverCaptureAt: number;
  posePrompt: string;
};

type VersionedRoomSnapshot = RoomSnapshot & {
  _rev?: number;
  _scheduled?: ScheduledShotMeta | null;
};

async function saveRoomSnapshotCas(
  roomId: string,
  snapshot: VersionedRoomSnapshot,
  expectedRev: number,
  extra?: Partial<SupabaseRoomRow>
): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  const nextSnapshot: VersionedRoomSnapshot = {
    ...snapshot,
    _rev: expectedRev + 1,
  };
  let query = admin
    .from("rooms")
    .update({
      booth_state: nextSnapshot,
      status: snapshot.status,
      ...(extra ?? {}),
    })
    .eq("id", roomId);

  if (expectedRev > 0) {
    query = query.filter("booth_state->>_rev", "eq", String(expectedRev));
  }

  const { data, error } = await query.select("id").maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  return Boolean(data);
}

type RoomErrorResult = { ok: false; code: number; error: string };

async function runRoomMutationCas<T extends { ok: true }>(
  roomId: string,
  inviteToken: string,
  passcode: string | undefined,
  mutate: (
    row: SupabaseRoomRow,
    snap: VersionedRoomSnapshot
  ) =>
    | { commit: true; extra?: Partial<SupabaseRoomRow>; result: T }
    | { commit: false; result: RoomErrorResult }
): Promise<T | RoomErrorResult> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const row = await fetchRoomRow(roomId);
    const check = validateRoomRow(row, inviteToken, passcode);
    if (!check.ok) return check;

    const snap: VersionedRoomSnapshot = ensureRoomSnapshot(check.row);
    const currentRev = typeof snap._rev === "number" ? snap._rev : 0;
    const outcome = mutate(check.row, snap);
    if (!outcome.commit) {
      return outcome.result;
    }

    const updated = await saveRoomSnapshotCas(
      check.row.id,
      snap,
      currentRev,
      outcome.extra
    );
    if (updated) {
      return outcome.result;
    }
    await new Promise((r) => setTimeout(r, 15 + attempt * 20));
  }

  return {
    ok: false,
    code: 409,
    error: "Room is busy updating from your partner; please retry.",
  };
}

export async function createSupabaseRoom(options: {
  surpriseMode?: boolean;
  teaserNote?: string;
  passcode?: string;
  ttlHours?: number;
  hostUserId?: string | null;
}) {
  const admin = createSupabaseAdminClient();
  const roomId = generateRoomId();
  const inviteToken = crypto.randomBytes(18).toString("base64url");
  const ttlHours = Math.min(Math.max(options.ttlHours ?? 12, 1), 72);
  const createdAt = Date.now();
  const expiresAt = createdAt + ttlHours * 60 * 60 * 1000;
  const passcode = (options.passcode ?? "").trim();

  const initialSnapshot: VersionedRoomSnapshot = {
    roomId,
    status: "waiting",
    surpriseMode: Boolean(options.surpriseMode),
    teaserNote: (options.teaserNote ?? "").trim().slice(0, 140),
    expiresAt,
    createdAt,
    sessionStartedAt: null,
    participants: {},
    syncFilter: true,
    sharedFilterId: "vintage-kodak",
    currentShotIndex: 0,
    activePose: POSE_SUGGESTIONS[0],
    activeChallenge: EXPRESSION_CHALLENGES[0],
    shots: [null, null, null, null],
    pendingRetake: null,
    quiz: { questionIndex: 0 },
    messages: [],
    _rev: 1,
  };

  const { error } = await admin.from("rooms").insert({
    id: roomId,
    invite_token_hash: sha256Hex(inviteToken),
    passcode_hash: passcode ? sha256Hex(`${roomId}:${passcode}`) : null,
    surprise_mode: Boolean(options.surpriseMode),
    teaser_note: initialSnapshot.teaserNote,
    host_user_id: options.hostUserId ?? null,
    status: "waiting",
    booth_state: initialSnapshot,
    expires_at: new Date(expiresAt).toISOString(),
  });

  if (error) {
    throw new Error(error.message);
  }

  return {
    roomId,
    inviteToken,
    surpriseMode: initialSnapshot.surpriseMode,
    expiresAt,
  };
}

export async function getSupabaseRoomSummary(
  roomId: string,
  inviteToken: string | null | undefined
): Promise<{ ok: true; summary: RoomPublicSummary } | { ok: false; code: number; error: string }> {
  const row = await fetchRoomRow(roomId);
  const check = validateRoomRow(row, inviteToken);
  if (!check.ok) return check;

  const snap = check.row.booth_state;
  const host = snap?.participants?.host;
  const guest = snap?.participants?.guest;

  return {
    ok: true,
    summary: {
      roomId: check.row.id,
      surpriseMode: check.row.surprise_mode,
      teaserNote: check.row.teaser_note,
      requiresPasscode: Boolean(check.row.passcode_hash),
      expiresAt: new Date(check.row.expires_at).getTime(),
      status: snap?.status ?? "waiting",
      participantCount: (host ? 1 : 0) + (guest ? 1 : 0),
      hostName: host?.displayName,
      hostCity: host?.city,
    },
  };
}

export async function getSupabaseRoomSnapshot(
  roomId: string,
  inviteToken: string | null | undefined,
  participantId: string | null | undefined,
  sinceRev?: number
): Promise<
  | { ok: true; unchanged: true; rev: number }
  | { ok: true; unchanged?: false; snapshot: VersionedRoomSnapshot }
  | { ok: false; code: number; error: string }
> {
  const row = await fetchRoomRow(roomId);
  const check = validateRoomRow(row, inviteToken);
  if (!check.ok) return check;
  const snap = ensureRoomSnapshot(check.row) as VersionedRoomSnapshot;
  if (!participantId || !findParticipantRole(snap, participantId)) {
    return { ok: false, code: 403, error: "Not an authorized room participant." };
  }
  const rev = typeof snap._rev === "number" ? snap._rev : 0;
  if (typeof sinceRev === "number" && Number.isFinite(sinceRev) && rev > 0 && rev === sinceRev) {
    return { ok: true, unchanged: true, rev };
  }
  return { ok: true, snapshot: snap };
}

export async function validateSupabaseInvite(
  roomId: string,
  inviteToken: string | null | undefined
): Promise<{ ok: true; row: SupabaseRoomRow } | { ok: false; code: number; error: string }> {
  const row = await fetchRoomRow(roomId);
  return validateRoomRow(row, inviteToken);
}

export async function joinSupabaseRoom(input: {
  roomId: string;
  inviteToken: string;
  passcode?: string;
  participantId?: string;
  displayName: string;
  city?: string;
  preferredRole?: ParticipantRole;
  userId?: string | null;
}): Promise<
  | {
      ok: true;
      role: ParticipantRole;
      participantId: string;
      snapshot: RoomSnapshot;
    }
  | { ok: false; code: number; error: string }
> {
  const cleanName = input.displayName.trim().slice(0, 40);
  if (!cleanName) {
    return { ok: false, code: 400, error: "Please enter your display name." };
  }
  const cleanCity = (input.city ?? "").trim().slice(0, 40);

  return runRoomMutationCas<{
    ok: true;
    role: ParticipantRole;
    participantId: string;
    snapshot: RoomSnapshot;
  }>(
    input.roomId,
    input.inviteToken,
    input.passcode ?? "",
    (_row, snap) => {
      for (const r of ["host", "guest"] as ParticipantRole[]) {
        const existing = snap.participants[r];
        if (input.participantId && existing?.participantId === input.participantId) {
          existing.connected = true;
          existing.displayName = cleanName;
          existing.city = cleanCity;
          if (input.userId) existing.userId = input.userId;
          recomputeSnapshotStatus(snap);
          return {
            commit: true,
            result: {
              ok: true as const,
              role: r,
              participantId: existing.participantId,
              snapshot: snap,
            },
          };
        }
      }

      let assignedRole: ParticipantRole | null = null;
      if (input.preferredRole === "host" && !snap.participants.host) {
        assignedRole = "host";
      } else if (input.preferredRole === "guest" && !snap.participants.guest) {
        assignedRole = "guest";
      } else if (!snap.participants.host) {
        assignedRole = "host";
      } else if (!snap.participants.guest) {
        assignedRole = "guest";
      }

      if (!assignedRole) {
        return {
          commit: false,
          result: {
            ok: false as const,
            code: 403,
            error: "This private booth already has two participants inside.",
          },
        };
      }

      const participantId = input.participantId || crypto.randomUUID();
      const participant: ParticipantState = {
        participantId,
        role: assignedRole,
        displayName: cleanName,
        city: cleanCity,
        connected: true,
        cameraEnabled: false,
        micEnabled: false,
        streamActive: false,
        ready: false,
        filterId: snap.sharedFilterId,
        userId: input.userId ?? null,
        joinedAt: Date.now(),
      };

      snap.participants[assignedRole] = participant;
      if (!snap.sessionStartedAt && snap.participants.host && snap.participants.guest) {
        snap.sessionStartedAt = Date.now();
      }
      recomputeSnapshotStatus(snap);

      return {
        commit: true,
        extra: {
          host_participant_id: snap.participants.host?.participantId ?? null,
          guest_participant_id: snap.participants.guest?.participantId ?? null,
        },
        result: {
          ok: true as const,
          role: assignedRole,
          participantId,
          snapshot: snap,
        },
      };
    }
  );
}

function findParticipantRole(
  snap: RoomSnapshot,
  participantId: string
): ParticipantRole | null {
  if (snap.participants.host?.participantId === participantId) return "host";
  if (snap.participants.guest?.participantId === participantId) return "guest";
  return null;
}

export async function applySupabaseRoomAction(input: {
  roomId: string;
  inviteToken: string;
  participantId: string;
  action: string;
  payload?: Record<string, unknown>;
}): Promise<
  | {
      ok: true;
      snapshot: RoomSnapshot;
      events: { event: string; payload: unknown }[];
    }
  | { ok: false; code: number; error: string }
> {
  return runRoomMutationCas<{
    ok: true;
    snapshot: RoomSnapshot;
    events: { event: string; payload: unknown }[];
  }>(input.roomId, input.inviteToken, undefined, (_row, snap) => {
    const role = findParticipantRole(snap, input.participantId);
    if (!role) {
      return {
        commit: false,
        result: {
          ok: false as const,
          code: 403,
          error: "Not an authorized room participant.",
        },
      };
    }

    const participant = snap.participants[role]!;
    const p = input.payload ?? {};
    const events: { event: string; payload: unknown }[] = [];

    const createScheduledShot = (shotIndex: number) => {
      snap.status = "shooting";
      snap.currentShotIndex = shotIndex;
      const hostName = snap.participants.host?.displayName || "Partner 1";
      const guestName = snap.participants.guest?.displayName || "Partner 2";
      const posePrompt =
        shotIndex === 0
          ? snap.activePose
          : POSE_SUGGESTIONS[
              (shotIndex * 3 + Math.floor(Math.random() * 4)) %
                POSE_SUGGESTIONS.length
            ];
      snap.activePose = posePrompt;
      snap.shots[shotIndex] = {
        shotIndex,
        hostFrameDataUrl: null,
        guestFrameDataUrl: null,
        hostName,
        guestName,
        hostFilterId: snap.syncFilter
          ? snap.sharedFilterId
          : snap.participants.host?.filterId ?? snap.sharedFilterId,
        guestFilterId: snap.syncFilter
          ? snap.sharedFilterId
          : snap.participants.guest?.filterId ?? snap.sharedFilterId,
        posePrompt,
        capturedAt: Date.now(),
      };
      const serverCaptureAt = Date.now() + 3800;
      const seq = `${shotIndex}:${serverCaptureAt}:${crypto.randomUUID().slice(0, 6)}`;
      snap._scheduled = {
        seq,
        shotIndex,
        serverCaptureAt,
        posePrompt,
      };
      events.push({
        event: "capture:scheduled",
        payload: {
          seq,
          shotIndex,
          serverCaptureAt,
          countdownSeconds: 3,
          posePrompt,
        },
      });
    };

    switch (input.action) {
      case "presence:media": {
        if (typeof p.cameraEnabled === "boolean")
          participant.cameraEnabled = p.cameraEnabled;
        if (typeof p.micEnabled === "boolean")
          participant.micEnabled = p.micEnabled;
        if (typeof p.streamActive === "boolean")
          participant.streamActive = p.streamActive;
        participant.connected = true;
        recomputeSnapshotStatus(snap);
        break;
      }
      case "filter:change": {
        if (typeof p.syncFilter === "boolean") snap.syncFilter = p.syncFilter;
        if (
          typeof p.filterId === "string" &&
          VALID_FILTERS.has(p.filterId as FilterId)
        ) {
          const f = p.filterId as FilterId;
          participant.filterId = f;
          if (snap.syncFilter) {
            snap.sharedFilterId = f;
            if (snap.participants.host) snap.participants.host.filterId = f;
            if (snap.participants.guest) snap.participants.guest.filterId = f;
          }
        }
        break;
      }
      case "booth:ready": {
        if (snap.status === "shooting") break;
        participant.ready = Boolean(p.ready);
        recomputeSnapshotStatus(snap);
        const host = snap.participants.host;
        const guest = snap.participants.guest;
        if (
          host &&
          guest &&
          host.connected &&
          guest.connected &&
          host.ready &&
          guest.ready
        ) {
          snap.shots = [null, null, null, null];
          createScheduledShot(0);
        }
        break;
      }
      case "pose:draw": {
        if (p.kind === "challenge") {
          snap.activeChallenge = pickRandom(
            EXPRESSION_CHALLENGES,
            snap.activeChallenge
          );
        } else {
          snap.activePose = pickRandom(POSE_SUGGESTIONS, snap.activePose);
        }
        break;
      }
      case "quiz:answer": {
        const qIdx = typeof p.questionIndex === "number" ? p.questionIndex : 0;
        const answer =
          typeof p.answer === "string" ? p.answer.slice(0, 80) : "";
        if (!answer) break;
        if (snap.quiz.questionIndex !== qIdx) {
          snap.quiz = { questionIndex: qIdx };
        }
        if (role === "host") snap.quiz.hostAnswer = answer;
        else snap.quiz.guestAnswer = answer;
        break;
      }
      case "quiz:next": {
        const nextIdx =
          typeof p.questionIndex === "number"
            ? p.questionIndex
            : (snap.quiz.questionIndex + 1) % 3;
        snap.quiz = { questionIndex: nextIdx };
        break;
      }
      case "chat:send": {
        const text =
          typeof p.text === "string" ? p.text.trim().slice(0, 180) : "";
        if (!text) break;
        snap.messages.push({
          id: crypto.randomUUID(),
          senderRole: role,
          senderName: participant.displayName,
          text,
          createdAt: Date.now(),
        });
        if (snap.messages.length > 50)
          snap.messages = snap.messages.slice(-50);
        break;
      }
      case "retake:request": {
        const idx = typeof p.shotIndex === "number" ? p.shotIndex : -1;
        if (idx < -1 || idx > 3) break;
        snap.pendingRetake = {
          shotIndex: idx,
          requestedBy: role,
          requesterName: participant.displayName,
          approvedByPartner: false,
        };
        break;
      }
      case "retake:respond": {
        if (!snap.pendingRetake || snap.pendingRetake.requestedBy === role) break;
        const targetShot = snap.pendingRetake.shotIndex;
        snap.pendingRetake = null;
        if (!p.approve) {
          events.push({ event: "retake:declined", payload: { byRole: role } });
          break;
        }
        if (targetShot === -1) {
          snap.shots = [null, null, null, null];
          snap.currentShotIndex = 0;
          snap._scheduled = null;
          snap.status = "cameras_connected";
          if (snap.participants.host) snap.participants.host.ready = false;
          if (snap.participants.guest) snap.participants.guest.ready = false;
          recomputeSnapshotStatus(snap);
          events.push({ event: "session:reset", payload: {} });
        } else {
          snap.shots[targetShot] = null;
          createScheduledShot(targetShot);
        }
        break;
      }
      case "room:leave": {
        delete snap.participants[role];
        recomputeSnapshotStatus(snap);
        events.push({ event: "partner:left", payload: { role } });
        break;
      }
    }

    return {
      commit: true,
      result: { ok: true as const, snapshot: snap, events },
    };
  });
}

export async function saveSupabaseShotFrame(input: {
  roomId: string;
  inviteToken: string;
  participantId: string;
  shotIndex: number;
  dataUrl: string;
  filterId?: FilterId;
}): Promise<
  | {
      ok: true;
      snapshot: RoomSnapshot;
      events: { event: string; payload: unknown; delayMs?: number }[];
    }
  | { ok: false; code: number; error: string }
> {
  if (input.shotIndex < 0 || input.shotIndex > 3) {
    return { ok: false, code: 400, error: "Invalid shot index." };
  }

  return runRoomMutationCas<{
    ok: true;
    snapshot: RoomSnapshot;
    events: { event: string; payload: unknown; delayMs?: number }[];
  }>(input.roomId, input.inviteToken, undefined, (_row, snap) => {
    const role = findParticipantRole(snap, input.participantId);
    if (!role) {
      return {
        commit: false,
        result: {
          ok: false as const,
          code: 403,
          error: "Not an authorized room participant.",
        },
      };
    }

    const shot: CapturedShotPair = snap.shots[input.shotIndex] ?? {
      shotIndex: input.shotIndex,
      hostFrameDataUrl: null,
      guestFrameDataUrl: null,
      hostName: snap.participants.host?.displayName || "Partner 1",
      guestName: snap.participants.guest?.displayName || "Partner 2",
      hostFilterId: snap.sharedFilterId,
      guestFilterId: snap.sharedFilterId,
      posePrompt: snap.activePose,
      capturedAt: Date.now(),
    };

    if (role === "host") {
      shot.hostFrameDataUrl = input.dataUrl;
      if (input.filterId && VALID_FILTERS.has(input.filterId)) {
        shot.hostFilterId = input.filterId;
      }
    } else {
      shot.guestFrameDataUrl = input.dataUrl;
      if (input.filterId && VALID_FILTERS.has(input.filterId)) {
        shot.guestFilterId = input.filterId;
      }
    }
    snap.shots[input.shotIndex] = shot;

    const events: { event: string; payload: unknown; delayMs?: number }[] = [];
    if (shot.hostFrameDataUrl && shot.guestFrameDataUrl) {
      shot.capturedAt = Date.now();
      events.push({
        event: "shot:complete",
        payload: { shotIndex: input.shotIndex, shot },
      });

      if (snap.shots.every((s) => s !== null)) {
        snap.status = "completed";
        snap._scheduled = null;
        if (snap.participants.host) snap.participants.host.ready = false;
        if (snap.participants.guest) snap.participants.guest.ready = false;
        events.push({
          event: "session:completed",
          payload: { shots: snap.shots },
        });
      } else {
        const nextIndex = snap.shots.findIndex((s) => s === null);
        if (nextIndex !== -1) {
          snap.currentShotIndex = nextIndex;
          const posePrompt =
            POSE_SUGGESTIONS[
              (nextIndex * 3 + Math.floor(Math.random() * 4)) %
                POSE_SUGGESTIONS.length
            ];
          snap.activePose = posePrompt;
          snap.shots[nextIndex] = {
            shotIndex: nextIndex,
            hostFrameDataUrl: null,
            guestFrameDataUrl: null,
            hostName: snap.participants.host?.displayName || "Partner 1",
            guestName: snap.participants.guest?.displayName || "Partner 2",
            hostFilterId: snap.sharedFilterId,
            guestFilterId: snap.sharedFilterId,
            posePrompt,
            capturedAt: Date.now(),
          };
          const serverCaptureAt = Date.now() + 2400 + 3800;
          const seq = `${nextIndex}:${serverCaptureAt}:${crypto.randomUUID().slice(0, 6)}`;
          snap._scheduled = {
            seq,
            shotIndex: nextIndex,
            serverCaptureAt,
            posePrompt,
          };
          events.push({
            event: "capture:scheduled",
            delayMs: 2400,
            payload: {
              seq,
              shotIndex: nextIndex,
              serverCaptureAt,
              countdownSeconds: 3,
              posePrompt,
            },
          });
        }
      }
    }

    return {
      commit: true,
      result: { ok: true as const, snapshot: snap, events },
    };
  });
}
