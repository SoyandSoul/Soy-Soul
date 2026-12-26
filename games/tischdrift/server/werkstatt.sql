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
