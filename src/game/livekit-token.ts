// Server-side LiveKit access-token signing (HS256 via Web Crypto). Never import this from browser code:
// it needs the LiveKit API secret, which must exist only in server environment variables.
export const MAFIA_ROOM_PREFIX = "mafia-";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function mafiaVoiceRoomName(roomId: string): string {
  if (!UUID.test(roomId)) throw new Error("شناسه اتاق نامعتبر است");
  return `${MAFIA_ROOM_PREFIX}${roomId.toLowerCase()}`;
}

function b64url(input: ArrayBuffer | string): string {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : new Uint8Array(input);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export interface LiveKitTokenInput {
  apiKey: string;
  apiSecret: string;
  identity: string;
  name: string;
  room: string;
  ttlSeconds?: number;
  now?: number;
}

export async function signLiveKitToken(i: LiveKitTokenInput): Promise<string> {
  const now = Math.floor((i.now ?? Date.now()) / 1000);
  const header = { alg: "HS256", typ: "JWT" };
  const payload = {
    iss: i.apiKey,
    sub: i.identity,
    name: i.name,
    nbf: now - 10,
    exp: now + (i.ttlSeconds ?? 3600),
    video: {
      room: i.room,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: false,
    },
  };
  const data = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(i.apiSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return `${data}.${b64url(sig)}`;
}
