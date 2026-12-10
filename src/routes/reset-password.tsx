import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { completePasswordReset, emailAuthError } from "@/game/email-auth";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "بازیابی رمز عبور | مافیا رویال" },
    { name: "description", content: "تعیین رمز عبور جدید برای حساب مافیا رویال با پیوند امن بازیابی" },
    { property: "og:title", content: "بازیابی رمز عبور مافیا رویال" },
    { property: "og:description", content: "بازیابی امن دسترسی به حساب بازیکن مافیا رویال" },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ResetPassword,
});

function ResetPassword() {
  const qc = useQueryClient();
  const [valid, setValid] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const hashRecovery = new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";
    // The root subscriber preserves PASSWORD_RECOVERY after Auth consumes the URL hash.
    async function check() {
      const { data } = await supabase.auth.getUser();
      if (!active) return;
      setValid(Boolean(data.user && (hashRecovery || qc.getQueryData(["password-recovery"]))));
      setChecking(false);
    }
    void check();
    return () => { active = false; };
  }, [qc]);
  const recovery = qc.getQueryData<boolean>(["password-recovery"]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || (!valid && !recovery)) return;
    if (password !== confirm) { setError("رمزهای عبور یکسان نیستند."); return; }
    setBusy(true);
    setError("");
    try {
      await completePasswordReset(password);
      qc.removeQueries({ queryKey: ["password-recovery"] });
      setPassword(""); setConfirm(""); setDone(true);
    } catch (err) { setError(emailAuthError(err)); }
    finally { setBusy(false); }
  }
  return <main className="page-wrap flex min-h-screen flex-col justify-center gap-5 max-w-md">
    <h1 className="section-title"><KeyRound />بازیابی رمز عبور</h1>
    {done ? <p role="status">رمز عبور به‌روز شد.</p> : checking ? <p>در حال بررسی پیوند…</p> : valid || recovery ?
      <form className="grid gap-4" onSubmit={submit}>
        <label className="field">رمز عبور جدید<input type="password" dir="ltr" autoComplete="new-password" required minLength={8} value={password} disabled={busy} onChange={(e) => setPassword(e.target.value)} /></label>
        <label className="field">تکرار رمز عبور<input type="password" dir="ltr" autoComplete="new-password" required minLength={8} value={confirm} disabled={busy} onChange={(e) => setConfirm(e.target.value)} /></label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیره رمز عبور"}</Button>
      </form> : <p role="alert">پیوند بازیابی معتبر نیست یا منقضی شده است؛ از صفحه ورود پیوند جدید درخواست کنید.</p>}
    <Button asChild variant="outline"><Link to="/">بازگشت به لابی</Link></Button>
  </main>;
}