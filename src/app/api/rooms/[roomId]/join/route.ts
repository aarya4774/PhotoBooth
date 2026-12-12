import { NextResponse } from "next/server";
import { isSupabaseAdminConfigured } from "@/lib/supabase/config";
import { joinSupabaseRoom } from "@/lib/supabase/roomRepo";
import type { ParticipantRole } from "@/lib/types";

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
      passcode?: string;
      participantId?: string;
      displayName?: string;
      city?: string;
      preferredRole?: ParticipantRole;
      userId?: string | null;
    };

    const result = await joinSupabaseRoom({
      roomId,
      inviteToken: body.inviteToken ?? "",
      passcode: body.passcode,
      participantId: body.participantId,
      displayName: body.displayName ?? "",
      city: body.city ?? "",
      preferredRole: body.preferredRole,
      userId: body.userId ?? null,
    });

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error },
        { status: result.code }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to join booth.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
