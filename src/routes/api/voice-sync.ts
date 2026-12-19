import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { enforceVoicePlan, type VoicePlanRow } from "@/game/livekit-admin";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const lastRun = new Map<string, number>(); // best-effort throttle per room (per server instance)

/**
 * Re-applies the database's voice plan to the live LiveKit rooms. Any member's client may trigger it,
 * but it only ever enforces what the database says, so it cannot be used to grant access.
 * Needs SUPABASE_SERVICE_ROLE_KEY as a SERVER-ONLY environment variable (never VITE_*).
 */
export const Route = createFileRoute("/api/voice-sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = process.env["SUPABASE_URL"];
        const anon = process.env["SUPABASE_PUBLISHABLE_KEY"];
        const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
        const apiKey = process.env["LIVEKIT_API_KEY"];
        const apiSecret = process.env["LIVEKIT_API_SECRET"];
        const livekitUrl = process.env["LIVEKIT_URL"];
        if (!url || !anon || !serviceKey || !apiKey || !apiSecret || !livekitUrl)
          return json({ error: "اجرای محدودیت صدا روی سرور تنظیم نشده است" }, 503);

        const auth = request.headers.get("authorization") ?? "";
        const jwt = auth.startsWith("Bearer ") ? auth.slice(7) : "";
        if (jwt.split(".").length !== 3) return json({ error: "ابتدا وارد شوید" }, 401);
        let roomId = "";
        try {
          const body = (await request.json()) as { roomId?: unknown };
          roomId = typeof body.roomId === "string" ? body.roomId : "";
        } catch {
          return json({ error: "درخواست نامعتبر است" }, 400);
        }
        if (!UUID.test(roomId)) return json({ error: "شناسه اتاق نامعتبر است" }, 400);

        const userClient = createClient<Database>(url, anon, {
          global: { headers: { Authorization: `Bearer ${jwt}` } },
          auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
        });
        const { data: claims, error: claimsError } = await userClient.auth.getClaims(jwt);
        const userId = claims?.claims?.sub;
        if (claimsError || !userId) return json({ error: "نشست نامعتبر است" }, 401);
        const { data: member } = await userClient
          .from("mafia_players")
          .select("user_id")
          .eq("room_id", roomId)
          .eq("user_id", userId)
          .eq("removed", false)
          .maybeSingle();
        if (!member) return json({ error: "عضو این اتاق نیستید" }, 403);

        const now = Date.now();
        if (now - (lastRun.get(roomId) ?? 0) < 1500) return json({ skipped: true });
        lastRun.set(roomId, now);
        if (lastRun.size > 500) for (const [k, t] of lastRun) if (now - t > 60000) lastRun.delete(k);

        const admin = createClient<Database>(url, serviceKey, {
          auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
        });
        const { data: plan, error } = await admin.rpc("mafia_voice_plan", { p_room: roomId });
        if (error) return json({ error: "خواندن طرح صدا ناموفق بود" }, 500);
        const result = await enforceVoicePlan({
          livekitUrl,
          apiKey,
          apiSecret,
          roomId,
          plan: (plan ?? []) as VoicePlanRow[],
        });
        return json(result);
      },
    },
  },
});
