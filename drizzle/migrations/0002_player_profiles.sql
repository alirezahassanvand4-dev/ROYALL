-- Extend the existing ROYAL public.profiles table; do not recreate it.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS display_name text NOT NULL DEFAULT 'بازیکن',
  ADD COLUMN IF NOT EXISTS avatar_index integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS games_played integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS wins integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_display_name_length_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_display_name_length_check
      CHECK (char_length(display_name) BETWEEN 1 AND 30);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_avatar_index_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_avatar_index_check
      CHECK (avatar_index BETWEEN 0 AND 20);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_games_played_nonnegative_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_games_played_nonnegative_check
      CHECK (games_played >= 0);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_wins_nonnegative_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_wins_nonnegative_check
      CHECK (wins >= 0 AND wins <= games_played);
  END IF;
END
$$;

-- Keep existing ROYAL grants and RLS policies unchanged.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.mafia_new_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles(id)
  VALUES (NEW.id)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION public.mafia_new_profile() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS mafia_profile_signup ON auth.users;
CREATE TRIGGER mafia_profile_signup
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.mafia_new_profile();

INSERT INTO public.profiles(id)
SELECT id FROM auth.users
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.mafia_match_stats()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.phase = 'finished'
     AND OLD.phase <> 'finished'
     AND NEW.winner IS DISTINCT FROM 'closed' THEN
    UPDATE public.profiles AS f
    SET games_played = f.games_played + 1,
        wins = f.wins + CASE
          WHEN q.faction = NEW.winner
            OR z.role_id = NEW.winner
            OR (z.role_id IN ('survivor', 'witch') AND p.alive)
          THEN 1 ELSE 0 END
    FROM public.mafia_players AS p
    JOIN public.mafia_secrets AS z
      ON z.room_id = p.room_id AND z.user_id = p.user_id
    JOIN public.mafia_roles AS q
      ON q.id = z.role_id
    WHERE p.room_id = NEW.id
      AND f.id = p.user_id
      AND NOT p.removed;
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION public.mafia_match_stats() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS mafia_stats ON public.mafia_rooms;
CREATE TRIGGER mafia_stats
AFTER UPDATE ON public.mafia_rooms
FOR EACH ROW EXECUTE FUNCTION public.mafia_match_stats();
