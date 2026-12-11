import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { registerAuthenticatedRoomMember } from "@/lib/memories/service";
import { getRoomStore } from "@/server/roomStore";

export async function POST(
  req: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const { user } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const { roomId } = await context.params;
    const body = (await req.json()) as { inviteToken?: string };
    const store = getRoomStore();
    const check = store.validateInvite(roomId, body.inviteToken);
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: check.code });
    }

    await registerAuthenticatedRoomMember(roomId, user.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to link room account.";
    return NextResponse.json({ error: message }, { status: 403 });
  }
}
