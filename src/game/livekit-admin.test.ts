import { afterEach, describe, expect, it, vi } from "vitest";
import { enforceVoicePlan } from "./livekit-admin";

const ROOM = "11111111-1111-4111-8111-111111111111";

function mockLiveKit(participants: Record<string, { identity: string; permission?: object }[]>) {
  const calls: { method: string; body: Record<string, unknown> }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: { body: string }) => {
      const method = String(url).split("/").pop() as string;
      const body = JSON.parse(init.body) as Record<string, unknown>;
      calls.push({ method, body });
      if (method === "ListParticipants") {
        const list = participants[String(body.room)];
        if (!list) return new Response("{}", { status: 404 });
        return new Response(JSON.stringify({ participants: list }), { status: 200 });
      }
      return new Response("{}", { status: 200 });
    }),
  );
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe("enforceVoicePlan", () => {
  const base = { livekitUrl: "wss://example.livekit.cloud", apiKey: "K", apiSecret: "S", roomId: ROOM };

  it("removes people who are not allowed in that room and fixes permissions of the rest", async () => {
    const calls = mockLiveKit({
      [`mafia-${ROOM}-day`]: [
        { identity: "speaker", permission: { canPublish: true, canSubscribe: true } },
        { identity: "listener-now-muted", permission: { canPublish: true, canSubscribe: true } },
        { identity: "mafia-member", permission: { canPublish: true, canSubscribe: true } },
        { identity: "stranger", permission: { canPublish: true, canSubscribe: true } },
      ],
    });
    const result = await enforceVoicePlan({
      ...base,
      plan: [
        { user_id: "speaker", channel: "day", can_publish: true, can_subscribe: true },
        { user_id: "listener-now-muted", channel: "day", can_publish: false, can_subscribe: true },
        { user_id: "mafia-member", channel: "mafia", can_publish: true, can_subscribe: true },
      ],
    });
    expect(result).toEqual({ removed: 2, updated: 1 });
    const removed = calls.filter((c) => c.method === "RemoveParticipant").map((c) => c.body.identity);
    expect(removed.sort()).toEqual(["mafia-member", "stranger"]);
    const update = calls.find((c) => c.method === "UpdateParticipant");
    expect(update?.body.identity).toBe("listener-now-muted");
    expect(update?.body.permission).toMatchObject({ canPublish: false, canSubscribe: true, canPublishData: false });
  });

  it("does nothing when a room does not exist yet or permissions already match", async () => {
    const calls = mockLiveKit({
      [`mafia-${ROOM}-mafia`]: [{ identity: "m", permission: { canPublish: true, canSubscribe: true } }],
    });
    const result = await enforceVoicePlan({
      ...base,
      plan: [{ user_id: "m", channel: "mafia", can_publish: true, can_subscribe: true }],
    });
    expect(result).toEqual({ removed: 0, updated: 0 });
    expect(calls.some((c) => c.method === "RemoveParticipant" || c.method === "UpdateParticipant")).toBe(false);
  });
});
