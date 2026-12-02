-- Fase 7: tipo de contrato en la reseña + agregados públicos por negocio.

-- Tipo de contrato (para comparar con el mínimo de Fair Work: casual vs FT/PT).
-- Null = reseñas anteriores a este campo.
alter table public.reviews
  add column employment_basis text
  check (employment_basis in ('full_time', 'part_time', 'casual'));

grant select (employment_basis) on public.reviews to anon, authenticated;
grant insert (employment_basis) on public.reviews to authenticated;

-- Agregados solo sobre `published`. security_invoker: respeta RLS y los
-- grants por columna de quien consulta (nunca expone author_id ni moderación).
-- Los montos del salario mínimo viven en src/lib/constants.ts: la vista
-- expone la paga mínima reportada por grupo y la app compara.
create view public.business_review_stats
with (security_invoker = on)
as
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
  max(r.created_at) as last_review_at
from public.reviews r
where r.status = 'published'
group by r.business_id;

revoke all on public.business_review_stats from anon, authenticated;
grant select on public.business_review_stats to anon, authenticated;
