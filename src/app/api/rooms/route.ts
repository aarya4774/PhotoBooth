import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { registerAuthenticatedRoomMember } from "@/lib/memories/service";
import { getRealtimeServerUrl, isRunningOnVercel } from "@/lib/realtimeConfig";
import { isSupabaseAdminConfigured } from "@/lib/supabase/config";
import { createSupabaseRoom } from "@/lib/supabase/roomRepo";
import { getRoomStore } from "@/server/roomStore";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      surpriseMode?: boolean;
      teaserNote?: string;
      passcode?: string;
      ttlHours?: number;
    };

    const origin =
      req.headers.get("origin") ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3000";

    const realtimeUrl = getRealtimeServerUrl();
    if (realtimeUrl) {
      const upstream = await fetch(`${realtimeUrl}/api/rooms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, appOrigin: origin }),
        cache: "no-store",
      });
      const data = await upstream.json();
      if (upstream.ok && data.roomId) {
        const { user } = await getAuthenticatedUser();
        if (user) {
          await registerAuthenticatedRoomMember(data.roomId, user.id).catch(
            () => undefined
          );
        }
      }
      return NextResponse.json(data, { status: upstream.status });
    }

    // Vercel-native mode backed by Supabase PostgreSQL + Supabase Realtime
    if (isSupabaseAdminConfigured()) {
      const { user } = await getAuthenticatedUser();
      const created = await createSupabaseRoom({
        surpriseMode: Boolean(body.surpriseMode),
        teaserNote: body.teaserNote,
        passcode: body.passcode,
        ttlHours: body.ttlHours,
        hostUserId: user?.id ?? null,
      });

      if (user) {
        await registerAuthenticatedRoomMember(created.roomId, user.id).catch(
          () => undefined
        );
      }

      const boothPath = `/booth/${created.roomId}?invite=${encodeURIComponent(
        created.inviteToken
      )}`;
      const surprisePath = `/invite/${created.roomId}?invite=${encodeURIComponent(
        created.inviteToken
      )}`;
      const boothUrl = `${origin}${boothPath}`;
      const surpriseUrl = `${origin}${surprisePath}`;

      return NextResponse.json(
        {
          ...created,
          boothPath,
          surprisePath,
          shareUrl: created.surpriseMode ? surpriseUrl : boothUrl,
          boothUrl,
          surpriseUrl,
        },
        { status: 201 }
      );
    }

    if (isRunningOnVercel()) {
      return NextResponse.json(
        {
          error:
            "Connect Supabase in Vercel Project Settings (or set NEXT_PUBLIC_REALTIME_URL) to create private booths in production.",
        },
        { status: 503 }
      );
    }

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

    const boothUrl = `${origin}/booth/${room.roomId}?invite=${encodeURIComponent(
      inviteToken
    )}`;
    const surpriseUrl = `${origin}/invite/${room.roomId}?invite=${encodeURIComponent(
      inviteToken
    )}`;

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
