-- Keep full room state readable only by the host and active members.
ALTER TABLE public.mafia_rooms ENABLE ROW LEVEL SECURITY;
ALTER POLICY room_read ON public.mafia_rooms TO authenticated USING (host_id = (select auth.uid()) OR id IN (select public.my_mafia_rooms()));
REVOKE ALL ON TABLE public.mafia_rooms FROM anon;
REVOKE INSERT,UPDATE,DELETE ON TABLE public.mafia_rooms FROM authenticated;
GRANT SELECT ON TABLE public.mafia_rooms TO authenticated;

CREATE FUNCTION public.mafia_join_by_code(p_code text,p_name text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE room_id uuid;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'ابتدا وارد حساب خود شوید'; END IF;
IF p_code IS NULL OR upper(trim(p_code)) !~ '^[A-F0-9]{6}$' THEN RAISE EXCEPTION 'کد دعوت نامعتبر است'; END IF;
SELECT id INTO room_id FROM public.mafia_rooms WHERE code=upper(trim(p_code));
IF room_id IS NULL THEN RAISE EXCEPTION 'کد دعوت نامعتبر است'; END IF;
RETURN public.mafia_command_internal('join',room_id,jsonb_build_object('name',p_name));
END $$;
REVOKE ALL ON FUNCTION public.mafia_join_by_code(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mafia_join_by_code(text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.mafia_command(p_action text,p_room uuid DEFAULT NULL,p_data jsonb DEFAULT '{}') RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.mafia_rooms;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'ابتدا وارد حساب خود شوید'; END IF;
IF p_action NOT IN ('create','join') AND NOT EXISTS(SELECT 1 FROM public.mafia_players WHERE room_id=p_room AND user_id=auth.uid() AND NOT removed) THEN RAISE EXCEPTION 'عضو این اتاق نیستید'; END IF;
IF p_action='advance' THEN
SELECT * INTO r FROM public.mafia_rooms WHERE id=p_room FOR UPDATE;
IF p_data->>'phase' IS NULL OR p_data->>'round' IS NULL THEN RAISE EXCEPTION 'مرحله و دور لازم است'; END IF;
IF r.phase<>p_data->>'phase' OR r.round<>(p_data->>'round')::int THEN RETURN p_room; END IF;
END IF;
RETURN public.mafia_command_internal(p_action,p_room,p_data);
END $$;
REVOKE ALL ON FUNCTION public.mafia_command(text,uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mafia_command(text,uuid,jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.mafia_command_internal(text,uuid,jsonb) FROM PUBLIC,anon,authenticated;
COMMENT ON POLICY room_read ON public.mafia_rooms IS 'Only host or active room members may read full room state. Invitation codes are resolved by an authenticated join-only RPC.';
