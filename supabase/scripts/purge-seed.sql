-- Borra el seed de ejemplo (supabase/seed.sql) de una base, p. ej. producción
-- antes del lanzamiento (Fase 8.12). No es una migración: seed.sql sigue
-- sirviendo para levantar una base local o nueva.
--
-- Solo toca lo identificable como seed: negocios con slug 'seed-%' (en cascada
-- sus reseñas, reportes y business_checks) y el usuario seed@example.invalid
-- (en cascada su profile). Correr como postgres (SQL editor o MCP execute_sql).
-- Devuelve cuánto había y cuánto queda (debe quedar 0).

begin;

with before as (
  select
    (select count(*) from public.businesses where slug like 'seed-%') as businesses,
    (select count(*) from public.reviews r
       join public.businesses b on b.id = r.business_id
      where b.slug like 'seed-%') as reviews,
    (select count(*) from auth.users where email = 'seed@example.invalid') as users
),
del_businesses as (
  delete from public.businesses where slug like 'seed-%' returning 1
),
del_users as (
  delete from auth.users where email = 'seed@example.invalid' returning 1
)
select
  b.businesses as seed_businesses_before,
  b.reviews as seed_reviews_before,
  b.users as seed_users_before,
  (select count(*) from del_businesses) as businesses_deleted,
  (select count(*) from del_users) as users_deleted
from before b;

commit;

-- Verificación (debe dar 0 en todo):
select
  (select count(*) from public.businesses where slug like 'seed-%' or name like '%(seed)%') as seed_businesses,
  (select count(*) from auth.users where email = 'seed@example.invalid') as seed_users;
