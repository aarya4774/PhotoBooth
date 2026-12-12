import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { registerAuthenticatedRoomMember } from "@/lib/memories/service";
import { getRealtimeServerUrl } from "@/lib/realtimeConfig";
import { isSupabaseAdminConfigured } from "@/lib/supabase/config";
import { validateSupabaseInvite } from "@/lib/supabase/roomRepo";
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

    const realtimeUrl = getRealtimeServerUrl();
    if (realtimeUrl) {
      const upstream = await fetch(
        `${realtimeUrl}/api/rooms/${encodeURIComponent(roomId)}/validate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ inviteToken: body.inviteToken ?? "" }),
          cache: "no-store",
        }
      );
      if (!upstream.ok) {
        const errBody = await upstream.json().catch(() => ({}));
        return NextResponse.json(
          { error: errBody.error || "Invalid room invitation." },
          { status: upstream.status }
        );
      }
    } else if (isSupabaseAdminConfigured()) {
      const check = await validateSupabaseInvite(roomId, body.inviteToken);
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: check.code });
      }
    } else {
      const store = getRoomStore();
      const check = store.validateInvite(roomId, body.inviteToken);
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: check.code });
      }
    }

    await registerAuthenticatedRoomMember(roomId, user.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to link room account.";
    return NextResponse.json({ error: message }, { status: 403 });
  }
}
