-- Fase 8.2: el dueño descartó el chequeo de websites. Quedan solo las
-- señales de la comunidad, Foursquare y admin; sin website, el contador de
-- vistas y el job lazy no tienen uso.
drop function public.businesses_to_verify(int, int, interval);
drop function public.record_business_view(uuid);
drop table public.business_views;

alter table public.businesses drop column website;

delete from public.business_checks where source = 'website' or result in ('ok', 'down');
alter table public.business_checks
  drop constraint business_checks_source_check,
  drop constraint business_checks_result_check,
  add constraint business_checks_source_check check (source in ('community', 'fsq', 'admin')),
  add constraint business_checks_result_check check (result in ('open', 'closed'));
