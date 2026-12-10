// Mafia Royale voice: connects to the shared LiveKit server using a server-issued token.
// Rooms are always "mafia-<roomId>", so they can never mix with Voicecall rooms.
import { Room, RoomEvent, type RemoteParticipant } from "livekit-client";
import { supabase } from "@/integrations/supabase/client";

export interface VoiceAdapter {
  connect(roomId: string): Promise<void>;
  setMuted(muted: boolean): Promise<void>;
  disconnect(): Promise<void>;
  onSpeaking(listener: (userIds: string[]) => void): () => void;
}

export const voiceStatus = { connected: false, message: "گفت‌وگوی صوتی متصل نیست" };

export class LiveKitVoice implements VoiceAdapter {
  private room: Room | null = null;
  private listeners = new Set<(ids: string[]) => void>();
  private audioEls = new Map<string, HTMLMediaElement>();

  async connect(roomId: string): Promise<void> {
    await this.disconnect();
    const { data } = await supabase.auth.getSession();
    const access = data.session?.access_token;
    if (!access) throw new Error("ابتدا وارد شوید");
    const res = await fetch("/api/voice-token", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${access}` },
      body: JSON.stringify({ roomId }),
    });
    const body = (await res.json().catch(() => ({}))) as { token?: string; url?: string; error?: string };
    if (!res.ok || !body.token || !body.url) throw new Error(body.error ?? "دریافت توکن صوتی ناموفق بود");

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
    room.on(RoomEvent.Disconnected, () => {
      voiceStatus.connected = false;
      voiceStatus.message = "گفت‌وگوی صوتی متصل نیست";
      this.cleanup();
    });
    await room.connect(body.url, body.token);
    await room.startAudio().catch(() => {});
    this.room = room;
    voiceStatus.connected = true;
    voiceStatus.message = "گفت‌وگوی صوتی متصل است";
    // Joins muted; the player opts in to the microphone explicitly.
    await room.localParticipant.setMicrophoneEnabled(false);
  }

  async setMuted(muted: boolean): Promise<void> {
    if (!this.room) throw new Error("اتصال صوتی برقرار نیست");
    await this.room.localParticipant.setMicrophoneEnabled(!muted);
  }

  async disconnect(): Promise<void> {
    const r = this.room;
    this.room = null;
    if (r) await r.disconnect();
    this.cleanup();
    voiceStatus.connected = false;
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
