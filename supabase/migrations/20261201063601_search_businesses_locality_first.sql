-- Fase 3: a igual similitud, primero los negocios con localidad (más útiles
-- para elegir). Resto igual a 20261201063214_search_businesses.
-- ILIKE (substring) y <% (word_similarity, tolera typos) usan el índice
-- trigram businesses_name_trgm_idx.
-- security definer a propósito: bajo RLS Postgres no usa índices con
-- operadores no-leakproof (los de pg_trgm), y la búsqueda cae en seq scan
-- (~10x más lenta). Es seguro: filtra status = 'published' explícitamente,
-- igual que la policy pública, y solo devuelve columnas públicas.

create or replace function public.search_businesses(q text, max_results int default 8)
returns table (slug text, name text, locality text, region text, category text)
language sql
stable
security definer
set search_path = ''
as $$
  select b.slug, b.name, b.locality, b.region, b.category
  from public.businesses b
  where b.status = 'published'
    and char_length(btrim(q)) >= 2
    and (
      b.name ilike '%' || replace(replace(replace(btrim(q), '\', '\\'), '%', '\%'), '_', '\_') || '%'
      or btrim(q) operator(extensions.<%) b.name
    )
  order by
    extensions.word_similarity(btrim(q), b.name) desc,
    b.locality is null,
    char_length(b.name),
    b.name
  limit least(greatest(coalesce(max_results, 8), 1), 20);
$$;

revoke execute on function public.search_businesses(text, int) from public;
grant execute on function public.search_businesses(text, int) to anon, authenticated;
