import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  listUserMemories,
  registerAuthenticatedRoomMember,
  saveCoupleMemory,
} from "@/lib/memories/service";
import type { StripLayout, StripTemplateId } from "@/lib/types";
import { getRoomStore } from "@/server/roomStore";

export async function GET(req: Request) {
  const { user, provider } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to open your private memories." },
      { status: 401 }
    );
  }

  try {
    const url = new URL(req.url);
    const sort = url.searchParams.get("sort") === "oldest" ? "oldest" : "newest";
    const favoritesOnly = url.searchParams.get("favorites") === "true";

    const memories = await listUserMemories(user.id, { sort, favoritesOnly });
    return NextResponse.json({ memories, provider });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load memories.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const { user } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to save this strip to Our Memories." },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as {
      roomId?: string;
      partnerUserId?: string | null;
      coupleNames?: string;
      locationLabel?: string;
      caption?: string;
      customMessage?: string;
      templateId?: StripTemplateId;
      layout?: StripLayout;
      stripDataUrl?: string;
      frameDataUrls?: string[];
    };

    if (!body.roomId || !body.stripDataUrl) {
      return NextResponse.json(
        { error: "Missing photo strip image or room reference." },
        { status: 400 }
      );
    }

    let derivedPartnerId = body.partnerUserId ?? null;
    const room = getRoomStore().getRoom(body.roomId);
    if (room) {
      await registerAuthenticatedRoomMember(body.roomId, user.id).catch(() => undefined);
      const hostUid = room.participants.host?.userId ?? null;
      const guestUid = room.participants.guest?.userId ?? null;
      if (!derivedPartnerId) {
        if (hostUid && hostUid !== user.id) derivedPartnerId = hostUid;
        else if (guestUid && guestUid !== user.id) derivedPartnerId = guestUid;
      }
      if (derivedPartnerId) {
        await registerAuthenticatedRoomMember(body.roomId, derivedPartnerId).catch(
          () => undefined
        );
      }
    }

    const memory = await saveCoupleMemory({
      ownerUserId: user.id,
      partnerUserId: derivedPartnerId,
      roomId: body.roomId,
      coupleNames: body.coupleNames ?? "Together",
      locationLabel: body.locationLabel ?? "",
      caption: body.caption ?? "",
      customMessage: body.customMessage ?? "",
      templateId: body.templateId ?? "classic-bw",
      layout: body.layout === "landscape" ? "landscape" : "portrait",
      stripDataUrl: body.stripDataUrl,
      frameDataUrls: Array.isArray(body.frameDataUrls) ? body.frameDataUrls.slice(0, 4) : [],
    });

    return NextResponse.json({ memory }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save memory.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
