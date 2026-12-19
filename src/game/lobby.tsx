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
  Settings2,
  Gamepad2,
  BookOpen,
  Trophy,
  CircleHelp,
  LockKeyhole,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import cover from "@/assets/mafia-cover.asset.json";
import { portraits } from "./portraits";
import { command, listRooms, joinByCode, myDeletableRooms, deleteRoom, type Role } from "./service";
import { modes, factions, recommendRoles, phases } from "./rules";
import { ensureGuestIdentity } from "./guest-auth";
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
      // 1) session from the ROYAL parent app, 2) existing session, 3) automatic guest sign-in.
      try {
        return await ensureGuestIdentity();
      } catch {
        return null;
      }
    },
    staleTime: 30000,
    retry: 2,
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
        <Users />
        پروفایل من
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
  const onboardKey = user ? `mafia-onboarded-${user.id}` : "";
  const markOnboarded = () => {
    try { if (onboardKey) localStorage.setItem(onboardKey, "1"); } catch { /* storage unavailable */ }
  };
  useEffect(() => {
    if (!user || !profile || open) return;
    let done = false;
    try { done = localStorage.getItem(onboardKey) === "1"; } catch { done = true; }
    if (!done && profile.display_name === "بازیکن" && profile.games_played === 0) onOpenChange(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, profile?.id]);
  async function save() {
    if (!user) return;
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: name, avatar_index: avatar })
      .eq("id", user.id);
    if (error) toast.error(error.message);
    else {
      markOnboarded();
      qc.invalidateQueries({ queryKey: ["profile"] });
      toast.success("پروفایل ذخیره شد");
      onOpenChange(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) markOnboarded(); onOpenChange(v); }}>
      <DialogContent className="dialog-body">
        <DialogTitle>{user ? "پروفایل بازیکن" : "به مافیا رویال خوش آمدید"}</DialogTitle>
        <DialogDescription>
          {user ? "نام و تصویر بازیکن" : "ورود خودکار انجام می‌شود."}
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
          </>
        ) : (
          <>
            <p className="small-copy">در حال اتصال به بازی…</p>
            <Button
              className="h-11"
              onClick={async () => {
                try {
                  await ensureGuestIdentity();
                  await qc.invalidateQueries();
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "اتصال انجام نشد");
                }
              }}
            >
              تلاش دوباره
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
  const [godMode, setGodMode] = useState(true);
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
        ...(roomId ? {} : { god_mode: godMode }),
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
        {!roomId && (
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={godMode} onChange={(e) => setGodMode(e.target.checked)} />
            من گاد (گرداننده) باشم و بازی نکنم
          </label>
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
  const [toDelete, setToDelete] = useState<{ id: string; title: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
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
  const { data: deletable = [] } = useQuery({
    queryKey: ["deletable-rooms", user?.id],
    enabled: !!user,
    queryFn: myDeletableRooms,
    refetchInterval: 15000,
  });
  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteRoom(toDelete.id);
      toast.success("اتاق حذف شد");
      setToDelete(null);
      await qc.invalidateQueries({ queryKey: ["rooms"] });
      await qc.invalidateQueries({ queryKey: ["deletable-rooms"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "حذف اتاق انجام نشد");
    } finally {
      setDeleting(false);
    }
  }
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
                        {r.phase === "finished"
                          ? "پایان‌یافته"
                          : r.phase !== "waiting"
                            ? "در حال بازی"
                            : r.player_count >= r.capacity
                              ? "تکمیل"
                              : "آماده پیوستن"}
                      </span>
                    </div>
                    <div className="room-detail">
                      <span>
                        <Gamepad2 />
                        {modes[r.mode as keyof typeof modes]}
                      </span>
                      <span>
                        <Users />
                        {r.player_count}/{r.capacity} نفر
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
                        disabled={!r.is_member && !r.joinable}
                        onClick={() => joinRoom(r.id)}
                      >
                        {r.is_member
                          ? "بازگشت"
                          : r.joinable
                            ? "پیوستن"
                            : r.phase === "waiting"
                              ? "تکمیل"
                              : "در جریان"}
                        <ArrowLeft />
                      </Button>
                      {deletable.includes(r.id) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label="حذف اتاق"
                          onClick={() => setToDelete({ id: r.id, title: r.title })}
                        >
                          <Trash2 />
                        </Button>
                      )}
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
      <Dialog open={!!toDelete} onOpenChange={(v) => !v && setToDelete(null)}>
        <DialogContent className="dialog-body">
          <DialogTitle>حذف اتاق</DialogTitle>
          <DialogDescription>
            اتاق «{toDelete?.title}» و همهٔ اطلاعات آن برای همیشه حذف می‌شود.
          </DialogDescription>
          <Button disabled={deleting} onClick={confirmDelete}>
            <Trash2 />
            {deleting ? "در حال حذف…" : "بله، حذف شود"}
          </Button>
          <Button variant="ghost" onClick={() => setToDelete(null)}>
            انصراف
          </Button>
        </DialogContent>
      </Dialog>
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
