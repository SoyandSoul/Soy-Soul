-- Revier – Datenbank für den Mehrspieler-Modus (Supabase) · Stand v0.3
-- ---------------------------------------------------------------------------
-- So geht's: In Supabase links auf "SQL Editor", dieses komplette Skript einfügen, "Run" drücken.
-- Unten erscheint eine Zeile mit  gruppencode  und  admin_schluessel  – beide notieren.
-- Das Skript darf mehrfach laufen (z. B. nach einem Update), Spielstände bleiben erhalten.
--
-- Sicherheit: Alle Tabellen sind von außen gesperrt. Zugriff geht nur über acht Funktionen
-- revier_join / _sync / _claim / _track / _avatar / _since / _spot / _admin, die Token bzw. Admin-Schlüssel prüfen.
-- Gespeichert werden Flächen: geschlossene Runden und, wenn jemand das einschaltet, seine Strecken als schmale Streifen.

create schema if not exists extensions;
create extension if not exists postgis with schema extensions;
set search_path = public, extensions;

create table if not exists revier_config (
  id int primary key default 1 check (id = 1),
  invite text not null, admin_key text not null,
  rev bigint not null default 1, field_rev bigint not null default 1,
  month text not null, epoch timestamptz not null default now(),
  srid int not null, field_name text not null, field geometry not null, field_area float8 not null,
  settings jsonb not null default '{}'
);
create table if not exists revier_players (
  id bigint generated always as identity primary key,
  name text not null, name_key text not null unique, color text not null,
  pin_hash text not null, fails int not null default 0, locked_until timestamptz,
  active boolean not null default true, created_at timestamptz not null default now(), last_seen timestamptz,
  rev bigint not null default 1, geom geometry, area float8 not null default 0
);
create table if not exists revier_tokens (
  hash text primary key, player_id bigint not null references revier_players on delete cascade, created_at timestamptz not null default now()
);
create table if not exists revier_claims (
  id bigint generated always as identity primary key,
  player_id bigint references revier_players on delete cascade,      -- null = Fläche gelöscht (Admin)
  kind text not null default 'walk', uid text unique,
  geom geometry(Geometry, 4326) not null, gained float8 not null default 0, size float8 not null default 0,
  stolen jsonb not null default '[]', walked_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists revier_seasons (
  id bigint generated always as identity primary key,
  month text not null, standings jsonb not null, total float8 not null, closed_at timestamptz not null default now()
);
create table if not exists revier_history (            -- Fläche je Spieler und Tag, für das Verlaufs-Diagramm
  day date not null, player_id bigint not null references revier_players on delete cascade, area float8 not null, primary key (day, player_id)
);
alter table revier_config  add column if not exists month_start timestamptz not null default now();
alter table revier_players add column if not exists avatar text;
alter table revier_players add column if not exists avatar_rev bigint not null default 0;
alter table revier_players add column if not exists life jsonb not null default '{}';   -- Summen aus abgeschlossenen Monaten
alter table revier_claims  add column if not exists len float8 not null default 0;       -- Umfang der Runde in m
create table if not exists revier_work   (id bigint, player_id bigint, geom geometry not null);   -- Zwischenspeicher beim Neuaufbau
create table if not exists revier_pieces (player_id bigint, geom geometry not null);
create index if not exists revier_work_geom on revier_work using gist (geom);
create index if not exists revier_claims_created on revier_claims (created_at);
alter table revier_work enable row level security;
alter table revier_pieces enable row level security;
alter table revier_history enable row level security;
alter table revier_config  enable row level security;
alter table revier_players enable row level security;
alter table revier_tokens  enable row level security;
alter table revier_claims  enable row level security;
alter table revier_seasons enable row level security;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on revier_config, revier_players, revier_tokens, revier_claims, revier_seasons, revier_history, revier_work, revier_pieces from anon, authenticated;
  end if;
end $$;

-- ---------- Helfer ----------
create or replace function revier__hash(t text) returns text language sql immutable as
$$ select encode(sha256(convert_to('revier:' || t, 'UTF8')), 'hex') $$;

create or replace function revier__code(n int) returns text language plpgsql volatile as $$
declare o text := ''; b bytea;
begin
  while length(o) < n loop
    b := sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8'));
    o := o || substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + get_byte(b, 0) % 31, 1);
  end loop;
  return o;
end $$;

create or replace function revier__month() returns text language sql stable as
$$ select to_char(now() at time zone 'Europe/Berlin', 'YYYY-MM') $$;

create or replace function revier__setting(k text, d float8) returns float8 language sql stable set search_path = public, extensions as
$$ select coalesce((settings ->> k)::float8, d) from revier_config where id = 1 $$;

create or replace function revier__utm(g geometry) returns int language sql immutable set search_path = public, extensions as
$$ select case when st_y(st_centroid(g)) >= 0 then 32600 else 32700 end + least(60, 1 + floor((st_x(st_centroid(g)) + 180) / 6)::int) $$;

-- nur die Flächen-Anteile behalten (Overlays liefern manchmal zusätzlich Linien/Punkte)
create or replace function revier__poly(g geometry) returns geometry language sql immutable set search_path = public, extensions as
$$ select st_collectionextract(st_makevalid(g), 3) $$;

create or replace function revier__drop_small(g geometry, m float8) returns geometry language sql immutable set search_path = public, extensions as
$$ select st_multi(st_collect(d.geom)) from st_dump(revier__poly(g)) d where st_area(d.geom) >= m $$;

-- aus einer gelaufenen Linie [[lon,lat],…] die umschlossene Fläche machen
create or replace function revier__shape(p_ring jsonb, p_srid int) returns geometry language plpgsql stable set search_path = public, extensions as $$
declare l geometry; g geometry;
begin
  if jsonb_typeof(p_ring) <> 'array' or jsonb_array_length(p_ring) < 3 or jsonb_array_length(p_ring) > 8000 then return null; end if;
  select st_makeline(array_agg(st_setsrid(st_makepoint((e ->> 0)::float8, (e ->> 1)::float8), 4326) order by n)) into l
    from jsonb_array_elements(p_ring) with ordinality t(e, n);
  l := st_transform(l, p_srid);
  l := st_addpoint(l, st_startpoint(l));
  select st_unaryunion(st_collectionextract(st_polygonize(x.geom), 3)) into g from (select st_node(l) as geom) x;
  if g is null then return null; end if;
  -- dünne Zipfel weg (Hin- und Rückweg auf derselben Straße)
  g := st_buffer(st_buffer(g, -5, 'join=mitre mitre_limit=2'), 5, 'join=mitre mitre_limit=2');
  return revier__drop_small(st_makevalid(g), 100);
end $$;

-- aus einer Strecke [[lon,lat],…] einen Streifen machen
create or replace function revier__strip(p_line jsonb, p_srid int, p_width float8) returns geometry language plpgsql stable set search_path = public, extensions as $$
declare l geometry;
begin
  if jsonb_typeof(p_line) <> 'array' or jsonb_array_length(p_line) < 2 or jsonb_array_length(p_line) > 3000 then return null; end if;
  select st_makeline(array_agg(st_setsrid(st_makepoint((e ->> 0)::float8, (e ->> 1)::float8), 4326) order by n)) into l
    from jsonb_array_elements(p_line) with ordinality t(e, n);
  l := st_simplify(st_transform(l, p_srid), 1);
  if l is null or st_length(l) < 5 then return null; end if;
  return revier__poly(st_buffer(l, p_width / 2, 'endcap=square join=mitre mitre_limit=2'));
end $$;

-- Fläche in die Karte eintragen. p_player null = löschen. p_min = kleinste gewertete Fläche. Gibt {gained, size, stolen} zurück.
-- Gerechnet wird nur im Umkreis der neuen Fläche, damit es auch bei großen Reviere-Netzen schnell bleibt.
drop function if exists revier__apply(bigint, geometry);
create or replace function revier__apply(p_player bigint, g geometry, p_min float8 default 0) returns jsonb language plpgsql set search_path = public, extensions as $$
declare c revier_config; r record; v_new geometry; v_a float8; v_old float8 := 0; v_own geometry; v_box geometry; v_near geometry; v_others geometry; v_stolen jsonb := '[]';
begin
  select * into c from revier_config where id = 1;
  g := revier__drop_small(st_intersection(g, c.field, 0.05), 1);
  if g is null then return jsonb_build_object('gained', 0, 'size', 0, 'stolen', v_stolen, 'why', 'outside'); end if;
  if p_player is not null and st_area(g) < p_min then
    return jsonb_build_object('gained', 0, 'size', st_area(g), 'stolen', v_stolen, 'why', 'small'); end if;
  for r in select id, geom, area from revier_players where id is distinct from p_player and geom is not null and geom && g and st_intersects(geom, g) loop
    v_new := revier__drop_small(st_difference(r.geom, g, 0.05), 20);
    v_a := coalesce(st_area(v_new), 0);
    if r.area - v_a < 0.5 then continue; end if;
    update revier_players set geom = v_new, area = v_a, rev = c.rev where id = r.id;
    v_stolen := v_stolen || jsonb_build_object('id', r.id, 'm2', round(r.area - v_a));
  end loop;
  if p_player is null then return jsonb_build_object('gained', 0, 'size', st_area(g), 'stolen', v_stolen); end if;
  select geom, area into v_own, v_old from revier_players where id = p_player;
  -- schmale Lücken zur eigenen Nachbarfläche schließen, ohne in fremdes Gebiet zu wachsen
  v_near := g;
  if v_own is not null then
    v_box := st_expand(st_envelope(g), 15);
    v_near := revier__poly(st_union(g, revier__poly(st_intersection(v_own, v_box, 0.05)), 0.05));
    v_near := revier__poly(st_buffer(st_buffer(v_near, 4, 'join=mitre mitre_limit=2'), -4, 'join=mitre mitre_limit=2'));
    v_near := revier__poly(st_union(v_near, g, 0.05));
  end if;
  select revier__poly(st_union(revier__poly(st_intersection(geom, st_expand(st_envelope(v_near), 1), 0.05)))) into v_others
    from revier_players where id <> p_player and geom is not null and geom && v_near and st_intersects(geom, v_near);
  if v_others is not null and not st_isempty(v_others) then v_near := revier__poly(st_difference(v_near, v_others, 0.05)); end if;
  v_near := revier__poly(st_intersection(v_near, c.field, 0.05));
  v_near := revier__poly(st_simplifypreservetopology(v_near, 0.3));
  v_new := revier__drop_small(case when v_own is null then v_near else st_union(v_own, v_near, 0.05) end, 20);
  v_a := coalesce(st_area(v_new), 0);
  update revier_players set geom = v_new, area = v_a, rev = c.rev where id = p_player;
  return jsonb_build_object('gained', greatest(0, round(v_a - v_old)), 'size', round(st_area(g)), 'stolen', v_stolen);
end $$;

create or replace function revier__today() returns date language sql stable as $$ select (now() at time zone 'Europe/Berlin')::date $$;

-- Tagesstand aller Spieler festhalten, deren Fläche sich gerade geändert hat
create or replace function revier__log() returns void language sql set search_path = public, extensions as $$
  insert into revier_history (day, player_id, area)
  select revier__today(), p.id, p.area from revier_players p where p.rev = (select rev from revier_config where id = 1)
  on conflict (day, player_id) do update set area = excluded.area $$;

-- Statistik je Spieler für den laufenden Monat
create or replace function revier__stats() returns table (id bigint, s jsonb) language sql stable set search_path = public, extensions as $$
  with c as (
    select k.*, coalesce(k.walked_at, k.created_at) at time zone 'Europe/Berlin' t,
      (select coalesce(sum((e ->> 'm2')::float8), 0) from jsonb_array_elements(k.stolen) e) st
    from revier_claims k where k.player_id is not null and k.created_at >= (select month_start from revier_config where id = 1)
  ), a as (
    select player_id, count(*) filter (where kind <> 'line') rounds, sum(gained) gained, sum(st) stolen, max(size) filter (where kind <> 'line') best, sum(len) len, count(distinct t::date) days,
      count(*) filter (where kind <> 'line' and extract(hour from t) between 4 and 6) early, count(*) filter (where kind <> 'line' and (extract(hour from t) >= 22 or extract(hour from t) < 4)) night
    from c where kind in ('walk', 'test', 'line') group by player_id
  ), l as (
    select (e ->> 'id')::bigint pid, sum((e ->> 'm2')::float8) lost from c, jsonb_array_elements(c.stolen) e group by 1
  )
  select p.id, jsonb_build_object('rounds', coalesce(a.rounds, 0), 'gained', round(coalesce(a.gained, 0)), 'stolen', round(coalesce(a.stolen, 0)), 'lost', round(coalesce(l.lost, 0)),
    'best', round(coalesce(a.best, 0)), 'len', round(coalesce(a.len, 0)), 'days', coalesce(a.days, 0), 'early', coalesce(a.early, 0), 'night', coalesce(a.night, 0))
  from revier_players p left join a on a.player_id = p.id left join l on l.pid = p.id $$;

-- zwei Statistiken zusammenzählen („best“ ist ein Höchstwert, der Rest sind Summen)
create or replace function revier__merge(a jsonb, b jsonb) returns jsonb language sql immutable as $$
  select coalesce(jsonb_object_agg(k, case when k = 'best' then greatest(coalesce((a ->> k)::float8, 0), coalesce((b ->> k)::float8, 0))
    else coalesce((a ->> k)::float8, 0) + coalesce((b ->> k)::float8, 0) end), '{}')
  from (select jsonb_object_keys(a) k union select jsonb_object_keys(b)) x $$;

-- Karte neu aufbauen (nach Rückgängig, Spieler gelöscht, neues Spielfeld). p_region null = überall.
-- Kachel für Kachel, die neueste Eroberung zuerst: Was sie bedeckt, ist vergeben, ältere bekommen nur noch den Rest.
drop function if exists revier__replay();
create or replace function revier__replay(p_region geometry default null) returns void language plpgsql set search_path = public, extensions as $$
declare c revier_config; v_reg geometry; v_rem geometry; v_pc geometry; t record; r record; v_new geometry;
begin
  update revier_config set rev = rev + 1 where id = 1 returning * into c;
  v_reg := case when p_region is null then c.field else revier__poly(st_intersection(c.field, st_buffer(p_region, 6, 'join=mitre'), 0.05)) end;
  delete from revier_work where true; delete from revier_pieces where true;
  insert into revier_work select k.id, k.player_id, x.g from revier_claims k, lateral (select revier__poly(st_transform(k.geom, c.srid)) g) x where k.created_at >= c.epoch and x.g && v_reg;
  for t in select g.geom from st_squaregrid(600, v_reg) g where st_intersects(g.geom, v_reg) loop
    v_rem := revier__poly(st_intersection(t.geom, v_reg, 0.05));
    for r in select player_id, geom from revier_work where geom && v_rem order by id desc loop
      exit when st_isempty(v_rem);
      v_pc := revier__poly(st_intersection(v_rem, r.geom, 0.05));
      if st_isempty(v_pc) then continue; end if;
      if r.player_id is not null then insert into revier_pieces values (r.player_id, v_pc); end if;
      v_rem := revier__poly(st_difference(v_rem, r.geom, 0.05));
    end loop;
  end loop;
  for r in select p.id, p.geom, (select st_union(q.geom, 0.05) from revier_pieces q where q.player_id = p.id) pcs from revier_players p loop
    v_new := case when p_region is null or r.geom is null then null when st_intersects(r.geom, v_reg) then revier__poly(st_difference(r.geom, v_reg, 0.05)) else r.geom end;
    v_new := revier__drop_small(case when v_new is null then r.pcs when r.pcs is null then v_new else st_union(v_new, r.pcs, 0.05) end, 20);
    update revier_players set geom = v_new, area = coalesce(st_area(v_new), 0), rev = c.rev where id = r.id;
  end loop;
  delete from revier_work where true; delete from revier_pieces where true;
  perform revier__log();
end $$;

create or replace function revier__standings() returns jsonb language sql stable set search_path = public, extensions as
$$ select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'color', color, 'area', round(area)) order by area desc, id), '[]')
   from revier_players where active and area > 0 $$;

create or replace function revier__close(p_month text, p_archive boolean) returns void language plpgsql set search_path = public, extensions as $$
declare v_s jsonb := revier__standings();
begin
  if p_archive and jsonb_array_length(v_s) > 0 then
    update revier_players p set life = revier__merge(p.life, x.s || jsonb_build_object('months', case when p.area > 0 then 1 else 0 end, 'wins', case when p.id = (v_s -> 0 ->> 'id')::bigint then 1 else 0 end))
      from revier__stats() x where x.id = p.id;
    insert into revier_seasons (month, standings, total) values (p_month, v_s, (select sum((e ->> 'area')::float8) from jsonb_array_elements(v_s) e));
  end if;
  if not p_archive or revier__setting('clearMonthly', 1) = 1 then
    delete from revier_claims where true;
    update revier_config set epoch = now() where id = 1;
    update revier_players set geom = null, area = 0, rev = (select rev + 1 from revier_config where id = 1) where true;
  end if;
  delete from revier_history where true;
  update revier_config set rev = rev + 1, month = revier__month(), month_start = now() where id = 1;
end $$;

-- Monatswechsel: passiert automatisch beim ersten Zugriff im neuen Monat
create or replace function revier__roll() returns void language plpgsql set search_path = public, extensions as $$
declare m text;
begin
  select month into m from revier_config where id = 1;
  if m <> revier__month() then
    select month into m from revier_config where id = 1 for update;
    if m <> revier__month() then perform revier__close(m, true); end if;
  end if;
end $$;

create or replace function revier__auth(p_token text) returns bigint language sql stable set search_path = public, extensions as
$$ select p.id from revier_tokens t join revier_players p on p.id = t.player_id where t.hash = revier__hash(p_token) and p.active $$;

create or replace function revier__geo(g geometry) returns jsonb language sql stable set search_path = public, extensions as
$$ select case when g is null then null else st_asgeojson(st_transform(g, 4326), 6)::jsonb end $$;

-- ---------- Funktionen für die App ----------

-- Anmelden: neuer Name = neuer Spieler, bekannter Name + richtige PIN = wieder drin (auch auf zweitem Gerät)
create or replace function revier_join(p_invite text, p_name text, p_pin text, p_color text) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare c revier_config; p revier_players; v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'); v_token text;
begin
  select * into c from revier_config where id = 1 for update;
  if upper(trim(coalesce(p_invite, ''))) <> c.invite then perform pg_sleep(0.4); return '{"ok":false,"err":"invite"}'; end if;
  if char_length(v_name) not between 2 and 20 then return '{"ok":false,"err":"name"}'; end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4,8}$' then return '{"ok":false,"err":"pin"}'; end if;
  select * into p from revier_players where name_key = lower(v_name);
  if found then
    if not p.active then return '{"ok":false,"err":"blocked"}'; end if;
    if p.locked_until > now() then return '{"ok":false,"err":"locked"}'; end if;
    if p.pin_hash <> revier__hash(p.id || ':' || p_pin) then
      update revier_players set fails = case when fails >= 4 then 0 else fails + 1 end,
        locked_until = case when fails >= 4 then now() + interval '10 minutes' end where id = p.id;
      return '{"ok":false,"err":"taken"}';
    end if;
    update revier_players set fails = 0, locked_until = null where id = p.id;
  else
    if coalesce(p_color, '') !~ '^#[0-9a-fA-F]{6}$' then return '{"ok":false,"err":"color"}'; end if;
    if exists (select 1 from revier_players where lower(color) = lower(p_color)) then
      return jsonb_build_object('ok', false, 'err', 'color', 'taken', (select jsonb_agg(color) from revier_players)); end if;
    update revier_config set rev = rev + 1 where id = 1 returning * into c;
    insert into revier_players (name, name_key, color, pin_hash, rev) values (v_name, lower(v_name), lower(p_color), '', c.rev) returning * into p;
    update revier_players set pin_hash = revier__hash(p.id || ':' || p_pin) where id = p.id;
  end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into revier_tokens (hash, player_id) values (revier__hash(v_token), p.id);
  return jsonb_build_object('ok', true, 'token', v_token, 'id', p.id, 'name', p.name, 'color', p.color);
end $$;

create or replace function revier__snapshot(p_since bigint) returns jsonb language plpgsql stable set search_path = public, extensions as $$
declare c revier_config;
begin
  select * into c from revier_config where id = 1;
  if c.rev = p_since then return jsonb_build_object('ok', true, 'rev', c.rev, 'same', true); end if;
  return jsonb_build_object('ok', true, 'rev', c.rev, 'month', c.month, 'settings', c.settings,
    'fieldName', c.field_name, 'fieldArea', round(c.field_area),
    'field', case when c.field_rev > p_since then st_asgeojson(st_transform(c.field, 4326), 5)::jsonb end,
    'now', now(), 'v', 3,
    'stats', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'm', x.s, 'l', p.life, 'since', p.created_at, 'parts', coalesce(st_numgeometries(p.geom), 0))), '[]')
              from revier_players p join revier__stats() x on x.id = p.id where p.active),
    'duels', (select coalesce(jsonb_agg(d), '[]') from (
                select k.player_id a, (e ->> 'id')::bigint b, round(sum((e ->> 'm2')::float8)) m2 from revier_claims k, jsonb_array_elements(k.stolen) e
                where k.player_id is not null and k.created_at >= c.month_start group by 1, 2) d),
    'history', (select coalesce(jsonb_agg(jsonb_build_array(day, player_id, round(area)) order by day), '[]') from revier_history),
    'avatars', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'img', avatar)), '[]') from revier_players where avatar_rev > p_since),
    'ids', (select coalesce(jsonb_agg(id), '[]') from revier_players where active),
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'color', color, 'area', round(area), 'geom', revier__geo(geom))), '[]')
                from revier_players where active and rev > p_since),
    'feed', (select coalesce(jsonb_agg(f order by f ->> 'at' desc), '[]') from (
               (select jsonb_build_object('id', id, 'player', player_id, 'gained', round(gained), 'stolen', stolen, 'kind', kind, 'at', created_at) f
                from revier_claims where player_id is not null and kind <> 'line' and gained >= 100 order by id desc limit 40)
               union all
               (select jsonb_build_object('id', max(k.id), 'player', k.player_id, 'kind', 'line', 'at', max(k.created_at), 'gained', round(sum(k.gained)), 'len', round(sum(k.len)), 'day', k.d,
                  'stolen', (select coalesce(jsonb_agg(jsonb_build_object('id', x.pid, 'm2', x.m2)), '[]') from (
                     select (e ->> 'id')::bigint pid, sum((e ->> 'm2')::float8) m2 from revier_claims q, jsonb_array_elements(q.stolen) e
                     where q.player_id = k.player_id and q.kind = 'line' and q.created_at >= c.month_start and (q.created_at at time zone 'Europe/Berlin')::date = k.d group by 1) x)) f
                from (select *, (created_at at time zone 'Europe/Berlin')::date d from revier_claims where kind = 'line' and created_at >= greatest(c.month_start, now() - interval '7 days')) k
                group by k.player_id, k.d having sum(k.gained) >= 1 order by max(k.created_at) desc limit 30)) x),
    'seasons', (select coalesce(jsonb_agg(jsonb_build_object('month', month, 'standings', standings, 'total', total) order by id desc), '[]')
                from (select * from revier_seasons order by id desc limit 24) s));
end $$;

-- Spielstand holen: liefert nur, was sich seit p_since geändert hat
create or replace function revier_sync(p_token text, p_since bigint default 0) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_id bigint := revier__auth(p_token);
begin
  if v_id is null then return '{"ok":false,"err":"auth"}'; end if;
  perform revier__roll();
  update revier_players set last_seen = now() where id = v_id and (last_seen is null or last_seen < now() - interval '2 minutes');
  return revier__snapshot(p_since) || jsonb_build_object('me', v_id);
end $$;

-- Eine gelaufene Runde einreichen. p_uid verhindert doppeltes Zählen bei schlechtem Netz.
drop function if exists revier_claim(text, jsonb, text, timestamptz);
create or replace function revier_claim(p_token text, p_ring jsonb, p_uid text, p_at timestamptz default now(), p_strips boolean default false) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp set statement_timeout = '20s' as $$
declare v_id bigint := revier__auth(p_token); c revier_config; g geometry; j jsonb; v_max float8;
begin
  if v_id is null then return '{"ok":false,"err":"auth"}'; end if;
  perform revier__roll();
  select * into c from revier_config where id = 1 for update;
  if exists (select 1 from revier_claims where uid = p_uid) then return '{"ok":true,"gained":0,"why":"double"}'; end if;
  g := revier__shape(p_ring, c.srid);
  if g is null then return '{"ok":true,"gained":0,"why":"small"}'; end if;
  v_max := revier__setting('maxArea', 0);
  if v_max > 0 and st_area(g) > v_max then return '{"ok":true,"gained":0,"why":"big"}'; end if;
  update revier_config set rev = rev + 1 where id = 1;
  j := revier__apply(v_id, g, revier__setting('minArea', 500));
  if j ? 'why' then update revier_config set rev = rev - 1 where id = 1; return j || '{"ok":true}'; end if;
  insert into revier_claims (player_id, uid, geom, gained, size, stolen, walked_at, len)
    values (v_id, p_uid, st_transform(g, 4326), (j ->> 'gained')::float8, (j ->> 'size')::float8, j -> 'stolen', least(p_at, now()), case when p_strips then 0 else st_perimeter(g) end);   -- wer Strecken teilt, bekommt die Länge schon darüber
  perform revier__log();
  return j || '{"ok":true}';
end $$;

-- Eine Strecke einreichen: wird als Streifen (Standard 15 m breit) eingetragen
create or replace function revier_track(p_token text, p_line jsonb, p_uid text, p_at timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp set statement_timeout = '20s' as $$
declare v_id bigint := revier__auth(p_token); c revier_config; g geometry; j jsonb; v_w float8; v_len float8;
begin
  if v_id is null then return '{"ok":false,"err":"auth"}'; end if;
  perform revier__roll();
  select * into c from revier_config where id = 1 for update;
  v_w := revier__setting('stripWidth', 15);
  if v_w <= 0 then return '{"ok":true,"gained":0,"why":"off"}'; end if;
  if exists (select 1 from revier_claims where uid = p_uid) then return '{"ok":true,"gained":0,"why":"double"}'; end if;
  g := revier__strip(p_line, c.srid, v_w);
  if g is null then return '{"ok":true,"gained":0,"why":"small"}'; end if;
  update revier_config set rev = rev + 1 where id = 1;
  j := revier__apply(v_id, g);
  if j ? 'why' then update revier_config set rev = rev - 1 where id = 1; return j || '{"ok":true}'; end if;
  v_len := greatest(0, st_area(st_intersection(g, c.field)) / v_w - v_w);   -- ohne die Kappen an beiden Enden
  insert into revier_claims (player_id, kind, uid, geom, gained, size, stolen, walked_at, len)
    values (v_id, 'line', p_uid, st_transform(g, 4326), (j ->> 'gained')::float8, (j ->> 'size')::float8, j -> 'stolen', least(p_at, now()), v_len);
  perform revier__log();
  return j || jsonb_build_object('ok', true, 'len', round(v_len));
end $$;

-- Profilbild setzen oder entfernen (null). Die App verkleinert es vorher auf 192 × 192.
create or replace function revier_avatar(p_token text, p_img text) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_id bigint := revier__auth(p_token); v_rev bigint;
begin
  if v_id is null then return '{"ok":false,"err":"auth"}'; end if;
  if p_img is not null and (length(p_img) > 60000 or p_img !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+=*$') then return '{"ok":false,"err":"img"}'; end if;
  update revier_config set rev = rev + 1 where id = 1 returning rev into v_rev;
  update revier_players set avatar = p_img, avatar_rev = v_rev where id = v_id;
  return '{"ok":true}';
end $$;

-- Was ist seit dem letzten Öffnen passiert?
create or replace function revier_since(p_token text, p_at timestamptz) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_id bigint := revier__auth(p_token); v_from timestamptz;
begin
  if v_id is null then return '{"ok":false,"err":"auth"}'; end if;
  select greatest(p_at, month_start) into v_from from revier_config where id = 1;
  return jsonb_build_object('ok', true,
    'rounds', (select count(*) from revier_claims where player_id = v_id and kind <> 'line' and created_at > v_from),
    'len', (select round(coalesce(sum(len), 0)) from revier_claims where player_id = v_id and kind = 'line' and created_at > v_from),
    'gained', (select round(coalesce(sum(gained), 0)) from revier_claims where player_id = v_id and created_at > v_from),
    'took', (select coalesce(jsonb_agg(x order by x.m2 desc), '[]') from (select (e ->> 'id')::bigint id, round(sum((e ->> 'm2')::float8)) m2
             from revier_claims k, jsonb_array_elements(k.stolen) e where k.player_id = v_id and k.created_at > v_from group by 1) x),
    'lost', (select coalesce(jsonb_agg(x order by x.m2 desc), '[]') from (select k.player_id id, round(sum((e ->> 'm2')::float8)) m2
             from revier_claims k, jsonb_array_elements(k.stolen) e where (e ->> 'id')::bigint = v_id and k.created_at > v_from group by 1) x));
end $$;

-- Wer hat diese Stelle der Karte wann erobert?
create or replace function revier_spot(p_token text, p_lon float8, p_lat float8) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if revier__auth(p_token) is null then return '{"ok":false,"err":"auth"}'; end if;
  return jsonb_build_object('ok', true, 'log', (select coalesce(jsonb_agg(x order by x.id desc), '[]') from (
    select id, player_id player, kind, created_at at, round(size) size from revier_claims
    where created_at >= (select epoch from revier_config where id = 1) and st_intersects(geom, st_setsrid(st_makepoint(p_lon, p_lat), 4326)) order by id desc limit 6) x));
end $$;

-- ---------- Admin ----------
create or replace function revier_admin(p_key text, p_action text, p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp set statement_timeout = '55s' as $$
declare c revier_config; g geometry; j jsonb; v_id bigint; v_txt text; v_player bigint;
begin
  select * into c from revier_config where id = 1 for update;
  if coalesce(upper(trim(p_key)), '') <> c.admin_key then perform pg_sleep(0.6); return '{"ok":false,"err":"key"}'; end if;
  perform revier__roll();
  v_id := (p_data ->> 'id')::bigint;
  case p_action
  when 'state' then
    j := revier__snapshot(coalesce((p_data ->> 'since')::bigint, 0));
    if not (j ? 'same') then
      j := j || jsonb_build_object('invite', c.invite,
        'roster', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'color', color, 'active', active, 'area', round(area), 'avatar', avatar is not null,
                     'lastSeen', last_seen, 'created', created_at, 'claims', (select count(*) from revier_claims k where k.player_id = p.id and k.kind <> 'line'), 'len', (select round(coalesce(sum(len), 0)) from revier_claims k where k.player_id = p.id)) order by area desc, id), '[]') from revier_players p),
        'claims', (select coalesce(jsonb_agg(x order by (x ->> 'id')::bigint desc), '[]') from (
                     select jsonb_build_object('id', id, 'player', player_id, 'kind', kind, 'gained', round(gained), 'size', round(size), 'at', created_at,
                       'geom', st_asgeojson(st_simplifypreservetopology(geom, 0.00002), 5)::jsonb) x
                     from (select * from (select * from revier_claims where kind <> 'line' order by id desc limit 100) q1
                           union all select * from (select * from revier_claims where kind = 'line' order by id desc limit 100) q2) z) y));
    end if;
    return j;
  when 'settings' then
    update revier_config set settings = settings || (p_data -> 'settings'), rev = rev + 1 where id = 1;
  when 'player_edit' then
    v_txt := regexp_replace(trim(coalesce(p_data ->> 'name', '')), '\s+', ' ', 'g');
    if char_length(v_txt) not between 2 and 20 then return '{"ok":false,"err":"name"}'; end if;
    if exists (select 1 from revier_players where name_key = lower(v_txt) and id <> v_id) then return '{"ok":false,"err":"taken"}'; end if;
    if (p_data ->> 'color') !~ '^#[0-9a-fA-F]{6}$' or exists (select 1 from revier_players where lower(color) = lower(p_data ->> 'color') and id <> v_id) then return '{"ok":false,"err":"color"}'; end if;
    update revier_config set rev = rev + 1 where id = 1 returning * into c;
    update revier_players set name = v_txt, name_key = lower(v_txt), color = lower(p_data ->> 'color'),
      active = coalesce((p_data ->> 'active')::boolean, active), rev = c.rev where id = v_id;
  when 'player_pin' then
    v_txt := lpad((get_byte(decode(replace(gen_random_uuid()::text, '-', ''), 'hex'), 0) * 256 + get_byte(decode(replace(gen_random_uuid()::text, '-', ''), 'hex'), 1))::text, 5, '0');
    update revier_players set pin_hash = revier__hash(id || ':' || v_txt), fails = 0, locked_until = null where id = v_id;
    delete from revier_tokens where player_id = v_id;
    return jsonb_build_object('ok', true, 'pin', v_txt);
  when 'avatar_delete' then
    update revier_config set rev = rev + 1 where id = 1 returning * into c;
    update revier_players set avatar = null, avatar_rev = c.rev where id = v_id;
  when 'player_delete' then
    select st_union(st_transform(geom, c.srid)) into g from revier_claims where player_id = v_id;
    delete from revier_players where id = v_id;
    if g is not null then perform revier__replay(g); else update revier_config set rev = rev + 1 where id = 1; end if;
  when 'paint' then   -- Fläche von Hand vergeben (player) oder freigeben (player = null)
    g := case when p_data ? 'line' then revier__strip(p_data -> 'line', c.srid, greatest(1, revier__setting('stripWidth', 15))) else revier__shape(p_data -> 'ring', c.srid) end;
    if g is null then return '{"ok":false,"err":"shape"}'; end if;
    v_player := (p_data ->> 'player')::bigint;
    update revier_config set rev = rev + 1 where id = 1;
    j := revier__apply(v_player, g, case when p_data ? 'line' then 0 else 50 end);
    if j ? 'why' then return j || '{"ok":false,"err":"shape"}'; end if;
    insert into revier_claims (player_id, kind, geom, gained, size, stolen, len)
      values (v_player, case when v_player is null then 'erase' when p_data ? 'line' then 'line' else coalesce(p_data ->> 'kind', 'admin') end, st_transform(g, 4326), (j ->> 'gained')::float8, (j ->> 'size')::float8, j -> 'stolen', case when p_data ? 'line' then greatest(0, st_area(g) / greatest(1, revier__setting('stripWidth', 15)) - revier__setting('stripWidth', 15)) else 0 end);
    perform revier__log();
    return j || '{"ok":true}';
  when 'claim_delete' then
    delete from revier_claims where id = v_id returning st_transform(geom, c.srid) into g;
    if g is not null then perform revier__replay(g); end if;
  when 'field' then
    g := st_makevalid(st_setsrid(st_geomfromgeojson(p_data ->> 'geojson'), 4326));
    g := st_multi(st_collectionextract(g, 3));
    if g is null or st_isempty(g) then return '{"ok":false,"err":"shape"}'; end if;
    update revier_config set srid = revier__utm(g), field = st_transform(g, revier__utm(g)), field_area = st_area(st_transform(g, revier__utm(g))),
      field_name = left(coalesce(p_data ->> 'name', 'Spielfeld'), 60), field_rev = rev + 1, rev = rev + 1 where id = 1;
    perform revier__replay();
  when 'season_close' then perform revier__close(c.month, true);
  when 'season_reset' then perform revier__close(c.month, false);
  when 'season_delete' then
    delete from revier_seasons where id = (select id from revier_seasons where month = p_data ->> 'month' order by id desc limit 1);
    update revier_config set rev = rev + 1 where id = 1;
  when 'new_invite' then update revier_config set invite = revier__code(6), rev = rev + 1 where id = 1;
  when 'new_key' then update revier_config set admin_key = revier__code(12) where id = 1 returning admin_key into v_txt;
    return jsonb_build_object('ok', true, 'key', v_txt);
  else return '{"ok":false,"err":"action"}';
  end case;
  return '{"ok":true}';
end $$;

-- ---------- Rechte: nur diese App-Funktionen sind von außen aufrufbar ----------
do $$ declare f record; begin
  for f in select p.oid::regprocedure::text as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'revier\_%' loop
    execute 'revoke all on function ' || f.sig || ' from public';
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute 'revoke all on function ' || f.sig || ' from anon, authenticated';
      if f.proname in ('revier_join', 'revier_sync', 'revier_claim', 'revier_track', 'revier_avatar', 'revier_since', 'revier_spot', 'revier_admin') then
        execute 'grant execute on function ' || f.sig || ' to anon, authenticated';
      end if;
    end if;
  end loop;
end $$;

-- ---------- Startwerte: Spielfeld Frankfurt (Stadtgrenze © OpenStreetMap-Mitwirkende, ODbL) ----------
insert into revier_config (id, invite, admin_key, month, srid, field_name, field, field_area, settings)
select 1, revier__code(6), revier__code(12), revier__month(), 32632, 'Frankfurt am Main', f, st_area(f), '{"minArea":500,"maxArea":0,"maxKmh":300,"clearMonthly":1,"stripWidth":15}'
from (select st_multi(st_transform(st_setsrid(st_geomfromgeojson('{"type":"Polygon","coordinates":[[[8.47276,50.09982],[8.47412,50.09919],[8.4735,50.09845],[8.47548,50.09775],[8.47988,50.09575],[8.47848,50.09516],[8.47998,50.09374],[8.47974,50.09357],[8.48186,50.09234],[8.48151,50.09196],[8.48549,50.08998],[8.48519,50.0897],[8.48792,50.0883],[8.48695,50.08621],[8.48786,50.08591],[8.48753,50.08492],[8.4889,50.08442],[8.48909,50.08489],[8.49472,50.0857],[8.49474,50.08587],[8.49508,50.08592],[8.49476,50.0844],[8.49879,50.0823],[8.49875,50.08205],[8.49988,50.0816],[8.50189,50.08134],[8.50149,50.08012],[8.50112,50.0778],[8.50075,50.07655],[8.50101,50.07615],[8.50136,50.07631],[8.50137,50.07542],[8.50201,50.07528],[8.50321,50.0746],[8.50473,50.07409],[8.50708,50.073],[8.50579,50.07195],[8.5086,50.07052],[8.51093,50.06783],[8.5178,50.06494],[8.51717,50.06423],[8.51909,50.0629],[8.52039,50.06177],[8.52197,50.06238],[8.52567,50.06445],[8.52676,50.06559],[8.527,50.06625],[8.52715,50.06702],[8.52708,50.06791],[8.52668,50.06946],[8.52597,50.07064],[8.52382,50.07302],[8.52212,50.07769],[8.52213,50.0789],[8.52252,50.0799],[8.52383,50.08206],[8.52568,50.08386],[8.52912,50.08209],[8.53086,50.08151],[8.52996,50.08065],[8.53241,50.07877],[8.53487,50.07847],[8.53619,50.07733],[8.53768,50.07673],[8.54099,50.07636],[8.54284,50.07529],[8.54286,50.07398],[8.5436,50.0712],[8.54456,50.07141],[8.54547,50.07039],[8.54817,50.06871],[8.54976,50.06685],[8.55014,50.06607],[8.54995,50.06602],[8.5502,50.06579],[8.55044,50.06449],[8.55041,50.06345],[8.55028,50.06316],[8.55013,50.06318],[8.55025,50.06278],[8.54998,50.06197],[8.55077,50.06146],[8.55103,50.06097],[8.55102,50.06066],[8.55069,50.06023],[8.54958,50.05958],[8.5503,50.0586],[8.55074,50.05745],[8.55102,50.05742],[8.55065,50.05626],[8.55059,50.05523],[8.54987,50.05507],[8.55151,50.05184],[8.55252,50.05078],[8.55277,50.05019],[8.55293,50.05023],[8.55349,50.04959],[8.5525,50.04927],[8.55299,50.0493],[8.55328,50.04893],[8.54847,50.04793],[8.54444,50.04664],[8.52314,50.03818],[8.52324,50.0381],[8.5198,50.03685],[8.52009,50.03661],[8.5216,50.03403],[8.51665,50.03282],[8.51951,50.02787],[8.51633,50.02711],[8.51999,50.02078],[8.53149,50.02134],[8.53858,50.0233],[8.54303,50.02433],[8.54878,50.0253],[8.55078,50.02524],[8.55757,50.02602],[8.55904,50.02583],[8.56301,50.02663],[8.5698,50.02532],[8.57009,50.02539],[8.57268,50.02109],[8.57461,50.01878],[8.57615,50.01535],[8.57816,50.01647],[8.58046,50.01695],[8.58114,50.01754],[8.58335,50.01757],[8.58576,50.01786],[8.59201,50.0177],[8.59251,50.01869],[8.59162,50.02258],[8.59137,50.02436],[8.5914,50.02628],[8.59173,50.02789],[8.59278,50.03081],[8.59848,50.04225],[8.59966,50.04185],[8.60091,50.04103],[8.60334,50.0403],[8.60639,50.03911],[8.60898,50.04347],[8.61072,50.04509],[8.61596,50.04891],[8.6217,50.05201],[8.62462,50.05509],[8.62628,50.0549],[8.62897,50.0555],[8.63349,50.05543],[8.63673,50.0558],[8.64203,50.05568],[8.64406,50.05587],[8.6509,50.05558],[8.655,50.05572],[8.66118,50.05552],[8.66323,50.05531],[8.66518,50.05537],[8.67416,50.05608],[8.67808,50.05723],[8.68237,50.05809],[8.69944,50.05832],[8.70148,50.05872],[8.70496,50.06021],[8.70946,50.06068],[8.71902,50.06111],[8.72231,50.06112],[8.72496,50.06173],[8.72504,50.06233],[8.72462,50.06324],[8.72375,50.06392],[8.72249,50.06429],[8.72245,50.06505],[8.7243,50.0652],[8.72492,50.06546],[8.726,50.06627],[8.72722,50.06665],[8.72782,50.06749],[8.72822,50.06863],[8.73049,50.0705],[8.72776,50.07165],[8.72601,50.07214],[8.72593,50.07231],[8.72614,50.07303],[8.73228,50.07498],[8.73433,50.07589],[8.73411,50.07699],[8.73438,50.07802],[8.73375,50.07885],[8.73333,50.07974],[8.73283,50.0802],[8.73156,50.08065],[8.73219,50.08222],[8.73338,50.08376],[8.73434,50.08447],[8.73554,50.0862],[8.73602,50.08662],[8.73679,50.08695],[8.73885,50.08871],[8.73967,50.08976],[8.74109,50.09083],[8.74202,50.09223],[8.74285,50.09274],[8.74383,50.0929],[8.74478,50.09339],[8.74686,50.0941],[8.74881,50.0942],[8.74932,50.09499],[8.74943,50.09567],[8.75021,50.09649],[8.74955,50.09775],[8.74815,50.09913],[8.74729,50.09975],[8.74555,50.10037],[8.74549,50.10071],[8.74472,50.10127],[8.74452,50.10193],[8.74348,50.10256],[8.74236,50.10299],[8.74172,50.10429],[8.74058,50.10423],[8.7405,50.10461],[8.73806,50.10469],[8.73799,50.10533],[8.73207,50.10512],[8.7303,50.1054],[8.72899,50.10587],[8.72769,50.10669],[8.72748,50.10664],[8.72715,50.10721],[8.72681,50.10712],[8.72636,50.10777],[8.72552,50.10849],[8.73615,50.11156],[8.73876,50.11311],[8.74129,50.11431],[8.7441,50.11519],[8.74846,50.11565],[8.75228,50.11543],[8.75433,50.11498],[8.75587,50.11424],[8.76057,50.11073],[8.76212,50.10984],[8.76578,50.10862],[8.76889,50.10793],[8.77169,50.10787],[8.77342,50.10812],[8.77673,50.10928],[8.77917,50.11053],[8.77981,50.11106],[8.78059,50.11207],[8.78095,50.11314],[8.78075,50.11514],[8.77977,50.11719],[8.77901,50.11815],[8.77601,50.12029],[8.77326,50.12289],[8.77232,50.12422],[8.77001,50.12675],[8.76901,50.12894],[8.76893,50.12969],[8.76918,50.13164],[8.76974,50.13276],[8.77065,50.13377],[8.77169,50.13459],[8.77364,50.13575],[8.77735,50.13691],[8.77977,50.13729],[8.77995,50.13833],[8.78491,50.13937],[8.78439,50.14055],[8.78359,50.14111],[8.78246,50.14251],[8.78225,50.14467],[8.78273,50.15292],[8.78224,50.15554],[8.78408,50.15585],[8.78345,50.15722],[8.78343,50.15846],[8.78608,50.15885],[8.78717,50.15943],[8.78945,50.1589],[8.79063,50.15891],[8.79058,50.15992],[8.79096,50.16112],[8.78953,50.16144],[8.79047,50.16347],[8.79399,50.16306],[8.79465,50.16391],[8.79504,50.16394],[8.79482,50.16445],[8.7944,50.16684],[8.79545,50.16726],[8.79782,50.16741],[8.79818,50.16945],[8.80014,50.16936],[8.8,50.17111],[8.8004,50.17124],[8.79927,50.17279],[8.79965,50.17311],[8.79632,50.17451],[8.79398,50.17257],[8.793,50.17357],[8.79038,50.1756],[8.78997,50.17618],[8.78329,50.17671],[8.78261,50.1771],[8.77913,50.17711],[8.7791,50.17821],[8.77764,50.17827],[8.77766,50.17868],[8.77869,50.18038],[8.76879,50.17979],[8.76269,50.17898],[8.76289,50.17681],[8.7627,50.17681],[8.76262,50.17367],[8.76297,50.1728],[8.76008,50.17263],[8.75794,50.17197],[8.75766,50.17165],[8.75426,50.17052],[8.75132,50.16906],[8.74961,50.16841],[8.74988,50.16814],[8.74882,50.16734],[8.74537,50.16588],[8.74256,50.16409],[8.73987,50.16342],[8.73964,50.16319],[8.73807,50.16259],[8.73699,50.16244],[8.73642,50.16305],[8.73299,50.1622],[8.73073,50.16225],[8.72919,50.16284],[8.72301,50.16348],[8.72232,50.16443],[8.71999,50.1665],[8.71867,50.16852],[8.71786,50.16928],[8.71459,50.17023],[8.71404,50.17131],[8.71373,50.17164],[8.71305,50.17187],[8.71189,50.1726],[8.71152,50.17324],[8.70914,50.17607],[8.70928,50.17615],[8.709,50.17725],[8.7093,50.17785],[8.70884,50.17799],[8.70926,50.17846],[8.70897,50.17892],[8.70611,50.17922],[8.70199,50.18048],[8.70449,50.18472],[8.7067,50.18394],[8.70759,50.1838],[8.71103,50.1885],[8.70545,50.19176],[8.7128,50.19488],[8.71314,50.19464],[8.71408,50.19442],[8.71574,50.19531],[8.71604,50.19524],[8.71853,50.19618],[8.71905,50.19655],[8.71992,50.19898],[8.72962,50.20259],[8.72926,50.20301],[8.73069,50.20358],[8.73043,50.20526],[8.73093,50.20543],[8.73174,50.20632],[8.73108,50.20737],[8.73149,50.20745],[8.73071,50.2108],[8.73498,50.21127],[8.73498,50.21163],[8.73401,50.21405],[8.73442,50.21451],[8.73495,50.21556],[8.73214,50.21585],[8.7318,50.21703],[8.73133,50.21764],[8.72684,50.21915],[8.72434,50.21975],[8.72358,50.22123],[8.72212,50.22134],[8.72157,50.22195],[8.72073,50.22248],[8.71923,50.22516],[8.71636,50.2243],[8.71548,50.22582],[8.71277,50.22507],[8.71236,50.22711],[8.70928,50.22714],[8.70968,50.22594],[8.71031,50.2228],[8.71115,50.22222],[8.70555,50.21925],[8.70577,50.21907],[8.70175,50.21709],[8.7006,50.21796],[8.69861,50.21689],[8.69835,50.21708],[8.69517,50.2162],[8.6941,50.21675],[8.69293,50.21581],[8.69151,50.21662],[8.69053,50.2155],[8.68693,50.21387],[8.68547,50.21517],[8.68192,50.21244],[8.6725,50.21716],[8.67119,50.21615],[8.66913,50.21695],[8.66605,50.21347],[8.66465,50.21212],[8.66402,50.21166],[8.6638,50.21173],[8.65959,50.2083],[8.65827,50.20956],[8.65703,50.20839],[8.65421,50.20651],[8.65075,50.2069],[8.64572,50.20318],[8.64336,50.20236],[8.64434,50.20198],[8.64559,50.20093],[8.64449,50.20034],[8.63874,50.20174],[8.63585,50.19743],[8.63313,50.19518],[8.63307,50.19503],[8.63368,50.19454],[8.62495,50.18946],[8.62312,50.18855],[8.62087,50.18679],[8.61862,50.18464],[8.61696,50.18423],[8.61428,50.18295],[8.61,50.18231],[8.60563,50.18096],[8.60527,50.1807],[8.60546,50.18062],[8.6062,50.17923],[8.60932,50.17704],[8.61003,50.17625],[8.60971,50.17627],[8.60732,50.1749],[8.60468,50.17378],[8.60235,50.17159],[8.59687,50.17324],[8.59532,50.17087],[8.59206,50.16732],[8.58829,50.16845],[8.58794,50.1682],[8.5893,50.16058],[8.58977,50.15921],[8.5898,50.15939],[8.59092,50.16023],[8.59775,50.15787],[8.60273,50.15699],[8.60209,50.15609],[8.60177,50.15507],[8.6002,50.15209],[8.59682,50.1461],[8.59499,50.14321],[8.59333,50.13978],[8.58535,50.13661],[8.57942,50.13375],[8.56717,50.1286],[8.56064,50.12593],[8.56056,50.12601],[8.5509,50.12195],[8.53666,50.11677],[8.53424,50.11605],[8.53342,50.11564],[8.53353,50.11551],[8.53296,50.1153],[8.53259,50.11582],[8.53099,50.11595],[8.53073,50.11627],[8.5294,50.11567],[8.5279,50.11672],[8.52644,50.11803],[8.52584,50.1178],[8.52323,50.11997],[8.52299,50.11985],[8.52201,50.12096],[8.52061,50.12014],[8.5186,50.12138],[8.51809,50.12104],[8.51354,50.12192],[8.51174,50.11938],[8.51288,50.11925],[8.51239,50.11751],[8.51188,50.11765],[8.51168,50.11761],[8.5115,50.11731],[8.51023,50.11735],[8.50985,50.11727],[8.50962,50.11692],[8.5088,50.11662],[8.50787,50.11657],[8.50722,50.11564],[8.50733,50.11553],[8.50655,50.11481],[8.49964,50.10913],[8.50229,50.10775],[8.49966,50.10672],[8.49782,50.10764],[8.4961,50.10601],[8.49411,50.10662],[8.49194,50.10809],[8.49138,50.10668],[8.48881,50.10738],[8.48807,50.10732],[8.48554,50.1082],[8.4824,50.10954],[8.48208,50.10923],[8.47995,50.1102],[8.47962,50.11074],[8.47862,50.11001],[8.47781,50.11031],[8.47587,50.10871],[8.48096,50.10528],[8.4773,50.10285],[8.47756,50.10274],[8.47556,50.10115],[8.47436,50.10134],[8.47276,50.09982]]]}'), 4326), 32632)) f) x
on conflict (id) do nothing;

notify pgrst, 'reload schema';

select invite as gruppencode, admin_key as admin_schluessel from revier_config where id = 1;
