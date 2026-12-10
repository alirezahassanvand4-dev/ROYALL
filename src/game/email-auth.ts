import { supabase } from "@/integrations/supabase/client";

export async function authenticateEmail(mode: "signin" | "signup", email: string, password: string) {
  const credentials = { email: email.trim(), password };
  const result = mode === "signup"
    ? await supabase.auth.signUp({
        ...credentials,
        options: { emailRedirectTo: window.location.origin },
      })
    : await supabase.auth.signInWithPassword(credentials);
  if (result.error) throw result.error;
  // A newly created user is not authenticated until email confirmation.
  return { signedIn: result.data.session !== null };
}

export async function requestPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (error) throw error;
}

export async function completePasswordReset(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

export function emailAuthError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (/invalid login credentials/i.test(message)) return "ایمیل یا رمز عبور نادرست است.";
  if (/email not confirmed/i.test(message)) return "ابتدا ایمیل خود را تأیید کنید.";
  if (/rate|too many|after .* seconds/i.test(message)) return "تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.";
  if (/password/i.test(message)) return "رمز عبور پذیرفته نشد؛ رمز قوی‌تری انتخاب کنید.";
  return "درخواست انجام نشد؛ دوباره تلاش کنید.";
}