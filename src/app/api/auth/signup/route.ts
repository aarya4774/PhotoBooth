import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { VAULT_COOKIE_NAME, vaultSignUp } from "@/lib/vault/localVault";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
      displayName?: string;
      city?: string;
    };

    const email = (body.email ?? "").trim();
    const password = body.password ?? "";
    const displayName = (body.displayName ?? "").trim();
    const city = (body.city ?? "").trim();

    if (!email || !password || !displayName) {
      return NextResponse.json(
        { error: "Name, email, and password are required." },
        { status: 400 }
      );
    }

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: displayName,
            city,
          },
        },
      });
      if (error || !data.user) {
        return NextResponse.json(
          { error: error?.message || "Unable to create account." },
          { status: 400 }
        );
      }

      if (data.session) {
        await supabase.from("profiles").upsert({
          id: data.user.id,
          email: data.user.email,
          display_name: displayName,
          city,
        });
      }

      return NextResponse.json({
        user: {
          id: data.user.id,
          email: data.user.email ?? email,
          displayName,
          city,
        },
        needsEmailConfirmation: !data.session,
      });
    }

    const { user, token } = await vaultSignUp({
      email,
      password,
      displayName,
      city,
    });

    const response = NextResponse.json({ user, needsEmailConfirmation: false });
    response.cookies.set(VAULT_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to sign up.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
