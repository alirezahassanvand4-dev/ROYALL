import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { mafiaVoiceChannelRoom, signLiveKitToken, type VoiceChannel } from "@/game/livekit-token";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export const Route = createFileRoute("/api/voice-token")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = process.env["SUPABASE_URL"];
        const anon = process.env["SUPABASE_PUBLISHABLE_KEY"];
        const apiKey = process.env["LIVEKIT_API_KEY"];
        const apiSecret = process.env["LIVEKIT_API_SECRET"];
        const livekitUrl = process.env["LIVEKIT_URL"];
        if (!url || !anon || !apiKey || !apiSecret || !livekitUrl)
          return json({ error: "سرویس صوتی روی سرور تنظیم نشده است" }, 503);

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

        // User-scoped client: Supabase verifies the token and the database decides what this player may do.
        const supabase = createClient<Database>(url, anon, {
          global: { headers: { Authorization: `Bearer ${jwt}` } },
          auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
        });
        const { data: claims, error: claimsError } = await supabase.auth.getClaims(jwt);
        const userId = claims?.claims?.sub;
        if (claimsError || !userId) return json({ error: "نشست نامعتبر است" }, 401);

        const { data: rows, error } = await supabase.rpc("mafia_voice_access", { p_room: roomId });
        if (error) return json({ error: "بررسی دسترسی صوتی ناموفق بود" }, 500);
        const access = rows?.[0];
        // No row: not a member, or no voice for this player right now (e.g. citizens at night).
        if (!access) return json({ error: "در این مرحله گفت‌وگوی صوتی برای شما فعال نیست" }, 403);

        let room: string;
        try {
          room = mafiaVoiceChannelRoom(roomId, access.channel as VoiceChannel);
        } catch {
          return json({ error: "شناسه اتاق نامعتبر است" }, 400);
        }
        const token = await signLiveKitToken({
          apiKey,
          apiSecret,
          identity: userId,
          name: access.name,
          room,
          ttlSeconds: 600,
          canPublish: access.can_publish,
          canSubscribe: access.can_subscribe,
        });
        return json({ token, url: livekitUrl, room, channel: access.channel, canPublish: access.can_publish });
      },
    },
  },
});
