export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      mafia_actions: {
        Row: {
          ability: string
          phase: string
          room_id: string
          round: number
          target_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ability: string
          phase: string
          room_id: string
          round: number
          target_id: string
          user_id: string
        }
        Update: {
          ability?: string
          phase?: string
          room_id?: string
          round?: number
          target_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mafia_actions_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "mafia_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      mafia_messages: {
        Row: {
          body: string
          channel: string
          created_at: string
          id: string
          name: string
          room_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          channel?: string
          created_at?: string
          id?: string
          name: string
          room_id?: string | null
          user_id?: string | null
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          id?: string
          name?: string
          room_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mafia_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "mafia_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      mafia_players: {
        Row: {
          alive: boolean
          joined_at: string
          name: string
          ready: boolean
          removed: boolean
          room_id: string
          silenced: boolean
          user_id: string
          spectator: boolean
          muted: boolean
          chat_blocked: boolean
        }
        ComputedFields: never
        Insert: {
          alive?: boolean
          joined_at?: string
          name: string
          ready?: boolean
          removed?: boolean
          room_id: string
          silenced?: boolean
          user_id: string
          spectator?: boolean
          muted?: boolean
          chat_blocked?: boolean
        }
        Update: {
          alive?: boolean
          joined_at?: string
          name?: string
          ready?: boolean
          removed?: boolean
          room_id?: string
          silenced?: boolean
          user_id?: string
          spectator?: boolean
          muted?: boolean
          chat_blocked?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "mafia_players_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "mafia_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      mafia_roles: {
        Row: {
          ability: string
          description: string
          faction: string
          id: string
          max_uses: number | null
          name: string
          portrait_index: number
        }
        ComputedFields: never
        Insert: {
          ability: string
          description: string
          faction: string
          id: string
          max_uses?: number | null
          name: string
          portrait_index: number
        }
        Update: {
          ability?: string
          description?: string
          faction?: string
          id?: string
          max_uses?: number | null
          name?: string
          portrait_index?: number
        }
        Relationships: []
      }
      mafia_rooms: {
        Row: {
          capacity: number
          code: string
          created_at: string
          deadline: string | null
          discussion_seconds: number
          host_id: string
          id: string
          mode: string
          phase: string
          round: number
          selected_roles: string[]
          title: string
          voting_seconds: number
          winner: string | null
          god_mode: boolean
          paused_at: string | null
          speaker_id: string | null
          speaker_until: string | null
          speaker_order: string[]
          turn_seconds: number
        }
        ComputedFields: never
        Insert: {
          capacity: number
          code?: string
          created_at?: string
          deadline?: string | null
          discussion_seconds?: number
          host_id: string
          id?: string
          mode: string
          phase?: string
          round?: number
          selected_roles?: string[]
          title: string
          voting_seconds?: number
          winner?: string | null
          god_mode?: boolean
          paused_at?: string | null
          speaker_id?: string | null
          speaker_until?: string | null
          speaker_order?: string[]
          turn_seconds?: number
        }
        Update: {
          capacity?: number
          code?: string
          created_at?: string
          deadline?: string | null
          discussion_seconds?: number
          host_id?: string
          id?: string
          mode?: string
          phase?: string
          round?: number
          selected_roles?: string[]
          title?: string
          voting_seconds?: number
          winner?: string | null
          god_mode?: boolean
          paused_at?: string | null
          speaker_id?: string | null
          speaker_until?: string | null
          speaker_order?: string[]
          turn_seconds?: number
        }
        Relationships: []
      }
      mafia_secrets: {
        Row: {
          result: string | null
          role_id: string | null
          room_id: string
          self_saved: boolean
          user_id: string
          uses: number
        }
        ComputedFields: never
        Insert: {
          result?: string | null
          role_id?: string | null
          room_id: string
          self_saved?: boolean
          user_id: string
          uses?: number
        }
        Update: {
          result?: string | null
          role_id?: string | null
          room_id?: string
          self_saved?: boolean
          user_id?: string
          uses?: number
        }
        Relationships: [
          {
            foreignKeyName: "mafia_secrets_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "mafia_roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mafia_secrets_room_id_user_id_fkey"
            columns: ["room_id", "user_id"]
            isOneToOne: true
            referencedRelation: "mafia_players"
            referencedColumns: ["room_id", "user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_index: number
          display_name: string
          games_played: number
          id: string
          wins: number
        }
        ComputedFields: never
        Insert: {
          avatar_index?: number
          display_name?: string
          games_played?: number
          id: string
          wins?: number
        }
        Update: {
          avatar_index?: number
          display_name?: string
          games_played?: number
          id?: string
          wins?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      mafia_voice_plan: {
        Args: { p_room: string }
        Returns: { user_id: string; name: string; channel: string; can_publish: boolean; can_subscribe: boolean }[]
      }
      mafia_voice_access: {
        Args: { p_room: string }
        Returns: { name: string; channel: string; can_publish: boolean; can_subscribe: boolean }[]
      }
      mafia_list_rooms: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          code: string
          title: string
          capacity: number
          mode: string
          phase: string
          discussion_seconds: number
          created_at: string
          player_count: number
          is_member: boolean
          joinable: boolean
        }[]
      }
      mafia_command: {
        Args: { p_action: string; p_data?: Json; p_room?: string }
        Returns: string
      }
      mafia_command_internal: {
        Args: { p_action: string; p_data?: Json; p_room?: string }
        Returns: string
      }
      mafia_join_by_code: {
        Args: { p_code: string; p_name: string }
        Returns: string
      }
      mafia_reveals: {
        Args: { p_room: string }
        Returns: {
          role_id: string
          user_id: string
        }[]
      }
      my_mafia_rooms: { Args: Record<PropertyKey, never>; Returns: string[] }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
