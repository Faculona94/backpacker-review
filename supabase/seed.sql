-- Seed de ejemplo (Fase 1): 1 usuario, 5 negocios ficticios, 10 reseñas.
-- Todo es identificable para borrarlo antes del lanzamiento:
--   usuario seed@example.invalid · negocios con id '5eed0000-…' y nombre '… (seed)'
--   (no usar el slug 'seed-*': hay negocios reales de Foursquare llamados "Seed …").
-- Idempotente: se puede correr más de una vez.
--
-- Limpieza: supabase/scripts/purge-seed.sql (borra en cascada reseñas y
-- reportes). Producción ya no tiene seed (Fase 8.12, 2026-12-18): este
-- archivo es solo para una base local o nueva.

insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data, is_sso_user, is_anonymous)
values ('00000000-0000-0000-0000-000000000000', '5eed0000-0000-4000-8000-000000000001',
        'authenticated', 'authenticated', 'seed@example.invalid', now(), now(),
        '{"provider":"email","providers":["email"]}', '{}', false, false)
on conflict (id) do nothing;

insert into public.profiles (id) values ('5eed0000-0000-4000-8000-000000000001')
on conflict (id) do nothing;

insert into public.businesses (id, slug, name, address, locality, region, category, location, source, status, refreshed_at)
values
  ('5eed0000-0000-4000-8000-0000000000b1', 'seed-sunny-acres-farm-bundaberg', 'Sunny Acres Farm (seed)',
   '12 Example Rd', 'Bundaberg', 'QLD', 'Farm', extensions.st_point(152.3489, -24.8661, 4326)::extensions.geography, 'fsq', 'published', now()),
  ('5eed0000-0000-4000-8000-0000000000b2', 'seed-red-dirt-vineyard-mildura', 'Red Dirt Vineyard (seed)',
   '45 Sample Ln', 'Mildura', 'VIC', 'Vineyard', extensions.st_point(142.1580, -34.2080, 4326)::extensions.geography, 'fsq', 'published', now()),
  ('5eed0000-0000-4000-8000-0000000000b3', 'seed-saltwater-cafe-byron-bay', 'Saltwater Cafe (seed)',
   '3 Demo St', 'Byron Bay', 'NSW', 'Café', extensions.st_point(153.6150, -28.6474, 4326)::extensions.geography, 'fsq', 'published', now()),
  ('5eed0000-0000-4000-8000-0000000000b4', 'seed-reef-hostel-cairns', 'Reef Hostel (seed)',
   '88 Test Esplanade', 'Cairns', 'QLD', 'Hostel', extensions.st_point(145.7781, -16.9186, 4326)::extensions.geography, 'fsq', 'published', now()),
  ('5eed0000-0000-4000-8000-0000000000b5', 'seed-citrus-packing-griffith', 'Citrus Packing Co (seed)',
   '7 Placeholder Ave', 'Griffith', 'NSW', 'Packing house', extensions.st_point(146.0450, -34.2890, 4326)::extensions.geography, 'user', 'pending', null)
on conflict (id) do nothing;

insert into public.reviews (id, business_id, author_id, role, employment_type, period_month, period_year,
  pay_type, hourly_rate, got_payslip, cash_no_receipt, unpaid_trial, counts_88_days, weekly_hours,
  rating_pay, rating_conditions, rating_treatment, rating_accommodation, tags, comment, status, moderation_reason)
values
  ('5eed0000-0000-4000-8000-000000000a01', '5eed0000-0000-4000-8000-0000000000b1', '5eed0000-0000-4000-8000-000000000001',
   'fruit_picker', 'former', 3, 2026, 'hourly', 30.50, true, false, false, 'yes', 38, 4, 3, 4, null,
   '{paid_on_time,heat_exposure,weather_dependent}', 'Start at 6am, finish by 2pm in summer. Payslips every Friday.', 'published', 'clean'),
  ('5eed0000-0000-4000-8000-000000000a02', '5eed0000-0000-4000-8000-0000000000b1', '5eed0000-0000-4000-8000-000000000001',
   'packer', 'current', null, null, 'hourly', 29.00, true, false, false, 'yes', 30, 3, 4, 4, 3,
   '{regular_hours,accommodation_provided,rent_deducted_from_pay}', null, 'published', 'clean'),
  ('5eed0000-0000-4000-8000-000000000a03', '5eed0000-0000-4000-8000-0000000000b2', '5eed0000-0000-4000-8000-000000000001',
   'pruner', 'former', 7, 2025, 'piece', null, true, false, false, 'yes', 40, 2, 2, 3, null,
   '{weather_dependent,remote_location}', 'Piece rate per vine. Slow days paid well under the award.', 'published', 'clean'),
  ('5eed0000-0000-4000-8000-000000000a04', '5eed0000-0000-4000-8000-0000000000b2', '5eed0000-0000-4000-8000-000000000001',
   'fruit_picker', 'former', 2, 2026, 'piece', null, false, true, true, 'no', 45, 1, 2, 2, 2,
   '{late_pay,hours_cut_often}', 'Two unpaid trial days. Paid in cash, no payslip.', 'published', 'clean'),
  ('5eed0000-0000-4000-8000-000000000a05', '5eed0000-0000-4000-8000-0000000000b3', '5eed0000-0000-4000-8000-000000000001',
   'barista', 'current', null, null, 'hourly', 28.50, true, false, true, 'na', 25, 3, 4, 5, null,
   '{paid_on_time,training_provided,breaks_given}', 'One unpaid trial shift of 3 hours.', 'published', 'clean'),
  ('5eed0000-0000-4000-8000-000000000a06', '5eed0000-0000-4000-8000-0000000000b3', '5eed0000-0000-4000-8000-000000000001',
   'waiter', 'former', 12, 2025, 'hourly', 31.00, true, false, false, 'na', 32, 4, 4, 4, null,
   '{paid_on_time,overtime_paid,super_paid}', null, 'published', 'clean'),
  ('5eed0000-0000-4000-8000-000000000a07', '5eed0000-0000-4000-8000-0000000000b4', '5eed0000-0000-4000-8000-000000000001',
   'housekeeping', 'former', 5, 2026, 'hourly', 29.00, true, false, false, 'no', 24, 3, 3, 4, 3,
   '{accommodation_provided,rent_deducted_from_pay}', 'Morning shifts cleaning dorms. Rent taken out of each pay.', 'published', 'clean'),
  ('5eed0000-0000-4000-8000-000000000a08', '5eed0000-0000-4000-8000-0000000000b4', '5eed0000-0000-4000-8000-000000000001',
   'hostel_reception', 'current', null, null, 'hourly', 30.00, true, false, false, 'na', 20, 4, 4, 4, 4,
   '{regular_hours,training_provided}', null, 'published', 'clean'),
  ('5eed0000-0000-4000-8000-000000000a09', '5eed0000-0000-4000-8000-0000000000b1', '5eed0000-0000-4000-8000-000000000001',
   'farmhand', 'former', 1, 2026, 'hourly', 27.00, false, true, false, 'yes', 50, 2, 2, 2, null,
   '{late_pay}', 'Call me on 0400 000 000 for details.', 'held', 'comment_phone'),
  ('5eed0000-0000-4000-8000-000000000a10', '5eed0000-0000-4000-8000-0000000000b3', '5eed0000-0000-4000-8000-000000000001',
   'kitchen_hand', 'former', 11, 2025, 'hourly', 26.00, true, false, false, 'na', 35, 3, 3, 3, null,
   '{breaks_given}', null, 'hidden', 'reports_threshold')
on conflict (id) do nothing;
