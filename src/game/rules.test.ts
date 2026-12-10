import { describe, it, expect } from "vitest";
import { recommendRoles, voiceAllowed } from "./rules";
describe("Mafia room rules", () => {
  it("supports every capacity from 5 to 30", () => {
    for (let n = 5; n <= 30; n++) {
      const d = recommendRoles(n, "classic");
      expect(d).toHaveLength(n);
      expect(d.filter((x) => ["mafia", "godfather"].includes(x))).toHaveLength(Math.floor(n / 3));
    }
  });
  it("rejects capacities outside 5 to 30", () => {
    expect(() => recommendRoles(4, "classic")).toThrow();
    expect(() => recommendRoles(31, "classic")).toThrow();
  });
  it("adds advanced special roles at balanced thresholds", () => {
    expect(recommendRoles(8, "advanced")).toContain("sniper");
    expect(recommendRoles(10, "advanced")).toContain("mayor");
    expect(recommendRoles(5, "advanced")).not.toContain("sniper");
  });
  it("prevents dead, silenced and night voice participants", () => {
    expect(voiceAllowed("night", true, false)).toBe(false);
    expect(voiceAllowed("discussion", false, false)).toBe(false);
    expect(voiceAllowed("discussion", true, true)).toBe(false);
    expect(voiceAllowed("discussion", true, false)).toBe(true);
  });
});
