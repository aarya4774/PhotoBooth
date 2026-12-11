import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { vaultReadAsset } from "@/lib/vault/localVault";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (isSupabaseConfigured()) {
    return NextResponse.json({ error: "Assets served via signed URLs." }, { status: 404 });
  }

  const { user } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const url = new URL(req.url);
    const file = url.searchParams.get("file") ?? "";
    const asset = await vaultReadAsset(user.id, id, file);
    if (!asset) {
      return NextResponse.json({ error: "Asset not found." }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(asset.buffer), {
      status: 200,
      headers: {
        "Content-Type": asset.contentType,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: "Failed to read asset." }, { status: 500 });
  }
}
