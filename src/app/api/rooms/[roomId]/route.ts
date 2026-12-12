import { NextResponse } from "next/server";
import { getRealtimeServerUrl, isRunningOnVercel } from "@/lib/realtimeConfig";
import { isSupabaseAdminConfigured } from "@/lib/supabase/config";
import {
  getSupabaseRoomSnapshot,
  getSupabaseRoomSummary,
} from "@/lib/supabase/roomRepo";
import { getRoomStore } from "@/server/roomStore";

export const dynamic = "force-dynamic";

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
      const sinceRevRaw = url.searchParams.get("sinceRev");
      const sinceRev = sinceRevRaw ? Number(sinceRevRaw) : undefined;
      const res = await getSupabaseRoomSnapshot(roomId, invite, participantId, sinceRev);
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: res.code });
      }
      return NextResponse.json(res, {
        headers: { "Cache-Control": "no-store, max-age=0" },
      });
    }
    const res = await getSupabaseRoomSummary(roomId, invite);
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.code });
    }
    return NextResponse.json(
      { room: res.summary },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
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
