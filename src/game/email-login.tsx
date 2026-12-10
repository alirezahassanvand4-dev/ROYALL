import { useState, type FormEvent } from "react";
import { Mail, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authenticateEmail, emailAuthError, requestPasswordReset } from "./email-auth";

export function EmailLogin({ onSignedIn }: { onSignedIn: () => Promise<void> }) {
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  function switchMode(next: typeof mode) {
    setMode(next);
    setPassword("");
    setNotice("");
    setError("");
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "forgot") {
        await requestPasswordReset(email);
        setNotice("اگر حسابی با این ایمیل وجود داشته باشد، پیوند بازیابی ارسال می‌شود.");
      } else {
        const result = await authenticateEmail(mode, email, password);
        setPassword("");
        if (result.signedIn) await onSignedIn();
        else setNotice("ایمیل تأیید ارسال شد؛ برای تکمیل ثبت‌نام، پیوند داخل ایمیل را باز کنید.");
      }
    } catch (err) {
      setError(emailAuthError(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="grid gap-3">
      <div className="flex gap-2" role="group" aria-label="حساب ایمیلی">
        <Button type="button" className="flex-1" variant={mode === "signin" ? "secondary" : "ghost"} disabled={busy} onClick={() => switchMode("signin")}>ورود</Button>
        <Button type="button" className="flex-1" variant={mode === "signup" ? "secondary" : "ghost"} disabled={busy} onClick={() => switchMode("signup")}>ثبت‌نام</Button>
      </div>
      <label className="field">ایمیل
        <input type="email" dir="ltr" autoComplete="email" required maxLength={254} value={email} disabled={busy} onChange={(e) => setEmail(e.target.value)} />
      </label>
      {mode !== "forgot" && <label className="field">رمز عبور
        <input type="password" dir="ltr" autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={mode === "signup" ? 8 : 1} value={password} disabled={busy} onChange={(e) => setPassword(e.target.value)} />
      </label>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
      <Button type="submit" disabled={busy} className="h-11">
        {mode === "forgot" ? <KeyRound /> : <Mail />}
        {busy ? "در حال انجام…" : mode === "signup" ? "ثبت‌نام با ایمیل" : mode === "forgot" ? "ارسال پیوند بازیابی" : "ورود با ایمیل"}
      </Button>
      {mode === "signin" && <Button type="button" variant="ghost" disabled={busy} onClick={() => switchMode("forgot")}>رمز عبور را فراموش کرده‌ام</Button>}
    </form>
  );
}