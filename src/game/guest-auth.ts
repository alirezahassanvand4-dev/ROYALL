import { supabase } from "@/integrations/supabase/client";
import { parentSessionReady } from "./parent-session";

/** Creates a persistent Supabase anonymous session for a first-time player. */
export async function signInAsGuest() {
  // Reuse the Voicecall session when both apps are deployed on the same origin
  // and configured for the same Supabase Auth project.
  await parentSessionReady;
  const { data: current, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw new Error(sessionError.message);
  if (current.session?.user) return current.session.user;

  const { data, error } = await supabase.auth.signInAnonymously({
    options: { data: { display_name: "بازیکن مهمان" } },
  });
  if (error) throw new Error(error.message);
  if (!data.user || !data.session) throw new Error("ورود مهمان کامل نشد؛ دوباره تلاش کنید.");
  return data.user;
}
