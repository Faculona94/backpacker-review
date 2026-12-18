-- Fase 8.6: hechos del mes de una región piloto para la home ("This month in …").
--
-- Solo conteos sobre reseñas `published` de negocios visibles, dentro de un
-- radio alrededor del centro de la región, desde el 1° del mes en la zona
-- horaria de la región. Regiones, radios y meta en src/lib/constants.ts.
-- INVOKER: corre con RLS de quien consulta; el filtro explícito de status
-- evita que un autor o un admin cuenten reseñas no publicadas.

create function public.region_facts(
  p_lat float8,
  p_lng float8,
  p_radius_m float8,
  p_tz text
)
returns table (
  reports int,
  payslip int,
  cash_no_receipt int,
  counts_88 int
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    count(*)::int,
    count(*) filter (where r.got_payslip)::int,
    count(*) filter (where r.cash_no_receipt)::int,
    count(*) filter (where r.counts_88_days = 'yes')::int
  from public.reviews r
  join public.businesses b on b.id = r.business_id
  where r.status = 'published'
    and b.status = 'published'
    and b.open_status not in ('likely_closed', 'closed')
    and r.created_at >= (date_trunc('month', now() at time zone p_tz) at time zone p_tz)
    and extensions.st_dwithin(
      b.location,
      extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography,
      p_radius_m
    );
$$;

revoke all on function public.region_facts(float8, float8, float8, text) from public;
grant execute on function public.region_facts(float8, float8, float8, text) to anon, authenticated;
