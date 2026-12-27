-- Nordschotter: Konten, Spielstand, selbst gebaute Autos und Strecken, Bestenliste mit Geist.
-- Eigene Tabellen ra_*, unabhängig von Revier und Tischdrift. Der Browser erreicht nur die freigegebenen Funktionen am Ende.
create extension if not exists pgcrypto with schema extensions;

create table if not exists ra_nutzer (
  id bigint generated always as identity primary key, name text not null, schluessel text not null unique, pass text not null,
  stand jsonb, stand_am timestamptz, fehler int not null default 0, gesperrt_bis timestamptz, created_at timestamptz not null default now());
create table if not exists ra_marken (
  marke text primary key, nutzer bigint not null references ra_nutzer(id) on delete cascade, created_at timestamptz not null default now(), benutzt timestamptz not null default now());
create index if not exists ra_marken_nutzer on ra_marken (nutzer);
create table if not exists ra_inhalte (
  nr bigint generated always as identity primary key, nutzer bigint not null references ra_nutzer(id) on delete cascade, art text not null check (art in ('auto', 'strecke')), kennung text not null, name text not null,
  daten jsonb not null, offen boolean not null default false, fassung int not null default 1, created_at timestamptz not null default now(), geaendert timestamptz not null default now(), unique (nutzer, art, kennung));
create index if not exists ra_inhalte_offen on ra_inhalte (art, geaendert desc) where offen;
create table if not exists ra_zeiten (
  nr bigint generated always as identity primary key, brett text not null, fahrer text not null, name text not null, ms int not null,
  tore jsonb, auto jsonb, geist text, created_at timestamptz not null default now(), unique (brett, fahrer));
create index if not exists ra_zeiten_brett on ra_zeiten (brett, ms, nr);
alter table ra_nutzer enable row level security; alter table ra_marken enable row level security; alter table ra_inhalte enable row level security; alter table ra_zeiten enable row level security;
revoke all on ra_nutzer, ra_marken, ra_inhalte, ra_zeiten from anon, authenticated;

-- ---------- Hilfen (nicht von außen erreichbar) ----------
create or replace function ra__name(p text) returns text language sql immutable set search_path = public, extensions, pg_temp as $$
  select left(trim(regexp_replace(regexp_replace(coalesce(p, ''), '[[:cntrl:]<>&"]', '', 'g'), '\s+', ' ', 'g')), 16) $$;
create or replace function ra__hash(p text) returns text language sql immutable set search_path = public, extensions, pg_temp as $$
  select case when length(coalesce(p, '')) between 20 and 100 then encode(extensions.digest('rallye:' || p, 'sha256'), 'hex') end $$;
create or replace function ra__wer(p_marke text) returns bigint language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v bigint;
begin
  update ra_marken set benutzt = now() where marke = ra__hash(p_marke) and benutzt > now() - interval '400 days' returning nutzer into v; return v;
end $$;
create or replace function ra__neu(p_nutzer bigint) returns text language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  insert into ra_marken (marke, nutzer) values (ra__hash(v), p_nutzer);
  delete from ra_marken where nutzer = p_nutzer and marke not in (select marke from ra_marken where nutzer = p_nutzer order by benutzt desc limit 10); return v;
end $$;

-- ---------- Konto ----------
create or replace function ra_registrieren(p_name text, p_pass text) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_n text := ra__name(p_name); v_id bigint;
begin
  if length(v_n) < 3 then return '{"ok":false,"err":"name"}'; end if;
  if length(coalesce(p_pass, '')) not between 6 and 72 then return '{"ok":false,"err":"pass"}'; end if;
  if (select count(*) from ra_nutzer) >= 3000 then return '{"ok":false,"err":"voll"}'; end if;
  insert into ra_nutzer (name, schluessel, pass) values (v_n, lower(v_n), extensions.crypt(p_pass, extensions.gen_salt('bf', 9))) on conflict (schluessel) do nothing returning id into v_id;
  if v_id is null then return '{"ok":false,"err":"vergeben"}'; end if;
  return jsonb_build_object('ok', true, 'marke', ra__neu(v_id), 'name', v_n, 'stand', null);
end $$;
create or replace function ra_anmelden(p_name text, p_pass text) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare r ra_nutzer;
begin
  select * into r from ra_nutzer where schluessel = lower(ra__name(p_name)) for update;
  if r.id is null then perform extensions.crypt(left(coalesce(p_pass, ''), 72), extensions.gen_salt('bf', 9)); return '{"ok":false,"err":"falsch"}'; end if;
  if r.gesperrt_bis > now() then return '{"ok":false,"err":"gesperrt"}'; end if;
  if r.pass <> extensions.crypt(left(coalesce(p_pass, ''), 72), r.pass) then
    update ra_nutzer set fehler = case when fehler >= 7 then 0 else fehler + 1 end, gesperrt_bis = case when fehler >= 7 then now() + interval '10 minutes' end where id = r.id; return '{"ok":false,"err":"falsch"}'; end if;
  update ra_nutzer set fehler = 0, gesperrt_bis = null where id = r.id;
  return jsonb_build_object('ok', true, 'marke', ra__neu(r.id), 'name', r.name, 'stand', r.stand);
end $$;
create or replace function ra_abmelden(p_marke text) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin delete from ra_marken where marke = ra__hash(p_marke); return '{"ok":true}'; end $$;
create or replace function ra_konto_weg(p_marke text, p_pass text) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v bigint := ra__wer(p_marke);
begin
  if v is null or not exists (select 1 from ra_nutzer where id = v and pass = extensions.crypt(left(coalesce(p_pass, ''), 72), pass)) then return '{"ok":false,"err":"falsch"}'; end if;
  delete from ra_zeiten where fahrer = 'n' || v; delete from ra_nutzer where id = v; return '{"ok":true}';
end $$;

-- ---------- Spielstand ----------
create or replace function ra_stand(p_marke text, p_stand jsonb default null) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v bigint := ra__wer(p_marke); r ra_nutzer;
begin
  if v is null then return '{"ok":false,"err":"marke"}'; end if;
  if p_stand is not null then
    if jsonb_typeof(p_stand) <> 'object' or octet_length(p_stand::text) > 60000 then return '{"ok":false,"err":"data"}'; end if;
    update ra_nutzer set stand = p_stand, stand_am = now() where id = v; return '{"ok":true}'; end if;
  select * into r from ra_nutzer where id = v; return jsonb_build_object('ok', true, 'name', r.name, 'stand', r.stand);
end $$;

-- ---------- Autos und Strecken ----------
create or replace function ra_inhalte_liste(p_marke text, p_art text) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v bigint := ra__wer(p_marke);
begin
  return jsonb_build_object('ok', true,
    'meine', (select coalesce(jsonb_agg(jsonb_build_object('nr', nr, 'k', kennung, 'n', name, 'offen', offen, 'f', fassung, 'daten', daten) order by geaendert desc), '[]') from (select * from ra_inhalte where nutzer = v and art = p_art order by geaendert desc limit 60) q),
    'alle', (select coalesce(jsonb_agg(jsonb_build_object('nr', q.nr, 'k', q.kennung, 'n', q.name, 'von', u.name, 'f', q.fassung, 'daten', q.daten) order by q.geaendert desc), '[]') from (select * from ra_inhalte where offen and art = p_art and nutzer is distinct from v order by geaendert desc limit 60) q join ra_nutzer u on u.id = q.nutzer));
end $$;
create or replace function ra_inhalt_sichern(p_marke text, p_art text, p_kennung text, p_name text, p_daten jsonb, p_offen boolean) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v bigint := ra__wer(p_marke); v_n text := left(trim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]<>&"]', '', 'g')), 28); r ra_inhalte;
begin
  if v is null then return '{"ok":false,"err":"marke"}'; end if;
  if v_n = '' or coalesce(p_art, '') not in ('auto', 'strecke') or coalesce(p_kennung, '') !~ '^[a-z0-9]{6,24}$' or p_daten is null or jsonb_typeof(p_daten) <> 'object' or octet_length(p_daten::text) > 60000 then return '{"ok":false,"err":"data"}'; end if;
  if (select count(*) from ra_inhalte where nutzer = v and art = p_art) >= 60 and not exists (select 1 from ra_inhalte where nutzer = v and art = p_art and kennung = p_kennung) then return '{"ok":false,"err":"voll"}'; end if;
  insert into ra_inhalte as i (nutzer, art, kennung, name, daten, offen) values (v, p_art, p_kennung, v_n, p_daten, coalesce(p_offen, false))
    on conflict (nutzer, art, kennung) do update set name = excluded.name, daten = excluded.daten, offen = excluded.offen, fassung = i.fassung + (case when i.daten is distinct from excluded.daten then 1 else 0 end), geaendert = now() returning * into r;
  return jsonb_build_object('ok', true, 'nr', r.nr, 'f', r.fassung);
end $$;
create or replace function ra_inhalt_weg(p_marke text, p_art text, p_kennung text) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v bigint := ra__wer(p_marke);
begin delete from ra_inhalte where nutzer = v and art = p_art and kennung = p_kennung; return jsonb_build_object('ok', found); end $$;

-- ---------- Bestenliste ----------
-- Fahrer ist das Konto ('n' + Nummer) oder, ohne Anmeldung, der Hash einer zufälligen Gerätekennung
create or replace function ra__fahrer(p_marke text, p_geraet text) returns text language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v bigint := ra__wer(p_marke); begin return coalesce('n' || v, ra__hash(p_geraet)); end $$;
create or replace function ra_rangliste(p_brett text, p_geraet text default null, p_marke text default null) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_f text := ra__fahrer(p_marke, p_geraet);
begin
  return jsonb_build_object('ok', true, 'zahl', (select count(*) from ra_zeiten where brett = p_brett),
    'liste', (select coalesce(jsonb_agg(jsonb_build_object('nr', nr, 'n', name, 'ms', ms, 'ich', fahrer = v_f, 'g', geist is not null) order by ms, nr), '[]') from (select * from ra_zeiten where brett = p_brett order by ms, nr limit 50) q),
    'ich', (select jsonb_build_object('platz', (select count(*) + 1 from ra_zeiten b where b.brett = p_brett and (b.ms, b.nr) < (a.ms, a.nr)), 'ms', ms) from ra_zeiten a where brett = p_brett and fahrer = v_f));
end $$;
create or replace function ra_zeit(p_brett text, p_geraet text, p_marke text, p_name text, p_ms int, p_tore jsonb, p_auto jsonb, p_geist text) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_id bigint := ra__wer(p_marke); v_f text := ra__fahrer(p_marke, p_geraet); v_n text := ra__name(p_name);
begin
  if v_id is not null then select name into v_n from ra_nutzer where id = v_id; elsif exists (select 1 from ra_nutzer where schluessel = lower(v_n)) then return '{"ok":false,"err":"vergeben"}'; end if;
  if v_f is null or v_n = '' or p_ms is null or p_ms not between 8000 and 1200000 or coalesce(p_brett, '') !~ '^[a-z0-9-]{1,32}:[0-9]{1,5}:[0-9]{1,4}:[CBAS]$' then return '{"ok":false,"err":"data"}'; end if;
  if p_auto is not null and (jsonb_typeof(p_auto) <> 'object' or octet_length(p_auto::text) > 12000) then return '{"ok":false,"err":"data"}'; end if;
  if p_tore is not null and (jsonb_typeof(p_tore) <> 'array' or octet_length(p_tore::text) > 400) then return '{"ok":false,"err":"data"}'; end if;
  -- Der Geist muss zur Zeit passen: zehn Lagen je Sekunde zu 14 Byte, als Base64
  if p_geist is null or octet_length(p_geist) > 230000 or p_geist !~ '^[A-Za-z0-9+/]+=*$' or abs(octet_length(p_geist) * 3 / 4 / 14 - p_ms / 100) > 20 then return '{"ok":false,"err":"data"}'; end if;
  if (select count(*) from ra_zeiten) >= 20000 and not exists (select 1 from ra_zeiten where brett = p_brett and fahrer = v_f) then return '{"ok":false,"err":"voll"}'; end if;
  insert into ra_zeiten as z (brett, fahrer, name, ms, tore, auto, geist) values (p_brett, v_f, v_n, p_ms, p_tore, p_auto, p_geist)
    on conflict (brett, fahrer) do update set name = excluded.name, tore = case when excluded.ms < z.ms then excluded.tore else z.tore end, auto = case when excluded.ms < z.ms then excluded.auto else z.auto end,
      geist = case when excluded.ms < z.ms then excluded.geist else z.geist end, created_at = case when excluded.ms < z.ms then now() else z.created_at end, ms = least(z.ms, excluded.ms);
  delete from ra_zeiten where nr in (select nr from ra_zeiten where brett = p_brett order by ms, nr offset 200);
  update ra_zeiten set geist = null where geist is not null and nr in (select nr from ra_zeiten where brett = p_brett order by ms, nr offset 10); -- Geister nur für die ersten 10
  return ra_rangliste(p_brett, p_geraet, p_marke);
end $$;
create or replace function ra_geist(p_nr bigint) returns jsonb language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select coalesce((select jsonb_build_object('ok', geist is not null, 'n', name, 'ms', ms, 'tore', tore, 'auto', auto, 'geist', geist) from ra_zeiten where nr = p_nr), '{"ok":false,"err":"weg"}') $$;
create or replace function ra_zeit_weg(p_nr bigint, p_geraet text, p_marke text default null) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin delete from ra_zeiten where nr = p_nr and fahrer in (ra__fahrer(p_marke, null), ra__hash(p_geraet)); return jsonb_build_object('ok', found); end $$;

revoke all on function ra__name(text), ra__hash(text), ra__wer(text), ra__neu(bigint), ra__fahrer(text, text), ra_registrieren(text, text), ra_anmelden(text, text), ra_abmelden(text), ra_konto_weg(text, text), ra_stand(text, jsonb), ra_inhalte_liste(text, text),
  ra_inhalt_sichern(text, text, text, text, jsonb, boolean), ra_inhalt_weg(text, text, text), ra_rangliste(text, text, text), ra_zeit(text, text, text, text, int, jsonb, jsonb, text), ra_geist(bigint), ra_zeit_weg(bigint, text, text) from public, anon, authenticated;
grant execute on function ra_registrieren(text, text), ra_anmelden(text, text), ra_abmelden(text), ra_konto_weg(text, text), ra_stand(text, jsonb), ra_inhalte_liste(text, text),
  ra_inhalt_sichern(text, text, text, text, jsonb, boolean), ra_inhalt_weg(text, text, text), ra_rangliste(text, text, text), ra_zeit(text, text, text, text, int, jsonb, jsonb, text), ra_geist(bigint), ra_zeit_weg(bigint, text, text) to anon, authenticated;
