import assert from "node:assert/strict";
import test from "node:test";
import {
  vaultDeleteMemory,
  vaultListMemories,
  vaultReadAsset,
  vaultRegisterRoomMember,
  vaultSaveMemory,
  vaultSignIn,
  vaultSignUp,
  vaultUpdateMemory,
} from "../src/lib/vault/localVault";

// 1x1 transparent PNG data URL for storage & privacy verification
const TINY_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

test("LocalVault strictly isolates couple memories from unauthorized users", async () => {
  const uniq = Date.now();
  const host = await vaultSignUp({
    email: `bhargavi+${uniq}@example.com`,
    password: "password123",
    displayName: "Bhargavi",
    city: "Sangli",
  });
  const partner = await vaultSignUp({
    email: `aarya+${uniq}@example.com`,
    password: "password123",
    displayName: "Aarya",
    city: "Pune",
  });
  const stranger = await vaultSignUp({
    email: `stranger+${uniq}@example.com`,
    password: "password123",
    displayName: "Stranger",
  });

  // Verify sign in works
  const signedIn = await vaultSignIn({
    email: `bhargavi+${uniq}@example.com`,
    password: "password123",
  });
  assert.equal(signedIn.user.id, host.user.id);

  const roomId = `tb-test-${uniq}`;
  await vaultRegisterRoomMember(roomId, host.user.id);
  await vaultRegisterRoomMember(roomId, partner.user.id);

  const saved = await vaultSaveMemory({
    ownerUserId: host.user.id,
    partnerUserId: partner.user.id,
    roomId,
    coupleNames: "BHARGAVI + AARYA",
    locationLabel: "Sangli • Pune",
    caption: "Midnight booth",
    customMessage: "One frame. Two cities. One memory.",
    templateId: "classic-bw",
    layout: "portrait",
    stripDataUrl: TINY_PNG,
    frameDataUrls: [TINY_PNG, TINY_PNG, TINY_PNG, TINY_PNG],
  });

  // Both couple members can view the saved memory & read the asset
  const hostMemories = await vaultListMemories(host.user.id);
  const partnerMemories = await vaultListMemories(partner.user.id);
  assert.ok(hostMemories.some((m) => m.id === saved.id));
  assert.ok(partnerMemories.some((m) => m.id === saved.id));

  const asset = await vaultReadAsset(partner.user.id, saved.id, "strip.png");
  assert.ok(asset && asset.buffer.length > 0);

  // Stranger sees zero memories and receives FORBIDDEN on update/delete/asset
  const strangerMemories = await vaultListMemories(stranger.user.id);
  assert.equal(strangerMemories.some((m) => m.id === saved.id), false);

  await assert.rejects(
    () => vaultReadAsset(stranger.user.id, saved.id, "strip.png"),
    /FORBIDDEN/
  );
  await assert.rejects(
    () => vaultUpdateMemory(stranger.user.id, saved.id, { caption: "Hacked" }),
    /FORBIDDEN/
  );
  await assert.rejects(
    () => vaultDeleteMemory(stranger.user.id, saved.id),
    /FORBIDDEN/
  );

  // Authorized partner can caption, favorite, and delete
  const updated = await vaultUpdateMemory(partner.user.id, saved.id, {
    caption: "Saved forever",
    isFavorite: true,
  });
  assert.equal(updated?.caption, "Saved forever");
  assert.equal(updated?.isFavorite, true);

  const deleted = await vaultDeleteMemory(host.user.id, saved.id);
  assert.equal(deleted, true);
});
