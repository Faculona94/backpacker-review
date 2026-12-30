-- Fase 8.10: solo los reportes de cuentas con historial (≥ 7 días y ≥ 1 reseña
-- publicada) suman para ocultar una reseña o aviso. El server lo decide al
-- crear el reporte (src/app/report/actions.ts); los reportes anteriores quedan
-- en false, así que esta migración no oculta ni muestra nada.
-- Cualquier reporte abierto sigue contando para `expire_reports` (5 días).

alter table public.reports
  add column counts_for_hide boolean not null default false;

comment on column public.reports.counts_for_hide is
  'true si el reportante tenía historial al reportar: suma para el hidden automático.';

-- Lectura para admins (RLS de reports ya limita a admin); nadie lo escribe
-- desde el cliente (authenticated no tiene insert/update sobre esta columna).
grant select (counts_for_hide) on public.reports to authenticated;

create index reports_hide_count_idx
  on public.reports (review_id)
  where status = 'open' and counts_for_hide;
