-- Fase 8.2: /admin lee business_checks con la secret key, así que la policy
-- de admin sobraba (advisor 0006, multiple permissive policies).
drop policy "business_checks: admin read" on public.business_checks;
