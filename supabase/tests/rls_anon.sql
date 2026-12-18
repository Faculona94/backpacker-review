-- Test rápido de RLS/grants para el rol anon (Fase 8.1; curaduría Fase 8.2;
-- soft delete de cerrados Fase 8.12).
-- Correr como postgres (SQL editor o MCP execute_sql). Inserta un negocio
-- `pending` y uno `likely_closed` de prueba y todo termina en rollback (no deja nada). Si algo falla,
-- corta con "FAIL: ..."; si pasa, devuelve una fila con 'ok'.
begin;

do $$
declare
  hidden_businesses int;
  hidden_reviews int;
  n int;
  slugs text[];
  closed_id uuid;
begin
  -- Negocio pending de prueba (en el medio del desierto, nombre único).
  insert into public.businesses (slug, name, category, location, source, status)
  values ('rls-test-pending-zqx', 'Zqxrls Pending Farm', 'farm',
          extensions.st_setsrid(extensions.st_makepoint(133.0001, -25.0001), 4326)::extensions.geography,
          'user', 'pending');
  -- Publicado pero marcado likely_closed: las RPC no lo deben devolver.
  insert into public.businesses (slug, name, category, location, source, status, open_status)
  values ('rls-test-closed-zqx', 'Zqxrls Closed Farm', 'farm',
          extensions.st_setsrid(extensions.st_makepoint(133.0002, -25.0002), 4326)::extensions.geography,
          'user', 'published', 'likely_closed');
  -- Reseña publicada de ese negocio: soft delete → anon tampoco la ve.
  insert into public.reviews (business_id, author_id, role, employment_type, pay_type,
    hourly_rate, got_payslip, cash_no_receipt, unpaid_trial, counts_88_days,
    rating_pay, rating_conditions, rating_treatment, status)
  select b.id, p.id, 'other', 'current', 'hourly', 30, true, false, false, 'na', 3, 3, 3, 'published'
  from public.businesses b, (select id from public.profiles limit 1) p
  where b.slug = 'rls-test-closed-zqx'
  returning business_id into closed_id;
  if closed_id is null then raise exception 'FAIL: no se pudo crear la reseña de prueba'; end if;

  -- Filas no públicas que anon NO debe ver (como postgres, para saber que el test prueba algo).
  select count(*) into hidden_businesses from public.businesses where status <> 'published';
  select count(*) into hidden_reviews from public.reviews where status <> 'published';

  set local role anon;

  -- Autor y moderación: sin grant de columna.
  begin
    perform author_id from public.reviews limit 1;
    raise exception 'FAIL: anon lee reviews.author_id';
  exception when insufficient_privilege then null;
  end;
  begin
    perform moderation_reason from public.reviews limit 1;
    raise exception 'FAIL: anon lee reviews.moderation_reason';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.reviews limit 1;
    raise exception 'FAIL: anon hace select * en reviews';
  exception when insufficient_privilege then null;
  end;

  -- Tablas privadas.
  begin
    perform 1 from public.profiles limit 1;
    raise exception 'FAIL: anon lee profiles';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.reports limit 1;
    raise exception 'FAIL: anon lee reports';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.business_checks limit 1;
    raise exception 'FAIL: anon lee business_checks';
  exception when insufficient_privilege then null;
  end;

  -- Filas no publicadas.
  select count(*) into n from public.businesses where status <> 'published';
  if n > 0 then raise exception 'FAIL: anon ve % negocios no publicados', n; end if;
  -- Soft delete (Fase 8.12): cerrados y sus reseñas, ocultos.
  select count(*) into n from public.businesses where open_status in ('likely_closed', 'closed');
  if n > 0 then raise exception 'FAIL: anon ve % negocios cerrados', n; end if;
  select count(*) into n from public.reviews r where r.business_id = closed_id;
  if n > 0 then raise exception 'FAIL: anon ve % reseñas de negocios cerrados', n; end if;
  select count(*) into n from public.reviews where status <> 'published';
  if n > 0 then raise exception 'FAIL: anon ve % reseñas no publicadas', n; end if;

  -- Funciones que anon no debe ejecutar.
  begin
    perform public.expire_reports();
    raise exception 'FAIL: anon ejecuta expire_reports';
  exception when insufficient_privilege then null;
  end;
  begin
    perform private.is_admin();
    raise exception 'FAIL: anon ejecuta private.is_admin';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.business_duplicate_nearby('x', 133, -25);
    raise exception 'FAIL: anon ejecuta business_duplicate_nearby';
  exception when insufficient_privilege then null;
  end;

  -- RPCs SECURITY DEFINER: se guardan los slugs y se cruzan como postgres.
  select array_agg(s.slug) into slugs
  from (
    select slug from public.search_businesses('farm', 20)
    union all
    select slug from public.businesses_in_bbox(112, -44, 154, -10, false, 2000)
    union all
    select slug from public.businesses_in_bbox(112, -44, 154, -10, true, 2000)
    union all
    select slug from public.search_businesses('Zqxrls Pending Farm', 20)
    union all
    select slug from public.search_businesses('Zqxrls Closed Farm', 20)
    union all
    select slug from public.businesses_in_bbox(132.99, -25.01, 133.01, -24.99, false, 2000)
  ) s;

  reset role;

  -- authenticated tampoco escribe señales (las escribe solo el server).
  set local role authenticated;
  begin
    insert into public.business_checks (business_id, source, result, user_id)
    select id, 'community', 'closed', gen_random_uuid() from public.businesses limit 1;
    raise exception 'FAIL: authenticated inserta en business_checks';
  exception when insufficient_privilege then null;
  end;
  reset role;

  if coalesce(array_length(slugs, 1), 0) = 0 then
    raise exception 'FAIL: las RPC no devolvieron resultados';
  end if;
  select count(*) into n
  from unnest(slugs) u(slug)
  left join public.businesses b on b.slug = u.slug
  where b.status is distinct from 'published';
  if n > 0 then raise exception 'FAIL: las RPC devuelven % negocios no publicados', n; end if;
  select count(*) into n
  from unnest(slugs) u(slug)
  join public.businesses b on b.slug = u.slug
  where b.open_status in ('likely_closed', 'closed');
  if n > 0 then raise exception 'FAIL: las RPC devuelven % negocios cerrados', n; end if;

  -- La vista de agregados no expone columnas de autor ni de moderación.
  select count(*) into n
  from information_schema.columns
  where table_schema = 'public' and table_name = 'business_review_stats'
    and (column_name like '%author%' or column_name like '%moderation%' or column_name like '%reporter%');
  if n > 0 then raise exception 'FAIL: business_review_stats expone % columnas sensibles', n; end if;

  raise notice 'ok (no públicas: % negocios, % reseñas)', hidden_businesses, hidden_reviews;
end
$$;

select 'ok' as rls_anon,
  (select count(*) from public.businesses where status <> 'published') as hidden_businesses,
  (select count(*) from public.reviews where status <> 'published') as hidden_reviews;

rollback;
