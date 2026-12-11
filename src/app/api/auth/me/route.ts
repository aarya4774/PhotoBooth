import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";

export async function GET() {
  const { user, provider } = await getAuthenticatedUser();
  return NextResponse.json({ user, provider });
}
