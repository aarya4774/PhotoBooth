import crypto from "crypto";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  vaultDeleteMemory,
  vaultListMemories,
  vaultRegisterRoomMember,
  vaultSaveMemory,
  vaultUpdateMemory,
} from "@/lib/vault/localVault";
import type { MemoryRecord, StripLayout, StripTemplateId } from "@/lib/types";

interface SupabaseMemoryRow {
  id: string;
  room_id: string;
  owner_user_id: string;
  partner_user_id: string | null;
  couple_names: string;
  location_label: string;
  caption: string;
  custom_message: string;
  template_id: StripTemplateId;
  layout: StripLayout;
  strip_path: string;
  frame_paths: string[];
  is_favorite: boolean;
  captured_at: string;
  created_at: string;
}

function decodeBase64Image(dataUrl: string): { buffer: Buffer; contentType: string } {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
  if (!match) {
    throw new Error("Invalid image data URL.");
  }
  return {
    contentType: match[1],
    buffer: Buffer.from(match[2], "base64"),
  };
}

export async function registerAuthenticatedRoomMember(roomId: string, userId: string) {
  if (!isSupabaseConfigured()) {
    await vaultRegisterRoomMember(roomId, userId);
    return;
  }
  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase
    .from("room_members")
    .select("user_id")
    .eq("room_id", roomId);

  if (existing && existing.length >= 2 && !existing.some((r) => r.user_id === userId)) {
    throw new Error("Room already has two registered couple accounts.");
  }
}

export async function listUserMemories(
  userId: string,
  options: { sort?: "newest" | "oldest"; favoritesOnly?: boolean } = {}
): Promise<MemoryRecord[]> {
  if (!isSupabaseConfigured()) {
    return vaultListMemories(userId, options);
  }

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("memories")
    .select("*")
    .order("captured_at", { ascending: options.sort === "oldest" });

  if (options.favoritesOnly) {
    query = query.eq("is_favorite", true);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  const rows = (data ?? []) as SupabaseMemoryRow[];
  const result: MemoryRecord[] = [];

  for (const row of rows) {
    const { data: stripSigned } = await supabase.storage
      .from("booth-memories")
      .createSignedUrl(row.strip_path, 3600);

    const frameUrls: string[] = [];
    for (const framePath of row.frame_paths ?? []) {
      const { data: frameSigned } = await supabase.storage
        .from("booth-memories")
        .createSignedUrl(framePath, 3600);
      if (frameSigned?.signedUrl) {
        frameUrls.push(frameSigned.signedUrl);
      }
    }

    result.push({
      id: row.id,
      roomId: row.room_id,
      ownerUserId: row.owner_user_id,
      partnerUserId: row.partner_user_id,
      coupleNames: row.couple_names,
      locationLabel: row.location_label,
      caption: row.caption,
      customMessage: row.custom_message,
      templateId: row.template_id,
      layout: row.layout,
      stripUrl: stripSigned?.signedUrl ?? "",
      frameUrls,
      isFavorite: row.is_favorite,
      capturedAt: row.captured_at,
      createdAt: row.created_at,
    });
  }

  return result;
}

export async function saveCoupleMemory(input: {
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
  if (!isSupabaseConfigured()) {
    return vaultSaveMemory(input);
  }

  const supabase = await createSupabaseServerClient();
  const memoryId = crypto.randomUUID();
  const baseFolder = `${input.ownerUserId}/${memoryId}`;

  const stripImg = decodeBase64Image(input.stripDataUrl);
  const stripPath = `${baseFolder}/strip.png`;
  const { error: stripErr } = await supabase.storage
    .from("booth-memories")
    .upload(stripPath, stripImg.buffer, {
      contentType: "image/png",
      upsert: false,
    });
  if (stripErr) {
    throw new Error(`Failed to upload strip: ${stripErr.message}`);
  }

  const framePaths: string[] = [];
  for (let i = 0; i < input.frameDataUrls.length; i += 1) {
    const raw = input.frameDataUrls[i];
    if (!raw) continue;
    const frameImg = decodeBase64Image(raw);
    const framePath = `${baseFolder}/frame-${i + 1}.png`;
    const { error: frameErr } = await supabase.storage
      .from("booth-memories")
      .upload(framePath, frameImg.buffer, {
        contentType: "image/png",
        upsert: false,
      });
    if (!frameErr) {
      framePaths.push(framePath);
    }
  }

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("memories")
    .insert({
      id: memoryId,
      room_id: input.roomId,
      owner_user_id: input.ownerUserId,
      partner_user_id: input.partnerUserId,
      couple_names: input.coupleNames.trim().slice(0, 80) || "Together",
      location_label: input.locationLabel.trim().slice(0, 80),
      caption: input.caption.trim().slice(0, 280),
      custom_message: input.customMessage.trim().slice(0, 140),
      template_id: input.templateId,
      layout: input.layout,
      strip_path: stripPath,
      frame_paths: framePaths,
      is_favorite: false,
      captured_at: now,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to save memory metadata.");
  }

  const row = data as SupabaseMemoryRow;
  const { data: stripSigned } = await supabase.storage
    .from("booth-memories")
    .createSignedUrl(row.strip_path, 3600);

  const frameUrls: string[] = [];
  for (const fp of row.frame_paths ?? []) {
    const { data: fsigned } = await supabase.storage
      .from("booth-memories")
      .createSignedUrl(fp, 3600);
    if (fsigned?.signedUrl) frameUrls.push(fsigned.signedUrl);
  }

  return {
    id: row.id,
    roomId: row.room_id,
    ownerUserId: row.owner_user_id,
    partnerUserId: row.partner_user_id,
    coupleNames: row.couple_names,
    locationLabel: row.location_label,
    caption: row.caption,
    customMessage: row.custom_message,
    templateId: row.template_id,
    layout: row.layout,
    stripUrl: stripSigned?.signedUrl ?? "",
    frameUrls,
    isFavorite: row.is_favorite,
    capturedAt: row.captured_at,
    createdAt: row.created_at,
  };
}

export async function updateCoupleMemory(
  userId: string,
  memoryId: string,
  patch: { caption?: string; isFavorite?: boolean }
): Promise<MemoryRecord | null> {
  if (!isSupabaseConfigured()) {
    return vaultUpdateMemory(userId, memoryId, patch);
  }

  const supabase = await createSupabaseServerClient();
  const updateBody: Record<string, unknown> = {};
  if (typeof patch.caption === "string") {
    updateBody.caption = patch.caption.trim().slice(0, 280);
  }
  if (typeof patch.isFavorite === "boolean") {
    updateBody.is_favorite = patch.isFavorite;
  }

  const { data, error } = await supabase
    .from("memories")
    .update(updateBody)
    .eq("id", memoryId)
    .select("*")
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const row = data as SupabaseMemoryRow;
  const { data: stripSigned } = await supabase.storage
    .from("booth-memories")
    .createSignedUrl(row.strip_path, 3600);

  return {
    id: row.id,
    roomId: row.room_id,
    ownerUserId: row.owner_user_id,
    partnerUserId: row.partner_user_id,
    coupleNames: row.couple_names,
    locationLabel: row.location_label,
    caption: row.caption,
    customMessage: row.custom_message,
    templateId: row.template_id,
    layout: row.layout,
    stripUrl: stripSigned?.signedUrl ?? "",
    frameUrls: [],
    isFavorite: row.is_favorite,
    capturedAt: row.captured_at,
    createdAt: row.created_at,
  };
}

export async function deleteCoupleMemory(
  userId: string,
  memoryId: string
): Promise<boolean> {
  if (!isSupabaseConfigured()) {
    return vaultDeleteMemory(userId, memoryId);
  }

  const supabase = await createSupabaseServerClient();
  const { data: row, error: fetchErr } = await supabase
    .from("memories")
    .select("*")
    .eq("id", memoryId)
    .maybeSingle();

  if (fetchErr) throw new Error(fetchErr.message);
  if (!row) return false;

  const memoryRow = row as SupabaseMemoryRow;
  const paths = [memoryRow.strip_path, ...(memoryRow.frame_paths ?? [])].filter(Boolean);
  if (paths.length > 0) {
    await supabase.storage.from("booth-memories").remove(paths);
  }

  const { error: delErr } = await supabase
    .from("memories")
    .delete()
    .eq("id", memoryId);

  if (delErr) throw new Error(delErr.message);
  return true;
}
