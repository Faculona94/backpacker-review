-- is_admin() fuera del schema expuesto por la API (advisor 0029).
-- Las policies referencian la función por OID, así que siguen funcionando.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;
alter function public.is_admin() set schema private;
