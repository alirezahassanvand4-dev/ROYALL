-- Expose only the minimum fields needed by the authenticated lobby.
-- Waiting rooms are discoverable; in-progress rooms are visible only to their members/host.
CREATE OR REPLACE FUNCTION public.mafia_list_rooms()
RETURNS TABLE (
  id uuid,
  code text,
  title text,
  capacity integer,
  mode text,
  phase text,
  discussion_seconds integer,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT r.id, r.code, r.title, r.capacity, r.mode, r.phase,
         r.discussion_seconds, r.created_at
  FROM public.mafia_rooms AS r
  WHERE auth.uid() IS NOT NULL
    AND r.phase <> 'finished'
    AND (
      r.phase = 'waiting'
      OR r.host_id = auth.uid()
      OR EXISTS (
        SELECT 1
        FROM public.mafia_players AS p
        WHERE p.room_id = r.id
          AND p.user_id = auth.uid()
          AND p.removed = false
      )
    )
  ORDER BY r.created_at DESC
  LIMIT 60;
$$;

REVOKE ALL ON FUNCTION public.mafia_list_rooms() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mafia_list_rooms() TO authenticated;
COMMENT ON FUNCTION public.mafia_list_rooms() IS
  'Returns minimal lobby fields for waiting rooms visible in the lobby and in-progress rooms the current user belongs to. The lobby intentionally exposes waiting-room codes because those rooms are directly joinable from the public lobby.';
