import { NextResponse } from "next/server";
import { getRealtimeServerUrl, isRunningOnVercel } from "@/lib/realtimeConfig";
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

  if (isRunningOnVercel()) {
    return NextResponse.json(
      {
        error:
          "Realtime Socket.IO backend is not configured. Set NEXT_PUBLIC_REALTIME_URL in Vercel Environment Variables.",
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
