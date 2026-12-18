-- Fase 8.12: soft delete de negocios cerrados + alta de negocios de usuarios.
--
-- 1) `likely_closed` y `closed` dejan de ser públicos: RLS los oculta junto
--    con sus reseñas (ficha → 404, sitemap, OG, agregados). Nada se borra: si
--    el negocio reabre (admin "Still open" o el re-import de FSQ) vuelve todo.
--    Las RPC de mapa/búsqueda (SECURITY DEFINER) ya los filtraban.
-- 2) RPC para detectar duplicados cercanos al dar de alta un negocio.

-- 1) Lectura pública ---------------------------------------------------------

alter policy "businesses: public read published" on public.businesses
  using (status = 'published' and open_status not in ('likely_closed', 'closed'));

alter policy "reviews: public read published" on public.reviews
  using (
    status = 'published'
    and exists (
      select 1 from public.businesses b
      where b.id = business_id
        and b.status = 'published'
        and b.open_status not in ('likely_closed', 'closed')
    )
  );

-- No se reseña un negocio oculto.
alter policy "reviews: author insert" on public.reviews
  with check (
    author_id = (select auth.uid())
    and exists (
      select 1 from public.businesses b
      where b.id = business_id
        and b.status = 'published'
        and b.open_status not in ('likely_closed', 'closed')
    )
  );

-- 2) Duplicados cercanos -------------------------------------------------------

-- ¿Hay un negocio (no rechazado, abierto o no) a <= radius_m con nombre
-- parecido? Lo usa solo el server (service_role) para decidir si un negocio
-- nuevo de usuario se publica solo o queda `pending`. Umbrales en
-- src/lib/constants.ts. INVOKER: service_role no pasa por RLS.
create or replace function public.business_duplicate_nearby(
  p_name text,
  p_lng double precision,
  p_lat double precision,
  radius_m double precision default 150,
  min_similarity real default 0.5
)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.businesses b
    where b.status <> 'rejected'
      and extensions.st_dwithin(
        b.location,
        extensions.st_point(p_lng, p_lat, 4326)::extensions.geography,
        radius_m
      )
      and greatest(
        extensions.word_similarity(btrim(p_name), b.name),
        extensions.word_similarity(b.name, btrim(p_name))
      ) >= min_similarity
  );
$$;

revoke execute on function public.business_duplicate_nearby(text, double precision, double precision, double precision, real)
  from public, anon, authenticated;
grant execute on function public.business_duplicate_nearby(text, double precision, double precision, double precision, real)
  to service_role;
