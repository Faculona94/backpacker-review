-- Fase 8.2: curaduría de negocios (cerrados / irrelevantes).
-- Nada se borra: las señales van a business_checks y se resumen en
-- businesses.open_status (lo decide src/lib/open-status.ts en el server).

alter table public.businesses
  add column open_status text not null default 'unknown'
    check (open_status in ('open', 'unknown', 'likely_closed', 'closed')),
  add column last_verified_at timestamptz,
  add column website text,
  add column fsq_date_refreshed date;

-- Cola "Likely closed" de /admin.
create index businesses_open_status_idx on public.businesses (open_status)
  where open_status in ('likely_closed', 'closed');

-- Señales de cierre/apertura. community: voto Yes/No de un usuario (1 por
-- usuario y negocio; se actualiza si cambia). website: chequeo HTTP del cron.
-- fsq: cierre informado por Foursquare en el re-import. admin: decisión manual.
create table public.business_checks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  source text not null check (source in ('community', 'website', 'fsq', 'admin')),
  result text not null check (result in ('open', 'closed', 'ok', 'down')),
  user_id uuid references public.profiles (id) on delete cascade,
  checked_at timestamptz not null default now(),
  check ((source = 'community') = (user_id is not null)),
  -- NULLs distintos: solo restringe los votos de la comunidad.
  constraint business_checks_vote_key unique (business_id, user_id)
);

create index business_checks_business_idx
  on public.business_checks (business_id, checked_at desc);
create index business_checks_user_idx on public.business_checks (user_id)
  where user_id is not null;

-- Escribe solo el server (Server Actions / cron con la secret key).
alter table public.business_checks enable row level security;
revoke all on public.business_checks from anon, authenticated;
grant select on public.business_checks to authenticated;
create policy "business_checks: read own vote" on public.business_checks
  for select to authenticated using (user_id = (select auth.uid()));
create policy "business_checks: admin read" on public.business_checks
  for select to authenticated using ((select private.is_admin()));

-- Vistas de fichas por día: elige qué verificar (los negocios más vistos).
-- Sin acceso para anon/authenticated; solo service_role.
create table public.business_views (
  business_id uuid not null references public.businesses (id) on delete cascade,
  day date not null default current_date,
  views integer not null default 1,
  primary key (business_id, day)
);
alter table public.business_views enable row level security;
revoke all on public.business_views from anon, authenticated;

create or replace function public.record_business_view(p_business_id uuid)
returns void
language sql
set search_path = ''
as $$
  insert into public.business_views (business_id, day, views)
  values (p_business_id, current_date, 1)
  on conflict (business_id, day)
  do update set views = public.business_views.views + 1;
$$;
revoke execute on function public.record_business_view(uuid) from public, anon, authenticated;
grant execute on function public.record_business_view(uuid) to service_role;

-- Negocios más vistos en los últimos `days` días, con website y sin chequeo
-- de website en `recheck`. Lo usa el cron /api/cron/verify-businesses.
create or replace function public.businesses_to_verify(
  max_results int default 30,
  days int default 7,
  recheck interval default interval '90 days'
)
returns table (id uuid, website text)
language sql
stable
set search_path = ''
as $$
  select b.id, b.website
  from (
    select v.business_id, sum(v.views) as views
    from public.business_views v
    where v.day > current_date - days
    group by v.business_id
  ) top
  join public.businesses b on b.id = top.business_id
  where b.status = 'published'
    and b.open_status <> 'closed'
    and b.website is not null
    and not exists (
      select 1 from public.business_checks c
      where c.business_id = b.id
        and c.source = 'website'
        and c.checked_at > now() - recheck
    )
  order by top.views desc, b.id
  limit least(greatest(coalesce(max_results, 30), 1), 100);
$$;
revoke execute on function public.businesses_to_verify(int, int, interval) from public, anon, authenticated;
grant execute on function public.businesses_to_verify(int, int, interval) to service_role;

-- RPCs públicas: además de published, ocultan likely_closed y closed.
-- Siguen SECURITY DEFINER (ver migración document_definer_rpcs); se mantienen
-- las cinco condiciones de esa excepción.
create or replace function public.search_businesses(q text, max_results int default 8)
returns table (slug text, name text, locality text, region text, category text)
language sql
stable
security definer
set search_path = ''
as $$
  select b.slug, b.name, b.locality, b.region, b.category
  from public.businesses b
  where b.status = 'published'
    and b.open_status not in ('likely_closed', 'closed')
    and char_length(btrim(q)) >= 2
    and (
      b.name ilike '%' || replace(replace(replace(btrim(q), '\', '\\'), '%', '\%'), '_', '\_') || '%'
      or btrim(q) operator(extensions.<%) b.name
    )
  order by
    extensions.word_similarity(btrim(q), b.name) desc,
    b.locality is null,
    char_length(b.name),
    b.name
  limit least(greatest(coalesce(max_results, 8), 1), 20);
$$;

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
  limit least(greatest(coalesce(max_results, 2000), 1), 2000);
$$;

revoke execute on function public.search_businesses(text, int) from public;
grant execute on function public.search_businesses(text, int) to anon, authenticated;
revoke execute on function public.businesses_in_bbox(double precision, double precision, double precision, double precision, boolean, int) from public;
grant execute on function public.businesses_in_bbox(double precision, double precision, double precision, double precision, boolean, int) to anon, authenticated;

comment on function public.search_businesses(text, int) is
  'SECURITY DEFINER a propósito (índice trigram no usable bajo RLS). Solo negocios published y no likely_closed/closed, columnas públicas; search_path vacío. Ver migración document_definer_rpcs.';

comment on function public.businesses_in_bbox(double precision, double precision, double precision, double precision, boolean, int) is
  'SECURITY DEFINER a propósito (índice GIST no usable bajo RLS). Solo negocios published y no likely_closed/closed, conteo de reseñas published y columnas públicas; search_path vacío. Ver migración document_definer_rpcs.';
