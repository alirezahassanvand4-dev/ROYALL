import { beforeEach, describe, expect, it, vi } from "vitest";
const auth = vi.hoisted(() => ({ signUp: vi.fn(), signInWithPassword: vi.fn(), resetPasswordForEmail: vi.fn(), updateUser: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
import { authenticateEmail, requestPasswordReset, completePasswordReset } from "./email-auth";
beforeEach(() => vi.resetAllMocks());
describe("Email authentication without Google", () => {
  it("signs in with email/password alone", async () => {
    auth.signInWithPassword.mockResolvedValue({ data: { session: { access_token: "test" } }, error: null });
    expect(await authenticateEmail("signin", " player@example.com ", "password")).toEqual({ signedIn: true });
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "player@example.com", password: "password" });
    expect(auth.signUp).not.toHaveBeenCalled();
  });
  it("does not sign in a registration awaiting confirmation", async () => {
    auth.signUp.mockResolvedValue({ data: { user: { id: "new-player" }, session: null }, error: null });
    expect(await authenticateEmail("signup", "player@example.com", "password")).toEqual({ signedIn: false });
    expect(auth.signUp).toHaveBeenCalledWith({ email: "player@example.com", password: "password", options: { emailRedirectTo: window.location.origin } });
  });
  it("rejects invalid credentials instead of entering the game", async () => {
    auth.signInWithPassword.mockResolvedValue({ data: { session: null }, error: new Error("Invalid login credentials") });
    await expect(authenticateEmail("signin", "player@example.com", "wrong")).rejects.toThrow("Invalid login credentials");
  });
  it("sends recovery to the actual public reset page", async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    await requestPasswordReset(" player@example.com ");
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("player@example.com", { redirectTo: `${window.location.origin}/reset-password` });
  });
  it("updates a recovery password without requiring a current password", async () => {
    auth.updateUser.mockResolvedValue({ error: null });
    await completePasswordReset("new-password");
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "new-password" });
  });
});