import crypto from "crypto";
import type { Server as IOServer, Socket } from "socket.io";
import { EXPRESSION_CHALLENGES, POSE_SUGGESTIONS } from "../lib/constants";
import type { FilterId, ParticipantRole } from "../lib/types";
import { getRoomStore, type InternalRoom } from "./roomStore";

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

function pickRandom<T>(items: T[], exclude?: T): T {
  const pool = items.length > 1 && exclude ? items.filter((item) => item !== exclude) : items;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function registerSocketHandlers(io: IOServer) {
  const store = getRoomStore();

  const broadcastSnapshot = (room: InternalRoom) => {
    io.to(room.roomId).emit("room:state", store.toSnapshot(room));
  };

  const scheduleShot = (room: InternalRoom, shotIndex: number, singleRetake: boolean) => {
    if (room.captureWatchdog) clearTimeout(room.captureWatchdog);
    if (room.nextShotTimer) clearTimeout(room.nextShotTimer);

    room.status = "shooting";
    room.currentShotIndex = shotIndex;
    room.singleShotRetakeMode = singleRetake;

    const hostName = room.participants.host?.displayName || "Partner 1";
    const guestName = room.participants.guest?.displayName || "Partner 2";
    const posePrompt =
      shotIndex === 0 && !singleRetake
        ? room.activePose
        : POSE_SUGGESTIONS[(shotIndex * 3 + Math.floor(Math.random() * 4)) % POSE_SUGGESTIONS.length];

    room.activePose = posePrompt;
    room.shots[shotIndex] = {
      shotIndex,
      hostFrameDataUrl: null,
      guestFrameDataUrl: null,
      hostName,
      guestName,
      hostFilterId: room.syncFilter
        ? room.sharedFilterId
        : room.participants.host?.filterId ?? room.sharedFilterId,
      guestFilterId: room.syncFilter
        ? room.sharedFilterId
        : room.participants.guest?.filterId ?? room.sharedFilterId,
      posePrompt,
      capturedAt: Date.now(),
    };

    // 800ms pose beat + 3000ms synchronized countdown = 3800ms ahead
    const serverCaptureAt = Date.now() + 3800;
    broadcastSnapshot(room);
    io.to(room.roomId).emit("capture:scheduled", {
      shotIndex,
      serverCaptureAt,
      countdownSeconds: 3,
      posePrompt,
    });

    // Safety fallback if one peer drops a captured frame packet
    room.captureWatchdog = setTimeout(() => {
      const currentRoom = store.getRoom(room.roomId);
      if (!currentRoom || currentRoom.currentShotIndex !== shotIndex) return;
      finalizeShot(currentRoom, shotIndex);
    }, 8500);
  };

  const finalizeShot = (room: InternalRoom, shotIndex: number) => {
    if (room.captureWatchdog) {
      clearTimeout(room.captureWatchdog);
      room.captureWatchdog = undefined;
    }

    const shot = room.shots[shotIndex];
    if (!shot) return;
    shot.capturedAt = Date.now();

    io.to(room.roomId).emit("shot:complete", {
      shotIndex,
      shot,
    });

    if (room.singleShotRetakeMode || room.shots.every((s) => s !== null)) {
      room.singleShotRetakeMode = false;
      room.status = "completed";
      if (room.participants.host) room.participants.host.ready = false;
      if (room.participants.guest) room.participants.guest.ready = false;
      broadcastSnapshot(room);
      io.to(room.roomId).emit("session:completed", {
        shots: room.shots,
      });
      return;
    }

    broadcastSnapshot(room);

    const nextIndex = shotIndex + 1;
    if (nextIndex < 4) {
      room.nextShotTimer = setTimeout(() => {
        const current = store.getRoom(room.roomId);
        if (!current) return;
        scheduleShot(current, nextIndex, false);
      }, 2400);
    }
  };

  io.on("connection", (socket: Socket) => {
    // Clock synchronization for scheduled capture timestamps
    socket.on(
      "time:ping",
      (
        payload: { clientSentAt?: number } | undefined,
        ack?: (res: { clientSentAt: number; serverNow: number }) => void
      ) => {
        if (typeof ack === "function") {
          ack({
            clientSentAt: payload?.clientSentAt ?? Date.now(),
            serverNow: Date.now(),
          });
        }
      }
    );

    socket.on(
      "room:join",
      (
        payload: {
          roomId: string;
          inviteToken: string;
          passcode?: string;
          participantId?: string;
          displayName: string;
          city?: string;
          preferredRole?: ParticipantRole;
          userId?: string | null;
        },
        ack?: (res: {
          ok: boolean;
          code?: number;
          error?: string;
          role?: ParticipantRole;
          participantId?: string;
          snapshot?: ReturnType<typeof store.toSnapshot>;
        }) => void
      ) => {
        const result = store.joinRoom({
          roomId: (payload?.roomId ?? "").trim(),
          inviteToken: (payload?.inviteToken ?? "").trim(),
          passcode: payload?.passcode,
          socketId: socket.id,
          participantId: payload?.participantId,
          displayName: payload?.displayName ?? "",
          city: payload?.city ?? "",
          preferredRole: payload?.preferredRole,
          userId: payload?.userId ?? null,
        });

        if (!result.ok) {
          ack?.({ ok: false, code: result.code, error: result.error });
          return;
        }

        socket.join(result.room.roomId);
        const snapshot = store.toSnapshot(result.room);
        ack?.({
          ok: true,
          role: result.role,
          participantId: result.participant.participantId,
          snapshot,
        });

        socket.to(result.room.roomId).emit("partner:joined", {
          role: result.role,
          displayName: result.participant.displayName,
          city: result.participant.city,
          isReconnect: result.isReconnect,
        });
        broadcastSnapshot(result.room);
      }
    );

    socket.on(
      "presence:media",
      (payload: {
        cameraEnabled?: boolean;
        micEnabled?: boolean;
        streamActive?: boolean;
      }) => {
        const ref = store.getSocketMember(socket.id);
        if (!ref) return;
        const room = store.getRoom(ref.roomId);
        if (!room) return;
        const participant = room.participants[ref.role];
        if (!participant) return;

        if (typeof payload.cameraEnabled === "boolean") {
          participant.cameraEnabled = payload.cameraEnabled;
        }
        if (typeof payload.micEnabled === "boolean") {
          participant.micEnabled = payload.micEnabled;
        }
        if (typeof payload.streamActive === "boolean") {
          participant.streamActive = payload.streamActive;
        }

        store.recomputeStatus(room);
        broadcastSnapshot(room);
      }
    );

    socket.on("webrtc:signal", (payload: { type: string; data: unknown }) => {
      const ref = store.getSocketMember(socket.id);
      if (!ref) return;
      const room = store.getRoom(ref.roomId);
      if (!room) return;
      const targetRole: ParticipantRole = ref.role === "host" ? "guest" : "host";
      const target = room.participants[targetRole];
      if (target?.socketId) {
        io.to(target.socketId).emit("webrtc:signal", {
          fromRole: ref.role,
          type: payload.type,
          data: payload.data,
        });
      }
    });

    socket.on(
      "filter:change",
      (payload: { filterId?: FilterId; syncFilter?: boolean }) => {
        const ref = store.getSocketMember(socket.id);
        if (!ref) return;
        const room = store.getRoom(ref.roomId);
        if (!room) return;
        const participant = room.participants[ref.role];
        if (!participant) return;

        if (typeof payload.syncFilter === "boolean") {
          room.syncFilter = payload.syncFilter;
        }
        if (payload.filterId && VALID_FILTERS.has(payload.filterId)) {
          participant.filterId = payload.filterId;
          if (room.syncFilter) {
            room.sharedFilterId = payload.filterId;
            if (room.participants.host) room.participants.host.filterId = payload.filterId;
            if (room.participants.guest) room.participants.guest.filterId = payload.filterId;
          }
        }
        broadcastSnapshot(room);
      }
    );

    socket.on("booth:ready", (payload: { ready?: boolean }) => {
      const ref = store.getSocketMember(socket.id);
      if (!ref) return;
      const room = store.getRoom(ref.roomId);
      if (!room) return;
      const participant = room.participants[ref.role];
      if (!participant) return;

      if (room.status === "shooting") return;

      participant.ready = Boolean(payload?.ready);
      store.recomputeStatus(room);

      const host = room.participants.host;
      const guest = room.participants.guest;
      if (
        host &&
        guest &&
        host.connected &&
        guest.connected &&
        host.ready &&
        guest.ready
      ) {
        room.shots = [null, null, null, null];
        scheduleShot(room, 0, false);
      } else {
        broadcastSnapshot(room);
      }
    });

    socket.on(
      "shot:captured",
      (payload: { shotIndex?: number; dataUrl?: string; filterId?: FilterId }) => {
        const ref = store.getSocketMember(socket.id);
        if (!ref) return;
        const room = store.getRoom(ref.roomId);
        if (!room) return;

        const shotIndex = payload?.shotIndex;
        if (typeof shotIndex !== "number" || shotIndex < 0 || shotIndex > 3) return;
        const shot = room.shots[shotIndex];
        if (!shot) return;
        const dataUrl = typeof payload?.dataUrl === "string" ? payload.dataUrl : "";
        if (!dataUrl.startsWith("data:image/")) return;

        if (ref.role === "host") {
          shot.hostFrameDataUrl = dataUrl;
          if (payload.filterId && VALID_FILTERS.has(payload.filterId)) {
            shot.hostFilterId = payload.filterId;
          }
        } else {
          shot.guestFrameDataUrl = dataUrl;
          if (payload.filterId && VALID_FILTERS.has(payload.filterId)) {
            shot.guestFilterId = payload.filterId;
          }
        }

        if (shot.hostFrameDataUrl && shot.guestFrameDataUrl) {
          finalizeShot(room, shotIndex);
        }
      }
    );

    socket.on("retake:request", (payload: { shotIndex?: number }) => {
      const ref = store.getSocketMember(socket.id);
      if (!ref) return;
      const room = store.getRoom(ref.roomId);
      if (!room) return;
      const participant = room.participants[ref.role];
      if (!participant) return;

      const idx = typeof payload?.shotIndex === "number" ? payload.shotIndex : -1;
      if (idx < -1 || idx > 3) return;

      room.pendingRetake = {
        shotIndex: idx,
        requestedBy: ref.role,
        requesterName: participant.displayName,
        approvedByPartner: false,
      };
      broadcastSnapshot(room);
    });

    socket.on("retake:respond", (payload: { approve?: boolean }) => {
      const ref = store.getSocketMember(socket.id);
      if (!ref) return;
      const room = store.getRoom(ref.roomId);
      if (!room || !room.pendingRetake) return;
      if (room.pendingRetake.requestedBy === ref.role) return;

      const targetShot = room.pendingRetake.shotIndex;
      room.pendingRetake = null;

      if (!payload?.approve) {
        broadcastSnapshot(room);
        io.to(room.roomId).emit("retake:declined", { byRole: ref.role });
        return;
      }

      if (targetShot === -1) {
        room.shots = [null, null, null, null];
        room.currentShotIndex = 0;
        room.status = "cameras_connected";
        if (room.participants.host) room.participants.host.ready = false;
        if (room.participants.guest) room.participants.guest.ready = false;
        store.recomputeStatus(room);
        broadcastSnapshot(room);
        io.to(room.roomId).emit("session:reset");
        return;
      }

      // Retake specific frame (0..3)
      room.shots[targetShot] = null;
      scheduleShot(room, targetShot, true);
    });

    socket.on("pose:draw", (payload: { kind?: "pose" | "challenge" }) => {
      const ref = store.getSocketMember(socket.id);
      if (!ref) return;
      const room = store.getRoom(ref.roomId);
      if (!room) return;

      if (payload?.kind === "challenge") {
        room.activeChallenge = pickRandom(EXPRESSION_CHALLENGES, room.activeChallenge);
      } else {
        room.activePose = pickRandom(POSE_SUGGESTIONS, room.activePose);
      }
      broadcastSnapshot(room);
    });

    socket.on("quiz:answer", (payload: { questionIndex?: number; answer?: string }) => {
      const ref = store.getSocketMember(socket.id);
      if (!ref) return;
      const room = store.getRoom(ref.roomId);
      if (!room) return;
      if (typeof payload?.questionIndex !== "number" || !payload?.answer) return;

      if (room.quiz.questionIndex !== payload.questionIndex) {
        room.quiz = { questionIndex: payload.questionIndex };
      }
      if (ref.role === "host") {
        room.quiz.hostAnswer = payload.answer.slice(0, 80);
      } else {
        room.quiz.guestAnswer = payload.answer.slice(0, 80);
      }
      broadcastSnapshot(room);
    });

    socket.on("quiz:next", (payload: { questionIndex?: number }) => {
      const ref = store.getSocketMember(socket.id);
      if (!ref) return;
      const room = store.getRoom(ref.roomId);
      if (!room) return;
      const nextIdx =
        typeof payload?.questionIndex === "number"
          ? payload.questionIndex
          : (room.quiz.questionIndex + 1) % 3;
      room.quiz = { questionIndex: nextIdx };
      broadcastSnapshot(room);
    });

    socket.on("reaction:hug", () => {
      const ref = store.getSocketMember(socket.id);
      if (!ref) return;
      const room = store.getRoom(ref.roomId);
      if (!room) return;
      const p = room.participants[ref.role];
      io.to(room.roomId).emit("reaction:hug", {
        fromRole: ref.role,
        fromName: p?.displayName || "Your person",
        timestamp: Date.now(),
      });
    });

    socket.on("reaction:heart", () => {
      const ref = store.getSocketMember(socket.id);
      if (!ref) return;
      const room = store.getRoom(ref.roomId);
      if (!room) return;
      const p = room.participants[ref.role];
      io.to(room.roomId).emit("reaction:heart", {
        fromRole: ref.role,
        fromName: p?.displayName || "Your person",
        timestamp: Date.now(),
      });
    });

    socket.on("chat:send", (payload: { text?: string }) => {
      const ref = store.getSocketMember(socket.id);
      if (!ref) return;
      const room = store.getRoom(ref.roomId);
      if (!room) return;
      const p = room.participants[ref.role];
      const text = (payload?.text ?? "").trim().slice(0, 180);
      if (!text) return;

      room.messages.push({
        id: crypto.randomUUID(),
        senderRole: ref.role,
        senderName: p?.displayName || "Partner",
        text,
        createdAt: Date.now(),
      });
      if (room.messages.length > 50) {
        room.messages = room.messages.slice(-50);
      }
      broadcastSnapshot(room);
    });

    socket.on("room:leave", () => {
      const left = store.leaveRoomExplicitly(socket.id);
      if (!left) return;
      socket.leave(left.room.roomId);
      io.to(left.room.roomId).emit("partner:left", { role: left.role });
      broadcastSnapshot(left.room);
    });

    socket.on("disconnect", () => {
      const disconnected = store.handleDisconnect(socket.id, (expiredRoom) => {
        broadcastSnapshot(expiredRoom);
      });
      if (!disconnected) return;
      io.to(disconnected.room.roomId).emit("partner:disconnected", {
        role: disconnected.role,
      });
      broadcastSnapshot(disconnected.room);
    });
  });
}
