# RUNBOOK — fases del MVP

Cada fase = 1 sesión de Claude Code web = 1 branch `fase-N-<nombre>` = 1 PR.
Prompt de arranque: **"Fase N del RUNBOOK."** Todo lo demás está acá y en CLAUDE.md.

## Protocolo por sesión
1. Leer CLAUDE.md + la sección de la fase. Nada más salvo que haga falta.
2. **Plan** corto (archivos, decisiones, riesgos) → esperar OK.
3. Implementar lo mínimo que cumpla el "Listo cuando". Sin extras.
4. `npm run typecheck && npm run lint && npm run build` en verde.
5. PR con: qué se hizo, decisiones tomadas, qué probar en el preview de Vercel, pendientes.
6. Si algo bloquea o contradice SPEC/CLAUDE.md: parar y preguntar, no improvisar.

## Fase 0 — Scaffold
- Next.js última estable (App Router, TS strict, Tailwind, ESLint, `src/`), scripts `typecheck`/`lint`.
- shadcn/ui con `docs/design/theme.css`; Plus Jakarta Sans vía `next/font`.
- Supabase: `@supabase/ssr` (clientes server/browser + middleware de sesión). `.env.example`.
- Layout base: header con wordmark, footer legal (Report a review · Terms · Privacy + atribución), home placeholder.
- `.claude/settings.json`: hook PostToolUse (Edit|Write) que corre `npm run typecheck` mostrando solo errores.
- **Listo cuando:** preview de Vercel muestra home con fuente y colores correctos.

## Fase 1 — Base de datos
- Migraciones en `supabase/migrations/` (aplicar vía conector/MCP de Supabase): extensiones `postgis`, `pg_trgm`.
- Tablas: `profiles` (1:1 auth.users, `role` user|admin), `businesses` (fsq_place_id único nullable, name, address, locality, region, category, location geography(Point), source fsq|user, status, refreshed_at), `reviews` (campos del SPEC, status published|held|hidden|removed, moderation_reason, author_id), `reports` (review_id, reason, status).
- RLS: público lee businesses `published`/fsq y reviews `published`; autor crea review (status lo setea el server); admin todo. Índices: GIST en location, trigram en name.
- `src/lib/constants.ts` con enums y tags curados. Tipos TS generados de Supabase. Seed de 5 negocios + 10 reseñas de ejemplo.
- **Listo cuando:** `get_advisors` de Supabase sin errores de seguridad; RLS probada con queries anon.

## Fase 2 — Auth
- Login con Google + magic link (Supabase Auth). Página `/login`, botón en header, logout, perfil creado por trigger.
- Rutas protegidas: crear reseña, `/admin` (solo role admin).
- SMTP propio con Resend (free) para los emails de Auth.
- **Listo cuando:** login y logout funcionan en el preview.

## Fase 3 — Negocios + búsqueda
- `scripts/import-fsq.ts` (DuckDB): lee FSQ OS Places de Hugging Face, filtra toda Australia + categorías útiles + abiertos; imprime filas y MB al final; upsert por `fsq_place_id`. `npm run import:fsq`.
- Búsqueda server-side (trigram) con autocomplete en home. Página `/b/[slug]` (ficha) según mockup.
- **Listo cuando:** buscar "farm" devuelve resultados en distintos estados y la tabla queda < 250 MB y abre la ficha.

## Fase 4 — Mapa
- `/map` con MapLibre GL + OpenFreeMap; pines por bbox (RPC PostGIS), clusters; seleccionado → bottom sheet.
- "Add a business": form simple → `businesses` con `source=user`, `status=pending`.
- **Listo cuando:** mover el mapa carga pines; tocar uno abre la card.

## Fase 5 — Reseñas
- Form `/b/[slug]/review` según mockup; validación Zod en Server Action; Turnstile verificado en server; status vía `moderation.ts` (reglas del SPEC, con tests unitarios de las reglas). Las reglas de texto son puras y se reusan en el cliente para avisar en vivo con sugerencia de corrección. Página "My reviews" con estado, motivo (genérico si es por abuso) y edición que re-evalúa. Rate limit simple (1 reseña por negocio por usuario).
- **Listo cuando:** una reseña limpia se publica sola; una con teléfono o insulto muestra el aviso antes de enviar; si se envía igual queda `held` y se puede editar desde "My reviews" y se publica al corregir.

## Fase 6 — Reportes, admin y legal
- `/report` (form público, también desde cada reseña). 2 reportes distintos → `hidden`. Cron diario (Vercel Cron) → reportes > 5 días sin resolver = `removed`.
- `/admin`: solo colas `held`, `hidden` y negocios nuevos; publicar / remover / restaurar con 1 click.
- `/terms`, `/privacy` (texto en `docs/legal/`), `/resources` (Fair Work, guía 88 días, cómo reclamar paga).
- **Listo cuando:** flujo reportar → ocultar → auto-remover funciona; footer en todas las páginas.

## Fase 7 — Agregados + SEO
- Vista/RPC de agregados solo sobre `published` (promedios, % payslip, % 88 días, paga media). Ficha según mockup.
- Chip "Below minimum wage reported" si la paga < mínimo Fair Work (valor y fecha en `constants.ts`).
- Metadata dinámica, `sitemap.xml`, `robots.txt`, OG image por negocio (puntaje + hechos) para compartir; botón Share (WhatsApp/nativo).
- PWA: manifest + íconos (instalable).
- **Loading global**: componente `Spinner` (lucide `LoaderCircle` + `animate-spin`, stroke 1.75, respeta `prefers-reduced-motion`, `role="status"`) en toda la app: botones de submit con `pending` (reseña, reporte, login, alta de negocio, acciones de admin vía `useFormStatus`), fallbacks de `<Suspense>` (hoy dicen "Loading…" en texto) y `loading.tsx` en rutas con datos.
- **El autor borra su reseña cuando quiera**: botón "Delete" en "My reviews" con confirmación; Server Action que verifica ownership y revalida la ficha. Decidir en la fase: delete real o `removed` con `moderation_reason += author:deleted` (auditoría).
- **Listo cuando:** ficha muestra agregados reales; Lighthouse mobile ≥ 90 en SEO/Accesibilidad.

## Fase 8 — Observabilidad
- PostHog (eventos: search, view_business, start_review, submit_review) y Sentry, ambos plan free, solo en production.
- Backup semanal: GitHub Action con `pg_dump` (artefacto privado).
- **Listo cuando:** eventos visibles en PostHog, un error de prueba en Sentry y un backup generado.

## Ideas / decisiones pendientes (sin fase asignada)
- **Que solo el dueño del local pueda reportar una reseña** (pedido del 2026-12-02). Antes de implementarlo hay que decidir, porque choca con:
  - SPEC: `/report` es el canal de quejas accesible y "2 reportes de usuarios distintos → `hidden`" (con un único dueño esa regla deja de funcionar).
  - Legal: la defensa s.31A pide un mecanismo de quejas accesible para quien se queja, no solo para dueños verificados.
  - Alcance: verificar quién es dueño de un local entra en "Fuera de alcance" (verificación / respuestas del empleador, v2).

---

# Etapa 2 — Post-MVP

## Fase 8.1 — Hardening
- `search_businesses` y `businesses_in_bbox` son `SECURITY DEFINER` **a propósito** (bajo RLS los índices trigram no se usan → seq scan). No cambiarlas a INVOKER sin medir: verificar que filtran `status='published'`, devuelven solo columnas públicas y tienen `search_path=''`; documentar la excepción en la migración. Si hay alternativa sin perder el índice (ej. función INVOKER + policy leakproof), usarla.
- Correr `get_advisors` (security + performance) y resolver lo que aplique. Ignorar "leaked password protection" (no hay passwords).
- Revisar que ninguna página exponga datos de autor; test rápido de RLS con anon.
- **Listo cuando:** advisors revisados (los 2 WARN de definer documentados como aceptados o resueltos sin perder performance); búsqueda y mapa siguen funcionando en preview.

## Fase 8.2 — Curaduría de negocios (cerrados / irrelevantes)
Principio: **no verificar los 242k; verificar solo lo que la gente ve** (fichas visitadas, resultados de búsqueda, pines con zoom alto). La antigüedad del dato es una señal débil, nunca motivo para ocultar sola.
- **Señales que se guardan** en `business_checks` (business_id, source, result, checked_at) y resumen en `businesses.open_status` (`open|unknown|likely_closed|closed`) + `last_verified_at`:
  1. **Comunidad (la principal):** en la ficha, pregunta de 1 toque "Is this place still open? Yes / No". Muestra "Confirmed open · Dec 2026". 2 "No" de usuarios distintos sin "Yes" posterior → `likely_closed` (se oculta de mapa/búsqueda) + cola en `/admin`.
  2. **ABN Lookup (gratis, gobierno):** si hay ABN asociado (del claim o match por nombre+postcode con alta confianza), ABN cancelado → `likely_closed`. Requiere GUID gratuito de ABR (`ABR_GUID` en Vercel/Actions).
  3. **Website:** si FSQ trae website, chequeo HTTP en el Action mensual; dominio caído/expirado suma como señal débil (nunca oculta sola).
  4. **FSQ:** re-import mensual; `date_closed`/flags de cierre → `closed`. `date_refreshed` se guarda solo como señal débil.
- **Verificación lazy:** un job (Vercel Cron / Action) toma los negocios más vistos de la semana (PostHog o contador propio) sin chequeo en 90 días y corre las señales 2–3.
- **Menos ruido en el mapa:** con zoom bajo solo negocios con reseñas (+ clusters); el resto como puntos chicos con zoom alto. Toggle "Only with reviews".
- Nada se borra: solo cambia `open_status`. Con reseñas, la ficha queda con banner "Reported closed".
- **Opcional / a evaluar aparte:** Google Places `businessStatus` para los más vistos (cuota gratis limitada y términos de uso de Google que restringen guardar sus datos) → no implementar sin decisión del dueño.
- **Listo cuando:** la ficha muestra "Confirmed open · fecha" tras un Yes; 2 No ocultan el negocio y lo mandan a `/admin`; el job lazy registra checks en `business_checks`.

## Fase 8.3 — Búsqueda por nombre + lugar y dentro del mapa
- **"Nombre + lugar" en un solo campo** ("morries margaret river", "morries, margaret river"): tabla/vista `localities` (locality, region, centroide, nombre normalizado) con índice trigram. La RPC detecta si el final (o lo que va después de la coma) coincide con una localidad conocida; separa nombre/lugar y rankea: similitud de nombre + bonus fuerte si coincide localidad/región + cercanía al centroide. Sin lugar detectado → igual que hoy, desempatando por cercanía al usuario o al viewport si se conoce.
- **Sugerencias siempre con contexto:** "Morries · Margaret River WA · Restaurant", para distinguir homónimos.
- **Buscar dentro del mapa:** campo "Find in this area" sobre `/map` que filtra por nombre los negocios del bbox visible (param `q` en `businesses_in_bbox`), lista los resultados en el bottom sheet y al tocar uno hace `flyTo` + abre la card. Los pines que no coinciden se atenúan.
- Tests de la función de parseo (con lugar, con coma, sin lugar, localidad homónima en dos estados).
- **Listo cuando:** "morries margaret river" devuelve primero el de Margaret River; en el mapa, escribir un nombre resalta y lista solo esos pines del área visible.

## Fase 8.4 — Preview del pin + "Environment"
- **Renombrar "Treatment" → "Environment" solo en la UI.** La columna `rating_treatment` y `avg_treatment` NO cambian (slug estable, sin migración). Mover los labels de ratings a `src/lib/constants.ts` (`RATING_LABELS`) y usarlos en form, ficha y preview (hoy están hardcodeados en `review-form.tsx` y `b/[slug]/page.tsx`). Microcopy del form: "Environment — team, management, how you were treated".
- **Card del pin en `/map` (bottom sheet), solo lo esencial:** nombre · categoría · localidad, **puntaje general grande** (mismo cálculo de `aggregates.ts`: promedio de Pay, Conditions, Environment) + cantidad de reseñas, y **las 3 barras de 5 segmentos** (Pay, Conditions, Environment) con su valor. CTA "See reviews". Nada más (sin chips, sin comentarios).
- Sin reseñas: "No reviews yet" + CTA "Be the first to review". Datos vía la RPC del mapa o un endpoint liviano por id (sin traer reseñas).
- **Listo cuando:** tocar un pin muestra puntaje + 3 barras en < 300 ms en preview; ningún texto "Treatment" queda en la UI (`grep -ri treatment src/app src/components` solo encuentra nombres de columna).

## Fase 8.5 — Tags en PROS y CONS
- En `REVIEW_TAGS` agregar `kind: "pro" | "con"` a cada tag. **Slugs sin cambios → sin migración.** Clasificación:
  - **Pros:** paid_on_time, overtime_paid, super_paid, regular_hours, breaks_given, training_provided, safety_gear_provided, transport_provided, accommodation_provided.
  - **Cons:** late_pay, hours_cut_often, heat_exposure, rent_deducted_from_pay, weather_dependent, remote_location.
  - Sumar para balancear (labels factuales, nada sobre personas): pro `flexible_roster` "Flexible roster", pro `supportive_team` "Supportive team"; con `unpaid_overtime` "Unpaid overtime", con `no_breaks` "No breaks given", con `short_notice_shifts` "Shifts changed at short notice".
- **Form:** dos bloques, "Pros" y "Cons", cada uno como **lista vertical de checkboxes** (multi-select; fila completa clickeable ≥ 44px; ícono ✓ verde en pros, ✕ rojo en cons). Sin límite de selección; ambos opcionales.
- **Ficha y card de reseña:** chips agrupados en Pros / Cons. En la ficha, top 3 pros y top 3 cons más mencionados con conteo ("Paid on time · 12").
- Validación Zod con los valores de `REVIEW_TAG_VALUES` (incluye nuevos). Tests: clasificación completa (todo tag tiene kind) y agregados por kind.
- **Listo cuando:** el form muestra las dos listas; la ficha muestra top pros/cons; reseñas viejas siguen mostrando sus tags agrupados.

## Fase 9 — Afiliados en /resources
- `src/lib/partners.ts`: lista tipada de partners `{id, section, title, description, url, affiliate: boolean}`. URLs reales las completa el dueño; placeholder → la card no se muestra.
- `/resources` por momentos: Just arrived (banco, SIM, seguro) · Working (RSA/White Card/First Aid, Fair Work) · Money (Wise, tax return) · Leaving Australia (super). Badge "Affiliate" visible.
- Links contextuales en la ficha según categoría/tags (bar → RSA, construcción → White Card, 88 días → guía/visa). Máx. 1 bloque, debajo de las reseñas.
- Página `/how-we-make-money`: pagar nunca cambia, oculta ni ordena reseñas; afiliados marcados. Link en footer.
- Evento PostHog `affiliate_click {partner, placement}`.
- **Listo cuando:** cards visibles con URLs de prueba, clicks registrados en PostHog, footer con link nuevo.

## Fase 10 — Backpacker services (gratis)
- Categoría `backpacker_service` en `businesses` (o tabla `listings` si queda más limpio): título, descripción, rubro (lista cerrada en `constants.ts`), contacto, ubicación, `expires_at` (30 días), `owner_id`.
- Rubros prohibidos (alcohol, transporte de pasajeros, salud, armas, etc.). Misma auto-moderación de texto + reportes.
- **Mapa separado** en su propia pestaña/ruta `/services` (nunca mezclado con el mapa de empleadores `/map`): mismo componente MapLibre reutilizado, solo pines de servicios, con listado debajo. Tab nueva en la navegación inferior ("Services"). Panel "My listings" para crear/editar/renovar.
- Términos: no verificamos ni garantizamos servicios.
- **Listo cuando:** crear un aviso lo muestra en el mapa de `/services` (y NO en `/map`); vence solo a los 30 días; reportar lo oculta.

## Fase 11 — Cobro de avisos (Stripe)
- Requiere cuenta Stripe del dueño (manual) + `STRIPE_SECRET_KEY` y `STRIPE_WEBHOOK_SECRET` en Vercel (Sensitive).
- Stripe Checkout (pago único AUD 5 → 30 días). Webhook `/api/stripe/webhook` activa/extiende `expires_at`. Sin guardar tarjetas.
- Flag `LISTINGS_FREE_UNTIL` (fecha) para mantener gratis el arranque.
- **Listo cuando:** pago en modo test extiende el aviso 30 días; webhook idempotente.

## Fase 12 — Reclamar ficha (empleador, gratis)
- Botón "Own this business? Claim it" en la ficha → form (nombre, rol, email del dominio o teléfono del negocio, ABN).
- Verificación manual simple en `/admin` (cola "claims"). Al aprobar: `businesses.owner_id`, badge "Verified".
- El dueño puede editar solo info oficial (descripción, alojamiento, transporte, temporadas). **Nunca reseñas.**
- **Listo cuando:** claim aprobado muestra badge y sección "From the employer"; el dueño no puede tocar reseñas (test RLS).

## Fase 13 — Perfil verificado pago + derecho a respuesta
- Respuesta pública a reseñas ("Response from the employer"), 1 por reseña, pasa por la misma auto-moderación.
- Alertas por email de reseñas nuevas (Resend).
- Cobro por temporada o anual con Stripe (precio en `constants.ts`). Sin pago: claim gratis sigue, sin respuestas ni alertas.
- **Listo cuando:** suscripción test habilita respuestas y alertas; al vencer se desactivan sin borrar lo publicado.
