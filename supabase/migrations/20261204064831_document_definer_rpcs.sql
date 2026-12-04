-- Fase 8.1: excepción documentada. search_businesses y businesses_in_bbox
-- quedan SECURITY DEFINER a propósito (advisors 0028/0029 aceptados).
--
-- Por qué: bajo RLS Postgres no deja usar como condición de índice los
-- operadores no-leakproof (<% e ILIKE de pg_trgm, && de PostGIS), así que la
-- consulta cae en seq scan. Medido 2026-12-04 con 242.518 negocios, búsqueda
-- "farm": 29 ms como DEFINER (índice trigram) vs ~2,5 s como INVOKER con RLS.
-- "INVOKER + policy leakproof" no lo resuelve: la policy (status = 'published')
-- ya es leakproof; lo que bloquea son los operadores de la query, y marcarlos
-- LEAKPROOF requiere superusuario (no disponible en Supabase).
--
-- Por qué es seguro (verificado en esta fase):
--   - filtran b.status = 'published' explícitamente, igual que la policy pública;
--   - el conteo del mapa solo cuenta reseñas 'published';
--   - devuelven solo columnas públicas (nunca author_id, moderation_reason ni reports);
--   - search_path = '' y referencias calificadas por schema;
--   - max_results acotado (20 / 2000); EXECUTE solo para anon y authenticated.
--
-- Regla para editarlas: mantener las cinco condiciones de arriba. Sin cambios de
-- lógica ni de grants en esta migración.

comment on function public.search_businesses(text, int) is
  'SECURITY DEFINER a propósito (índice trigram no usable bajo RLS). Solo negocios published y columnas públicas; search_path vacío. Ver migración document_definer_rpcs.';

comment on function public.businesses_in_bbox(double precision, double precision, double precision, double precision, boolean, int) is
  'SECURITY DEFINER a propósito (índice GIST no usable bajo RLS). Solo negocios published, conteo de reseñas published y columnas públicas; search_path vacío. Ver migración document_definer_rpcs.';
