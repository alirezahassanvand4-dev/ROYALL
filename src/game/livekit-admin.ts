// Server-only: applies the database's voice plan to the live LiveKit rooms of one match.
// Anyone not allowed in a room is removed; permissions of everyone else are corrected on the spot,
// so changes such as night falling, a mute, a death or a new speaking turn take effect immediately.
import { mafiaVoiceChannelRoom, signLiveKitAdminToken, type VoiceChannel } from "./livekit-token";

export interface VoicePlanRow {
  user_id: string;
  channel: string;
  can_publish: boolean;
  can_subscribe: boolean;
}

interface LiveKitParticipant {
  identity: string;
  permission?: { canPublish?: boolean; canSubscribe?: boolean; can_publish?: boolean; can_subscribe?: boolean };
}

function httpBase(url: string): string {
  return url.replace(/^wss:/, "https:").replace(/^ws:/, "http:").replace(/\/+$/, "");
}

async function twirp<T>(base: string, token: string, method: string, body: unknown): Promise<T> {
  const res = await fetch(`${base}/twirp/livekit.RoomService/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`LiveKit ${method} failed (${res.status})`);
  return (await res.json()) as T;
}

export async function enforceVoicePlan(opts: {
  livekitUrl: string;
  apiKey: string;
  apiSecret: string;
  roomId: string;
  plan: VoicePlanRow[];
}): Promise<{ removed: number; updated: number }> {
  const base = httpBase(opts.livekitUrl);
  const byUser = new Map(opts.plan.map((p) => [p.user_id, p]));
  let removed = 0;
  let updated = 0;
  for (const channel of ["day", "mafia"] as VoiceChannel[]) {
    const room = mafiaVoiceChannelRoom(opts.roomId, channel);
    const token = await signLiveKitAdminToken(opts.apiKey, opts.apiSecret, room);
    let participants: LiveKitParticipant[] = [];
    try {
      participants = (await twirp<{ participants?: LiveKitParticipant[] }>(base, token, "ListParticipants", { room })).participants ?? [];
    } catch {
      continue; // the room does not exist yet (nobody has connected)
    }
    for (const part of participants) {
      const want = byUser.get(part.identity);
      try {
        if (!want || want.channel !== channel) {
          await twirp(base, token, "RemoveParticipant", { room, identity: part.identity });
          removed++;
          continue;
        }
        const perm = part.permission ?? {};
        const pub = Boolean(perm.canPublish ?? perm.can_publish);
        const sub = Boolean(perm.canSubscribe ?? perm.can_subscribe);
        if (pub !== want.can_publish || sub !== want.can_subscribe) {
          await twirp(base, token, "UpdateParticipant", {
            room,
            identity: part.identity,
            permission: { canPublish: want.can_publish, canSubscribe: want.can_subscribe, canPublishData: false },
          });
          updated++;
        }
      } catch {
        /* keep enforcing the others; the next sync retries this one */
      }
    }
  }
  return { removed, updated };
}
