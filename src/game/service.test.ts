import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: mocks }));
import { joinByCode, command } from "./service";
beforeEach(() => vi.resetAllMocks());
describe("Secure room entry", () => {
  it("joins by exact invitation through server RPC without reading room records", async () => {
    mocks.rpc.mockResolvedValue({ data: "authorized-room", error: null });
    expect(await joinByCode(" ab12cd ", "بازیکن")).toBe("authorized-room");
    expect(mocks.rpc).toHaveBeenCalledWith("mafia_join_by_code", {
      p_code: "AB12CD",
      p_name: "بازیکن",
    });
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("does not treat denied server access as successful joining", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "عضو این اتاق نیستید" } });
    await expect(
      command("advance", "private-room", { phase: "night", round: "1" }),
    ).rejects.toThrow("عضو این اتاق نیستید");
  });
});
