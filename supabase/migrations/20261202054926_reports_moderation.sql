-- Fase 6: reportes, auto-hide y auto-remove.

-- 1 reporte por usuario por reseña.
create unique index reports_review_reporter_uidx
  on public.reports (review_id, reporter_id)
  where reporter_id is not null;

-- Todo reporte entra por la Server Action (src/app/report/actions.ts), que
-- aplica la regla de ocultar con 2 reportantes distintos. Sin insert directo.
drop policy "reports: authenticated insert" on public.reports;
revoke insert on public.reports from authenticated;

-- Reportes `open` más viejos que max_age → la reseña pasa a `removed` y esos
-- reportes quedan `resolved`. Lo corre el cron diario (/api/cron/expire-reports)
-- con la secret key; garantiza bajar contenido reportado en < 7 días.
create or replace function public.expire_reports(max_age interval default interval '5 days')
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed_count integer;
begin
  with expired as (
    select distinct r.review_id
    from public.reports r
    where r.status = 'open'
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
  select count(*)::integer into removed_count from removed;

  update public.reports r
  set status = 'resolved',
      resolved_at = now()
  where r.status = 'open'
    and r.created_at < now() - max_age;

  return removed_count;
end;
$$;

revoke execute on function public.expire_reports(interval) from public, anon, authenticated;
grant execute on function public.expire_reports(interval) to service_role;
