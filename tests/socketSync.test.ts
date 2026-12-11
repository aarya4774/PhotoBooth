import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { Server as IOServer } from "socket.io";
import { io as ioClient, type Socket as ClientSocket } from "socket.io-client";
import { getRoomStore } from "../src/server/roomStore";
import { registerSocketHandlers } from "../src/server/socketHandler";
import type { RoomSnapshot } from "../src/lib/types";

const DUMMY_FRAME =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

function waitForEvent<T>(socket: ClientSocket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (data: T) => resolve(data));
  });
}

test("Socket.IO synchronizes two participants, 4-shot capture, and retake consent", async () => {
  const httpServer = createServer();
  const io = new IOServer(httpServer, { path: "/socket.io" });
  registerSocketHandlers(io);

  await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  const addr = httpServer.address();
  if (!addr || typeof addr === "string") throw new Error("Failed to bind test server");
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const store = getRoomStore();
  const { room, inviteToken } = store.createRoom({ surpriseMode: false });

  const hostSock = ioClient(baseUrl, { path: "/socket.io", transports: ["websocket"] });
  const guestSock = ioClient(baseUrl, { path: "/socket.io", transports: ["websocket"] });

  try {
    await Promise.all([
      waitForEvent(hostSock, "connect"),
      waitForEvent(guestSock, "connect"),
    ]);

    // Clock sync ping
    const pong = await new Promise<{ clientSentAt: number; serverNow: number }>((res) =>
      hostSock.emit("time:ping", { clientSentAt: 12345 }, res)
    );
    assert.equal(pong.clientSentAt, 12345);
    assert.ok(pong.serverNow > 0);

    // Join both participants
    const hostAck = await new Promise<{ ok: boolean; role: string; snapshot: RoomSnapshot }>(
      (res) =>
        hostSock.emit(
          "room:join",
          {
            roomId: room.roomId,
            inviteToken,
            displayName: "Bhargavi",
            city: "Sangli",
          },
          res
        )
    );
    assert.equal(hostAck.ok, true);
    assert.equal(hostAck.role, "host");

    const guestAck = await new Promise<{ ok: boolean; role: string; snapshot: RoomSnapshot }>(
      (res) =>
        guestSock.emit(
          "room:join",
          {
            roomId: room.roomId,
            inviteToken,
            displayName: "Aarya",
            city: "Pune",
          },
          res
        )
    );
    assert.equal(guestAck.ok, true);
    assert.equal(guestAck.role, "guest");

    // Mark both streams active -> cameras_connected
    hostSock.emit("presence:media", { cameraEnabled: true, micEnabled: true, streamActive: true });
    guestSock.emit("presence:media", { cameraEnabled: true, micEnabled: true, streamActive: true });

    // Listen for all 4 scheduled captures and automatically respond with frames
    const completedPromise = waitForEvent<{ shots: unknown[] }>(hostSock, "session:completed");

    const onSchedule = (sock: ClientSocket) => (payload: { shotIndex: number; serverCaptureAt: number }) => {
      assert.ok(payload.serverCaptureAt > Date.now());
      setTimeout(() => {
        sock.emit("shot:captured", {
          shotIndex: payload.shotIndex,
          dataUrl: DUMMY_FRAME,
          filterId: "vintage-kodak",
        });
      }, 60);
    };

    hostSock.on("capture:scheduled", onSchedule(hostSock));
    guestSock.on("capture:scheduled", onSchedule(guestSock));

    // Both click ready -> starts 4-shot sequence
    hostSock.emit("booth:ready", { ready: true });
    guestSock.emit("booth:ready", { ready: true });

    const completed = await completedPromise;
    assert.equal(completed.shots.length, 4);

    // Test retake consent for full session
    const resetPromise = waitForEvent(hostSock, "session:reset");
    hostSock.emit("retake:request", { shotIndex: -1 });
    await new Promise((r) => setTimeout(r, 80));
    guestSock.emit("retake:respond", { approve: true });
    await resetPromise;

    const finalRoom = store.getRoom(room.roomId);
    assert.equal(finalRoom?.shots.every((s) => s === null), true);
  } finally {
    hostSock.disconnect();
    guestSock.disconnect();
    io.close();
    httpServer.close();
  }
});
