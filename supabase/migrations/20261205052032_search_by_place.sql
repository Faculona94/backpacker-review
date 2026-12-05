-- Fase 8.3: búsqueda "nombre + lugar" en un solo campo y búsqueda por nombre
-- dentro del mapa.
--
-- "cafe margaret river", "cafe, margaret river", "cafe margaret river wa":
-- private.parse_place_query separa el nombre del lugar si el final (o lo que va
-- después de la última coma) coincide con una localidad conocida, y
-- search_businesses suma un bonus fuerte a los negocios de esa localidad y a
-- los cercanos a su centroide. Sin lugar detectado, igual que antes.

-- --- Normalización ------------------------------------------------------------

-- "Margaret River," → "margaret river"; "Morrie's & Co" → "morrie s and co".
create function private.norm(t text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select btrim(regexp_replace(replace(lower(t), '&', ' and '), '[^[:alnum:]]+', ' ', 'g'));
$$;

-- Patrón ILIKE "contiene" con %, _ y \ escapados.
create function private.like_pattern(t text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select '%' || replace(replace(replace(t, '\', '\\'), '%', '\%'), '_', '\_') || '%';
$$;

-- Abreviatura o nombre completo del estado (ya normalizado) → código de `region`.
create function private.au_state(t text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case t
    when 'wa' then 'WA' when 'western australia' then 'WA'
    when 'nsw' then 'NSW' when 'new south wales' then 'NSW'
    when 'vic' then 'VIC' when 'victoria' then 'VIC'
    when 'qld' then 'QLD' when 'queensland' then 'QLD'
    when 'sa' then 'SA' when 'south australia' then 'SA'
    when 'tas' then 'TAS' when 'tasmania' then 'TAS'
    when 'nt' then 'NT' when 'northern territory' then 'NT'
    when 'act' then 'ACT' when 'australian capital territory' then 'ACT'
  end;
$$;

-- --- Localidades conocidas -----------------------------------------------------

-- Derivada de businesses (no hay otra fuente). Solo localidades con estado y al
-- menos 3 negocios: deja afuera ruido como "Central" (1 negocio) o "Home" (sin
-- estado). Centro = mediana geométrica (robusta a negocios mal ubicados).
-- En `private`: no la expone la API; la leen solo las RPC (SECURITY DEFINER).
-- Se refresca al final de scripts/import-fsq.ts.
create materialized view private.localities as
select
  mode() within group (order by b.locality) as locality,
  b.region,
  private.norm(b.locality) as name_norm,
  extensions.st_geometricmedian(
    extensions.st_collect(b.location::extensions.geometry)
  )::extensions.geography as centroid,
  count(*)::int as n
from public.businesses b
where b.status = 'published'
  and b.locality is not null
  and b.region is not null
  and private.norm(b.locality) <> ''
group by private.norm(b.locality), b.region
having count(*) >= 3;

create unique index localities_name_region_key on private.localities (name_norm, region);
create index localities_name_trgm_idx on private.localities
  using gin (name_norm extensions.gin_trgm_ops);
revoke all on private.localities from public, anon, authenticated;

-- Localidades que coinciden con `place` (normalizado), opcionalmente en un
-- estado. Primero igualdad exacta; si no hay, tolera typos ("margret river")
-- solo en lugares de 6+ caracteres y con similitud alta.
create function private.match_locality(place text, st text)
returns table (locality text, region text, centroid extensions.geography)
language sql
stable
rows 5
set search_path = ''
as $$
  with exact as (
    select l.locality, l.region, l.centroid
    from private.localities l
    where l.name_norm = place
      and (st is null or l.region = st)
  ),
  fuzzy as (
    select l.locality, l.region, l.centroid,
      extensions.similarity(l.name_norm, place) as s
    from private.localities l
    where not exists (select 1 from exact)
      and char_length(place) >= 6
      and l.name_norm operator(extensions.%) place
      and extensions.similarity(l.name_norm, place) >= 0.7
      and (st is null or l.region = st)
  )
  select e.locality, e.region, e.centroid from exact e
  union all
  select f.locality, f.region, f.centroid from fuzzy f
  where f.s = (select max(s) from fuzzy);
$$;

-- --- Parseo ---------------------------------------------------------------------

-- Separa "nombre + lugar". Devuelve:
--   - una fila por localidad detectada (homónimas sin estado → todas), o
--   - una fila con locality null si solo se detectó el estado ("bunnings wa"), o
--   - ninguna fila si no hay lugar (o si el nombre quedaría con < 2 caracteres).
-- name_q es el nombre ya normalizado.
create function private.parse_place_query(q text)
returns table (name_q text, region text, locality text, centroid extensions.geography)
language plpgsql
stable
rows 5
set search_path = ''
as $$
declare
  raw text := btrim(coalesce(q, ''));
  words text[];
  name_words text[];
  st text;
  n int;
  k int;
  rest text;
  found boolean;
  has_comma boolean := raw like '%,%';
begin
  if has_comma then
    -- Con coma: el lugar es lo que va después de la última coma.
    name_words := string_to_array(nullif(private.norm(regexp_replace(raw, ',[^,]*$', '')), ''), ' ');
    words := string_to_array(nullif(private.norm(substring(raw from ',([^,]*)$')), ''), ' ');
  else
    words := string_to_array(nullif(private.norm(raw), ''), ' ');
  end if;
  n := coalesce(array_length(words, 1), 0);

  -- Estado al final ("… richmond vic", "… perth western australia").
  for k in reverse least(3, n)..1 loop
    st := private.au_state(array_to_string(words[n - k + 1:n], ' '));
    if st is not null then
      words := words[1:n - k];
      n := n - k;
      exit;
    end if;
  end loop;

  if has_comma then
    rest := coalesce(array_to_string(name_words, ' '), '');
    if char_length(rest) < 2 then
      return;
    end if;
    if n > 0 then
      return query
        select rest, m.region, m.locality, m.centroid
        from private.match_locality(array_to_string(words, ' '), st) m;
      get diagnostics k = row_count;
      if k > 0 then
        return;
      end if;
    end if;
  else
    -- Sin coma: el sufijo más largo (3, 2 o 1 palabras) que sea una localidad.
    for k in reverse least(3, n - 1)..1 loop
      rest := array_to_string(words[1:n - k], ' ');
      continue when char_length(rest) < 2;
      found := false;
      for name_q, region, locality, centroid in
        select rest, m.region, m.locality, m.centroid
        from private.match_locality(array_to_string(words[n - k + 1:n], ' '), st) m
      loop
        found := true;
        return next;
      end loop;
      if found then
        return;
      end if;
    end loop;
    rest := array_to_string(words, ' ');
  end if;

  -- Solo estado: bonus por región.
  if st is not null and char_length(coalesce(rest, '')) >= 2 then
    return query select rest, st, null::text, null::extensions.geography;
  end if;
end;
$$;

revoke execute on function private.norm(text) from public;
revoke execute on function private.like_pattern(text) from public;
revoke execute on function private.au_state(text) from public;
revoke execute on function private.match_locality(text, text) from public;
revoke execute on function private.parse_place_query(text) from public;

-- --- RPC públicas -------------------------------------------------------------

-- Misma firma y columnas. Sigue SECURITY DEFINER con las cinco condiciones de
-- la migración document_definer_rpcs (published explícito, columnas públicas,
-- search_path vacío, max_results acotado, EXECUTE solo anon/authenticated).
-- plpgsql + EXECUTE: cada búsqueda se planifica con sus valores reales (con
-- un plan genérico el planner recorría toda la tabla: segundos en vez de ms).
-- Sin lugar detectado: la misma consulta que antes.
-- Con lugar: candidatos = coincidencias con el texto completo ∪ coincidencias
-- del nombre a ≤ 30 km de cada localidad detectada (o en el estado detectado).
-- Puntaje = greatest(similitud del texto completo,
--                    similitud del nombre × (1 + bonus de lugar)).
-- Bonus: +1 misma localidad (o +0,5 mismo estado si solo se detectó estado)
-- + hasta 0,5 por cercanía al centroide (distancia esférica: más barata y
-- sobra precisión). Multiplicativo: un negocio del lugar
-- que no se parece al nombre no sube. El greatest evita que un split
-- equivocado ("bean city" ≠ City ACT) empeore el resultado.
create or replace function public.search_businesses(q text, max_results int default 8)
returns table (slug text, name text, locality text, region text, category text)
language plpgsql
stable
security definer
set search_path = ''
as $fn$
declare
  term text := btrim(coalesce(q, ''));
  lim int := least(greatest(coalesce(max_results, 8), 1), 20);
  nq text;
  locs text[];
  regs text[];
  cents extensions.geography[];
begin
  if char_length(term) < 2 then
    return;
  end if;

  select min(p.name_q), array_agg(p.locality), array_agg(p.region), array_agg(p.centroid)
    into nq, locs, regs, cents
  from private.parse_place_query(term) p;

  if nq is null then
    return query execute $q$
      select b.slug, b.name, b.locality, b.region, b.category
      from public.businesses b
      where b.status = 'published'
        and b.open_status not in ('likely_closed', 'closed')
        and (b.name ilike $2 or $1 operator(extensions.<%) b.name)
      order by
        extensions.word_similarity($1, b.name) desc,
        b.locality is null,
        char_length(b.name),
        b.name
      limit $3
    $q$ using term, private.like_pattern(term), lim;
    return;
  end if;

  return query execute $q$
    with place as materialized (
      select *
      from unnest($4::text[], $5::text[], $6::extensions.geography[])
        as p(locality, region, centroid)
    ),
    full_hits as materialized (
      select b.id
      from public.businesses b
      where b.name ilike $2 or $1 operator(extensions.<%) b.name
    ),
    near_hits as materialized (
      select nb.id
      from place p
      cross join lateral (
        select b.id
        from public.businesses b
        where extensions.st_dwithin(b.location, p.centroid, 30000)
          and (b.name ilike $8 or $7 operator(extensions.<%) b.name)
      ) nb
      where p.centroid is not null
    ),
    region_hits as materialized (
      select b.id
      from place p
      join public.businesses b on b.region = p.region
      where p.locality is null
        and (b.name ilike $8 or $7 operator(extensions.<%) b.name)
    ),
    hits as (
      select id from full_hits
      union
      select id from near_hits
      union
      select id from region_hits
    )
    select b.slug, b.name, b.locality, b.region, b.category
    from hits h
    join public.businesses b on b.id = h.id
    cross join lateral (
      select max(
        case
          when p.locality is not null and b.region = p.region
               and lower(b.locality) = lower(p.locality) then 1.0::float8
          when p.locality is null and b.region = p.region then 0.5::float8
          else 0::float8
        end
        + case
            when p.centroid is not null
              then 0.5 * exp(-extensions.st_distance(b.location, p.centroid, false) / 15000.0::float8)
            else 0::float8
          end
      ) as bonus
      from place p
    ) pb
    where b.status = 'published'
      and b.open_status not in ('likely_closed', 'closed')
    order by
      greatest(
        extensions.word_similarity($1, b.name),
        extensions.word_similarity($7, b.name) * (1 + pb.bonus)
      ) desc,
      b.locality is null,
      char_length(b.name),
      b.name
    limit $3
  $q$ using term, private.like_pattern(term), lim, locs, regs, cents, nq, private.like_pattern(nq);
end;
$fn$;

-- businesses_in_bbox con filtro opcional por nombre (`q`, "Find in this area").
-- Se reemplaza la firma de 6 argumentos para no dejar dos sobrecargas.
-- Sin `q`: la misma consulta que antes. Con `q`: entra por el índice trigram
-- del nombre (planificada con sus valores; con zoom bajo el bbox es casi toda
-- Australia y el GIST no filtra), ordena por similitud.
drop function public.businesses_in_bbox(double precision, double precision, double precision, double precision, boolean, int);

create function public.businesses_in_bbox(
  min_lng double precision,
  min_lat double precision,
  max_lng double precision,
  max_lat double precision,
  only_reviewed boolean default false,
  max_results int default 2000,
  q text default null
)
returns table (
  slug text,
  name text,
  category text,
  locality text,
  region text,
  lng double precision,
  lat double precision,
  review_count int
)
language plpgsql
stable
security definer
set search_path = ''
as $fn$
#variable_conflict use_column
declare
  term text := btrim(coalesce(q, ''));
  lim int := least(greatest(coalesce(max_results, 2000), 1), 2000);
begin
  if char_length(term) >= 2 then
    return query execute $q$
      with counts as (
        select rv.business_id, count(*)::int as n
        from public.reviews rv
        where rv.status = 'published'
        group by rv.business_id
      )
      select
        b.slug, b.name, b.category, b.locality, b.region,
        extensions.st_x(b.location::extensions.geometry),
        extensions.st_y(b.location::extensions.geometry),
        coalesce(c.n, 0)
      from public.businesses b
      left join counts c on c.business_id = b.id
      where b.status = 'published'
        and b.open_status not in ('likely_closed', 'closed')
        and (b.name ilike $6 or $5 operator(extensions.<%) b.name)
        and b.location operator(extensions.&&)
            extensions.st_makeenvelope($1, $2, $3, $4, 4326)::extensions.geography
        and (not $7 or c.n > 0)
      order by extensions.word_similarity($5, b.name) desc, coalesce(c.n, 0) desc, b.id
      limit $8
    $q$ using min_lng, min_lat, max_lng, max_lat, term, private.like_pattern(term),
              coalesce(only_reviewed, false), lim;
    return;
  end if;

  return query
  with counts as (
    select rv.business_id, count(*)::int as n
    from public.reviews rv
    where rv.status = 'published'
    group by rv.business_id
  ),
  box as (
    select extensions.st_makeenvelope(min_lng, min_lat, max_lng, max_lat, 4326)::extensions.geography as g
  ),
  hits as (
    -- Zoom bajo: parte de las reseñas (pocas), no de todos los negocios.
    select b.id, b.slug, b.name, b.category, b.locality, b.region, b.location, c.n
    from counts c
    join public.businesses b on b.id = c.business_id
    cross join box
    where coalesce(only_reviewed, false)
      and b.status = 'published'
      and b.open_status not in ('likely_closed', 'closed')
      and b.location operator(extensions.&&) box.g
    union all
    select b.id, b.slug, b.name, b.category, b.locality, b.region, b.location, coalesce(c.n, 0)
    from public.businesses b
    cross join box
    left join counts c on c.business_id = b.id
    where not coalesce(only_reviewed, false)
      and b.status = 'published'
      and b.open_status not in ('likely_closed', 'closed')
      and b.location operator(extensions.&&) box.g
  )
  select
    h.slug, h.name, h.category, h.locality, h.region,
    extensions.st_x(h.location::extensions.geometry),
    extensions.st_y(h.location::extensions.geometry),
    h.n
  from hits h
  order by h.n desc, h.id
  limit lim;
end;
$fn$;

revoke execute on function public.search_businesses(text, int) from public;
grant execute on function public.search_businesses(text, int) to anon, authenticated;
revoke execute on function public.businesses_in_bbox(double precision, double precision, double precision, double precision, boolean, int, text) from public;
grant execute on function public.businesses_in_bbox(double precision, double precision, double precision, double precision, boolean, int, text) to anon, authenticated;

comment on function public.search_businesses(text, int) is
  'SECURITY DEFINER a propósito (índice trigram no usable bajo RLS). Solo negocios published y no likely_closed/closed, columnas públicas; search_path vacío. Lee private.localities vía private.parse_place_query. Ver migración document_definer_rpcs.';

comment on function public.businesses_in_bbox(double precision, double precision, double precision, double precision, boolean, int, text) is
  'SECURITY DEFINER a propósito (índices GIST/trigram no usables bajo RLS). Solo negocios published y no likely_closed/closed, conteo de reseñas published y columnas públicas; search_path vacío. Ver migración document_definer_rpcs.';
