import crypto from "crypto";
import type {
  CapturedShotPair,
  ChatNote,
  FilterId,
  ParticipantRole,
  ParticipantState,
  QuizAnswerState,
  RetakeConsentState,
  RoomPublicSummary,
  RoomSnapshot,
  RoomStatus,
} from "../lib/types";
import { EXPRESSION_CHALLENGES, POSE_SUGGESTIONS } from "../lib/constants";

export interface InternalParticipant extends ParticipantState {
  socketId: string | null;
  disconnectTimer?: NodeJS.Timeout;
}

export interface InternalRoom {
  roomId: string;
  inviteTokenHash: string;
  passcodeHash: string | null;
  surpriseMode: boolean;
  teaserNote: string;
  status: RoomStatus;
  createdAt: number;
  expiresAt: number;
  sessionStartedAt: number | null;
  participants: Partial<Record<ParticipantRole, InternalParticipant>>;
  syncFilter: boolean;
  sharedFilterId: FilterId;
  currentShotIndex: number;
  activePose: string;
  activeChallenge: string;
  shots: (CapturedShotPair | null)[];
  pendingRetake: RetakeConsentState | null;
  quiz: QuizAnswerState;
  messages: ChatNote[];
  captureWatchdog?: NodeJS.Timeout;
  nextShotTimer?: NodeJS.Timeout;
  singleShotRetakeMode: boolean;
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

class RoomStore {
  private rooms = new Map<string, InternalRoom>();
  private socketToMember = new Map<
    string,
    { roomId: string; role: ParticipantRole; participantId: string }
  >();
  private sweepInterval?: NodeJS.Timeout;

  constructor() {
    this.sweepInterval = setInterval(() => {
      const now = Date.now();
      for (const [roomId, room] of this.rooms.entries()) {
        if (room.expiresAt <= now) {
          this.clearRoomTimers(room);
          this.rooms.delete(roomId);
        }
      }
    }, 60_000);
    this.sweepInterval.unref?.();
  }

  private clearRoomTimers(room: InternalRoom) {
    if (room.captureWatchdog) clearTimeout(room.captureWatchdog);
    if (room.nextShotTimer) clearTimeout(room.nextShotTimer);
    room.captureWatchdog = undefined;
    room.nextShotTimer = undefined;
  }

  createRoom(options: {
    surpriseMode?: boolean;
    teaserNote?: string;
    passcode?: string;
    ttlHours?: number;
  }): {
    room: InternalRoom;
    inviteToken: string;
  } {
    let roomId = generateRoomId();
    while (this.rooms.has(roomId)) {
      roomId = generateRoomId();
    }

    const inviteToken = crypto.randomBytes(18).toString("base64url");
    const ttlHours = Math.min(Math.max(options.ttlHours ?? 12, 1), 72);
    const passcode = (options.passcode ?? "").trim();

    const room: InternalRoom = {
      roomId,
      inviteTokenHash: sha256Hex(inviteToken),
      passcodeHash: passcode ? sha256Hex(`${roomId}:${passcode}`) : null,
      surpriseMode: Boolean(options.surpriseMode),
      teaserNote: (options.teaserNote ?? "").trim().slice(0, 140),
      status: "waiting",
      createdAt: Date.now(),
      expiresAt: Date.now() + ttlHours * 60 * 60 * 1000,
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
      singleShotRetakeMode: false,
    };

    this.rooms.set(roomId, room);
    return { room, inviteToken };
  }

  validateInvite(
    roomId: string,
    inviteToken: string | null | undefined,
    passcode?: string | null
  ): { ok: true; room: InternalRoom } | { ok: false; code: number; error: string } {
    const room = this.rooms.get(roomId);
    if (!room) {
      return {
        ok: false,
        code: 404,
        error: "This photobooth room does not exist or has already closed.",
      };
    }
    if (room.expiresAt <= Date.now()) {
      this.clearRoomTimers(room);
      this.rooms.delete(roomId);
      return {
        ok: false,
        code: 410,
        error: "This booth invitation has expired.",
      };
    }
    if (!inviteToken || !safeEqualHex(sha256Hex(inviteToken), room.inviteTokenHash)) {
      return {
        ok: false,
        code: 403,
        error: "Private booth — a valid invitation link is required to enter.",
      };
    }
    if (room.passcodeHash) {
      const provided = (passcode ?? "").trim();
      if (!provided || !safeEqualHex(sha256Hex(`${roomId}:${provided}`), room.passcodeHash)) {
        return {
          ok: false,
          code: 401,
          error: "Passcode required to open this private booth.",
        };
      }
    }
    return { ok: true, room };
  }

  getPublicSummary(
    roomId: string,
    inviteToken: string | null | undefined
  ): { ok: true; summary: RoomPublicSummary } | { ok: false; code: number; error: string } {
    const room = this.rooms.get(roomId);
    if (!room) {
      return {
        ok: false,
        code: 404,
        error: "This photobooth room does not exist or has already closed.",
      };
    }
    if (room.expiresAt <= Date.now()) {
      this.clearRoomTimers(room);
      this.rooms.delete(roomId);
      return {
        ok: false,
        code: 410,
        error: "This booth invitation has expired.",
      };
    }
    if (!inviteToken || !safeEqualHex(sha256Hex(inviteToken), room.inviteTokenHash)) {
      return {
        ok: false,
        code: 403,
        error: "Private booth — a valid invitation link is required to enter.",
      };
    }

    const host = room.participants.host;
    const guest = room.participants.guest;
    const participantCount = (host ? 1 : 0) + (guest ? 1 : 0);

    return {
      ok: true,
      summary: {
        roomId: room.roomId,
        surpriseMode: room.surpriseMode,
        teaserNote: room.teaserNote,
        requiresPasscode: Boolean(room.passcodeHash),
        expiresAt: room.expiresAt,
        status: room.status,
        participantCount,
        hostName: host?.displayName,
        hostCity: host?.city,
      },
    };
  }

  getRoom(roomId: string): InternalRoom | undefined {
    return this.rooms.get(roomId);
  }

  getSocketMember(socketId: string) {
    return this.socketToMember.get(socketId);
  }

  joinRoom(input: {
    roomId: string;
    inviteToken: string;
    passcode?: string;
    socketId: string;
    participantId?: string;
    displayName: string;
    city?: string;
    preferredRole?: ParticipantRole;
    userId?: string | null;
  }):
    | {
        ok: true;
        room: InternalRoom;
        role: ParticipantRole;
        participant: InternalParticipant;
        isReconnect: boolean;
      }
    | { ok: false; code: number; error: string } {
    const check = this.validateInvite(input.roomId, input.inviteToken, input.passcode);
    if (!check.ok) return check;
    const room = check.room;

    const cleanName = input.displayName.trim().slice(0, 40);
    if (!cleanName) {
      return { ok: false, code: 400, error: "Please enter your display name." };
    }
    const cleanCity = (input.city ?? "").trim().slice(0, 40);

    // Check if returning participant matching participantId
    const existingRoles: ParticipantRole[] = ["host", "guest"];
    if (input.participantId) {
      for (const r of existingRoles) {
        const existing = room.participants[r];
        if (existing && existing.participantId === input.participantId) {
          if (existing.connected && existing.socketId && existing.socketId !== input.socketId) {
            return {
              ok: false,
              code: 409,
              error: "You already have this booth session open in another active tab.",
            };
          }
          if (existing.disconnectTimer) {
            clearTimeout(existing.disconnectTimer);
            existing.disconnectTimer = undefined;
          }
          existing.socketId = input.socketId;
          existing.connected = true;
          existing.displayName = cleanName;
          existing.city = cleanCity;
          if (input.userId) existing.userId = input.userId;

          this.socketToMember.set(input.socketId, {
            roomId: room.roomId,
            role: r,
            participantId: existing.participantId,
          });
          this.recomputeStatus(room);
          return {
            ok: true,
            room,
            role: r,
            participant: existing,
            isReconnect: true,
          };
        }
      }
    }

    // Assign open seat: honor preferredRole if available, else first free slot
    let assignedRole: ParticipantRole | null = null;
    if (input.preferredRole === "host" && !room.participants.host) {
      assignedRole = "host";
    } else if (input.preferredRole === "guest" && !room.participants.guest) {
      assignedRole = "guest";
    } else if (!room.participants.host) {
      assignedRole = "host";
    } else if (!room.participants.guest) {
      assignedRole = "guest";
    }

    if (!assignedRole) {
      return {
        ok: false,
        code: 403,
        error: "This private booth already has two participants inside.",
      };
    }

    const participantId = input.participantId || crypto.randomUUID();
    const participant: InternalParticipant = {
      participantId,
      role: assignedRole,
      displayName: cleanName,
      city: cleanCity,
      connected: true,
      cameraEnabled: false,
      micEnabled: false,
      streamActive: false,
      ready: false,
      filterId: room.sharedFilterId,
      userId: input.userId ?? null,
      joinedAt: Date.now(),
      socketId: input.socketId,
    };

    room.participants[assignedRole] = participant;
    if (!room.sessionStartedAt && room.participants.host && room.participants.guest) {
      room.sessionStartedAt = Date.now();
    }

    this.socketToMember.set(input.socketId, {
      roomId: room.roomId,
      role: assignedRole,
      participantId,
    });

    this.recomputeStatus(room);
    return {
      ok: true,
      room,
      role: assignedRole,
      participant,
      isReconnect: false,
    };
  }

  handleDisconnect(socketId: string, onGraceExpired?: (room: InternalRoom) => void): {
    room: InternalRoom;
    role: ParticipantRole;
  } | null {
    const ref = this.socketToMember.get(socketId);
    if (!ref) return null;
    this.socketToMember.delete(socketId);

    const room = this.rooms.get(ref.roomId);
    if (!room) return null;

    const participant = room.participants[ref.role];
    if (!participant || participant.socketId !== socketId) return null;

    participant.connected = false;
    participant.streamActive = false;
    participant.ready = false;
    participant.socketId = null;

    // Give a 60s grace window for network hiccups / page refresh before freeing seat
    participant.disconnectTimer = setTimeout(() => {
      const currentRoom = this.rooms.get(ref.roomId);
      if (!currentRoom) return;
      const p = currentRoom.participants[ref.role];
      if (p && !p.connected && p.participantId === ref.participantId) {
        // Keep completed shots if session finished, otherwise free seat so partner can reinvite
        if (currentRoom.status !== "completed") {
          delete currentRoom.participants[ref.role];
          this.recomputeStatus(currentRoom);
          onGraceExpired?.(currentRoom);
        }
      }
    }, 60_000);
    participant.disconnectTimer.unref?.();

    this.recomputeStatus(room);
    return { room, role: ref.role };
  }

  leaveRoomExplicitly(socketId: string): { room: InternalRoom; role: ParticipantRole } | null {
    const ref = this.socketToMember.get(socketId);
    if (!ref) return null;
    this.socketToMember.delete(socketId);

    const room = this.rooms.get(ref.roomId);
    if (!room) return null;

    const participant = room.participants[ref.role];
    if (participant?.disconnectTimer) {
      clearTimeout(participant.disconnectTimer);
    }
    delete room.participants[ref.role];
    this.recomputeStatus(room);
    return { room, role: ref.role };
  }

  recomputeStatus(room: InternalRoom) {
    if (room.shots.every((s) => s !== null)) {
      room.status = "completed";
      return;
    }
    if (room.status === "shooting") {
      return;
    }

    const host = room.participants.host;
    const guest = room.participants.guest;

    if (!host || !guest || !host.connected || !guest.connected) {
      if (host && guest) {
        // Partner temporarily disconnected; reflect arrived/waiting appropriately
        room.status = "waiting";
      } else {
        room.status = "waiting";
      }
      return;
    }

    if (host.ready && guest.ready) {
      room.status = "ready";
      return;
    }

    if (host.streamActive && guest.streamActive) {
      room.status = "cameras_connected";
      return;
    }

    room.status = "arrived";
  }

  toSnapshot(room: InternalRoom): RoomSnapshot {
    const cleanParticipant = (p?: InternalParticipant): ParticipantState | undefined => {
      if (!p) return undefined;
      return {
        participantId: p.participantId,
        role: p.role,
        displayName: p.displayName,
        city: p.city,
        connected: p.connected,
        cameraEnabled: p.cameraEnabled,
        micEnabled: p.micEnabled,
        streamActive: p.streamActive,
        ready: p.ready,
        filterId: p.filterId,
        userId: p.userId ?? null,
        joinedAt: p.joinedAt,
      };
    };

    return {
      roomId: room.roomId,
      status: room.status,
      surpriseMode: room.surpriseMode,
      teaserNote: room.teaserNote,
      expiresAt: room.expiresAt,
      createdAt: room.createdAt,
      sessionStartedAt: room.sessionStartedAt,
      participants: {
        host: cleanParticipant(room.participants.host),
        guest: cleanParticipant(room.participants.guest),
      },
      syncFilter: room.syncFilter,
      sharedFilterId: room.sharedFilterId,
      currentShotIndex: room.currentShotIndex,
      activePose: room.activePose,
      activeChallenge: room.activeChallenge,
      shots: room.shots,
      pendingRetake: room.pendingRetake,
      quiz: room.quiz,
      messages: room.messages.slice(-40),
    };
  }
}

const globalForStore = globalThis as unknown as {
  __togetherBoothStore?: RoomStore;
};

export function getRoomStore(): RoomStore {
  if (!globalForStore.__togetherBoothStore) {
    globalForStore.__togetherBoothStore = new RoomStore();
  }
  return globalForStore.__togetherBoothStore;
}
