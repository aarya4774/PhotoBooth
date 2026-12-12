import { NextResponse } from "next/server";
import { isSupabaseAdminConfigured } from "@/lib/supabase/config";
import { saveSupabaseShotFrame } from "@/lib/supabase/roomRepo";
import type { FilterId } from "@/lib/types";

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
      shotIndex?: number;
      dataUrl?: string;
      filterId?: FilterId;
    };

    const result = await saveSupabaseShotFrame({
      roomId,
      inviteToken: body.inviteToken ?? "",
      participantId: body.participantId ?? "",
      shotIndex: typeof body.shotIndex === "number" ? body.shotIndex : -1,
      dataUrl: body.dataUrl ?? "",
      filterId: body.filterId,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.code });
    }

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to store shot.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
