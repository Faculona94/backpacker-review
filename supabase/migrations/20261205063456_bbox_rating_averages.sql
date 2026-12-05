-- Fase 8.4: la card del pin muestra puntaje general + barras Pay / Conditions /
-- Environment sin otro request. businesses_in_bbox suma los promedios por
-- rating (solo reseñas `published`, mismo redondeo que business_review_stats).
-- Cambia el tipo de retorno → drop + create con los mismos argumentos.
drop function public.businesses_in_bbox(double precision, double precision, double precision, double precision, boolean, int, text);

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
  review_count int,
  avg_pay double precision,
  avg_conditions double precision,
  avg_treatment double precision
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
        select
          rv.business_id,
          count(*)::int as n,
          round(avg(rv.rating_pay), 2)::float8 as avg_pay,
          round(avg(rv.rating_conditions), 2)::float8 as avg_conditions,
          round(avg(rv.rating_treatment), 2)::float8 as avg_treatment
        from public.reviews rv
        where rv.status = 'published'
        group by rv.business_id
      )
      select
        b.slug, b.name, b.category, b.locality, b.region,
        extensions.st_x(b.location::extensions.geometry),
        extensions.st_y(b.location::extensions.geometry),
        coalesce(c.n, 0),
        c.avg_pay, c.avg_conditions, c.avg_treatment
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
    select
      rv.business_id,
      count(*)::int as n,
      round(avg(rv.rating_pay), 2)::float8 as avg_pay,
      round(avg(rv.rating_conditions), 2)::float8 as avg_conditions,
      round(avg(rv.rating_treatment), 2)::float8 as avg_treatment
    from public.reviews rv
    where rv.status = 'published'
    group by rv.business_id
  ),
  box as (
    select extensions.st_makeenvelope(min_lng, min_lat, max_lng, max_lat, 4326)::extensions.geography as g
  ),
  hits as (
    -- Zoom bajo: parte de las reseñas (pocas), no de todos los negocios.
    select b.id, b.slug, b.name, b.category, b.locality, b.region, b.location,
           c.n, c.avg_pay, c.avg_conditions, c.avg_treatment
    from counts c
    join public.businesses b on b.id = c.business_id
    cross join box
    where coalesce(only_reviewed, false)
      and b.status = 'published'
      and b.open_status not in ('likely_closed', 'closed')
      and b.location operator(extensions.&&) box.g
    union all
    select b.id, b.slug, b.name, b.category, b.locality, b.region, b.location,
           coalesce(c.n, 0), c.avg_pay, c.avg_conditions, c.avg_treatment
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
    h.n, h.avg_pay, h.avg_conditions, h.avg_treatment
  from hits h
  order by h.n desc, h.id
  limit lim;
end;
$fn$;

revoke execute on function public.businesses_in_bbox(double precision, double precision, double precision, double precision, boolean, int, text) from public;
grant execute on function public.businesses_in_bbox(double precision, double precision, double precision, double precision, boolean, int, text) to anon, authenticated;

comment on function public.businesses_in_bbox(double precision, double precision, double precision, double precision, boolean, int, text) is
  'SECURITY DEFINER a propósito (índices GIST/trigram no usables bajo RLS). Solo negocios published y no likely_closed/closed, conteo y promedios de ratings de reseñas published y columnas públicas; search_path vacío. Ver migración document_definer_rpcs.';
