-- Guard phase advancement against stale clients.
ALTER FUNCTION public.mafia_command(text,uuid,jsonb) RENAME TO mafia_command_internal;
REVOKE ALL ON FUNCTION public.mafia_command_internal(text,uuid,jsonb) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.mafia_command(p_action text,p_room uuid DEFAULT NULL,p_data jsonb DEFAULT '{}') RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.mafia_rooms;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'ابتدا وارد حساب خود شوید'; END IF;
IF p_action='advance' THEN
SELECT * INTO r FROM public.mafia_rooms WHERE id=p_room FOR UPDATE;
IF p_data->>'phase' IS NULL OR p_data->>'round' IS NULL THEN RAISE EXCEPTION 'مرحله و دور لازم است'; END IF;
IF r.phase<>p_data->>'phase' OR r.round<>(p_data->>'round')::int THEN RETURN p_room; END IF;
END IF;
RETURN public.mafia_command_internal(p_action,p_room,p_data);
END $$;
REVOKE ALL ON FUNCTION public.mafia_command(text,uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mafia_command(text,uuid,jsonb) TO authenticated;
