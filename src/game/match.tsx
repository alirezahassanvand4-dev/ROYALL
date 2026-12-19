import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Crown,
  Clock,
  Shield,
  Users,
  Send,
  Mic,
  MicOff,
  Settings2,
  Play,
  Check,
  Copy,
  Moon,
  Sun,
  LogOut,
  Eye,
  EyeOff,
  Trophy,
  ArrowLeft,
  Vote,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { GameHeader, SignIn, RoomForm, Footer, useIdentity } from "./lobby";
import { GodPanel } from "./god-panel";
import { command, roomSnapshot } from "./service";
import { portraits } from "./portraits";
import { phases, factions, recommendRoles } from "./rules";
import type { LiveKitVoice, VoiceInfo } from "./voice";
import { syncVoice } from "./voice-sync-client";
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
export function Match({ roomId }: { roomId: string }) {
  const { data: user, isLoading: identityLoading } = useIdentity();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [auth, setAuth] = useState(false);
  const [settings, setSettings] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [showRole, setShowRole] = useState(false);
  const [now, setNow] = useState(Date.now());
  const voiceRef = useRef<LiveKitVoice | null>(null);
  const [voice, setVoice] = useState<"off" | "connecting" | "on">("off");
  const [micOn, setMicOn] = useState(false);
  const [chatTab, setChatTab] = useState<"public" | "mafia">("public");
  useEffect(() => {
    return () => {
      void voiceRef.current?.disconnect();
      voiceRef.current = null;
    };
  }, [roomId]);
  const wantVoice = useRef(false);
  const connectingVoice = useRef(false);
  const connectedKey = useRef("");
  const [voiceInfo, setVoiceInfo] = useState<VoiceInfo | null>(null);
  async function connectVoice(quiet: boolean): Promise<boolean> {
    if (connectingVoice.current) return false;
    connectingVoice.current = true;
    try {
      const { LiveKitVoice } = await import("./voice");
      await voiceRef.current?.disconnect();
      voiceRef.current = null;
      const v = new LiveKitVoice();
      const info = await v.connect(roomId);
      v.onDropped(() => {
        if (voiceRef.current !== v) return;
        voiceRef.current = null;
        setVoice("off");
        setMicOn(false);
        setVoiceInfo(null);
        // The server moved us or the connection broke: ask for the right room again.
        setTimeout(() => {
          if (wantVoice.current) void connectVoice(true);
        }, 1200);
      });
      v.onPermission((canPublish) => {
        setVoiceInfo((cur) => (cur ? { ...cur, canPublish } : cur));
        if (!canPublish) setMicOn(false);
      });
      voiceRef.current = v;
      connectedKey.current = voiceKey;
      setVoiceInfo(info);
      setMicOn(false);
      setVoice("on");
      return true;
    } catch (e) {
      voiceRef.current = null;
      setVoice("off");
      setMicOn(false);
      setVoiceInfo(null);
      if (!quiet) toast.error(e instanceof Error ? e.message : "اتصال صوتی ناموفق بود");
      return false;
    } finally {
      connectingVoice.current = false;
    }
  }
  async function joinVoice() {
    wantVoice.current = true;
    setVoice("connecting");
    await connectVoice(false);
  }
  async function leaveVoice() {
    wantVoice.current = false;
    await voiceRef.current?.disconnect();
    voiceRef.current = null;
    setVoice("off");
    setMicOn(false);
    setVoiceInfo(null);
  }
  async function toggleMic() {
    try {
      await voiceRef.current?.setMuted(micOn);
      setMicOn(!micOn);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "تغییر میکروفون ناموفق بود");
    }
  }
  const key = ["match", roomId, user?.id];
  const {
    data: snap,
    error,
    isLoading,
  } = useQuery({
    queryKey: key,
    queryFn: () => roomSnapshot(roomId),
    enabled: !!user,
    refetchInterval: 5000,
  });
  const { data: roles = [] } = useQuery({
    queryKey: ["roles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mafia_roles")
        .select("*")
        .order("portrait_index")
        .limit(30);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: Infinity,
  });
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!user) return;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => qc.invalidateQueries({ queryKey: ["match", roomId] }), 150);
    };
    const channel = supabase
      .channel(`match-${roomId}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "mafia_rooms", filter: `id=eq.${roomId}` },
        refresh,
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "mafia_players",
          filter: `room_id=eq.${roomId}`,
        },
        refresh,
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "mafia_players",
          filter: `room_id=eq.${roomId}`,
        },
        refresh,
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "mafia_messages",
          filter: `room_id=eq.${roomId}`,
        },
        refresh,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") refresh();
      });
    return () => {
      clearTimeout(debounce);
      supabase.removeChannel(channel);
    };
  }, [roomId, user, qc]);
  const room = snap?.room;
  const me = snap?.players.find((p) => p.user_id === user?.id);
  const host = room?.host_id === user?.id;
  const role = roles.find((r) => r.id === snap?.secret?.role_id);
  const paused = !!room?.paused_at;
  const clock = paused && room?.paused_at ? Date.parse(room.paused_at) : now;
  const seconds = room?.deadline
    ? Math.max(0, Math.ceil((Date.parse(room.deadline) - clock) / 1000))
    : 0;
  const players = snap?.players.filter((p) => !p.spectator) ?? [];
  const god = snap?.players.find((p) => p.user_id === room?.host_id && p.spectator);
  const speaker = players.find((p) => p.user_id === room?.speaker_id);
  async function act(action: string, data: Record<string, string> = {}) {
    setBusy(true);
    try {
      await command(
        action,
        roomId,
        action === "advance"
          ? { ...data, phase: room?.phase ?? "", round: String(room?.round ?? 0) }
          : data,
      );
      await qc.invalidateQueries({ queryKey: ["match", roomId] });
      if (action === "leave") navigate({ to: "/" });
      if (action === "chat") setMessage("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "اقدام انجام نشد");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (
      !room ||
      !me ||
      busy ||
      room.phase === "waiting" ||
      room.phase === "finished" ||
      paused ||
      seconds > 0
    )
      return;
    const timer = setTimeout(() => act("advance"), 700 + Math.random() * 1200);
    return () => clearTimeout(timer);
  }, [room?.phase, room?.round, seconds, !!me, busy, paused]);
  const voted = snap?.actions.some((a) => a.round === room?.round && a.phase === room?.phase);
  const alive = players.filter((p) => p.alive).length;
  const chatAllowed =
    !!me &&
    (me.spectator ||
      (me.alive && !me.silenced && !me.chat_blocked && !paused && room?.phase !== "night"));
  const mafiaChatAllowed =
    !!me &&
    !me.spectator &&
    me.alive &&
    !me.chat_blocked &&
    !paused &&
    room?.phase === "night" &&
    role?.faction === "mafia";
  const showMafiaTab =
    role?.faction === "mafia" || !!me?.spectator || !!snap?.messages.some((m) => m.channel === "mafia");
  const tab: "public" | "mafia" = showMafiaTab ? chatTab : "public";
  const visibleMessages = snap?.messages.filter((m) => (m.channel ?? "public") === tab) ?? [];
  const canSend = tab === "mafia" ? mafiaChatAllowed : chatAllowed;
  // The voice room a player belongs to only changes with night/day, life and role; permissions follow live.
  const voiceKey = [room?.phase === "night", me?.alive, me?.spectator, snap?.secret?.role_id].join("|");
  const syncKey = [
    room?.phase,
    room?.round,
    room?.paused_at,
    room?.speaker_id,
    players.map((p) => `${p.alive ? 1 : 0}${p.muted ? 1 : 0}${p.silenced ? 1 : 0}`).join(""),
  ].join("|");
  useEffect(() => {
    if (room?.phase === "night" && role?.faction === "mafia") setChatTab("mafia");
    else setChatTab("public");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.phase, role?.faction]);
  useEffect(() => {
    if (!wantVoice.current || !room || connectingVoice.current) return;
    if (voice === "on" && connectedKey.current === voiceKey) return;
    void connectVoice(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceKey, !!room]);
  useEffect(() => {
    if (!room || !me) return;
    void syncVoice(roomId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncKey, !!me]);
  useEffect(() => {
    if (voice !== "on") return;
    const t = setInterval(() => void syncVoice(roomId), 10000);
    return () => clearInterval(t);
  }, [voice, roomId]);
  return (
    <div className={`app-shell ${room?.phase === "night" ? "night" : ""}`}>
      <GameHeader onProfile={() => setAuth(true)} />
      <main className="page-wrap">
        <div className="crumb">
          <Link to="/">لابی بازی</Link>
          <ArrowLeft size={12} />
          {room?.title ?? "اتاق بازی"}
        </div>
        {identityLoading || isLoading ? (
          <div className="empty-state">در حال اتصال به اتاق…</div>
        ) : !user ? (
          <div className="empty-state">
            <Shield />
            <h1>اتصال به بازی برقرار نشد</h1>
            <Button onClick={() => qc.invalidateQueries({ queryKey: ["identity"] })}>تلاش دوباره</Button>
          </div>
        ) : error ? (
          <div className="empty-state">
            اتصال به اتاق ممکن نشد
            <Button onClick={() => qc.invalidateQueries({ queryKey: ["match"] })}>
              تلاش دوباره
            </Button>
          </div>
        ) : !room || !me ? (
          <div className="empty-state">
            <Users />
            <h1 className="text-xl">دعوت به اتاق</h1>
            <p className="small-copy">اطلاعات اتاق پس از تأیید عضویت نمایش داده می‌شود.</p>
            <Button
              disabled={busy}
              onClick={async () => {
                const { data: profile } = await supabase
                  .from("profiles")
                  .select("display_name")
                  .eq("id", user.id)
                  .single();
                await act("join", { name: profile?.display_name ?? "بازیکن" });
              }}
            >
              پیوستن به اتاق
            </Button>
          </div>
        ) : room && me ? (
          <>
            <div className="section-head">
              <div>
                <h1 className="section-title">
                  <Crown />
                  {room.title}
                </h1>
                <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                  <span>
                    کد دعوت:{" "}
                    <b dir="ltr" className="text-gold">
                      {room.code}
                    </b>
                  </span>
                  <span>
                    {players.length} / {room.capacity} بازیکن
                  </span>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  title="کپی لینک دعوت"
                  aria-label="کپی لینک دعوت"
                  onClick={async () => {
                    const ok = await copyText(window.location.href);
                    if (ok) toast.success("لینک دعوت کپی شد");
                    else toast.error("کپی نشد؛ لینک را دستی کپی کنید");
                  }}
                >
                  <Copy />
                </Button>
                {host && room.phase === "waiting" && (
                  <Button
                    variant="outline"
                    size="icon"
                    title="تنظیمات اتاق"
                    aria-label="تنظیمات اتاق"
                    onClick={() => setSettings(true)}
                  >
                    <Settings2 />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  title="ترک اتاق"
                  onClick={() => {
                    if (
                      window.confirm(
                        host ? "اتاق باقی می‌ماند و مدیریت آن به بازیکن دیگری منتقل می‌شود. خارج می‌شوید؟" : "از اتاق خارج می‌شوید؟ (در بازی جاری می‌توانید برگردید)",
                      )
                    )
                      act("leave");
                  }}
                >
                  <LogOut />
                  خروج
                </Button>
              </div>
            </div>
            <div className="phase-band">
              <div className="flex items-center gap-3">
                {room.phase === "night" ? (
                  <Moon className="text-gold" />
                ) : room.phase === "finished" ? (
                  <Trophy className="text-gold" />
                ) : (
                  <Sun className="text-gold" />
                )}
                <div>
                  <strong>
                    {phases[room.phase]} {room.round > 0 ? `· دور ${room.round}` : ""}
                  </strong>
                  <p className="small-copy">
                    {room.phase === "waiting"
                      ? "دوستانت را دعوت کن؛ همه باید آماده باشند."
                      : room.phase === "finished"
                        ? `نتیجه: ${factions[room.winner ?? ""] ?? room.winner}`
                        : `${alive} بازیکن زنده`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {room.deadline && (
                  <span dir="ltr" className="text-xl font-mono text-gold flex items-center gap-2">
                    <Clock size={18} />
                    {String(Math.floor(seconds / 60)).padStart(2, "0")}:
                    {String(seconds % 60).padStart(2, "0")}
                  </span>
                )}
                {host && room.phase === "waiting" && (
                  <Button
                    disabled={
                      busy ||
                      !players.every((p) => p.ready) ||
                      players.length < 5
                    }
                    onClick={() => act("start")}
                  >
                    <Play />
                    شروع بازی
                  </Button>
                )}
                {room.phase === "waiting" && !me.spectator && (
                  <Button
                    variant={me.ready ? "secondary" : "default"}
                    onClick={() => act("ready")}
                    disabled={busy}
                  >
                    <Check />
                    {me.ready ? "آماده‌ام" : "اعلام آمادگی"}
                  </Button>
                )}
                {paused && <span className="pill pill-gold">متوقف شد</span>}
                {host && room.phase === "finished" && (
                  <Button onClick={() => act("restart")} disabled={busy}>
                    بازی دوباره
                  </Button>
                )}
              </div>
            </div>
            <div className="match-layout">
              <section>
                {room.phase === "waiting" ? (
                  <div className="py-5">
                    <h2 className="text-sm mb-3">
                      ترکیب پیشنهادی با {players.length} بازیکن
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {(room.selected_roles.length
                        ? room.selected_roles
                        : recommendRoles(Math.max(5, players.length), room.mode)
                      ).map((r, i) => (
                        <span className="pill pill-gold" key={i}>
                          {roles.find((z) => z.id === r)?.name}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : role && room.phase !== "finished" ? (
                  <div className="secret-role">
                    <img
                      src={portraits[showRole ? role.portrait_index : 11]}
                      alt={showRole ? role.name : "نقش مخفی"}
                    />
                    <div className="flex-1">
                      <span className="text-xs text-muted-foreground">نقش مخفی شما</span>
                      <h2 className="text-xl font-bold mt-2">{showRole ? role.name : "••••••"}</h2>
                      {showRole && (
                        <>
                          <p className="small-copy">{role.description}</p>
                          <span className="text-xs text-gold">
                            {factions[role.faction]}
                            {role.max_uses !== null
                              ? ` · ${Math.max(0, role.max_uses - (snap?.secret?.uses ?? 0))} استفاده باقی‌مانده`
                              : ""}
                          </span>
                        </>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      title={showRole ? "پنهان کردن نقش" : "نمایش نقش"}
                      aria-label={showRole ? "پنهان کردن نقش" : "نمایش نقش"}
                      onClick={() => setShowRole(!showRole)}
                    >
                      {showRole ? <EyeOff /> : <Eye />}
                    </Button>
                  </div>
                ) : null}
                {snap?.secret?.result && room.phase !== "waiting" && (
                  <p className="text-sm text-gold mb-5">{snap.secret.result}</p>
                )}
                {god && (
                  <p className="small-copy mb-3">
                    <Crown size={12} className="inline text-gold" /> گاد: {god.name}
                  </p>
                )}
                {speaker && room.phase !== "finished" && (
                  <p className="text-sm text-gold mb-3">
                    نوبت صحبت: {speaker.name}
                    {speaker.user_id === user.id ? " (شما)" : ""}
                  </p>
                )}
                {host && room.phase !== "waiting" && (
                  <GodPanel room={room} players={players} busy={busy} act={act} />
                )}
                <h2 className="section-title text-sm mb-4">
                  <Users />
                  بازیکنان{" "}
                  {room.phase === "voting" && (
                    <span className="small-copy">
                      {voted ? "رأی شما ثبت شده است" : "یک بازیکن را انتخاب کنید"}
                    </span>
                  )}
                </h2>
                <div className="player-grid">
                  {players.map((p, i) => {
                    const reveal = snap.reveals.find((z) => z.user_id === p.user_id);
                    const publicRole = roles.find((z) => z.id === reveal?.role_id);
                    return (
                      <div key={p.user_id} className={`player-tile ${!p.alive ? "dead" : ""}`}>
                        <img
                          src={portraits[publicRole?.portrait_index ?? i % 11]}
                          alt=""
                          className="role-avatar"
                        />
                        <div className="min-w-0 flex-1">
                          <h3 className="text-xs font-semibold truncate">
                            {p.name}{" "}
                            {p.user_id === room.host_id && (
                              <Crown size={12} className="inline text-gold" />
                            )}{" "}
                            {p.user_id === user.id && (
                              <span className="text-muted-foreground">(شما)</span>
                            )}
                          </h3>
                          <p className="text-[10px] mt-2 text-muted-foreground">
                            {room.phase === "waiting"
                              ? p.ready
                                ? "آماده"
                                : "در انتظار"
                              : !p.alive
                                ? "حذف شده"
                                : publicRole
                                  ? publicRole.name
                                  : p.silenced
                                    ? "سکوت"
                                    : "زنده"}
                          </p>
                          {room.phase === "voting" &&
                            p.alive &&
                            p.user_id !== user.id &&
                            me.alive &&
                            !me.spectator && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="mt-2"
                                disabled={voted || busy || seconds === 0}
                                onClick={() => act("vote", { target: p.user_id })}
                              >
                                <Vote />
                                رأی
                              </Button>
                            )}
                          {room.phase === "night" &&
                            p.alive &&
                            me.alive &&
                            !me.spectator &&
                            role?.ability !== "none" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="mt-2"
                                disabled={
                                  voted ||
                                  busy ||
                                  seconds === 0 ||
                                  (role?.max_uses !== null &&
                                    (snap.secret?.uses ?? 0) >= (role?.max_uses ?? Infinity))
                                }
                                onClick={() => act("ability", { target: p.user_id })}
                              >
                                {voted ? "ثبت شد" : "انتخاب هدف"}
                              </Button>
                            )}
                        </div>
                        {host && room.phase === "waiting" && p.user_id !== user.id && (
                          <Button
                            size="icon"
                            variant="ghost"
                            title="حذف بازیکن"
                            aria-label={`حذف ${p.name}`}
                            onClick={() => {
                              if (window.confirm(`${p.name} حذف شود؟`))
                                act("kick", { target: p.user_id });
                            }}
                          >
                            ×
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
                {host && !["waiting", "finished"].includes(room.phase) && (
                  <Button
                    variant="ghost"
                    className="mt-6 text-destructive"
                    onClick={() => {
                      if (window.confirm("بازی بدون نتیجه پایان یابد؟")) act("end");
                    }}
                  >
                    پایان بازی
                  </Button>
                )}
              </section>
              <aside className="chat-panel">
                <h2 className="section-title text-sm">
                  <Send />
                  گفت‌وگوی اتاق
                </h2>
                {showMafiaTab && (
                  <div className="flex gap-2">
                    <Button size="sm" variant={tab === "public" ? "secondary" : "ghost"} onClick={() => setChatTab("public")}>
                      عمومی
                    </Button>
                    <Button size="sm" variant={tab === "mafia" ? "secondary" : "ghost"} onClick={() => setChatTab("mafia")}>
                      مافیا
                    </Button>
                  </div>
                )}
                <div className="chat-history">
                  {!visibleMessages.length ? (
                    <p className="small-copy">هنوز پیامی ارسال نشده است.</p>
                  ) : (
                    visibleMessages.map((m) => (
                      <div className="chat-message" key={m.id}>
                        <strong>{m.name}</strong>
                        <p className="mt-1">{m.body}</p>
                      </div>
                    ))
                  )}
                </div>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act("chat", { body: message, channel: tab });
                  }}
                >
                  <input
                    aria-label="پیام"
                    placeholder={canSend ? "پیام خود را بنویس…" : "گفت‌وگو در دسترس نیست"}
                    maxLength={500}
                    value={message}
                    disabled={!canSend}
                    onChange={(e) => setMessage(e.target.value)}
                    className="text-xs"
                  />
                  <Button
                    type="submit"
                    size="icon"
                    disabled={!canSend || !message.trim() || busy}
                    aria-label="ارسال پیام"
                  >
                    <Send />
                  </Button>
                </form>
                <div className="border-t pt-4">
                  {voice === "on" ? (
                    <div className="flex gap-2">
                      <Button variant="outline" className="flex-1" onClick={toggleMic} disabled={!voiceInfo?.canPublish}>
                        {micOn ? <Mic /> : <MicOff />}
                        {micOn ? "قطع میکروفون" : "روشن‌کردن میکروفون"}
                      </Button>
                      <Button variant="outline" onClick={leaveVoice} aria-label="خروج از صدا">
                        <LogOut />
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      className="w-full"
                      disabled={voice === "connecting"}
                      onClick={joinVoice}
                    >
                      <Mic />
                      {voice === "connecting" ? "در حال اتصال…" : "ورود به گفت‌وگوی صوتی"}
                    </Button>
                  )}
                  <p className="small-copy mt-2">
                    {voice === "on"
                      ? micOn
                        ? "میکروفون شما روشن است."
                        : voiceInfo?.canPublish
                          ? `${voiceInfo.channel === "mafia" ? "اتاق صوتی مافیا" : "اتاق صوتی عمومی"}؛ میکروفون خاموش است.`
                          : `${voiceInfo?.channel === "mafia" ? "اتاق صوتی مافیا" : "اتاق صوتی عمومی"}؛ فقط شنونده هستید.`
                      : wantVoice.current
                        ? "در این مرحله صدا برای شما فعال نیست؛ خودکار وصل می‌شوید."
                        : "اتاق صوتی مخصوص همین بازی است."}
                  </p>
                </div>
                <div className="small-copy flex items-center gap-2">
                  <Shield size={15} />
                  نقش‌های دیگران تا پایان مخفی‌اند.
                </div>
              </aside>
            </div>
            <RoomForm open={settings} onOpenChange={setSettings} roomId={roomId} initial={room} />
          </>
        ) : null}
        <Footer />
      </main>
      <SignIn open={auth} onOpenChange={setAuth} />
    </div>
  );
}
