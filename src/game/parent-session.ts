// When Mafia runs inside the Voicecall mini app (different origin), the parent sends its
// Supabase session so both apps share one identity and the profile survives restarts.
import { supabase } from "@/integrations/supabase/client";

const ALLOWED_PARENTS = ["https://alirezahassanvand4-dev.github.io"];

const framed = typeof window !== "undefined" && window.parent !== window;
let resolveReady: () => void = () => {};
export const parentSessionReady: Promise<void> = framed
  ? new Promise<void>((res) => {
      resolveReady = res;
      setTimeout(res, 4000); // never block the game if the parent does not answer
    })
  : Promise.resolve();

if (framed) {
  window.addEventListener("message", async (e: MessageEvent) => {
    if (!ALLOWED_PARENTS.includes(e.origin)) return;
    const d = e.data as { type?: string; access_token?: string; refresh_token?: string } | null;
    if (d?.type !== "vc-session" || !d.access_token || !d.refresh_token) return;
    try {
      const { data } = await supabase.auth.getSession();
      if (data.session?.access_token !== d.access_token) {
        await supabase.auth.setSession({ access_token: d.access_token, refresh_token: d.refresh_token });
      }
    } catch {
      /* fall back to a normal guest session */
    }
    resolveReady();
  });
  for (const origin of ALLOWED_PARENTS) window.parent.postMessage({ type: "mafia-ready" }, origin);
}
