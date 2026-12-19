// Mafia Royale voice: connects to the shared LiveKit server using a server-issued token.
// Rooms are "mafia-<roomId>-day" and "mafia-<roomId>-mafia"; the server decides which one (if any) a player may join.
import { Room, RoomEvent, type RemoteParticipant } from "livekit-client";
import { supabase } from "@/integrations/supabase/client";

export interface VoiceAdapter {
  connect(roomId: string): Promise<VoiceInfo>;
  setMuted(muted: boolean): Promise<void>;
  disconnect(): Promise<void>;
  onSpeaking(listener: (userIds: string[]) => void): () => void;
}

export interface VoiceInfo {
  channel: "day" | "mafia";
  canPublish: boolean;
}

export const voiceStatus = { connected: false, message: "گفت‌وگوی صوتی متصل نیست" };

export class LiveKitVoice implements VoiceAdapter {
  private room: Room | null = null;
  private listeners = new Set<(ids: string[]) => void>();
  private audioEls = new Map<string, HTMLMediaElement>();
  private dropListeners = new Set<() => void>();
  private permListeners = new Set<(canPublish: boolean) => void>();
  private intentional = false;
  canPublish = false;

  /** Called when the server removed us or the connection broke (not on our own disconnect). */
  onDropped(listener: () => void): () => void {
    this.dropListeners.add(listener);
    return () => this.dropListeners.delete(listener);
  }

  /** Fires when the server changes our permission live (mute, speaking turn, pause) without a reconnect. */
  onPermission(listener: (canPublish: boolean) => void): () => void {
    this.permListeners.add(listener);
    return () => this.permListeners.delete(listener);
  }

  async connect(roomId: string): Promise<VoiceInfo> {
    await this.disconnect();
    const { data } = await supabase.auth.getSession();
    const access = data.session?.access_token;
    if (!access) throw new Error("ابتدا وارد شوید");
    const res = await fetch("/api/voice-token", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${access}` },
      body: JSON.stringify({ roomId }),
    });
    const body = (await res.json().catch(() => ({}))) as { token?: string; url?: string; error?: string; channel?: "day" | "mafia"; canPublish?: boolean };
    if (!res.ok || !body.token || !body.url || !body.channel) throw new Error(body.error ?? "دریافت توکن صوتی ناموفق بود");

    const room = new Room({ adaptiveStream: true, dynacast: true });
    room.on(RoomEvent.TrackSubscribed, (track, _pub, p: RemoteParticipant) => {
      if (track.kind !== "audio") return;
      const el = track.attach();
      el.dataset.identity = p.identity;
      document.body.appendChild(el);
      this.audioEls.set(`${p.identity}:${track.sid}`, el);
    });
    room.on(RoomEvent.TrackUnsubscribed, (track, _pub, p) => {
      track.detach().forEach((el) => el.remove());
      this.audioEls.delete(`${p.identity}:${track.sid}`);
    });
    room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
      const ids = speakers.map((s) => s.identity);
      this.listeners.forEach((l) => l(ids));
    });
    room.on(RoomEvent.ParticipantPermissionsChanged, (_prev, p) => {
      if (p.identity !== room.localParticipant.identity) return;
      this.canPublish = Boolean(p.permissions?.canPublish);
      this.permListeners.forEach((l) => l(this.canPublish));
    });
    room.on(RoomEvent.Disconnected, () => {
      voiceStatus.connected = false;
      voiceStatus.message = "گفت‌وگوی صوتی متصل نیست";
      this.cleanup();
      if (!this.intentional && this.room === room) {
        this.room = null;
        this.dropListeners.forEach((l) => l());
      }
    });
    await room.connect(body.url, body.token);
    await room.startAudio().catch(() => {});
    this.room = room;
    this.canPublish = Boolean(body.canPublish);
    voiceStatus.connected = true;
    voiceStatus.message = "گفت‌وگوی صوتی متصل است";
    // Joins muted; the player opts in to the microphone explicitly.
    await room.localParticipant.setMicrophoneEnabled(false);
    return { channel: body.channel, canPublish: this.canPublish };
  }

  async setMuted(muted: boolean): Promise<void> {
    if (!this.room) throw new Error("اتصال صوتی برقرار نیست");
    if (!muted && !this.canPublish) throw new Error("در این مرحله اجازه صحبت ندارید");
    await this.room.localParticipant.setMicrophoneEnabled(!muted);
  }

  async disconnect(): Promise<void> {
    this.intentional = true;
    const r = this.room;
    this.room = null;
    if (r) await r.disconnect();
    this.cleanup();
    voiceStatus.connected = false;
    this.intentional = false;
  }

  onSpeaking(listener: (userIds: string[]) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private cleanup() {
    this.audioEls.forEach((el) => el.remove());
    this.audioEls.clear();
  }
}
