import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import type { AuthUser, MemoryRecord, StripLayout, StripTemplateId } from "@/lib/types";

interface VaultUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  salt: string;
  displayName: string;
  city: string;
  createdAt: string;
}

interface VaultRoomMembership {
  roomId: string;
  userIds: string[];
}

interface VaultMemoryRow {
  id: string;
  roomId: string;
  ownerUserId: string;
  partnerUserId: string | null;
  coupleNames: string;
  locationLabel: string;
  caption: string;
  customMessage: string;
  templateId: StripTemplateId;
  layout: StripLayout;
  stripFile: string;
  frameFiles: string[];
  isFavorite: boolean;
  capturedAt: string;
  createdAt: string;
}

interface VaultDatabase {
  users: VaultUserRecord[];
  roomMemberships: VaultRoomMembership[];
  memories: VaultMemoryRow[];
}

const VAULT_DIR = path.join(process.cwd(), ".local-vault");
const FILES_DIR = path.join(VAULT_DIR, "files");
const DB_PATH = path.join(VAULT_DIR, "db.json");
const SECRET_PATH = path.join(VAULT_DIR, ".secret");

export const VAULT_COOKIE_NAME = "tb_vault_session";

let cachedSecret: string | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

function serializeWrite<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function ensureVaultDir() {
  if (process.env.VERCEL === "1") {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel Environment Variables."
    );
  }
  await fs.mkdir(FILES_DIR, { recursive: true });
}

async function getSigningSecret(): Promise<string> {
  if (process.env.BOOTH_SESSION_SECRET?.trim()) {
    return process.env.BOOTH_SESSION_SECRET.trim();
  }
  if (cachedSecret) return cachedSecret;
  await ensureVaultDir();
  try {
    const existing = await fs.readFile(SECRET_PATH, "utf8");
    if (existing.trim()) {
      cachedSecret = existing.trim();
      return cachedSecret;
    }
  } catch {
    // Generate once
  }
  const generated = crypto.randomBytes(32).toString("hex");
  await fs.writeFile(SECRET_PATH, generated, "utf8");
  cachedSecret = generated;
  return generated;
}

async function readDb(): Promise<VaultDatabase> {
  await ensureVaultDir();
  try {
    const raw = await fs.readFile(DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<VaultDatabase>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      roomMemberships: Array.isArray(parsed.roomMemberships)
        ? parsed.roomMemberships
        : [],
      memories: Array.isArray(parsed.memories) ? parsed.memories : [],
    };
  } catch {
    return { users: [], roomMemberships: [], memories: [] };
  }
}

async function writeDb(db: VaultDatabase): Promise<void> {
  await ensureVaultDir();
  const tempPath = `${DB_PATH}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tempPath, DB_PATH);
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  const actual = Buffer.from(hashPassword(password, salt), "hex");
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export async function signVaultToken(userId: string): Promise<string> {
  const secret = await getSigningSecret();
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 30;
  const payload = Buffer.from(JSON.stringify({ sub: userId, exp })).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export async function verifyVaultToken(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const secret = await getSigningSecret();
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      sub?: string;
      exp?: number;
    };
    if (!decoded.sub || !decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    return decoded.sub;
  } catch {
    return null;
  }
}

export async function vaultSignUp(input: {
  email: string;
  password: string;
  displayName: string;
  city?: string;
}): Promise<{ user: AuthUser; token: string }> {
  const email = input.email.trim().toLowerCase();
  if (!email || !email.includes("@")) {
    throw new Error("Please enter a valid email address.");
  }
  if (input.password.length < 8) {
    throw new Error("Password must be at least 8 characters long.");
  }
  const displayName = input.displayName.trim();
  if (!displayName) {
    throw new Error("Please enter your name.");
  }

  const user = await serializeWrite(async () => {
    const db = await readDb();
    if (db.users.some((u) => u.email === email)) {
      throw new Error("An account with this email already exists.");
    }
    const salt = crypto.randomBytes(16).toString("hex");
    const newUser: VaultUserRecord = {
      id: crypto.randomUUID(),
      email,
      passwordHash: hashPassword(input.password, salt),
      salt,
      displayName,
      city: (input.city ?? "").trim(),
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    await writeDb(db);
    return newUser;
  });

  const token = await signVaultToken(user.id);
  return {
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      city: user.city,
    },
    token,
  };
}

export async function vaultSignIn(input: {
  email: string;
  password: string;
}): Promise<{ user: AuthUser; token: string }> {
  const email = input.email.trim().toLowerCase();
  const db = await readDb();
  const found = db.users.find((u) => u.email === email);
  if (!found || !verifyPassword(input.password, found.salt, found.passwordHash)) {
    throw new Error("Invalid email or password.");
  }
  const token = await signVaultToken(found.id);
  return {
    user: {
      id: found.id,
      email: found.email,
      displayName: found.displayName,
      city: found.city,
    },
    token,
  };
}

export async function vaultGetUserById(userId: string): Promise<AuthUser | null> {
  const db = await readDb();
  const found = db.users.find((u) => u.id === userId);
  if (!found) return null;
  return {
    id: found.id,
    email: found.email,
    displayName: found.displayName,
    city: found.city,
  };
}

export async function vaultRegisterRoomMember(roomId: string, userId: string): Promise<void> {
  await serializeWrite(async () => {
    const db = await readDb();
    let membership = db.roomMemberships.find((m) => m.roomId === roomId);
    if (!membership) {
      membership = { roomId, userIds: [userId] };
      db.roomMemberships.push(membership);
    } else if (!membership.userIds.includes(userId)) {
      if (membership.userIds.length >= 2) {
        throw new Error("Room already has two registered couple accounts.");
      }
      membership.userIds.push(userId);
    }
    // Also attach partnerUserId to any memories already saved in this room
    for (const mem of db.memories) {
      if (mem.roomId === roomId && mem.ownerUserId !== userId && !mem.partnerUserId) {
        mem.partnerUserId = userId;
      }
    }
    await writeDb(db);
  });
}

function isUserAuthorizedForMemory(
  userId: string,
  memory: VaultMemoryRow,
  memberships: VaultRoomMembership[]
): boolean {
  if (memory.ownerUserId === userId || memory.partnerUserId === userId) {
    return true;
  }
  const roomMem = memberships.find((m) => m.roomId === memory.roomId);
  return Boolean(roomMem && roomMem.userIds.includes(userId));
}

function decodeDataUrl(dataUrl: string): Buffer {
  const match = /^data:image\/(?:png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
  if (!match) {
    throw new Error("Invalid image payload.");
  }
  return Buffer.from(match[1], "base64");
}

function toMemoryRecord(row: VaultMemoryRow): MemoryRecord {
  return {
    id: row.id,
    roomId: row.roomId,
    ownerUserId: row.ownerUserId,
    partnerUserId: row.partnerUserId,
    coupleNames: row.coupleNames,
    locationLabel: row.locationLabel,
    caption: row.caption,
    customMessage: row.customMessage,
    templateId: row.templateId,
    layout: row.layout,
    stripUrl: `/api/memories/${row.id}/asset?file=${encodeURIComponent(row.stripFile)}`,
    frameUrls: row.frameFiles.map(
      (f) => `/api/memories/${row.id}/asset?file=${encodeURIComponent(f)}`
    ),
    isFavorite: row.isFavorite,
    capturedAt: row.capturedAt,
    createdAt: row.createdAt,
  };
}

export async function vaultListMemories(
  userId: string,
  options: { sort?: "newest" | "oldest"; favoritesOnly?: boolean } = {}
): Promise<MemoryRecord[]> {
  const db = await readDb();
  let rows = db.memories.filter((m) =>
    isUserAuthorizedForMemory(userId, m, db.roomMemberships)
  );
  if (options.favoritesOnly) {
    rows = rows.filter((m) => m.isFavorite);
  }
  rows.sort((a, b) => {
    const diff = new Date(b.capturedAt).getTime() - new Date(a.capturedAt).getTime();
    return options.sort === "oldest" ? -diff : diff;
  });
  return rows.map(toMemoryRecord);
}

export async function vaultSaveMemory(input: {
  ownerUserId: string;
  partnerUserId: string | null;
  roomId: string;
  coupleNames: string;
  locationLabel: string;
  caption: string;
  customMessage: string;
  templateId: StripTemplateId;
  layout: StripLayout;
  stripDataUrl: string;
  frameDataUrls: string[];
}): Promise<MemoryRecord> {
  const memoryId = crypto.randomUUID();
  const folder = path.join(FILES_DIR, input.ownerUserId, memoryId);
  await fs.mkdir(folder, { recursive: true });

  const stripBuf = decodeDataUrl(input.stripDataUrl);
  const stripFile = "strip.png";
  await fs.writeFile(path.join(folder, stripFile), stripBuf);

  const frameFiles: string[] = [];
  for (let i = 0; i < input.frameDataUrls.length; i += 1) {
    const dataUrl = input.frameDataUrls[i];
    if (!dataUrl) continue;
    const frameBuf = decodeDataUrl(dataUrl);
    const fname = `frame-${i + 1}.png`;
    await fs.writeFile(path.join(folder, fname), frameBuf);
    frameFiles.push(fname);
  }

  const now = new Date().toISOString();
  const row: VaultMemoryRow = {
    id: memoryId,
    roomId: input.roomId,
    ownerUserId: input.ownerUserId,
    partnerUserId: input.partnerUserId,
    coupleNames: input.coupleNames.trim().slice(0, 80) || "Together",
    locationLabel: input.locationLabel.trim().slice(0, 80),
    caption: input.caption.trim().slice(0, 280),
    customMessage: input.customMessage.trim().slice(0, 140),
    templateId: input.templateId,
    layout: input.layout,
    stripFile,
    frameFiles,
    isFavorite: false,
    capturedAt: now,
    createdAt: now,
  };

  await serializeWrite(async () => {
    const db = await readDb();
    const roomMem = db.roomMemberships.find((m) => m.roomId === input.roomId);
    if (!row.partnerUserId && roomMem) {
      const other = roomMem.userIds.find((id) => id !== input.ownerUserId);
      if (other) row.partnerUserId = other;
    }
    db.memories.push(row);
    await writeDb(db);
  });

  return toMemoryRecord(row);
}

export async function vaultUpdateMemory(
  userId: string,
  memoryId: string,
  patch: { caption?: string; isFavorite?: boolean }
): Promise<MemoryRecord | null> {
  return serializeWrite(async () => {
    const db = await readDb();
    const row = db.memories.find((m) => m.id === memoryId);
    if (!row) return null;
    if (!isUserAuthorizedForMemory(userId, row, db.roomMemberships)) {
      throw new Error("FORBIDDEN");
    }
    if (typeof patch.caption === "string") {
      row.caption = patch.caption.trim().slice(0, 280);
    }
    if (typeof patch.isFavorite === "boolean") {
      row.isFavorite = patch.isFavorite;
    }
    await writeDb(db);
    return toMemoryRecord(row);
  });
}

export async function vaultDeleteMemory(userId: string, memoryId: string): Promise<boolean> {
  const deleted = await serializeWrite(async () => {
    const db = await readDb();
    const idx = db.memories.findIndex((m) => m.id === memoryId);
    if (idx === -1) return null;
    const row = db.memories[idx];
    if (!isUserAuthorizedForMemory(userId, row, db.roomMemberships)) {
      throw new Error("FORBIDDEN");
    }
    db.memories.splice(idx, 1);
    await writeDb(db);
    return row;
  });

  if (!deleted) return false;
  const folder = path.join(FILES_DIR, deleted.ownerUserId, deleted.id);
  await fs.rm(folder, { recursive: true, force: true });
  return true;
}

export async function vaultReadAsset(
  userId: string,
  memoryId: string,
  fileName: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  const safeName = path.basename(fileName);
  if (safeName !== fileName || !/^(strip|frame-[1-4])\.png$/.test(safeName)) {
    return null;
  }

  const db = await readDb();
  const row = db.memories.find((m) => m.id === memoryId);
  if (!row) return null;
  if (!isUserAuthorizedForMemory(userId, row, db.roomMemberships)) {
    throw new Error("FORBIDDEN");
  }

  const fullPath = path.join(FILES_DIR, row.ownerUserId, row.id, safeName);
  try {
    const buffer = await fs.readFile(fullPath);
    return { buffer, contentType: "image/png" };
  } catch {
    return null;
  }
}
