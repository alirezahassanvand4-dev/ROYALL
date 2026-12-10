CREATE FUNCTION public.mafia_command(p_action text,p_room uuid DEFAULT NULL,p_data jsonb DEFAULT '{}') RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid(); r public.mafia_rooms; me public.mafia_players; s public.mafia_secrets; role public.mafia_roles; n int; m int; t int; k int; x uuid; target uuid; deck text[]; picked text[]; i int; rec record; victim uuid; protected uuid[]; blocked uuid[]; kills uuid[]; highest int; tied int;
BEGIN
IF u IS NULL THEN RAISE EXCEPTION 'ابتدا وارد حساب خود شوید'; END IF;
IF p_action='create' THEN
INSERT INTO public.mafia_rooms(host_id,title,capacity,mode,discussion_seconds,voting_seconds,selected_roles) VALUES(u,trim(p_data->>'title'),(p_data->>'capacity')::int,p_data->>'mode',coalesce((p_data->>'discussion')::int,120),coalesce((p_data->>'voting')::int,45),ARRAY(SELECT jsonb_array_elements_text(coalesce(p_data->'roles','[]')))) RETURNING * INTO r;
INSERT INTO public.mafia_players(room_id,user_id,name) VALUES(r.id,u,trim(p_data->>'name')); RETURN r.id; END IF;
SELECT * INTO r FROM public.mafia_rooms WHERE id=p_room FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'اتاق پیدا نشد'; END IF;
SELECT * INTO me FROM public.mafia_players WHERE room_id=r.id AND user_id=u AND NOT removed;
IF p_action='join' THEN
IF r.phase<>'waiting' THEN IF me.user_id IS NOT NULL THEN RETURN r.id; END IF; RAISE EXCEPTION 'بازی آغاز شده است'; END IF;
IF EXISTS(SELECT 1 FROM public.mafia_players WHERE room_id=r.id AND user_id=u AND removed) THEN RAISE EXCEPTION 'از این اتاق حذف شده‌اید'; END IF;
SELECT count(*) INTO n FROM public.mafia_players WHERE room_id=r.id AND NOT removed;
IF me.user_id IS NULL AND n>=r.capacity THEN RAISE EXCEPTION 'اتاق تکمیل است'; END IF;
INSERT INTO public.mafia_players(room_id,user_id,name) VALUES(r.id,u,trim(p_data->>'name')) ON CONFLICT(room_id,user_id) DO NOTHING; RETURN r.id; END IF;
IF me.user_id IS NULL THEN RAISE EXCEPTION 'عضو این اتاق نیستید'; END IF;
IF p_action IN ('start','end','restart','kick','settings') AND r.host_id<>u THEN RAISE EXCEPTION 'فقط میزبان اجازه دارد'; END IF;
IF p_action='leave' THEN
IF r.host_id=u THEN UPDATE public.mafia_rooms SET phase='finished',winner='closed',deadline=null WHERE id=r.id; END IF;
UPDATE public.mafia_players SET removed=true,alive=false WHERE room_id=r.id AND user_id=u; RETURN r.id;
ELSIF p_action='ready' THEN
IF r.phase<>'waiting' THEN RAISE EXCEPTION 'بازی آغاز شده است'; END IF;
UPDATE public.mafia_players SET ready=NOT ready WHERE room_id=r.id AND user_id=u;
ELSIF p_action='settings' THEN
IF r.phase<>'waiting' THEN RAISE EXCEPTION 'تنظیمات فقط پیش از بازی'; END IF;
SELECT count(*) INTO n FROM public.mafia_players WHERE room_id=r.id AND NOT removed;
IF (p_data->>'capacity')::int<n THEN RAISE EXCEPTION 'ظرفیت کمتر از تعداد اعضا است'; END IF;
UPDATE public.mafia_rooms SET capacity=(p_data->>'capacity')::int,mode=p_data->>'mode',discussion_seconds=(p_data->>'discussion')::int,voting_seconds=(p_data->>'voting')::int,selected_roles=ARRAY(SELECT jsonb_array_elements_text(coalesce(p_data->'roles','[]'))) WHERE id=r.id;
ELSIF p_action='kick' THEN
IF r.phase<>'waiting' THEN RAISE EXCEPTION 'حذف بازیکن فقط پیش از بازی'; END IF;
x:=(p_data->>'target')::uuid; IF x=u THEN RAISE EXCEPTION 'میزبان حذف نمی‌شود'; END IF;
UPDATE public.mafia_players SET removed=true,alive=false WHERE room_id=r.id AND user_id=x;
ELSIF p_action='end' THEN UPDATE public.mafia_rooms SET phase='finished',winner='closed',deadline=null WHERE id=r.id;
ELSIF p_action='restart' THEN
IF r.phase<>'finished' THEN RAISE EXCEPTION 'ابتدا بازی را پایان دهید'; END IF;
DELETE FROM public.mafia_actions WHERE room_id=r.id; DELETE FROM public.mafia_secrets WHERE room_id=r.id;
UPDATE public.mafia_players SET alive=true,ready=false,silenced=false WHERE room_id=r.id AND NOT removed;
UPDATE public.mafia_rooms SET phase='waiting',round=0,winner=null,deadline=null WHERE id=r.id;
ELSIF p_action='start' THEN
IF r.phase<>'waiting' THEN RAISE EXCEPTION 'بازی آغاز شده است'; END IF;
SELECT count(*),count(*) FILTER(WHERE ready) INTO n,t FROM public.mafia_players WHERE room_id=r.id AND NOT removed;
IF n<5 OR n>r.capacity OR n<>t THEN RAISE EXCEPTION 'حداقل ۵ بازیکن و آمادگی همه لازم است'; END IF;
m:=greatest(1,n/3);
IF cardinality(r.selected_roles)>0 THEN deck:=r.selected_roles;
IF cardinality(deck)<>n THEN RAISE EXCEPTION 'تعداد نقش‌ها باید برابر بازیکنان باشد'; END IF;
IF EXISTS(SELECT 1 FROM unnest(deck) d WHERE NOT EXISTS(SELECT 1 FROM public.mafia_roles WHERE id=d)) THEN RAISE EXCEPTION 'نقش نامعتبر'; END IF;
SELECT count(*) FILTER(WHERE faction='mafia'),count(*) FILTER(WHERE faction='town'),count(*) FILTER(WHERE faction='independent') INTO m,t,k FROM unnest(deck) d JOIN public.mafia_roles q ON q.id=d;
IF m<1 OR m*2>=n OR t<=m OR k>greatest(1,n/6) THEN RAISE EXCEPTION 'ترکیب نقش‌ها نامتعادل است'; END IF;
IF EXISTS(SELECT 1 FROM unnest(deck) d WHERE d NOT IN ('citizen','mafia') GROUP BY d HAVING count(*)>1) THEN RAISE EXCEPTION 'نقش ویژه تکراری است'; END IF;
ELSE deck:=ARRAY['godfather','detective','doctor'];
FOR i IN 2..m LOOP deck:=array_append(deck,'mafia'); END LOOP;
IF r.mode IN ('advanced','custom') AND n>=8 THEN deck:=array_append(deck,'sniper'); END IF;
IF r.mode IN ('advanced','custom') AND n>=10 THEN deck:=array_append(deck,'mayor'); END IF;
WHILE cardinality(deck)<n LOOP deck:=array_append(deck,'citizen'); END LOOP; END IF;
SELECT array_agg(d ORDER BY gen_random_uuid()) INTO picked FROM unnest(deck) d; i:=1;
FOR rec IN SELECT user_id FROM public.mafia_players WHERE room_id=r.id AND NOT removed ORDER BY joined_at LOOP
INSERT INTO public.mafia_secrets(room_id,user_id,role_id) VALUES(r.id,rec.user_id,picked[i]); i:=i+1; END LOOP;
UPDATE public.mafia_rooms SET phase='night',round=1,deadline=now()+make_interval(secs=>CASE WHEN r.mode='fast' THEN 30 ELSE 60 END) WHERE id=r.id;
ELSIF p_action='chat' THEN
IF NOT me.alive OR me.silenced OR r.phase='night' THEN RAISE EXCEPTION 'در این مرحله اجازه گفت‌وگو ندارید'; END IF;
IF EXISTS(SELECT 1 FROM public.mafia_messages WHERE room_id=r.id AND user_id=u AND created_at>now()-interval '1 second') THEN RAISE EXCEPTION 'کمی صبر کنید'; END IF;
INSERT INTO public.mafia_messages(room_id,user_id,name,body) VALUES(r.id,u,me.name,trim(p_data->>'body'));
ELSIF p_action IN ('vote','ability') THEN
IF NOT me.alive THEN RAISE EXCEPTION 'بازیکن حذف‌شده نمی‌تواند اقدام کند'; END IF;
IF r.deadline<=now() THEN RAISE EXCEPTION 'زمان این مرحله پایان یافته'; END IF;
target:=(p_data->>'target')::uuid;
IF NOT EXISTS(SELECT 1 FROM public.mafia_players WHERE room_id=r.id AND user_id=target AND alive AND NOT removed) THEN RAISE EXCEPTION 'هدف نامعتبر'; END IF;
SELECT * INTO s FROM public.mafia_secrets WHERE room_id=r.id AND user_id=u;
SELECT * INTO role FROM public.mafia_roles WHERE id=s.role_id;
IF p_action='vote' THEN
IF r.phase<>'voting' OR target=u THEN RAISE EXCEPTION 'رأی نامعتبر'; END IF;
INSERT INTO public.mafia_actions VALUES(r.id,r.round,r.phase,u,target,'vote');
ELSE
IF r.phase<>'night' OR role.ability='none' THEN RAISE EXCEPTION 'توانایی در دسترس نیست'; END IF;
IF role.max_uses IS NOT NULL AND s.uses>=role.max_uses THEN RAISE EXCEPTION 'توانایی تمام شده است'; END IF;
IF role.ability<>'save' AND target=u THEN RAISE EXCEPTION 'نمی‌توانید خود را انتخاب کنید'; END IF;
IF role.ability='save' AND target=u AND s.self_saved AND s.role_id<>'survivor' THEN RAISE EXCEPTION 'نجات خود فقط یک بار'; END IF;
IF s.role_id='survivor' AND target<>u THEN RAISE EXCEPTION 'بازمانده فقط خودش را نجات می‌دهد'; END IF;
IF role.faction='mafia' AND role.ability='kill' AND EXISTS(SELECT 1 FROM public.mafia_secrets z JOIN public.mafia_roles q ON q.id=z.role_id WHERE z.room_id=r.id AND z.user_id=target AND q.faction='mafia') THEN RAISE EXCEPTION 'هدف هم‌تیمی است'; END IF;
IF s.role_id='mafia_doctor' AND NOT EXISTS(SELECT 1 FROM public.mafia_secrets z JOIN public.mafia_roles q ON q.id=z.role_id WHERE z.room_id=r.id AND z.user_id=target AND q.faction='mafia') THEN RAISE EXCEPTION 'فقط مافیا را نجات دهید'; END IF;
INSERT INTO public.mafia_actions VALUES(r.id,r.round,r.phase,u,target,role.ability);
END IF;
ELSIF p_action='advance' THEN
IF r.phase IN ('waiting','finished') THEN RAISE EXCEPTION 'مرحله قابل تغییر نیست'; END IF;
IF now()<r.deadline AND r.host_id<>u THEN RAISE EXCEPTION 'هنوز زمان باقی است'; END IF;
IF r.phase='discussion' THEN
UPDATE public.mafia_rooms SET phase='voting',deadline=now()+make_interval(secs=>r.voting_seconds) WHERE id=r.id; RETURN r.id;
ELSIF r.phase='voting' THEN
SELECT max(score) INTO highest FROM (SELECT a.target_id,sum(CASE WHEN z.role_id='mayor' THEN 2 ELSE 1 END)::int score FROM public.mafia_actions a JOIN public.mafia_secrets z ON z.room_id=a.room_id AND z.user_id=a.user_id WHERE a.room_id=r.id AND a.round=r.round AND a.phase='voting' GROUP BY a.target_id) v;
SELECT count(*),min(target_id::text)::uuid INTO tied,victim FROM (SELECT a.target_id FROM public.mafia_actions a JOIN public.mafia_secrets z ON z.room_id=a.room_id AND z.user_id=a.user_id WHERE a.room_id=r.id AND a.round=r.round AND a.phase='voting' GROUP BY a.target_id HAVING sum(CASE WHEN z.role_id='mayor' THEN 2 ELSE 1 END)=highest) v;
IF tied=1 THEN
UPDATE public.mafia_players SET alive=false WHERE room_id=r.id AND user_id=victim;
IF EXISTS(SELECT 1 FROM public.mafia_secrets WHERE room_id=r.id AND user_id=victim AND role_id='jester') THEN UPDATE public.mafia_rooms SET phase='finished',winner='jester',deadline=null WHERE id=r.id; RETURN r.id; END IF;
END IF;
UPDATE public.mafia_rooms SET phase='night',round=round+1,deadline=now()+make_interval(secs=>CASE WHEN r.mode='fast' THEN 30 ELSE 60 END) WHERE id=r.id;
ELSE
UPDATE public.mafia_players SET silenced=false WHERE room_id=r.id;
SELECT coalesce(array_agg(target_id),'{}') INTO blocked FROM public.mafia_actions WHERE room_id=r.id AND round=r.round AND phase='night' AND ability='block';
SELECT coalesce(array_agg(target_id),'{}') INTO protected FROM public.mafia_actions WHERE room_id=r.id AND round=r.round AND phase='night' AND ability='save' AND NOT user_id=ANY(blocked);
kills:='{}';
SELECT a.target_id INTO victim FROM public.mafia_actions a JOIN public.mafia_secrets z ON z.room_id=a.room_id AND z.user_id=a.user_id JOIN public.mafia_roles q ON q.id=z.role_id WHERE a.room_id=r.id AND a.round=r.round AND a.phase='night' AND a.ability='kill' AND q.faction='mafia' AND NOT a.user_id=ANY(blocked) GROUP BY a.target_id ORDER BY count(*) DESC,a.target_id LIMIT 1;
IF victim IS NOT NULL THEN kills:=array_append(kills,victim); END IF;
FOR rec IN SELECT a.*,z.role_id,q.faction FROM public.mafia_actions a JOIN public.mafia_secrets z ON z.room_id=a.room_id AND z.user_id=a.user_id JOIN public.mafia_roles q ON q.id=z.role_id WHERE a.room_id=r.id AND a.round=r.round AND a.phase='night' AND NOT a.user_id=ANY(blocked) LOOP
UPDATE public.mafia_secrets SET uses=uses+1,self_saved=self_saved OR (rec.ability='save' AND rec.user_id=rec.target_id) WHERE room_id=r.id AND user_id=rec.user_id;
IF rec.ability='kill' AND rec.faction='independent' THEN kills:=array_append(kills,rec.target_id);
ELSIF rec.ability='shoot' THEN
kills:=array_append(kills,rec.target_id);
IF EXISTS(SELECT 1 FROM public.mafia_secrets z JOIN public.mafia_roles q ON q.id=z.role_id WHERE z.room_id=r.id AND z.user_id=rec.target_id AND q.faction='town') THEN kills:=array_append(kills,rec.user_id); END IF;
ELSIF rec.ability='silence' THEN UPDATE public.mafia_players SET silenced=true WHERE room_id=r.id AND user_id=rec.target_id;
ELSIF rec.ability='recruit' THEN UPDATE public.mafia_secrets SET role_id='mafia',result='شما به گروه مافیا پیوستید' WHERE room_id=r.id AND user_id=rec.target_id AND role_id='citizen';
ELSIF rec.ability='inspect' THEN
SELECT CASE WHEN rec.role_id='detective' AND z.role_id='godfather' THEN 'شهروند' WHEN q.faction='mafia' THEN 'مافیا' WHEN q.faction='town' THEN 'شهروند' ELSE 'مستقل' END INTO role.description FROM public.mafia_secrets z JOIN public.mafia_roles q ON q.id=z.role_id WHERE z.room_id=r.id AND z.user_id=rec.target_id;
UPDATE public.mafia_secrets SET result='نتیجه بررسی: '||role.description WHERE room_id=r.id AND user_id=rec.user_id;
ELSIF rec.ability='track' THEN
SELECT p.name INTO role.description FROM public.mafia_actions a JOIN public.mafia_players p ON p.room_id=a.room_id AND p.user_id=a.target_id WHERE a.room_id=r.id AND a.round=r.round AND a.phase='night' AND a.user_id=rec.target_id;
UPDATE public.mafia_secrets SET result='هدف ردیابی: '||coalesce(role.description,'بدون اقدام') WHERE room_id=r.id AND user_id=rec.user_id;
END IF; END LOOP;
FOREACH victim IN ARRAY kills LOOP
IF NOT victim=ANY(protected) THEN
SELECT user_id INTO x FROM public.mafia_actions WHERE room_id=r.id AND round=r.round AND phase='night' AND ability='guard' AND target_id=victim AND NOT user_id=ANY(blocked) LIMIT 1;
UPDATE public.mafia_players SET alive=false WHERE room_id=r.id AND user_id=coalesce(x,victim);
END IF; END LOOP;
UPDATE public.mafia_rooms SET phase='discussion',deadline=now()+make_interval(secs=>r.discussion_seconds) WHERE id=r.id;
END IF;
SELECT count(*) FILTER(WHERE q.faction='mafia'),count(*) FILTER(WHERE q.faction='town'),count(*) FILTER(WHERE z.role_id='serial_killer'),count(*) INTO m,t,k,n FROM public.mafia_players p JOIN public.mafia_secrets z ON z.room_id=p.room_id AND z.user_id=p.user_id JOIN public.mafia_roles q ON q.id=z.role_id WHERE p.room_id=r.id AND p.alive AND NOT p.removed;
IF k>0 AND n<=2 THEN UPDATE public.mafia_rooms SET phase='finished',winner='serial_killer',deadline=null WHERE id=r.id;
ELSIF m=0 AND k=0 THEN UPDATE public.mafia_rooms SET phase='finished',winner='town',deadline=null WHERE id=r.id;
ELSIF m>=n-m AND k=0 THEN UPDATE public.mafia_rooms SET phase='finished',winner='mafia',deadline=null WHERE id=r.id; END IF;
ELSE RAISE EXCEPTION 'دستور نامعتبر'; END IF;
RETURN r.id;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'اقدام شما قبلاً ثبت شده است'; END $$;
REVOKE ALL ON FUNCTION public.mafia_command(text,uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mafia_command(text,uuid,jsonb) TO authenticated;
CREATE FUNCTION public.mafia_reveals(p_room uuid) RETURNS TABLE(user_id uuid,role_id text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT z.user_id,z.role_id FROM public.mafia_secrets z JOIN public.mafia_rooms r ON r.id=z.room_id WHERE z.room_id=p_room AND p_room IN (SELECT public.my_mafia_rooms()) AND (r.phase='finished' OR (EXISTS(SELECT 1 FROM public.mafia_secrets mine JOIN public.mafia_roles q ON q.id=mine.role_id WHERE mine.room_id=p_room AND mine.user_id=auth.uid() AND q.faction='mafia') AND z.role_id IN (SELECT id FROM public.mafia_roles WHERE faction='mafia'))) $$;
REVOKE ALL ON FUNCTION public.mafia_reveals(uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.mafia_reveals(uuid) TO authenticated;
