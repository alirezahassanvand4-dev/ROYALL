import { supabase } from "@/integrations/supabase/client";
import { parentSessionReady } from "./parent-session";

let pending: Promise<import("@supabase/supabase-js").User> | null = null;

/**
 * Resolves the player's identity without any login screen:
 * 1) session handed over by the ROYAL parent mini app, 2) an existing Supabase session,
 * 3) an automatic Supabase anonymous (guest) sign-in. The guest session is persisted by
 * Supabase, so the same identity and profile are reused on later visits.
 */
export function ensureGuestIdentity() {
  pending ??= (async () => {
    try {
      await parentSessionReady;
      const { data: current, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw new Error(sessionError.message);
      if (current.session?.user) return current.session.user;
      const { data, error } = await supabase.auth.signInAnonymously({
        options: { data: { display_name: "بازیکن" } },
      });
      if (error) throw new Error(error.message);
      if (!data.user || !data.session) throw new Error("ورود خودکار کامل نشد؛ دوباره تلاش کنید.");
      return data.user;
    } finally {
      pending = null;
    }
  })();
  return pending;
}

/** @deprecated kept for compatibility; use ensureGuestIdentity. */
export const signInAsGuest = ensureGuestIdentity;
