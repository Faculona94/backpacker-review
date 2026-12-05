-- Test de búsqueda "nombre + lugar" (Fase 8.3): parseo, ranking y filtro por
-- nombre del mapa. Correr como postgres (SQL editor o MCP execute_sql).
-- Usa localidades reales de private.localities (Margaret River WA, Richmond
-- en VIC y NSW) y negocios de prueba en sus centroides; todo termina en
-- rollback (no deja nada). Si algo falla, corta con "FAIL: ..."; si pasa,
-- devuelve una fila con 'ok'.
begin;

do $$
declare
  vic extensions.geography;
  nsw extensions.geography;
  n int;
  nm text;
  loc text;
  reg text;
  only_st boolean;
  slugs text[];
begin
  select l.centroid into vic from private.localities l where l.name_norm = 'richmond' and l.region = 'VIC';
  select l.centroid into nsw from private.localities l where l.name_norm = 'richmond' and l.region = 'NSW';
  if vic is null or nsw is null then
    raise exception 'FAIL: faltan Richmond VIC/NSW en private.localities (¿vista sin refrescar?)';
  end if;

  -- --- Parseo -------------------------------------------------------------------

  -- Con lugar al final.
  select count(*), min(p.name_q), min(p.locality), min(p.region) into n, nm, loc, reg
  from private.parse_place_query('zqx cafe margaret river') p;
  if n <> 1 or nm <> 'zqx cafe' or loc <> 'Margaret River' or reg <> 'WA' then
    raise exception 'FAIL: "zqx cafe margaret river" → % filas (%, %, %)', n, nm, loc, reg;
  end if;

  -- Con coma.
  select count(*), min(p.name_q), min(p.locality) into n, nm, loc
  from private.parse_place_query('Zqx Cafe, Margaret River') p;
  if n <> 1 or nm <> 'zqx cafe' or loc <> 'Margaret River' then
    raise exception 'FAIL: "Zqx Cafe, Margaret River" → % filas (%, %)', n, nm, loc;
  end if;

  -- Con estado al final.
  select count(*), min(p.region) into n, reg
  from private.parse_place_query('zqx cafe margaret river wa') p;
  if n <> 1 or reg <> 'WA' then
    raise exception 'FAIL: "zqx cafe margaret river wa" → % filas (%)', n, reg;
  end if;

  -- Typo en el lugar: gana la mejor similitud, no el sufijo más largo.
  select count(*), min(p.name_q), min(p.locality) into n, nm, loc
  from private.parse_place_query('zqx cafe margret river') p;
  if n <> 1 or nm <> 'zqx cafe' or loc <> 'Margaret River' then
    raise exception 'FAIL: "zqx cafe margret river" → % filas (%, %)', n, nm, loc;
  end if;

  -- Sin lugar.
  select count(*) into n from private.parse_place_query('zqx cafe') p;
  if n <> 0 then raise exception 'FAIL: "zqx cafe" detectó % lugares', n; end if;

  -- Solo el lugar: no separa (el nombre quedaría vacío).
  select count(*) into n from private.parse_place_query('margaret river') p;
  if n <> 0 then raise exception 'FAIL: "margaret river" se separó en % lugares', n; end if;

  -- Localidad homónima en dos estados: sin estado → todas; con estado → solo esa.
  select count(*) into n from private.parse_place_query('zqx richmond') p
  where p.region in ('VIC', 'NSW');
  if n <> 2 then raise exception 'FAIL: "zqx richmond" no devolvió Richmond VIC y NSW (%)', n; end if;

  select count(*), min(p.region) into n, reg
  from private.parse_place_query('zqx richmond vic') p;
  if n <> 1 or reg <> 'VIC' then
    raise exception 'FAIL: "zqx richmond vic" → % filas (%)', n, reg;
  end if;

  -- Solo estado.
  select count(*), min(p.name_q), min(p.region), bool_and(p.locality is null)
    into n, nm, reg, only_st
  from private.parse_place_query('zqx bunnings wa') p;
  if n <> 1 or nm <> 'zqx bunnings' or reg <> 'WA' or not only_st then
    raise exception 'FAIL: "zqx bunnings wa" → % filas (%, %)', n, nm, reg;
  end if;

  -- --- Ranking -----------------------------------------------------------------

  -- Homónimos: el mismo nombre en Richmond VIC y Richmond NSW, y uno cerrado.
  insert into public.businesses (slug, name, category, locality, region, location, source, status)
  values
    ('search-test-vic-zqx', 'Zqxsearch Cafe', 'Café', 'Richmond', 'VIC', vic, 'user', 'published'),
    ('search-test-nsw-zqx', 'Zqxsearch Cafe', 'Café', 'Richmond', 'NSW', nsw, 'user', 'published');
  insert into public.businesses (slug, name, category, locality, region, location, source, status, open_status)
  values ('search-test-closed-zqx', 'Zqxsearch Cafe Closed', 'Café', 'Richmond', 'VIC', vic, 'user', 'published', 'likely_closed');

  select array_agg(s.slug) into slugs from public.search_businesses('zqxsearch cafe richmond vic') s;
  if slugs[1] is distinct from 'search-test-vic-zqx' then
    raise exception 'FAIL: "… richmond vic" no devuelve primero el de VIC: %', slugs;
  end if;

  select array_agg(s.slug) into slugs from public.search_businesses('zqxsearch cafe richmond nsw') s;
  if slugs[1] is distinct from 'search-test-nsw-zqx' then
    raise exception 'FAIL: "… richmond nsw" no devuelve primero el de NSW: %', slugs;
  end if;

  select array_agg(s.slug) into slugs from public.search_businesses('zqxsearch cafe, richmond') s;
  if not (slugs[1:2] @> array['search-test-vic-zqx', 'search-test-nsw-zqx']) then
    raise exception 'FAIL: "zqxsearch cafe, richmond" no trae los dos homónimos primero: %', slugs;
  end if;
  if 'search-test-closed-zqx' = any (slugs) then
    raise exception 'FAIL: search_businesses devolvió un negocio likely_closed';
  end if;

  -- Sin lugar: igual que antes (los dos, sin el cerrado).
  select array_agg(s.slug) into slugs from public.search_businesses('zqxsearch cafe') s;
  if not (slugs @> array['search-test-vic-zqx', 'search-test-nsw-zqx'])
     or 'search-test-closed-zqx' = any (slugs) then
    raise exception 'FAIL: "zqxsearch cafe" sin lugar: %', slugs;
  end if;

  -- --- Mapa: businesses_in_bbox con q -------------------------------------------

  -- bbox chico alrededor de Richmond VIC: solo el de VIC, solo coincidencias.
  select array_agg(b.slug), count(*) filter (where b.name not ilike '%zqxsearch%')
    into slugs, n
  from public.businesses_in_bbox(
    extensions.st_x(vic::extensions.geometry) - 0.05, extensions.st_y(vic::extensions.geometry) - 0.05,
    extensions.st_x(vic::extensions.geometry) + 0.05, extensions.st_y(vic::extensions.geometry) + 0.05,
    false, 50, 'zqxsearch') b;
  if slugs is distinct from array['search-test-vic-zqx'] or n <> 0 then
    raise exception 'FAIL: businesses_in_bbox con q → % (no coinciden: %)', slugs, n;
  end if;

  -- Sin q: sigue devolviendo todo el bbox (no solo coincidencias).
  select count(*) filter (where b.name not ilike '%zqxsearch%') into n
  from public.businesses_in_bbox(
    extensions.st_x(vic::extensions.geometry) - 0.05, extensions.st_y(vic::extensions.geometry) - 0.05,
    extensions.st_x(vic::extensions.geometry) + 0.05, extensions.st_y(vic::extensions.geometry) + 0.05,
    false, 2000, null) b;
  if n = 0 then raise exception 'FAIL: businesses_in_bbox sin q filtró por nombre'; end if;

  raise notice 'ok';
end
$$;

select 'ok' as search_place;

rollback;
