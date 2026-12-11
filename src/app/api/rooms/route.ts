import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { registerAuthenticatedRoomMember } from "@/lib/memories/service";
import { getRoomStore } from "@/server/roomStore";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      surpriseMode?: boolean;
      teaserNote?: string;
      passcode?: string;
      ttlHours?: number;
    };

    const store = getRoomStore();
    const { room, inviteToken } = store.createRoom({
      surpriseMode: Boolean(body.surpriseMode),
      teaserNote: body.teaserNote,
      passcode: body.passcode,
      ttlHours: body.ttlHours,
    });

    const { user } = await getAuthenticatedUser();
    if (user) {
      await registerAuthenticatedRoomMember(room.roomId, user.id).catch(() => undefined);
    }

    const origin =
      req.headers.get("origin") ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3000";

    const boothUrl = `${origin}/booth/${room.roomId}?invite=${encodeURIComponent(inviteToken)}`;
    const surpriseUrl = `${origin}/invite/${room.roomId}?invite=${encodeURIComponent(inviteToken)}`;

    return NextResponse.json(
      {
        roomId: room.roomId,
        inviteToken,
        surpriseMode: room.surpriseMode,
        expiresAt: room.expiresAt,
        boothPath: `/booth/${room.roomId}?invite=${encodeURIComponent(inviteToken)}`,
        surprisePath: `/invite/${room.roomId}?invite=${encodeURIComponent(inviteToken)}`,
        shareUrl: room.surpriseMode ? surpriseUrl : boothUrl,
        boothUrl,
        surpriseUrl,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create room.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
