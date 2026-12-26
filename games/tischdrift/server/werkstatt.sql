-- Autowerkstatt: Autos und Gegenstände online speichern (Supabase-Projekt „Revier", eigene Tabellen td_*).
-- Der Browser erreicht nur td_join, td_sync und td_logout, nie die Tabellen selbst. Mehrfach ausführbar.
create table if not exists td_users (
  id bigint generated always as identity primary key, name text not null, name_key text not null unique, pin_hash text not null,
  fails int not null default 0, locked_until timestamptz, created_at timestamptz not null default now(), seen_at timestamptz not null default now());
create table if not exists td_tokens (hash text primary key, user_id bigint not null references td_users on delete cascade, created_at timestamptz not null default now());
create index if not exists td_tokens_user on td_tokens (user_id);
-- kind: auto, ding (Garage und Regal), entwurf-auto, entwurf-ding (zuletzt offen). data ist JSON als Text, gone = gelöscht.
create table if not exists td_items (
  user_id bigint not null references td_users on delete cascade, kind text not null, name text not null, data text, t bigint not null, gone boolean not null default false,
  primary key (user_id, kind, name));
alter table td_users enable row level security; alter table td_tokens enable row level security; alter table td_items enable row level security;
revoke all on td_users, td_tokens, td_items from anon, authenticated;

create or replace function td__hash(p text) returns text language sql immutable set search_path = pg_catalog as $$ select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;

-- Anmelden. Unbekannter Name ohne p_create: err 'unknown', damit ein Tippfehler kein neues Konto anlegt.
create or replace function td_join(p_name text, p_pin text, p_create boolean default false) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare u td_users; v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'); v_token text;
begin
  if char_length(v_name) not between 2 and 20 then return '{"ok":false,"err":"name"}'; end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4,8}$' then return '{"ok":false,"err":"pin"}'; end if;
  select * into u from td_users where name_key = lower(v_name) for update;
  if found then
    if u.locked_until > now() then return '{"ok":false,"err":"locked"}'; end if;
    if u.pin_hash <> crypt(p_pin, u.pin_hash) then
      update td_users set fails = case when fails >= 4 then 0 else fails + 1 end, locked_until = case when fails >= 4 then now() + interval '10 minutes' end where id = u.id;
      return '{"ok":false,"err":"wrong"}';
    end if;
    if p_create then return '{"ok":false,"err":"taken"}'; end if;
    update td_users set fails = 0, locked_until = null, seen_at = now() where id = u.id;
  else
    if not coalesce(p_create, false) then return '{"ok":false,"err":"unknown"}'; end if;
    if (select count(*) from td_users) >= 500 or (select count(*) from td_users where created_at > now() - interval '1 hour') >= 30 then return '{"ok":false,"err":"full"}'; end if;
    insert into td_users (name, name_key, pin_hash) values (v_name, lower(v_name), crypt(p_pin, gen_salt('bf', 8))) on conflict (name_key) do nothing returning * into u;
    if u.id is null then return '{"ok":false,"err":"taken"}'; end if;
  end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into td_tokens (hash, user_id) values (td__hash(v_token), u.id);
  delete from td_tokens where user_id = u.id and hash not in (select hash from td_tokens where user_id = u.id order by created_at desc limit 20);
  return jsonb_build_object('ok', true, 'token', v_token, 'name', u.name);
end $$;

-- Abgleich: nimmt Änderungen an (die neuere gewinnt) und gibt den ganzen Bestand zurück.
create or replace function td_sync(p_token text, p_items jsonb default '[]') returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_user bigint; e jsonb; v_t bigint; v_now bigint := (extract(epoch from now()) * 1000)::bigint; v_gone boolean; v_data text;
begin
  select user_id into v_user from td_tokens where hash = td__hash(coalesce(p_token, ''));
  if v_user is null then return '{"ok":false,"err":"auth"}'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 200 then return '{"ok":false,"err":"data"}'; end if;
  perform 1 from td_users where id = v_user for update;
  update td_users set seen_at = now() where id = v_user;
  delete from td_items where user_id = v_user and gone and t < v_now - 15552000000;
  for e in select * from jsonb_array_elements(p_items) loop
    v_gone := coalesce((e ->> 'x')::boolean, false); v_data := case when v_gone then null else e ->> 'd' end; v_t := least((e ->> 't')::bigint, v_now + 60000);
    if coalesce(e ->> 'k', '') not in ('auto', 'ding', 'entwurf-auto', 'entwurf-ding') or char_length(coalesce(e ->> 'n', '')) > 40 or v_t is null then return '{"ok":false,"err":"data"}'; end if;
    if not v_gone and (v_data is null or octet_length(v_data) > 60000 or not (v_data is json object)) then return '{"ok":false,"err":"data"}'; end if;
    insert into td_items as i (user_id, kind, name, data, t, gone) values (v_user, e ->> 'k', coalesce(e ->> 'n', ''), v_data, v_t, v_gone)
      on conflict (user_id, kind, name) do update set data = excluded.data, t = excluded.t, gone = excluded.gone where excluded.t > i.t;
  end loop;
  if (select count(*) from td_items where user_id = v_user) > 400 then raise exception 'td_full'; end if;
  return jsonb_build_object('ok', true, 'items', (select coalesce(jsonb_agg(jsonb_build_object('k', kind, 'n', name, 'd', data, 't', t, 'x', gone) order by t desc), '[]') from td_items where user_id = v_user));
end $$;

create or replace function td_logout(p_token text) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin delete from td_tokens where hash = td__hash(coalesce(p_token, '')); return '{"ok":true}'; end $$;

revoke all on function td__hash(text), td_join(text, text, boolean), td_sync(text, jsonb), td_logout(text) from public, anon, authenticated;
grant execute on function td_join(text, text, boolean), td_sync(text, jsonb), td_logout(text) to anon, authenticated;

-- ---------- Strecken und Fotos (v0.4) ----------
-- td_abgleich ersetzt td_sync (bleibt für noch offene ältere Seiten) und schickt nur, was sich seit p_seit geändert hat.
alter table td_items add column if not exists rev bigint not null default 0;
create table if not exists td_photos (
  user_id bigint not null references td_users on delete cascade, id text not null, data text not null, created_at timestamptz not null default now(), primary key (user_id, id));
alter table td_photos enable row level security;
revoke all on td_photos from anon, authenticated;

create or replace function td_abgleich(p_token text, p_items jsonb default '[]', p_seit bigint default 0) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_user bigint; e jsonb; v_t bigint; v_now bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint; v_gone boolean; v_data text; v_kind text; v_alt text; v_weg text[] := '{}';
begin
  select user_id into v_user from td_tokens where hash = td__hash(coalesce(p_token, ''));
  if v_user is null then return '{"ok":false,"err":"auth"}'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 200 then return '{"ok":false,"err":"data"}'; end if;
  perform 1 from td_users where id = v_user for update;
  update td_users set seen_at = now() where id = v_user;
  for e in select * from jsonb_array_elements(p_items) loop
    v_kind := coalesce(e ->> 'k', ''); v_gone := coalesce((e ->> 'x')::boolean, false); v_data := case when v_gone then null else e ->> 'd' end; v_t := least((e ->> 't')::bigint, v_now + 60000);
    if v_kind not in ('auto', 'ding', 'strecke', 'entwurf-auto', 'entwurf-ding') or char_length(coalesce(e ->> 'n', '')) > 40 or v_t is null then return '{"ok":false,"err":"data"}'; end if;
    if not v_gone and (v_data is null or octet_length(v_data) > (case when v_kind = 'strecke' then 150000 else 60000 end) or not (v_data is json object)) then return '{"ok":false,"err":"data"}'; end if;
    if v_kind = 'strecke' then select data::jsonb -> 'foto' ->> 'id' into v_alt from td_items where user_id = v_user and kind = 'strecke' and name = coalesce(e ->> 'n', '') and not gone; if v_alt is not null then v_weg := v_weg || v_alt; end if; end if;
    insert into td_items as i (user_id, kind, name, data, t, gone, rev) values (v_user, v_kind, coalesce(e ->> 'n', ''), v_data, v_t, v_gone, v_now)
      on conflict (user_id, kind, name) do update set data = excluded.data, t = excluded.t, gone = excluded.gone, rev = excluded.rev where excluded.t > i.t;
  end loop;
  -- Fotos gelöschter oder ersetzter Strecken gehen sofort mit weg
  if cardinality(v_weg) > 0 then delete from td_photos f where f.user_id = v_user and f.id = any(v_weg)
    and not exists (select 1 from td_items i where i.user_id = v_user and i.kind = 'strecke' and not i.gone and i.data::jsonb -> 'foto' ->> 'id' = f.id); end if;
  if (select count(*) from td_items where user_id = v_user) > 400 then raise exception 'td_full'; end if;
  return jsonb_build_object('ok', true, 'jetzt', v_now, 'items', (select coalesce(jsonb_agg(jsonb_build_object('k', kind, 'n', name, 'd', data, 't', t, 'x', gone) order by t desc), '[]') from td_items
    where user_id = v_user and (coalesce(p_seit, 0) = 0 or rev >= p_seit - 10000)),
    -- Fotos, die zu einer Strecke fehlen: Wer sie hat, lädt sie hoch
    'fehlt', (select coalesce(jsonb_agg(distinct i.data::jsonb -> 'foto' ->> 'id'), '[]') from td_items i where i.user_id = v_user and i.kind = 'strecke' and not i.gone and i.data::jsonb -> 'foto' ->> 'id' <> ''
      and not exists (select 1 from td_photos f where f.user_id = v_user and f.id = i.data::jsonb -> 'foto' ->> 'id')));
end $$;

create or replace function td_foto(p_token text, p_id text, p_data text default null) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_user bigint; v_data text;
begin
  select user_id into v_user from td_tokens where hash = td__hash(coalesce(p_token, ''));
  if v_user is null then return '{"ok":false,"err":"auth"}'; end if;
  if coalesce(p_id, '') !~ '^[0-9a-f]{16,64}$' then return '{"ok":false,"err":"data"}'; end if;
  if p_data is null then
    select data into v_data from td_photos where user_id = v_user and id = p_id;
    return jsonb_build_object('ok', v_data is not null, 'data', v_data, 'err', case when v_data is null then 'weg' end);
  end if;
  if p_data !~ '^[A-Za-z0-9+/]+=*$' or length(p_data) > 2000000 then return '{"ok":false,"err":"data"}'; end if;
  perform 1 from td_users where id = v_user for update;
  delete from td_photos f where f.user_id = v_user and f.id <> p_id and f.created_at < now() - interval '1 hour'
    and not exists (select 1 from td_items i where i.user_id = v_user and i.kind = 'strecke' and not i.gone and position(f.id in i.data) > 0);
  if (select count(*) from td_photos where user_id = v_user and id <> p_id) >= 40 then return '{"ok":false,"err":"voll"}'; end if;
  insert into td_photos (user_id, id, data) values (v_user, p_id, p_data) on conflict (user_id, id) do nothing;
  return '{"ok":true}';
end $$;

revoke all on function td_abgleich(text, jsonb, bigint), td_foto(text, text, text) from public, anon, authenticated;
grant execute on function td_abgleich(text, jsonb, bigint), td_foto(text, text, text) to anon, authenticated;

-- Änderungszeit immer in der Datenbank setzen, auch wenn eine ältere Seite über td_sync schreibt
create or replace function td__rev() returns trigger language plpgsql set search_path = public, pg_temp as $$ begin new.rev := (extract(epoch from clock_timestamp()) * 1000)::bigint; return new; end $$;
revoke all on function td__rev() from public, anon, authenticated;
create or replace trigger td_items_rev before insert or update on td_items for each row execute function td__rev();

-- ---------- Rennen zu zweit ----------
-- Ein Raum hält 12 Stunden. Der Code ist zum Weitersagen, kanal ist der geheime Name des Live-Kanals (Supabase Realtime), den nur bekommt, wer im Raum ist.
create table if not exists td_raeume (
  code text primary key, kanal text not null, host bigint references td_users on delete cascade, host_sitz text not null, gast_sitz text,
  karte text not null, v int not null default 1, created_at timestamptz not null default now());
create index if not exists td_raeume_host on td_raeume (host);
alter table td_raeume enable row level security;
revoke all on td_raeume from anon, authenticated;

-- Eingebaute Strecken ({"eingebaut":"name"}) gehen ohne Konto, eigene nur mit Konto und hochgeladenem Foto. → null oder Fehlerwort
create or replace function td__karte_pruefen(p_user bigint, p_karte text) returns text language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
begin
  if p_karte is null or octet_length(p_karte) > 150000 or not (p_karte is json object) then return 'data'; end if;
  if p_karte::jsonb ? 'eingebaut' then return case when octet_length(p_karte) <= 200 and p_karte::jsonb ->> 'eingebaut' ~ '^[a-z0-9-]{1,20}$' then null else 'data' end; end if;
  if p_user is null then return 'auth'; end if;
  if not exists (select 1 from td_photos where user_id = p_user and id = p_karte::jsonb -> 'foto' ->> 'id') then return 'foto'; end if;
  return null;
end $$;

create or replace function td_raum_neu(p_token text, p_karte text) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_user bigint; v_err text; v_code text; v_sitz text := encode(gen_random_bytes(16), 'hex'); v_kanal text := encode(gen_random_bytes(16), 'hex'); v_b bytea; v_abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if coalesce(p_token, '') <> '' then
    select user_id into v_user from td_tokens where hash = td__hash(p_token);
    if v_user is null then return '{"ok":false,"err":"auth"}'; end if;
  end if;
  v_err := td__karte_pruefen(v_user, p_karte); if v_err is not null then return jsonb_build_object('ok', false, 'err', v_err); end if;
  delete from td_raeume where created_at < now() - interval '12 hours' or (v_user is not null and host = v_user);
  if v_user is null and (select count(*) from td_raeume where host is null) >= 500 then return '{"ok":false,"err":"voll"}'; end if;
  for i in 1..5 loop
    v_b := gen_random_bytes(6); v_code := '';
    for k in 0..5 loop v_code := v_code || substr(v_abc, get_byte(v_b, k) % length(v_abc) + 1, 1); end loop;
    insert into td_raeume (code, kanal, host, host_sitz, karte) values (v_code, v_kanal, v_user, td__hash(v_sitz), p_karte) on conflict do nothing;
    if found then return jsonb_build_object('ok', true, 'code', v_code, 'kanal', v_kanal, 'sitz', v_sitz, 'v', 1); end if;
  end loop;
  return '{"ok":false,"err":"voll"}';
end $$;

-- Eintreten oder mit dem alten Sitz zurückkommen. Es gibt einen Gastgeber und einen Gast.
create or replace function td_raum_rein(p_code text, p_sitz text default null) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare r td_raeume; v_rolle text; v_sitz text := p_sitz;
begin
  select * into r from td_raeume where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) and created_at > now() - interval '12 hours' for update;
  if r.code is null then return '{"ok":false,"err":"weg"}'; end if;
  if coalesce(p_sitz, '') <> '' and r.host_sitz = td__hash(p_sitz) then v_rolle := 'host';
  elsif coalesce(p_sitz, '') <> '' and r.gast_sitz = td__hash(p_sitz) then v_rolle := 'gast';
  elsif r.gast_sitz is null then v_rolle := 'gast'; v_sitz := encode(gen_random_bytes(16), 'hex'); update td_raeume set gast_sitz = td__hash(v_sitz) where code = r.code;
  else return '{"ok":false,"err":"voll"}'; end if;
  return jsonb_build_object('ok', true, 'code', r.code, 'rolle', v_rolle, 'sitz', v_sitz, 'kanal', r.kanal, 'v', r.v, 'karte', r.karte);
end $$;

create or replace function td_raum_foto(p_code text, p_sitz text) returns jsonb language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
declare v_data text;
begin
  select f.data into v_data from td_raeume r join td_photos f on f.user_id = r.host and f.id = r.karte::jsonb -> 'foto' ->> 'id'
    where r.code = p_code and r.created_at > now() - interval '12 hours' and td__hash(coalesce(p_sitz, '')) in (r.host_sitz, r.gast_sitz);
  return jsonb_build_object('ok', v_data is not null, 'data', v_data, 'err', case when v_data is null then 'weg' end);
end $$;

create or replace function td_raum_karte(p_code text, p_sitz text, p_karte text) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare r td_raeume; v_err text;
begin
  select * into r from td_raeume where code = p_code and host_sitz = td__hash(coalesce(p_sitz, '')) and created_at > now() - interval '12 hours' for update;
  if r.code is null then return '{"ok":false,"err":"weg"}'; end if;
  v_err := td__karte_pruefen(r.host, p_karte); if v_err is not null then return jsonb_build_object('ok', false, 'err', v_err); end if;
  update td_raeume set karte = p_karte, v = r.v + 1 where code = r.code;
  return jsonb_build_object('ok', true, 'v', r.v + 1);
end $$;

-- Verlassen: Der Gastgeber schließt den Raum, der Gast gibt seinen Platz frei. p_gast: Gastgeber gibt den Platz eines verschwundenen Gastes frei.
create or replace function td_raum_raus(p_code text, p_sitz text, p_gast boolean default false) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_h text := td__hash(coalesce(p_sitz, ''));
begin
  if p_gast then update td_raeume set gast_sitz = null where code = p_code and host_sitz = v_h;
  else delete from td_raeume where code = p_code and host_sitz = v_h; update td_raeume set gast_sitz = null where code = p_code and gast_sitz = v_h; end if;
  return '{"ok":true}';
end $$;

revoke all on function td__karte_pruefen(bigint, text), td_raum_neu(text, text), td_raum_rein(text, text), td_raum_foto(text, text), td_raum_karte(text, text, text), td_raum_raus(text, text, boolean) from public, anon, authenticated;
grant execute on function td_raum_neu(text, text), td_raum_rein(text, text), td_raum_foto(text, text), td_raum_karte(text, text, text), td_raum_raus(text, text, boolean) to anon, authenticated;

-- ---------- Rangliste und geteilte Strecken ----------
-- Eine geteilte Strecke ist nur ein Code auf die gespeicherte Strecke. Wer den Code hat, bekommt immer ihre neueste Fassung. Löscht der Besitzer sie, ist der Code tot.
create table if not exists td_strecken (
  code text primary key, user_id bigint not null references td_users on delete cascade, strecke text not null, created_at timestamptz not null default now(), unique (user_id, strecke));
-- Beste Zeit je Fahrer und Brett. brett: 'e:<eingebaute Strecke>:<Kennung>' oder 't:<Code>:<Kennung>'. Die Kennung ändert sich mit Linie, Runden und Hindernissen.
create table if not exists td_zeiten (
  nr bigint generated always as identity primary key, brett text not null, fahrer text not null, user_id bigint references td_users on delete cascade, name text not null,
  ms int not null, auto text, geist text, created_at timestamptz not null default now(), unique (brett, fahrer));
create index if not exists td_zeiten_brett on td_zeiten (brett, ms); create index if not exists td_zeiten_user on td_zeiten (user_id);
alter table td_strecken enable row level security; alter table td_zeiten enable row level security;
revoke all on td_strecken, td_zeiten from anon, authenticated;

create or replace function td_strecke_teilen(p_token text, p_strecke text, p_an boolean default true) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_user bigint; v_code text; v_b bytea; v_abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  select user_id into v_user from td_tokens where hash = td__hash(coalesce(p_token, '')); if v_user is null then return '{"ok":false,"err":"auth"}'; end if;
  if not p_an then
    select code into v_code from td_strecken where user_id = v_user and strecke = p_strecke; delete from td_zeiten where brett like 't:' || v_code || ':%'; delete from td_strecken where code = v_code; return '{"ok":true}';
  end if;
  if not exists (select 1 from td_items i join td_photos f on f.user_id = i.user_id and f.id = i.data::jsonb -> 'foto' ->> 'id' where i.user_id = v_user and i.kind = 'strecke' and not i.gone and i.data::jsonb ->> 'id' = p_strecke) then return '{"ok":false,"err":"foto"}'; end if;
  select code into v_code from td_strecken where user_id = v_user and strecke = p_strecke; if v_code is not null then return jsonb_build_object('ok', true, 'code', v_code); end if;
  for i in 1..5 loop
    v_b := gen_random_bytes(6); v_code := ''; for k in 0..5 loop v_code := v_code || substr(v_abc, get_byte(v_b, k) % length(v_abc) + 1, 1); end loop;
    if exists (select 1 from td_raeume where code = v_code) then continue; end if;
    insert into td_strecken (code, user_id, strecke) values (v_code, v_user, p_strecke) on conflict do nothing; if found then return jsonb_build_object('ok', true, 'code', v_code); end if;
  end loop;
  return '{"ok":false,"err":"voll"}';
end $$;

create or replace function td_strecke_hol(p_code text, p_foto boolean default false) returns jsonb language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
declare r record;
begin
  select s.code, i.data, u.name, f.data as foto into r from td_strecken s join td_users u on u.id = s.user_id join td_items i on i.user_id = s.user_id and i.kind = 'strecke' and not i.gone and i.data::jsonb ->> 'id' = s.strecke
    join td_photos f on f.user_id = s.user_id and f.id = i.data::jsonb -> 'foto' ->> 'id' where s.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) order by i.t desc limit 1;
  if r.code is null then return '{"ok":false,"err":"weg"}'; end if;
  return jsonb_build_object('ok', true, 'code', r.code, 'karte', r.data, 'von', r.name, 'foto', case when p_foto then r.foto end);
end $$;

-- Wer fragt? Mit Konto zählt das Konto, sonst die zufällige Kennung des Geräts
create or replace function td__fahrer(p_token text, p_geraet text) returns text language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select coalesce((select 'u' || user_id from td_tokens where hash = td__hash(coalesce(p_token, ''))), case when length(coalesce(p_geraet, '')) between 20 and 100 then 'g' || td__hash(p_geraet) end) $$;

create or replace function td_rangliste(p_brett text, p_token text default null, p_geraet text default null) returns jsonb language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
declare v_f text := td__fahrer(p_token, p_geraet);
begin
  return jsonb_build_object('ok', true, 'zahl', (select count(*) from td_zeiten where brett = p_brett),
    'liste', (select coalesce(jsonb_agg(jsonb_build_object('nr', nr, 'n', name, 'ms', ms, 'ich', fahrer = v_f, 'g', geist is not null) order by ms, nr), '[]') from (select * from td_zeiten where brett = p_brett order by ms, nr limit 30) q),
    'ich', (select jsonb_build_object('platz', (select count(*) + 1 from td_zeiten b where b.brett = p_brett and (b.ms, b.nr) < (a.ms, a.nr)), 'ms', ms) from td_zeiten a where brett = p_brett and fahrer = v_f));
end $$;

create or replace function td_zeit(p_brett text, p_token text, p_geraet text, p_name text, p_ms int, p_auto text, p_geist text) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_f text := td__fahrer(p_token, p_geraet); v_user bigint; v_n text := left(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'), 16);
begin
  if v_f is null or v_n = '' or p_ms is null or p_ms not between 3000 and 3600000 then return '{"ok":false,"err":"data"}'; end if;
  if coalesce(p_brett, '') !~ '^(e:[a-z0-9-]{1,20}|t:[A-Z2-9]{6}):[0-9a-z]{1,8}$' then return '{"ok":false,"err":"data"}'; end if;
  if left(p_brett, 1) = 't' and not exists (select 1 from td_strecken where code = substr(p_brett, 3, 6)) then return '{"ok":false,"err":"weg"}'; end if;
  if p_auto is not null and (octet_length(p_auto) > 4000 or not (p_auto is json object)) then return '{"ok":false,"err":"data"}'; end if;
  -- Der Geist muss zur Zeit passen: 20 Punkte je Sekunde
  if p_geist is not null and (octet_length(p_geist) > 60000 or not (p_geist is json array) or abs(jsonb_array_length(p_geist::jsonb) - p_ms / 50) > 40) then return '{"ok":false,"err":"data"}'; end if;
  if left(v_f, 1) = 'u' then v_user := substr(v_f, 2)::bigint;
    -- Zeiten, die dieses Gerät vor der Anmeldung gefahren hat, gehören jetzt zum Konto
    if length(coalesce(p_geraet, '')) >= 20 then if exists (select 1 from td_zeiten where brett = p_brett and fahrer = v_f) then delete from td_zeiten where brett = p_brett and fahrer = 'g' || td__hash(p_geraet); else update td_zeiten set fahrer = v_f, user_id = v_user where brett = p_brett and fahrer = 'g' || td__hash(p_geraet); end if; end if; end if;
  if (select count(*) from td_zeiten) >= 5000 and not exists (select 1 from td_zeiten where brett = p_brett and fahrer = v_f) then return '{"ok":false,"err":"voll"}'; end if;
  insert into td_zeiten as z (brett, fahrer, user_id, name, ms, auto, geist) values (p_brett, v_f, v_user, v_n, p_ms, p_auto, p_geist)
    on conflict (brett, fahrer) do update set name = excluded.name, auto = case when excluded.ms < z.ms then excluded.auto else z.auto end, geist = case when excluded.ms < z.ms then excluded.geist else z.geist end, created_at = case when excluded.ms < z.ms then now() else z.created_at end, ms = least(z.ms, excluded.ms);
  delete from td_zeiten where nr in (select nr from td_zeiten where brett = p_brett order by ms, nr offset 200); update td_zeiten set geist = null where geist is not null and nr in (select nr from td_zeiten where brett = p_brett order by ms, nr offset 10); -- Geister nur für die ersten 10
  return td_rangliste(p_brett, p_token, p_geraet);
end $$;

create or replace function td_geist(p_nr bigint) returns jsonb language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select coalesce((select jsonb_build_object('ok', geist is not null, 'n', name, 'ms', ms, 'auto', auto, 'geist', geist) from td_zeiten where nr = p_nr), '{"ok":false,"err":"weg"}') $$;

-- Eigenen Eintrag löschen, oder als Besitzer der Strecke jeden
create or replace function td_zeit_weg(p_nr bigint, p_token text, p_geraet text default null) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  delete from td_zeiten z where nr = p_nr and (fahrer = td__fahrer(p_token, p_geraet) or exists (select 1 from td_strecken s join td_tokens t on t.user_id = s.user_id where t.hash = td__hash(coalesce(p_token, '')) and z.brett like 't:' || s.code || ':%'));
  return jsonb_build_object('ok', found);
end $$;

-- Räume gehen auch mit geteilten Strecken ({"geteilt":"CODE"}), ohne Konto
create or replace function td__karte_pruefen(p_user bigint, p_karte text) returns text language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
begin
  if p_karte is null or octet_length(p_karte) > 150000 or not (p_karte is json object) then return 'data'; end if;
  if p_karte::jsonb ? 'eingebaut' then return case when octet_length(p_karte) <= 200 and p_karte::jsonb ->> 'eingebaut' ~ '^[a-z0-9-]{1,20}$' then null else 'data' end; end if;
  if p_karte::jsonb ? 'geteilt' then return case when octet_length(p_karte) <= 200 and exists (select 1 from td_strecken where code = p_karte::jsonb ->> 'geteilt') then null else 'data' end; end if;
  if p_user is null then return 'auth'; end if;
  if not exists (select 1 from td_photos where user_id = p_user and id = p_karte::jsonb -> 'foto' ->> 'id') then return 'foto'; end if;
  return null;
end $$;

revoke all on function td_strecke_teilen(text, text, boolean), td_strecke_hol(text, boolean), td__fahrer(text, text), td_rangliste(text, text, text), td_zeit(text, text, text, text, int, text, text), td_geist(bigint), td_zeit_weg(bigint, text, text) from public, anon, authenticated;
grant execute on function td_strecke_teilen(text, text, boolean), td_strecke_hol(text, boolean), td_rangliste(text, text, text), td_zeit(text, text, text, text, int, text, text), td_geist(bigint), td_zeit_weg(bigint, text, text) to anon, authenticated;
