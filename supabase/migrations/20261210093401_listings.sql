-- Fase 10: avisos de servicios entre backpackers (gratis), con su propio mapa
-- /services. Tabla aparte de `businesses` (nunca se mezclan con empleadores).

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 3 and 80),
  description text not null check (char_length(description) between 1 and 1000),
  -- slug de LISTING_CATEGORIES (constants.ts), validado con Zod en el server.
  category text not null check (category ~ '^[a-z_]+$'),
  contact text not null check (char_length(contact) between 3 and 120),
  locality text check (char_length(locality) <= 100),
  region text not null,
  -- lat/lng planos (sin PostGIS): pocos avisos, se cargan todos, sin query espacial.
  lat double precision not null check (lat between -44.5 and -9.0),
  lng double precision not null check (lng between 112.0 and 154.5),
  status text not null default 'held'
    check (status in ('published', 'held', 'hidden', 'removed')),
  moderation_reason text,
  -- Vence solo: el público lee únicamente avisos con expires_at > now().
  expires_at timestamptz not null default now() + interval '30 days',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index listings_status_expires_idx on public.listings (status, expires_at);
create index listings_owner_idx on public.listings (owner_id);

create trigger listings_set_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

alter table public.listings enable row level security;

-- Público: solo publicados y vigentes. Toda escritura va por Server Actions
-- con la secret key (status lo decide moderation.ts), sin escrituras de clientes.
create policy "listings: public read active" on public.listings
  for select to anon, authenticated
  using (status = 'published' and expires_at > now());

-- Privilegios por columna: nunca owner_id ni moderation_reason; el contacto
-- solo para usuarios logueados.
revoke all on public.listings from anon, authenticated;
grant select (
  id, title, description, category, locality, region, lat, lng,
  status, expires_at, created_at, updated_at
) on public.listings to anon;
grant select (
  id, title, description, category, contact, locality, region, lat, lng,
  status, expires_at, created_at, updated_at
) on public.listings to authenticated;

-- Reportes polimórficos: una reseña o un aviso (exactamente uno).
alter table public.reports alter column review_id drop not null;
alter table public.reports
  add column listing_id uuid references public.listings (id) on delete cascade;
alter table public.reports
  add constraint reports_one_target check (num_nonnulls(review_id, listing_id) = 1);

create unique index reports_listing_reporter_uidx
  on public.reports (listing_id, reporter_id)
  where listing_id is not null and reporter_id is not null;
create index reports_listing_status_idx on public.reports (listing_id, status);

-- expire_reports ahora también baja avisos: reportes `open` más viejos que
-- max_age → la reseña o el aviso pasa a `removed`, y esos reportes `resolved`.
create or replace function public.expire_reports(max_age interval default interval '5 days')
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed_reviews integer;
  removed_listings integer;
begin
  with expired as (
    select distinct r.review_id
    from public.reports r
    where r.status = 'open'
      and r.review_id is not null
      and r.created_at < now() - max_age
  ),
  removed as (
    update public.reviews rv
    set status = 'removed',
        moderation_reason = coalesce(rv.moderation_reason || ',', '') || 'reports:expired'
    from expired e
    where rv.id = e.review_id
      and rv.status <> 'removed'
    returning rv.id
  )
  select count(*)::integer into removed_reviews from removed;

  with expired as (
    select distinct r.listing_id
    from public.reports r
    where r.status = 'open'
      and r.listing_id is not null
      and r.created_at < now() - max_age
  ),
  removed as (
    update public.listings l
    set status = 'removed',
        moderation_reason = coalesce(l.moderation_reason || ',', '') || 'reports:expired'
    from expired e
    where l.id = e.listing_id
      and l.status <> 'removed'
    returning l.id
  )
  select count(*)::integer into removed_listings from removed;

  update public.reports r
  set status = 'resolved',
      resolved_at = now()
  where r.status = 'open'
    and r.created_at < now() - max_age;

  return removed_reviews + removed_listings;
end;
$$;

revoke execute on function public.expire_reports(interval) from public, anon, authenticated;
grant execute on function public.expire_reports(interval) to service_role;
