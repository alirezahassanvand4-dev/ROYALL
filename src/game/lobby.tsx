import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Crown,
  Users,
  Plus,
  ArrowLeft,
  Search,
  Shield,
  Clock,
  DoorOpen,
  Radio,
  ChevronLeft,
  LogOut,
  Settings2,
  Gamepad2,
  BookOpen,
  Trophy,
  CircleHelp,
  LockKeyhole,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { toast } from "sonner";
import cover from "@/assets/mafia-cover.asset.json";
import { portraits } from "./portraits";
import { command, listRooms, joinByCode, type Role } from "./service";
import { modes, factions, recommendRoles, phases } from "./rules";
import { EmailLogin } from "./email-login";
import { signInAsGuest } from "./guest-auth";
import { parentSessionReady } from "./parent-session";
function normalizeRoomCode(v: string): string {
  return v
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .toUpperCase()
    .replace(/\s+/g, "");
}
function digitsToNumber(v: string): number {
  const t = v
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/\D/g, "");
  return t ? Number(t) : 0;
}
function NumField({ value, onValue, label }: { value: number; onValue: (n: number) => void; label?: string }) {
  const [text, setText] = useState(String(value));
  return (
    <input
      aria-label={label}
      type="text"
      inputMode="numeric"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onValue(digitsToNumber(e.target.value));
      }}
    />
  );
}
export function useIdentity() {
  return useQuery({
    queryKey: ["identity"],
    queryFn: async () => {
      await parentSessionReady;
      const { data, error } = await supabase.auth.getUser();
      if (error) return null;
      return data.user;
    },
    staleTime: 30000,
  });
}
export function GameHeader({
  active = "lobby",
  onProfile,
}: {
  active?: string;
  onProfile?: () => void;
}) {
  const { data: user } = useIdentity();
  return (
    <header className="topbar">
      <Link to="/" className="brand">
        <Gamepad2 className="brand-mark" />
        <span>
          GAME <span className="text-primary">NET</span>
        </span>
      </Link>
      <nav className="flex gap-6">
        <Button
          asChild
          variant="ghost"
          className={`nav-link ${active === "lobby" ? "active" : ""}`}
        >
          <Link to="/">لابی بازی</Link>
        </Button>
        <Button
          asChild
          variant="ghost"
          className={`nav-link ${active === "roles" ? "active" : ""}`}
        >
          <Link to="/roles">نقش‌ها</Link>
        </Button>
        <Button
          asChild
          variant="ghost"
          className={`nav-link ${active === "rules" ? "active" : ""}`}
        >
          <Link to="/rules">قوانین بازی</Link>
        </Button>
      </nav>
      <div className="flex-1" />
      <span className="hidden md:flex gap-2 items-center text-xs text-muted-foreground">
        <span className="size-1.5 rounded-full bg-success" />
        مافیا رویال
      </span>
      <Button variant="outline" onClick={onProfile}>
        {user ? (
          <>
            <Users />
            حساب من
          </>
        ) : (
          <>
            <DoorOpen />
            ورود / ثبت‌نام
          </>
        )}
      </Button>
    </header>
  );
}
export function SignIn({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { data: user } = useIdentity();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState(0);
  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    if (profile) {
      setName(profile.display_name);
      setAvatar(profile.avatar_index);
    }
  }, [profile]);
  async function sign(provider: "google" | "lovable") {
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    if (result.error) toast.error(result.error.message);
    else if (!result.redirected) {
      await qc.invalidateQueries();
      onOpenChange(false);
    }
  }
  async function save() {
    if (!user) return;
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: name, avatar_index: avatar })
      .eq("id", user.id);
    if (error) toast.error(error.message);
    else {
      qc.invalidateQueries({ queryKey: ["profile"] });
      toast.success("پروفایل ذخیره شد");
      onOpenChange(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="dialog-body">
        <DialogTitle>{user ? "حساب بازیکن" : "به مافیا رویال خوش آمدید"}</DialogTitle>
        <DialogDescription>
          {user ? "نام و تصویر بازیکن" : "برای پیوستن به اتاق یا ساخت بازی وارد شوید."}
        </DialogDescription>
        {user ? (
          <>
            <label className="field">
              نام نمایشی
              <input value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
            </label>
            <div className="flex gap-2 flex-wrap">
              {portraits.slice(0, 7).map((p, i) => (
                <Button
                  key={p}
                  variant={i === avatar ? "default" : "ghost"}
                  className="h-auto p-1"
                  onClick={() => setAvatar(i)}
                  aria-label={`تصویر ${i + 1}`}
                >
                  <img src={p} alt="" className="role-avatar" />
                </Button>
              ))}
            </div>
            <div className="flex gap-8 text-sm">
              <span>بازی‌ها: {profile?.games_played ?? 0}</span>
              <span>پیروزی‌ها: {profile?.wins ?? 0}</span>
            </div>
            <Button onClick={save}>ذخیره پروفایل</Button>
            <Button
              variant="ghost"
              onClick={async () => {
                await qc.cancelQueries();
                qc.clear();
                const { error } = await supabase.auth.signOut();
                if (error) { toast.error("خروج انجام نشد؛ دوباره تلاش کنید."); return; }
                onOpenChange(false);
                await navigate({ to: "/", replace: true });
              }}
            >
              <LogOut />
              خروج از حساب
            </Button>
          </>
        ) : (
          <>
            <Button
              className="h-11"
              onClick={async () => {
                try {
                  await signInAsGuest();
                  await qc.invalidateQueries();
                  onOpenChange(false);
                  toast.success("به‌عنوان مهمان وارد بازی شدید");
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "ورود مهمان انجام نشد");
                }
              }}
            >
              <Users />
              ورود سریع به‌عنوان مهمان
            </Button>
            <div className="text-center text-xs text-muted-foreground">بدون نیاز به ایمیل یا رمز عبور</div>
            <div className="border-t border-border" />
            <EmailLogin onSignedIn={async () => {
              await qc.invalidateQueries();
              onOpenChange(false);
            }} />
            <div className="border-t border-border" />
            <Button variant="outline" className="google-button h-11" onClick={() => sign("google")}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
              ادامه با Google
            </Button>
            <Button variant="outline" className="h-11" onClick={() => sign("lovable")}>
              <LovableMark />
              ادامه با Lovable
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
export function RoomForm({
  open,
  onOpenChange,
  roomId,
  initial,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  roomId?: string;
  initial?: {
    title: string;
    capacity: number;
    mode: string;
    discussion_seconds: number;
    voting_seconds: number;
    selected_roles: string[];
  };
  onSaved?: (id: string) => void;
}) {
  const { data: user } = useIdentity();
  const [title, setTitle] = useState(initial?.title ?? "شب‌های مافیا");
  const [capacity, setCapacity] = useState(initial?.capacity ?? 10);
  const [mode, setMode] = useState(initial?.mode ?? "classic");
  const [discussion, setDiscussion] = useState(initial?.discussion_seconds ?? 120);
  const [voting, setVoting] = useState(initial?.voting_seconds ?? 45);
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState(initial?.selected_roles ?? []);
  const qc = useQueryClient();
  const { data: roles = [] } = useQuery({
    queryKey: ["roles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mafia_roles")
        .select("*")
        .order("portrait_index")
        .limit(30);
      if (error) throw error;
      return data;
    },
    staleTime: Infinity,
  });
  const deck = custom.length ? custom : recommendRoles(Math.min(30, Math.max(5, capacity)), mode);
  async function submit() {
    if (!user) return;
    setBusy(true);
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user.id)
        .single();
      const id = await command(roomId ? "settings" : "create", roomId ?? null, {
        title,
        capacity,
        mode,
        discussion,
        voting,
        roles: custom,
        name: profile?.display_name ?? "بازیکن",
      });
      if (id) {
        onSaved?.(id);
        onOpenChange(false);
        qc.invalidateQueries();
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا در ساخت اتاق");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="dialog-body">
        <DialogTitle>{roomId ? "تنظیمات اتاق" : "ساخت اتاق جدید"}</DialogTitle>
        <DialogDescription>
          ترکیب نقش‌ها پیش از شروع، با تعداد بازیکنان بررسی می‌شود.
        </DialogDescription>
        <label className="field">
          نام اتاق
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} />
        </label>
        <div className="fields-grid">
          <label className="field">
            ظرفیت بازیکنان
            <NumField label="ظرفیت بازیکنان" value={capacity} onValue={setCapacity} />
          </label>
          <label className="field">
            حالت بازی
            <select
              value={mode}
              onChange={(e) => {
                setMode(e.target.value);
                setCustom([]);
              }}
            >
              {Object.entries(modes).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            گفت‌وگو (ثانیه)
            <NumField label="گفت‌وگو" value={discussion} onValue={setDiscussion} />
          </label>
          <label className="field">
            رأی‌گیری (ثانیه)
            <NumField label="رأی‌گیری" value={voting} onValue={setVoting} />
          </label>
        </div>
        <div className="text-xs text-muted-foreground">پیش‌نمایش نقش‌ها ({deck.length})</div>
        <div className="flex gap-2 flex-wrap">
          {Object.entries(
            deck.reduce<Record<string, number>>((a, k) => ({ ...a, [k]: (a[k] ?? 0) + 1 }), {}),
          ).map(([k, n]) => (
            <span key={k} className="pill pill-gold">
              {roles.find((r) => r.id === k)?.name ?? k} × {n}
            </span>
          ))}
        </div>
        {mode === "custom" && (
          <>
            <select
              aria-label="افزودن نقش"
              value=""
              onChange={(e) => setCustom([...deck, e.target.value])}
            >
              <option value="">افزودن نقش</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <div className="flex flex-wrap gap-1">
              {deck.map((k, i) => (
                <Button
                  key={i}
                  variant="outline"
                  size="sm"
                  onClick={() => setCustom(deck.filter((_, j) => i !== j))}
                >
                  {roles.find((r) => r.id === k)?.name} ×
                </Button>
              ))}
            </div>
            <Button variant="ghost" onClick={() => setCustom([])}>
              بازگشت به ترکیب پیشنهادی
            </Button>
          </>
        )}
        <Button disabled={busy || !title.trim() || capacity < 5 || capacity > 30} onClick={submit}>
          <Plus />
          {busy ? "در حال ذخیره…" : roomId ? "ذخیره تنظیمات" : "ساخت اتاق"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
export function Footer() {
  return (
    <footer className="footer">
      <span>GAME NET · مافیا رویال</span>
      <span className="flex items-center gap-2">
        <Shield size={12} />
        نقش‌های مخفی، رقابت واقعی
      </span>
      <span>۲۰۲۶ © تمام حقوق محفوظ است</span>
    </footer>
  );
}
export function Lobby() {
  const { data: user } = useIdentity();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [auth, setAuth] = useState(false);
  const [create, setCreate] = useState(false);
  const [join, setJoin] = useState(false);
  const [code, setCode] = useState("");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const {
    data: rooms = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["rooms", user?.id],
    queryFn: listRooms,
    enabled: !!user,
    refetchInterval: 15000,
  });
  const { data: memberships = [] } = useQuery({
    queryKey: ["my-rooms", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase
        .from("mafia_players")
        .select("room_id")
        .eq("user_id", user.id)
        .eq("removed", false)
        .limit(60);
      return data ?? [];
    },
  });
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`lobby-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "mafia_rooms" }, () =>
        qc.invalidateQueries({ queryKey: ["rooms"] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, qc]);
  function requireUser(fn: () => void) {
    if (!user) setAuth(true);
    else fn();
  }
  async function joinRoom(id: string) {
    try {
      if (!user) {
        setAuth(true);
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user.id)
        .single();
      await command("join", id, { name: profile?.display_name ?? "بازیکن" });
      navigate({ to: "/room/$roomId", params: { roomId: id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "خطا");
    }
  }
  async function byCode() {
    if (!user) {
      setAuth(true);
      return;
    }
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user.id)
        .single();
      const id = await joinByCode(code, profile?.display_name ?? "بازیکن");
      navigate({ to: "/room/$roomId", params: { roomId: id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "پیوستن به اتاق ممکن نشد");
    }
  }
  const visible = rooms.filter(
    (r) =>
      (filter === "all" || r.mode === filter) &&
      (r.title.includes(search) || r.code.includes(search.toUpperCase())),
  );
  return (
    <div className="app-shell">
      <GameHeader onProfile={() => setAuth(true)} />
      <main className="page-wrap">
        <div className="crumb">
          گیم‌نت
          <ChevronLeft size={12} />
          بازی‌های گروهی
          <ChevronLeft size={12} />
          <span className="text-foreground">مافیا رویال</span>
        </div>
        <section className="cover">
          <img className="cover-art" src={cover.url} alt="پدرخوانده و شخصیت‌های مافیا رویال" />
          <div className="cover-copy">
            <span className="eyebrow">به هیچ‌کس اعتماد نکن.</span>
            <h1 className="mafia-title">
              MAFIA <span className="text-primary">ROYALE</span>
            </h1>
            <p>
              شهر در خواب است. مافیا بیدار.
              <br />
              نقش خودت را بازی کن؛ حقیقت را کشف کن.
            </p>
            <div className="flex gap-3 mt-5">
              <Button size="lg" onClick={() => requireUser(() => setCreate(true))}>
                <Plus />
                ساخت اتاق
              </Button>
              <Button variant="outline" size="lg" onClick={() => requireUser(() => setJoin(true))}>
                ورود با کد
                <ArrowLeft />
              </Button>
            </div>
            <div className="cover-meta">
              <span className="flex gap-1 items-center">
                <Users size={13} />۵ تا ۳۰ بازیکن
              </span>
              <span className="flex gap-1 items-center">
                <Shield size={13} />
                ۲۱ نقش متفاوت
              </span>
              <span className="flex gap-1 items-center">
                <Radio size={13} />
                چندنفره آنلاین
              </span>
            </div>
          </div>
        </section>
        <div className="work-layout">
          <section>
            <div className="section-head">
              <h2 className="section-title">
                <DoorOpen />
                اتاق‌های بازی{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  {user ? `${rooms.length} اتاق` : ""}
                </span>
              </h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  requireUser(() => {
                    qc.invalidateQueries({ queryKey: ["rooms"] });
                    toast.success("فهرست اتاق‌ها به‌روز شد");
                  })
                }
              >
                تازه‌سازی
                <Radio />
              </Button>
            </div>
            <div className="filter-strip">
              {[
                ["all", "همه اتاق‌ها"],
                ["classic", "کلاسیک"],
                ["advanced", "پیشرفته"],
                ["fast", "سریع"],
              ].map(([k, v]) => (
                <Button
                  key={k}
                  variant={filter === k ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setFilter(k ?? "all")}
                >
                  {v}
                </Button>
              ))}
              <div className="flex-1" />
              <div className="flex items-center gap-2 w-full sm:w-44">
                <Search size={15} className="text-muted-foreground" />
                <input
                  className="text-xs"
                  aria-label="جست‌وجوی اتاق"
                  placeholder="جست‌وجوی اتاق…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            {!user ? (
              <div className="empty-state">
                <LockKeyhole />
                <h3 className="font-semibold">جای تو سر میز خالی است</h3>
                <p className="small-copy">وارد شو و به یک اتاق واقعی بپیوند.</p>
                <Button variant="outline" onClick={() => setAuth(true)}>
                  ورود به بازی
                  <ArrowLeft />
                </Button>
              </div>
            ) : isLoading ? (
              <div className="empty-state">در حال دریافت اتاق‌ها…</div>
            ) : error ? (
              <div className="empty-state">
                دریافت اتاق‌ها ممکن نشد
                <Button onClick={() => qc.invalidateQueries({ queryKey: ["rooms"] })}>
                  تلاش دوباره
                </Button>
              </div>
            ) : !visible.length ? (
              <div className="empty-state">
                <Users />
                <h3>هنوز اتاقی باز نشده است</h3>
                <p className="small-copy">اولین میزبان باش و دوستانت را دعوت کن.</p>
                <Button onClick={() => setCreate(true)}>
                  <Plus />
                  ساخت اتاق
                </Button>
              </div>
            ) : (
              <div className="room-grid">
                {visible.map((r) => (
                  <article key={r.id} className="room-card">
                    <div className="room-card-top">
                      <h3>{r.title}</h3>
                      <span className="pill">
                        {r.phase === "waiting" ? "آماده پیوستن" : "در حال بازی"}
                      </span>
                    </div>
                    <div className="room-detail">
                      <span>
                        <Gamepad2 />
                        {modes[r.mode as keyof typeof modes]}
                      </span>
                      <span>
                        <Users />
                        {r.capacity} نفر
                      </span>
                      <span>
                        <Clock />
                        {r.discussion_seconds} ثانیه
                      </span>
                    </div>
                    <div className="room-bottom">
                      <span className="text-xs text-muted-foreground">
                        کد:{" "}
                        <b dir="ltr" className="text-gold">
                          {r.code}
                        </b>
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={
                          r.phase !== "waiting" && !memberships.some((m) => m.room_id === r.id)
                        }
                        onClick={() => joinRoom(r.id)}
                      >
                        {r.phase === "waiting" ? "پیوستن" : "بازگشت"}
                        <ArrowLeft />
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            <div className="flex items-center gap-3 mt-6 text-xs text-muted-foreground">
              <Shield size={15} className="text-gold" />
              <span>نقش شما فقط برای خودتان نمایش داده می‌شود.</span>
            </div>
          </section>
          <aside>
            <section className="sidebar-section">
              <h2 className="section-title">
                <Sparkles />
                شب، روز، راز
              </h2>
              <p className="small-copy mt-3">
                شهروند یا مافیا؟ هیچ‌کس آن‌طور که به نظر می‌رسد نیست. یک انتخاب می‌تواند سرنوشت شهر
                را عوض کند.
              </p>
              <div className="flex gap-5 mt-4 text-center">
                <div>
                  <b className="text-xl text-gold">۲۱</b>
                  <p className="small-copy">نقش منحصربه‌فرد</p>
                </div>
                <div>
                  <b className="text-xl">۴</b>
                  <p className="small-copy">حالت بازی</p>
                </div>
              </div>
            </section>
            <section className="sidebar-section">
              <div className="section-head">
                <h2 className="section-title text-sm">
                  <Crown />
                  نقش‌های بازی
                </h2>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/roles">
                    همه
                    <ChevronLeft />
                  </Link>
                </Button>
              </div>
              <div className="sidebar-role-list">
                {[
                  [11, "پدرخوانده", "رهبر گروه مافیا"],
                  [1, "کارآگاه", "در جست‌وجوی حقیقت"],
                  [2, "پزشک", "فرصتی برای نجات"],
                ].map(([i, name, desc]) => (
                  <div className="role-teaser" key={i}>
                    <img src={portraits[Number(i)]} alt={String(name)} className="role-avatar" />
                    <div>
                      <h3 className="text-xs font-semibold">{name}</h3>
                      <p className="text-[10px] text-muted-foreground mt-1">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <section>
              <h2 className="section-title text-sm">
                <CircleHelp />
                اولین بازی توست؟
              </h2>
              <p className="small-copy mt-3">قوانین و توانایی نقش‌ها را پیش از شروع بخوان.</p>
              <Button asChild variant="outline" className="w-full mt-4">
                <Link to="/rules">
                  <BookOpen />
                  قوانین مافیا
                  <ArrowLeft />
                </Link>
              </Button>
            </section>
          </aside>
        </div>
        <Footer />
      </main>
      <SignIn open={auth} onOpenChange={setAuth} />
      <RoomForm
        open={create}
        onOpenChange={setCreate}
        onSaved={(id) => navigate({ to: "/room/$roomId", params: { roomId: id } })}
      />
      <Dialog open={join} onOpenChange={setJoin}>
        <DialogContent className="dialog-body">
          <DialogTitle>ورود با کد اتاق</DialogTitle>
          <DialogDescription>کد شش‌حرفی را از میزبان دریافت کن.</DialogDescription>
          <input
            aria-label="کد اتاق"
            value={code}
            onChange={(e) => setCode(normalizeRoomCode(e.target.value))}
            dir="ltr"
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            maxLength={6}
          />
          <Button disabled={code.length !== 6} onClick={byCode}>
            پیوستن به اتاق
            <ArrowLeft />
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
