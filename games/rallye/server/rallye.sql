-- Rallye: Bestenliste mit Geist. Eigene Tabelle ra_*, unabhängig von Revier und Tischdrift. Der Browser erreicht nur die vier Funktionen unten.
create extension if not exists pgcrypto with schema extensions;
create table if not exists ra_zeiten (
  nr bigint generated always as identity primary key, brett text not null, fahrer text not null, name text not null, ms int not null,
  tore jsonb, auto jsonb, geist text, created_at timestamptz not null default now(), unique (brett, fahrer));
create index if not exists ra_zeiten_brett on ra_zeiten (brett, ms, nr);
alter table ra_zeiten enable row level security;
revoke all on ra_zeiten from anon, authenticated;

-- Fahrer ist eine zufällige Kennung des Geräts, gespeichert wird nur ihr Hash
create or replace function ra__fahrer(p_geraet text) returns text language sql immutable set search_path = public, extensions, pg_temp as $$
  select case when length(coalesce(p_geraet, '')) between 20 and 100 then encode(extensions.digest('rallye:' || p_geraet, 'sha256'), 'hex') end $$;

create or replace function ra_rangliste(p_brett text, p_geraet text default null) returns jsonb language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
declare v_f text := ra__fahrer(p_geraet);
begin
  return jsonb_build_object('ok', true, 'zahl', (select count(*) from ra_zeiten where brett = p_brett),
    'liste', (select coalesce(jsonb_agg(jsonb_build_object('nr', nr, 'n', name, 'ms', ms, 'ich', fahrer = v_f, 'g', geist is not null) order by ms, nr), '[]') from (select * from ra_zeiten where brett = p_brett order by ms, nr limit 50) q),
    'ich', (select jsonb_build_object('platz', (select count(*) + 1 from ra_zeiten b where b.brett = p_brett and (b.ms, b.nr) < (a.ms, a.nr)), 'ms', ms) from ra_zeiten a where brett = p_brett and fahrer = v_f));
end $$;

create or replace function ra_zeit(p_brett text, p_geraet text, p_name text, p_ms int, p_tore jsonb, p_auto jsonb, p_geist text) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_f text := ra__fahrer(p_geraet); v_n text := left(regexp_replace(trim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]<>]', '', 'g')), '\s+', ' ', 'g'), 16);
begin
  if v_f is null or v_n = '' or p_ms is null or p_ms not between 20000 and 1200000 or coalesce(p_brett, '') !~ '^[a-z0-9-]{1,24}:[0-9]{1,4}:[0-9]{1,4}$' then return '{"ok":false,"err":"data"}'; end if;
  if p_auto is not null and (jsonb_typeof(p_auto) <> 'object' or octet_length(p_auto::text) > 1000) then return '{"ok":false,"err":"data"}'; end if;
  if p_tore is not null and (jsonb_typeof(p_tore) <> 'array' or octet_length(p_tore::text) > 300) then return '{"ok":false,"err":"data"}'; end if;
  -- Der Geist muss zur Zeit passen: zehn Lagen je Sekunde zu 14 Byte, als Base64
  if p_geist is null or octet_length(p_geist) > 230000 or p_geist !~ '^[A-Za-z0-9+/]+=*$' or abs(octet_length(p_geist) * 3 / 4 / 14 - p_ms / 100) > 20 then return '{"ok":false,"err":"data"}'; end if;
  if (select count(*) from ra_zeiten) >= 5000 and not exists (select 1 from ra_zeiten where brett = p_brett and fahrer = v_f) then return '{"ok":false,"err":"voll"}'; end if;
  insert into ra_zeiten as z (brett, fahrer, name, ms, tore, auto, geist) values (p_brett, v_f, v_n, p_ms, p_tore, p_auto, p_geist)
    on conflict (brett, fahrer) do update set name = excluded.name, tore = case when excluded.ms < z.ms then excluded.tore else z.tore end, auto = case when excluded.ms < z.ms then excluded.auto else z.auto end,
      geist = case when excluded.ms < z.ms then excluded.geist else z.geist end, created_at = case when excluded.ms < z.ms then now() else z.created_at end, ms = least(z.ms, excluded.ms);
  delete from ra_zeiten where nr in (select nr from ra_zeiten where brett = p_brett order by ms, nr offset 300);
  update ra_zeiten set geist = null where geist is not null and nr in (select nr from ra_zeiten where brett = p_brett order by ms, nr offset 20); -- Geister nur für die ersten 20
  return ra_rangliste(p_brett, p_geraet);
end $$;

create or replace function ra_geist(p_nr bigint) returns jsonb language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select coalesce((select jsonb_build_object('ok', geist is not null, 'n', name, 'ms', ms, 'tore', tore, 'auto', auto, 'geist', geist) from ra_zeiten where nr = p_nr), '{"ok":false,"err":"weg"}') $$;

create or replace function ra_zeit_weg(p_nr bigint, p_geraet text) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin delete from ra_zeiten where nr = p_nr and fahrer = ra__fahrer(p_geraet); return jsonb_build_object('ok', found); end $$;

revoke all on function ra__fahrer(text), ra_rangliste(text, text), ra_zeit(text, text, text, int, jsonb, jsonb, text), ra_geist(bigint), ra_zeit_weg(bigint, text) from public, anon, authenticated;
grant execute on function ra_rangliste(text, text), ra_zeit(text, text, text, int, jsonb, jsonb, text), ra_geist(bigint), ra_zeit_weg(bigint, text) to anon, authenticated;
