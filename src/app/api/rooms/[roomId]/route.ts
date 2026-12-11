import { NextResponse } from "next/server";
import { getRoomStore } from "@/server/roomStore";

export async function GET(
  req: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await context.params;
  const url = new URL(req.url);
  const invite = url.searchParams.get("invite");

  const store = getRoomStore();
  const res = store.getPublicSummary(roomId, invite);
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.code });
  }
  return NextResponse.json({ room: res.summary });
}
