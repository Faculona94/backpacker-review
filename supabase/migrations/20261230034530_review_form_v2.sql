-- Fase 8.9: formulario de reseña v2.
-- Campos nuevos (nullable: las reseñas anteriores no los tienen), ratings
-- opcionales (SPEC: obligatorios solo 1–4, 5, 8, 9, 10), 1 reseña por
-- usuario / negocio / trimestre y agregados que priorizan los últimos 12 meses.
-- Los slugs de los checks viven en src/lib/constants.ts.

alter table public.reviews
  add column job_type text
    check (job_type in ('farm', 'hospitality', 'hostel', 'construction', 'mining', 'cleaning', 'other')),
  add column payslip text check (payslip in ('yes', 'sometimes', 'no')),
  add column paid_on_time boolean,
  add column super_paid text check (super_paid in ('yes', 'no', 'unsure')),
  add column trial_length text check (trial_length in ('none', 'few_hours', 'day_or_more')),
  add column piece_rate numeric(8, 2) check (piece_rate > 0),
  add column piece_unit text
    check (piece_unit in ('bin', 'bucket', 'crate', 'tray', 'kg', 'tree', 'vine', 'other')),
  add column accommodation_provided boolean,
  add column accommodation_cost_week numeric(7, 2)
    check (accommodation_cost_week between 0 and 2000),
  add column accommodation_deducted boolean,
  add constraint reviews_piece_chk check (
    pay_type = 'piece' or (piece_rate is null and piece_unit is null)
  ),
  add constraint reviews_accommodation_chk check (
    accommodation_provided is true
    or (accommodation_cost_week is null and accommodation_deducted is null)
  );

-- `got_payslip` (= payslip 'yes') y `unpaid_trial` (= trial_length <> 'none')
-- se siguen guardando: los usan home, /legit y los agregados.

alter table public.reviews
  alter column rating_pay drop not null,
  alter column rating_conditions drop not null,
  alter column rating_treatment drop not null;

-- Trimestre calendario (UTC) de la reseña; `quarterStart` en
-- src/lib/review-rules.ts calcula lo mismo. Editar no cambia created_at.
alter table public.reviews
  add column quarter date
    generated always as ((date_trunc('quarter', created_at at time zone 'UTC'))::date) stored;

-- 1 reseña por usuario / negocio / trimestre. Las que borró el propio autor
-- (soft delete, ver src/app/my-reviews/actions.ts) no cuentan.
create unique index reviews_author_business_quarter_uq
  on public.reviews (author_id, business_id, quarter)
  where coalesce(moderation_reason, '') not like '%author:deleted%';

grant select (
  job_type, payslip, paid_on_time, super_paid, trial_length, piece_rate, piece_unit,
  accommodation_provided, accommodation_cost_week, accommodation_deducted, quarter
) on public.reviews to anon, authenticated;
grant insert (
  job_type, payslip, paid_on_time, super_paid, trial_length, piece_rate, piece_unit,
  accommodation_provided, accommodation_cost_week, accommodation_deducted
) on public.reviews to authenticated;

-- Agregados: si el negocio tiene >= 3 reseñas publicadas en los últimos 12
-- meses (REVIEW_WINDOW_MIN_RECENT en constants.ts), todo sale de esa ventana
-- (`windowed`); si no, de todas. `total_count` = todas las publicadas.
create or replace view public.business_review_stats
with (security_invoker = on)
as
with published as (
  -- Columnas explícitas: con security_invoker, anon no puede leer author_id.
  select r.business_id, r.created_at, r.rating_pay, r.rating_conditions,
    r.rating_treatment, r.rating_accommodation, r.got_payslip, r.counts_88_days,
    r.unpaid_trial, r.pay_type, r.hourly_rate, r.employment_basis,
    r.paid_on_time, r.super_paid, r.accommodation_provided,
    r.accommodation_cost_week, r.accommodation_deducted,
    r.created_at >= now() - interval '12 months' as recent,
    count(*) filter (where r.created_at >= now() - interval '12 months')
      over (partition by r.business_id) >= 3 as use_window,
    count(*) over (partition by r.business_id) as total
  from public.reviews r
  where r.status = 'published'
)
select
  r.business_id,
  count(*)::int as review_count,
  round(avg(r.rating_pay), 2)::float8 as avg_pay,
  round(avg(r.rating_conditions), 2)::float8 as avg_conditions,
  round(avg(r.rating_treatment), 2)::float8 as avg_treatment,
  round(avg(r.rating_accommodation), 2)::float8 as avg_accommodation,
  count(*) filter (where r.got_payslip)::int as payslip_count,
  count(*) filter (where r.counts_88_days = 'yes')::int as counts_88_yes,
  count(*) filter (where r.counts_88_days <> 'na')::int as counts_88_applicable,
  count(*) filter (where r.unpaid_trial)::int as unpaid_trial_count,
  count(*) filter (where r.pay_type = 'hourly')::int as hourly_count,
  round(avg(r.hourly_rate) filter (where r.pay_type = 'hourly'), 2)::float8 as avg_hourly,
  min(r.hourly_rate) filter (
    where r.pay_type = 'hourly' and r.employment_basis = 'casual'
  )::float8 as min_hourly_casual,
  min(r.hourly_rate) filter (
    where r.pay_type = 'hourly' and r.employment_basis is distinct from 'casual'
  )::float8 as min_hourly_other,
  max(r.created_at) as last_review_at,
  max(r.total)::int as total_count,
  bool_or(r.use_window) as windowed,
  count(*) filter (where r.paid_on_time)::int as paid_on_time_yes,
  count(r.paid_on_time)::int as paid_on_time_answered,
  count(*) filter (where r.super_paid = 'yes')::int as super_yes,
  count(*) filter (where r.super_paid in ('yes', 'no'))::int as super_answered,
  count(r.accommodation_provided)::int as accommodation_answered,
  count(*) filter (where r.accommodation_provided)::int as accommodation_yes,
  round(avg(r.accommodation_cost_week), 2)::float8 as avg_accommodation_cost,
  count(*) filter (where r.accommodation_deducted)::int as accommodation_deducted_count
from published r
where not r.use_window or r.recent
group by r.business_id;

revoke all on public.business_review_stats from anon, authenticated;
grant select on public.business_review_stats to anon, authenticated;
