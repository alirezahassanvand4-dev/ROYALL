import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { mafiaVoiceRoomName, signLiveKitToken } from "./livekit-token";

const ID = "123e4567-e89b-12d3-a456-426614174000";

describe("livekit token", () => {
  it("prefixes mafia rooms and rejects non-uuid ids", () => {
    expect(mafiaVoiceRoomName(ID.toUpperCase())).toBe(`mafia-${ID}`);
    for (const bad of ["room-123", "", "../x", "mafia-1"]) expect(() => mafiaVoiceRoomName(bad)).toThrow();
  });
  it("signs a valid HS256 token bound to one room and identity", async () => {
    const room = mafiaVoiceRoomName(ID);
    const t = await signLiveKitToken({ apiKey: "K", apiSecret: "S", identity: "u1", name: "x", room, now: 1e12 });
    const [h, p, s] = t.split(".");
    expect(s).toBe(createHmac("sha256", "S").update(`${h}.${p}`).digest("base64url"));
    const c = JSON.parse(Buffer.from(p, "base64url").toString());
    expect(c.video.room).toBe(room);
    expect(c.iss).toBe("K");
    expect(c.sub).toBe("u1");
    expect(c.video.roomAdmin).toBeUndefined();
  });
});
