-- Fase 1: RLS + privilegios por columna.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.reviews enable row level security;
alter table public.reports enable row level security;

-- profiles: cada uno ve el suyo; admin todo. Nadie cambia su propio role.
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: admin all" on public.profiles
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- businesses: el público lee publicados; admin todo.
-- (Alta de negocios por usuarios: Fase 4.)
create policy "businesses: public read published" on public.businesses
  for select to anon, authenticated using (status = 'published');
create policy "businesses: admin all" on public.businesses
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- reviews: el público lee published; el autor ve las suyas; admin todo.
create policy "reviews: public read published" on public.reviews
  for select to anon, authenticated using (status = 'published');
create policy "reviews: author read own" on public.reviews
  for select to authenticated using (author_id = (select auth.uid()));
create policy "reviews: author insert" on public.reviews
  for insert to authenticated with check (
    author_id = (select auth.uid())
    and exists (select 1 from public.businesses b where b.id = business_id and b.status = 'published')
  );
create policy "reviews: admin all" on public.reviews
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- reports: usuarios logueados reportan; solo admin lee/gestiona.
create policy "reports: authenticated insert" on public.reports
  for insert to authenticated with check (reporter_id = (select auth.uid()));
create policy "reports: admin all" on public.reports
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Privilegios por columna (RLS filtra filas, no columnas).
-- reviews: nunca exponer author_id; el cliente no puede fijar status/moderation_reason
-- (entra como 'held'; lo decide moderation.ts en el server).
revoke all on public.reviews from anon, authenticated;
grant select (
  id, business_id, role, employment_type, period_month, period_year,
  pay_type, hourly_rate, got_payslip, cash_no_receipt, unpaid_trial, counts_88_days, weekly_hours,
  rating_pay, rating_conditions, rating_treatment, rating_accommodation,
  tags, comment, status, created_at, updated_at
) on public.reviews to anon, authenticated;
grant insert (
  business_id, author_id, role, employment_type, period_month, period_year,
  pay_type, hourly_rate, got_payslip, cash_no_receipt, unpaid_trial, counts_88_days, weekly_hours,
  rating_pay, rating_conditions, rating_treatment, rating_accommodation,
  tags, comment
) on public.reviews to authenticated;

-- Moderación (solo pasa la policy "admin all"); moderation_reason no se expone al público
-- (el autor lo verá en Fase 5 vía RPC).
grant update (status, moderation_reason) on public.reviews to authenticated;
grant delete on public.reviews to authenticated;

-- profiles: lectura; solo admin cambia role (policy "admin all").
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (role) on public.profiles to authenticated;

-- businesses: el público lee; escrituras solo pasan la policy de admin.
revoke all on public.businesses from anon, authenticated;
grant select on public.businesses to anon, authenticated;
grant insert, update, delete on public.businesses to authenticated;

-- reports: alta por usuarios (reporter_id/status los fija la DB); lectura y gestión solo admin.
revoke all on public.reports from anon, authenticated;
grant insert (review_id, reason, details) on public.reports to authenticated;
grant select, update (status, resolved_at), delete on public.reports to authenticated;
