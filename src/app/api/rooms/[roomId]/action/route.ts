import { NextResponse } from "next/server";
import { isSupabaseAdminConfigured } from "@/lib/supabase/config";
import { applySupabaseRoomAction } from "@/lib/supabase/roomRepo";

export async function POST(
  req: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Supabase backend is not configured." },
      { status: 503 }
    );
  }

  try {
    const { roomId } = await context.params;
    const body = (await req.json()) as {
      inviteToken?: string;
      participantId?: string;
      action?: string;
      payload?: Record<string, unknown>;
    };

    const result = await applySupabaseRoomAction({
      roomId,
      inviteToken: body.inviteToken ?? "",
      participantId: body.participantId ?? "",
      action: body.action ?? "",
      payload: body.payload,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.code });
    }

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Action failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
