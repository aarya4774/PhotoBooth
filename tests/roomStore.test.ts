import assert from "node:assert/strict";
import test from "node:test";
import { getRoomStore } from "../src/server/roomStore";

test("RoomStore enforces invite token, passcode, expiration, and 2-seat privacy", () => {
  const store = getRoomStore();
  const { room, inviteToken } = store.createRoom({
    surpriseMode: true,
    teaserNote: "Meet me inside!",
    passcode: "1226",
    ttlHours: 2,
  });

  // 1. Reject stranger without token
  const noToken = store.validateInvite(room.roomId, null);
  assert.equal(noToken.ok, false);
  if (!noToken.ok) assert.equal(noToken.code, 403);

  // 2. Reject wrong token
  const wrongToken = store.validateInvite(room.roomId, "wrong-token");
  assert.equal(wrongToken.ok, false);
  if (!wrongToken.ok) assert.equal(wrongToken.code, 403);

  // 3. Reject missing/wrong passcode
  const wrongPass = store.validateInvite(room.roomId, inviteToken, "0000");
  assert.equal(wrongPass.ok, false);
  if (!wrongPass.ok) assert.equal(wrongPass.code, 401);

  // 4. Host joins cleanly
  const hostJoin = store.joinRoom({
    roomId: room.roomId,
    inviteToken,
    passcode: "1226",
    socketId: "sock-host-1",
    displayName: "Bhargavi",
    city: "Sangli",
    preferredRole: "host",
  });
  assert.equal(hostJoin.ok, true);
  if (!hostJoin.ok) throw new Error("Expected host join");
  assert.equal(hostJoin.role, "host");
  assert.equal(hostJoin.room.status, "waiting");

  // 5. Duplicate session in another active tab is rejected
  const dupTab = store.joinRoom({
    roomId: room.roomId,
    inviteToken,
    passcode: "1226",
    socketId: "sock-host-2",
    participantId: hostJoin.participant.participantId,
    displayName: "Bhargavi",
  });
  assert.equal(dupTab.ok, false);
  if (!dupTab.ok) assert.equal(dupTab.code, 409);

  // 6. Guest joins cleanly -> room moves to arrived
  const guestJoin = store.joinRoom({
    roomId: room.roomId,
    inviteToken,
    passcode: "1226",
    socketId: "sock-guest-1",
    displayName: "Aarya",
    city: "Pune",
    preferredRole: "guest",
  });
  assert.equal(guestJoin.ok, true);
  if (!guestJoin.ok) throw new Error("Expected guest join");
  assert.equal(guestJoin.role, "guest");
  assert.equal(guestJoin.room.status, "arrived");

  // 7. Third stranger rejected even with valid token
  const thirdStranger = store.joinRoom({
    roomId: room.roomId,
    inviteToken,
    passcode: "1226",
    socketId: "sock-stranger",
    displayName: "Intruder",
  });
  assert.equal(thirdStranger.ok, false);
  if (!thirdStranger.ok) assert.equal(thirdStranger.code, 403);

  // 8. Disconnect & reconnect with same participantId recovers seat cleanly
  store.handleDisconnect("sock-guest-1");
  assert.equal(room.participants.guest?.connected, false);

  const guestReconnect = store.joinRoom({
    roomId: room.roomId,
    inviteToken,
    passcode: "1226",
    socketId: "sock-guest-2",
    participantId: guestJoin.participant.participantId,
    displayName: "Aarya",
    city: "Pune",
  });
  assert.equal(guestReconnect.ok, true);
  if (guestReconnect.ok) {
    assert.equal(guestReconnect.isReconnect, true);
    assert.equal(guestReconnect.role, "guest");
    assert.equal(guestReconnect.room.status, "arrived");
  }

  // 9. Expired room returns 410
  room.expiresAt = Date.now() - 1000;
  const expired = store.validateInvite(room.roomId, inviteToken, "1226");
  assert.equal(expired.ok, false);
  if (!expired.ok) assert.equal(expired.code, 410);
});
