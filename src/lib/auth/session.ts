import { cookies } from "next/headers";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  VAULT_COOKIE_NAME,
  vaultGetUserById,
  verifyVaultToken,
} from "@/lib/vault/localVault";
import type { AuthUser } from "@/lib/types";

export async function getAuthenticatedUser(): Promise<{
  user: AuthUser | null;
  provider: "supabase" | "local-vault";
}> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return { user: null, provider: "supabase" };
      }
      const metadata = (user.user_metadata ?? {}) as {
        display_name?: string;
        city?: string;
      };
      return {
        user: {
          id: user.id,
          email: user.email ?? "",
          displayName: metadata.display_name || user.email?.split("@")[0] || "Couple Member",
          city: metadata.city || "",
        },
        provider: "supabase",
      };
    } catch {
      return { user: null, provider: "supabase" };
    }
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(VAULT_COOKIE_NAME)?.value;
  const userId = await verifyVaultToken(token);
  if (!userId) {
    return { user: null, provider: "local-vault" };
  }
  const user = await vaultGetUserById(userId);
  return { user, provider: "local-vault" };
}
