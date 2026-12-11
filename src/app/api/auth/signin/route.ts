import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { VAULT_COOKIE_NAME, vaultSignIn } from "@/lib/vault/localVault";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
    };

    const email = (body.email ?? "").trim();
    const password = body.password ?? "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error || !data.user) {
        return NextResponse.json(
          { error: error?.message || "Invalid email or password." },
          { status: 401 }
        );
      }

      const meta = (data.user.user_metadata ?? {}) as {
        display_name?: string;
        city?: string;
      };

      return NextResponse.json({
        user: {
          id: data.user.id,
          email: data.user.email ?? email,
          displayName:
            meta.display_name || data.user.email?.split("@")[0] || "Couple Member",
          city: meta.city || "",
        },
      });
    }

    const { user, token } = await vaultSignIn({ email, password });
    const response = NextResponse.json({ user });
    response.cookies.set(VAULT_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid credentials.";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}
