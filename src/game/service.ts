import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
export type Room = Tables<"mafia_rooms">;
export type Role = Tables<"mafia_roles">;
export async function command(action: string, roomId: string | null, data: Json = {}) {
  const { data: id, error } = await supabase.rpc("mafia_command", {
    p_action: action,
    ...(roomId ? { p_room: roomId } : {}),
    p_data: data,
  });
  if (error) throw new Error(error.message);
  return id;
}
export type LobbyRoom = Pick<
  Room,
  "id" | "code" | "title" | "capacity" | "mode" | "phase" | "discussion_seconds" | "created_at"
> & { player_count: number; is_member: boolean; joinable: boolean };

export async function listRooms(): Promise<LobbyRoom[]> {
  const { data, error } = await supabase.rpc("mafia_list_rooms");
  if (error) throw new Error(error.message);
  return (data ?? []) as LobbyRoom[];
}
export async function joinByCode(code: string, name: string) {
  const { data, error } = await supabase.rpc("mafia_join_by_code", {
    p_code: code.trim().toUpperCase(),
    p_name: name,
  });
  if (error) throw new Error(error.message);
  return data;
}
export async function roomSnapshot(id: string) {
  const [room, players, secret, messages, actions, reveals] = await Promise.all([
    supabase.from("mafia_rooms").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("mafia_players")
      .select("*")
      .eq("room_id", id)
      .eq("removed", false)
      .order("joined_at")
      .limit(30),
    supabase.from("mafia_secrets").select("*").eq("room_id", id).limit(1),
    supabase
      .from("mafia_messages")
      .select("*")
      .eq("room_id", id)
      .order("created_at", { ascending: false })
      .limit(80),
    supabase
      .from("mafia_actions")
      .select("*")
      .eq("room_id", id)
      .order("round", { ascending: false })
      .limit(30),
    supabase.rpc("mafia_reveals", { p_room: id }),
  ]);
  for (const response of [room, players, secret, messages, actions, reveals])
    if (response.error) throw new Error(response.error.message);
  return {
    room: room.data,
    players: players.data ?? [],
    secret: secret.data?.[0],
    messages: (messages.data ?? []).reverse(),
    actions: actions.data ?? [],
    reveals: reveals.data ?? [],
  };
}

type LooseRpc = (fn: string, args?: object) => Promise<{ data: unknown; error: { message: string } | null }>;
const looseRpc = supabase.rpc.bind(supabase) as unknown as LooseRpc;
/** Rooms the current user may delete (creator or game owner). */
export async function myDeletableRooms(): Promise<string[]> {
  const { data, error } = await looseRpc("mafia_deletable_rooms");
  if (error) return [];
  return (data ?? []) as string[];
}
export async function deleteRoom(roomId: string) {
  const { error } = await looseRpc("mafia_delete_room", { p_room: roomId });
  if (error) throw new Error(error.message);
}
/** Saves name/avatar for the current user (creates the profile row if missing; bypasses RLS silently ignoring updates). */
export async function saveProfile(name: string, avatar: number) {
  const { error } = await looseRpc("mafia_save_profile", { p_name: name, p_avatar: avatar });
  if (error) throw new Error(error.message);
}
