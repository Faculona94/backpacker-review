-- Fase 1: schema base (profiles, businesses, reviews, reports).
-- Enums de negocio (roles, tags, motivos de reporte) viven en src/lib/constants.ts
-- y se validan con Zod; en DB solo se guarda el slug.

create schema if not exists extensions;
-- En "extensions" y no en "public": así spatial_ref_sys no queda expuesta sin RLS.
create extension if not exists postgis with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- updated_at genérico
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- profiles (1:1 con auth.users; el trigger de alta se agrega en Fase 2)
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

-- businesses
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  fsq_place_id text unique,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 200),
  address text,
  locality text,
  region text,
  category text,
  location extensions.geography (point, 4326),
  source text not null check (source in ('fsq', 'user')),
  status text not null default 'pending' check (status in ('published', 'pending', 'rejected')),
  refreshed_at timestamptz,
  created_at timestamptz not null default now()
);

create index businesses_location_gix on public.businesses using gist (location);
create index businesses_name_trgm_idx on public.businesses using gin (name extensions.gin_trgm_ops);

-- reviews
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,

  role text not null,
  employment_type text not null check (employment_type in ('current', 'former')),
  period_month smallint check (period_month between 1 and 12),
  period_year smallint check (period_year between 2000 and 2100),

  pay_type text not null check (pay_type in ('hourly', 'piece')),
  hourly_rate numeric(6, 2) check (hourly_rate > 0),
  got_payslip boolean not null,
  cash_no_receipt boolean not null,
  unpaid_trial boolean not null,
  counts_88_days text not null check (counts_88_days in ('yes', 'no', 'na')),
  weekly_hours smallint check (weekly_hours between 1 and 100),

  rating_pay smallint not null check (rating_pay between 1 and 5),
  rating_conditions smallint not null check (rating_conditions between 1 and 5),
  rating_treatment smallint not null check (rating_treatment between 1 and 5),
  rating_accommodation smallint check (rating_accommodation between 1 and 5),

  tags text[] not null default '{}',
  comment text check (char_length(comment) <= 1000),

  status text not null default 'held' check (status in ('published', 'held', 'hidden', 'removed')),
  moderation_reason text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- "Empleado actual" nunca guarda fecha; "anterior" la exige.
  constraint reviews_period_chk check (
    (employment_type = 'current' and period_month is null and period_year is null)
    or (employment_type = 'former' and period_month is not null and period_year is not null)
  ),
  constraint reviews_hourly_rate_chk check (
    (pay_type = 'hourly' and hourly_rate is not null)
    or (pay_type = 'piece' and hourly_rate is null)
  )
);

create index reviews_business_status_idx on public.reviews (business_id, status);
create index reviews_author_idx on public.reviews (author_id);

create trigger reviews_set_updated_at
before update on public.reviews
for each row execute function public.set_updated_at();

-- reports
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews (id) on delete cascade,
  reporter_id uuid default auth.uid() references public.profiles (id) on delete set null,
  reason text not null,
  details text check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index reports_review_status_idx on public.reports (review_id, status);
create index reports_reporter_idx on public.reports (reporter_id);
