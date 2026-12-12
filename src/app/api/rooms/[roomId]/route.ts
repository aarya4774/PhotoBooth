import { NextResponse } from "next/server";
import { getRealtimeServerUrl, isRunningOnVercel } from "@/lib/realtimeConfig";
import { isSupabaseAdminConfigured } from "@/lib/supabase/config";
import {
  getSupabaseRoomSnapshot,
  getSupabaseRoomSummary,
} from "@/lib/supabase/roomRepo";
import { getRoomStore } from "@/server/roomStore";

export async function GET(
  req: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await context.params;
  const url = new URL(req.url);
  const invite = url.searchParams.get("invite") ?? "";

  const realtimeUrl = getRealtimeServerUrl();
  if (realtimeUrl) {
    try {
      const upstream = await fetch(
        `${realtimeUrl}/api/rooms/${encodeURIComponent(
          roomId
        )}?invite=${encodeURIComponent(invite)}`,
        { cache: "no-store" }
      );
      const data = await upstream.json();
      return NextResponse.json(data, { status: upstream.status });
    } catch {
      return NextResponse.json(
        { error: "Unable to reach the realtime booth server." },
        { status: 502 }
      );
    }
  }

  if (isSupabaseAdminConfigured()) {
    const full = url.searchParams.get("full") === "1";
    const participantId = url.searchParams.get("participantId") ?? "";
    if (full) {
      const res = await getSupabaseRoomSnapshot(roomId, invite, participantId);
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: res.code });
      }
      return NextResponse.json({ snapshot: res.snapshot });
    }
    const res = await getSupabaseRoomSummary(roomId, invite);
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.code });
    }
    return NextResponse.json({ room: res.summary });
  }

  if (isRunningOnVercel()) {
    return NextResponse.json(
      {
        error:
          "Connect Supabase in Vercel Project Settings (or set NEXT_PUBLIC_REALTIME_URL) to enable live rooms.",
      },
      { status: 503 }
    );
  }

  const store = getRoomStore();
  const res = store.getPublicSummary(roomId, invite);
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.code });
  }
  return NextResponse.json({ room: res.summary });
}
