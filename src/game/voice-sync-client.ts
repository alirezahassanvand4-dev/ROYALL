import { supabase } from "@/integrations/supabase/client";

/** Asks the server to re-apply the database voice plan to live rooms (removes/limits anyone no longer allowed). */
export async function syncVoice(roomId: string): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const access = data.session?.access_token;
  if (!access) return;
  await fetch("/api/voice-sync", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${access}` },
    body: JSON.stringify({ roomId }),
  }).catch(() => {});
}
