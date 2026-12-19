import { Pause, Play, Timer, Mic, MicOff, MessageSquareOff, MessageSquare, UserX, Megaphone, SkipForward, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Tables } from "@/integrations/supabase/types";

type Room = Tables<"mafia_rooms">;
type Player = Tables<"mafia_players">;

/** God controls. Every button only sends a command; the server re-validates that the caller is the God. */
export function GodPanel({
  room,
  players,
  busy,
  act,
}: {
  room: Room;
  players: Player[];
  busy: boolean;
  act: (action: string, data?: Record<string, string>) => void | Promise<void>;
}) {
  const paused = !!room.paused_at;
  const inGame = !["waiting", "finished"].includes(room.phase);
  const turns = !!room.speaker_id;
  const speaker = players.find((p) => p.user_id === room.speaker_id);
  return (
    <section className="sidebar-section grid gap-3" aria-label="کنترل گاد">
      <h2 className="section-title text-sm">کنترل گاد</h2>
      {inGame && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => act(paused ? "resume" : "pause")}>
            {paused ? <Play /> : <Pause />}
            {paused ? "ادامه" : "توقف"}
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => act("extend", { seconds: "30" })}>
            <Timer />
            ‎+۳۰ ثانیه
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => act("extend", { seconds: "-15" })}>
            <Timer />
            ‎−۱۵ ثانیه
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy || paused}
            onClick={() => {
              if (window.confirm("این مرحله زودتر پایان یابد؟")) act("advance");
            }}
          >
            <SkipForward />
            مرحله بعد
          </Button>
        </div>
      )}
      {inGame && (
        <div className="grid gap-2">
          <div className="flex flex-wrap gap-2 items-center">
            <Megaphone size={15} />
            {turns ? (
              <>
                <span className="text-xs">نوبت: {speaker?.name ?? "—"}</span>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => act("turn_next")}>
                  نفر بعد
                </Button>
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => act("turns_stop")}>
                  <Square />
                  صحبت آزاد
                </Button>
              </>
            ) : (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => act("turns_start", { seconds: "30" })}>
                شروع نوبت صحبت (۳۰ ثانیه)
              </Button>
            )}
          </div>
        </div>
      )}
      <div className="grid gap-1">
        {players.map((p) => (
          <div key={p.user_id} className="flex items-center gap-1 text-xs">
            <span className={`flex-1 truncate ${!p.alive ? "opacity-50" : ""}`}>{p.name}</span>
            <Button
              size="icon"
              variant={p.muted ? "secondary" : "ghost"}
              title={p.muted ? "آن‌میوت صدا" : "میوت صدا"}
              aria-label={`${p.muted ? "آن‌میوت" : "میوت"} ${p.name}`}
              disabled={busy}
              onClick={() => act(p.muted ? "unmute" : "mute", { target: p.user_id })}
            >
              {p.muted ? <MicOff /> : <Mic />}
            </Button>
            <Button
              size="icon"
              variant={p.chat_blocked ? "secondary" : "ghost"}
              title={p.chat_blocked ? "باز کردن چت" : "بستن چت"}
              aria-label={`${p.chat_blocked ? "باز کردن چت" : "بستن چت"} ${p.name}`}
              disabled={busy}
              onClick={() => act(p.chat_blocked ? "chat_unblock" : "chat_block", { target: p.user_id })}
            >
              {p.chat_blocked ? <MessageSquareOff /> : <MessageSquare />}
            </Button>
            {inGame && p.alive && (
              <Button
                size="icon"
                variant="ghost"
                title="حذف از مسابقه"
                aria-label={`حذف ${p.name} از مسابقه`}
                disabled={busy}
                onClick={() => {
                  if (window.confirm(`${p.name} از مسابقه حذف شود؟`)) act("eliminate", { target: p.user_id });
                }}
              >
                <UserX />
              </Button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
