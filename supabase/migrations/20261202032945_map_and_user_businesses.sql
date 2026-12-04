-- Fase 4: pines del mapa por bbox + alta de negocios por usuarios.

-- Pines del bbox visible. security definer por el mismo motivo que
-- search_businesses (bajo RLS Postgres no usa el índice GIST con operadores
-- no-leakproof). Es seguro: filtra status = 'published' explícitamente, igual
-- que la policy pública, solo cuenta reseñas 'published' y solo devuelve
-- columnas públicas.
create or replace function public.businesses_in_bbox(
  min_lng double precision,
  min_lat double precision,
  max_lng double precision,
  max_lat double precision,
  only_reviewed boolean default false,
  max_results int default 2000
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
language sql
stable
security definer
set search_path = ''
as $$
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
      and b.location operator(extensions.&&) box.g
    union all
    select b.id, b.slug, b.name, b.category, b.locality, b.region, b.location, coalesce(c.n, 0)
    from public.businesses b
    cross join box
    left join counts c on c.business_id = b.id
    where not coalesce(only_reviewed, false)
      and b.status = 'published'
      and b.location operator(extensions.&&) box.g
  )
  select
    h.slug, h.name, h.category, h.locality, h.region,
    extensions.st_x(h.location::extensions.geometry),
    extensions.st_y(h.location::extensions.geometry),
    h.n
  from hits h
  order by h.n desc, h.id
  limit least(greatest(coalesce(max_results, 2000), 1), 2000);
$$;

revoke execute on function public.businesses_in_bbox(double precision, double precision, double precision, double precision, boolean, int) from public;
grant execute on function public.businesses_in_bbox(double precision, double precision, double precision, double precision, boolean, int) to anon, authenticated;

-- Alta por usuarios: entra como source='user', status='pending' (default).
create policy "businesses: user insert pending" on public.businesses
  for insert to authenticated with check (
    source = 'user' and status = 'pending' and fsq_place_id is null
  );

-- El cliente no puede fijar status / fsq_place_id / refreshed_at.
revoke insert on public.businesses from authenticated;
grant insert (slug, name, address, locality, region, category, location, source)
  on public.businesses to authenticated;
