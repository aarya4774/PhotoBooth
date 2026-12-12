import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const clientSentAt = Number(url.searchParams.get("clientSentAt") ?? Date.now());
  return NextResponse.json(
    {
      clientSentAt: Number.isFinite(clientSentAt) ? clientSentAt : Date.now(),
      serverNow: Date.now(),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
