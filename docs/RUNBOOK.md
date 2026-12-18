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
- ~~Que solo el dueño del local pueda reportar una reseña~~ → **resuelto el 2026-12-15** (Fase 8.10): `/report` abierto a todos va a revisión; el botón "Report" de la app solo cuenta para `hidden` con cuentas con historial.
- **Pagos:** proveedor y modelo a definir (merchant of record + créditos prepagos por las comisiones fijas en tickets chicos). Afecta a las Fases 11 y 13.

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
  2. **FSQ:** re-import mensual; `date_closed`/flags de cierre en un negocio con reseñas → `closed` (sin reseñas lo borra el prune, como antes). `date_refreshed` se guarda solo como dato para `/admin`.
  3. **Admin:** en la cola "Likely closed", "Mark closed" (final para la comunidad) o "Still open" (reinicia el conteo de "No").
- **Descartado (decisión del dueño, 2026-12-04/05):** ABN Lookup, chequeo HTTP de websites y la verificación lazy de los más vistos (con su contador de vistas).
- **Menos ruido en el mapa:** con zoom bajo solo negocios con reseñas (+ clusters); el resto como puntos chicos con zoom alto. Toggle "Only with reviews".
- Nada se borra: solo cambia `open_status`. Con reseñas, la ficha queda con banner "Reported closed".
- **Opcional / a evaluar aparte:** Google Places `businessStatus` para los más vistos (cuota gratis limitada y términos de uso de Google que restringen guardar sus datos) → no implementar sin decisión del dueño.
- **Listo cuando:** la ficha muestra "Confirmed open · fecha" tras un Yes; 2 No ocultan el negocio y lo mandan a `/admin`; el re-import marca `closed` los cerrados con reseñas.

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

## Rediseño UX + decisiones 2026-12-15 (8.6–8.14)
Prototipo clickeable + investigación: https://claude.ai/artifact/8oLaJD7hDEDbVykX2eFVdR · Estudio anterior: https://claude.ai/artifact/22KYv6xxEZ6MBpzQuoDUAH
Reglas de negocio en `docs/SPEC.md` (secciones Home, Reseña, Auto-moderación, Herramientas, Entornos). Orden sugerido: 8.12 primero si se lanza pronto (base de previews), luego 8.6 → 8.13.

## Fase 8.6 — Home nueva (utilidad primero)
Objetivo: valor en < 10 s aunque haya pocas reseñas. Seguir el prototipo (pantalla Home), salvo la pregunta "Doing your 88 days?", que **no va**.
- **Hero:** "Know the job before you take it." + sub "Real pay, payslips and 88-day facts from backpackers who worked there. Anonymous. Free." + buscador pill (`Search a farm, café, hostel or town…`).
- **Dos tarjetas lado a lado** arriba del pliegue: **Check my pay** (oscura) → `/pay` e **Is it legit?** → `/legit` (Fase 8.7). Hasta 8.7, apuntan a `/resources`.
- **Chips:** Near me · Counts for 88 days · Farm work · Hospitality · Hostels → `/map?...` (params de 8.8; hasta entonces `/map`). Línea de confianza: "Facts, not names · Built with Fair Work info".
- **"This month in <región>":** conteos de la región (ej. "4 of 6 got a payslip", "2 reported cash only", "3 count for 88 days") + barra de meta ("7 of 20 reports"). Región: la elegida por el usuario (chip "Change") o la piloto más cercana; default Margaret River. Con n < 3, mostrar solo la meta. Meta y regiones en `constants.ts`.
- **Latest reports:** últimas reseñas `published` como tarjetas de hechos (negocio, rol · localidad, $/h, máx. 3 chips con negativos primero, "Reported X ago"). Lógica de chips en función pura en `src/lib/` con tests. Sin reseñas: no mostrar el bloque.
- **CTA de contribución:** tarjeta oscura "Be the first in your town / Worked somewhere? Add it in 60 sec" → `/review/new` (elegir negocio → form). Botón `+` central en la barra inferior mobile y "Write a review" en el header desktop.
- **Mapa fuera de la home mobile** (LCP < 2,5 s). Desktop: dos columnas alineadas (izq. contenido, der. preview del mapa, Fase 8.8).
- Eventos PostHog: `home_tool_click {tool}`, `home_chip_click {chip}`, `home_feed_click {slug}`, `review_cta_click {placement}`.
- **Listo cuando:** la home mobile muestra hero + 2 herramientas sin scroll en 375×667; region facts y feed con datos del preview; `/review/new` lleva al form; eventos visibles.

## Fase 8.7 — Check my pay + Is it legit?
- **`/pay` (Check my pay):** toggles Piece rate / Hourly y Casual / Part-time / Full-time; selector de award (Horticulture, Hospitality, Pastoral; "Not sure" → mínimo nacional). Por pieza: pago por pieza × piezas por hora = $/h. Resultado grande: "$X/h — $Y below the legal minimum" (✕) o "At or above" (✓) + regla de piece rates en farms. Si da por debajo: "Was this your job? Add your report" → `/review/new`. Botón "Send to your hostel group" (Web Share si existe; si no, copiar link). No guarda nada.
  - Tarifas versionadas en `constants.ts` (`AWARD_RATES` con `effectiveFrom` y `source`); fecha visible + "General info, not legal advice". Función pura de cálculo con tests (bordes: exactamente el mínimo, 0, vacío, decimales, casual loading).
- **`/legit` (Is it legit?):** checklist de red flags (placement fee, cash only/no payslip, trial unpaid largo, rent descontado sin acuerdo, no confirman 88 días por escrito, + las que sumen valor). Cada flag con 1 línea de por qué y link a Fair Work. Buscador opcional del negocio: si tiene reseñas, marcar qué flags ya reportaron otros ("2 reports: cash only"). Resultado en 3 niveles (Looks OK / Ask before you go / High risk) con qué hacer + **preguntas para hacerle al empleador**. Botón compartir.
- Links desde home, ficha (aviso de mínimo) y footer; ambas rutas en el sitemap.
- Eventos: `pay_check_used {award, basis, mode, below}` (sin montos), `legit_check_used {level}`.
- **Listo cuando:** cálculo correcto con tests; `/legit` cambia de nivel según flags y muestra reportes reales de un negocio con reseñas.

## Fase 8.8 — Mapa: filtros desde los chips + desktop
- Query params que lee el mapa: `?group=farm|hospitality|hostel` (mapeo de categorías FSQ a grupos en `constants.ts`, mirando las categorías reales de la tabla), `?counts88=1` (negocios con al menos una reseña `published` con `counts_88_days='yes'`), `?reviewed=1`, `?near=1` (geolocalización al cargar). Filtros activos como chips removibles junto a "Only with reviews".
- Sin reseñas en la vista: "No reports here yet. Worked nearby?" → `/review/new`.
- Desktop: `/map` a ancho completo. Preview del mapa en la home desktop (MapLibre no interactivo, solo pines con reseñas, cargado solo en ≥ 1024 px).
- **Listo cuando:** cada chip de la home abre el mapa con su filtro visible y removible; desktop usa todo el ancho; mobile no carga MapLibre en la home.

## Fase 8.9 — Formulario de reseña v2
- **Pasos cortos con barra de progreso** y "~2 min"; un tema por paso; chips/botones de un toque en vez de selects. Campos y obligatorios según SPEC (tipo de trabajo → rol según tipo, contrato, paga, payslip, pago a tiempo, super, cash, trial, 88 días, alojamiento con costo/semana y descuento, horas y período, ratings, pros/cons, comentario).
- **Migración nueva** para los campos nuevos (`job_type`, `paid_on_time`, `super_paid`, `accommodation_provided`, `accommodation_cost_week`, `accommodation_deducted`, etc.). Enums como slugs en `constants.ts`. Regenerar tipos. Agregados de la ficha incluyen los nuevos hechos y priorizan últimos 12 meses.
- **Login al final:** el form se completa sin sesión; el borrador se guarda (localStorage); "Publish" pide login (Google / magic link) y vuelve al último paso para enviar. Nada se publica sin cuenta.
- **1 reseña por usuario / negocio / trimestre calendario:** constraint en DB (índice único sobre `author_id, business_id, quarter`) + chequeo en el Server Action. Si ya existe en el trimestre, el form carga esa reseña en modo edición (re-evalúa moderación al guardar).
- Hostels: el form aclara "Rate working here, not staying here".
- Pantalla final: "You're the first to report on X" (si aplica) + compartir.
- Tests: validación Zod de cada paso, regla de trimestre (mismo trimestre → edición, siguiente → nueva), borrador que sobrevive al login.
- **Listo cuando:** se puede completar sin sesión, loguearse al final y publicar; una segunda reseña al mismo negocio en el trimestre abre la edición; los datos nuevos se ven en la ficha.

## Fase 8.10 — Antiabuso y reportes
- **Quitar** de `src/lib/moderation.ts` la regla "cuenta < 24 h" y la de "> 3 reseñas del mismo negocio en 24 h". **Agregar** detección de patrón: varias cuentas nuevas reseñando el mismo negocio en poco tiempo → `held` (umbral en `constants.ts`). Motivo genérico al usuario ("Extra check").
- **Login:** Turnstile en el form de login + bloqueo de dominios de email descartables (lista en `constants.ts`, mensaje claro).
- **Reportes:** botón "Report" de la app solo para cuentas con historial (≥ 1 reseña publicada y cuenta ≥ 7 días); 2 reportes de cuentas con historial distintas → `hidden`. `/report` sigue abierto a cualquiera (incluidos negocios) y crea un caso para revisión, sin ocultar automáticamente. Se mantiene: sin resolver a los 5 días → `removed`.
- Resuelve el pendiente "solo el dueño del local puede reportar" (ver Ideas / decisiones pendientes).
- Tests de cada regla nueva y de que las quitadas ya no aplican.
- **Listo cuando:** una cuenta recién creada publica normalmente; un email descartable no puede loguearse; un reporte desde una cuenta sin historial no cuenta para `hidden`.

## Fase 8.11 — Privacidad y cuenta
- Página `/privacy` (qué guardamos: email, reseñas, eventos anónimos; para qué; retención; contacto) en el footer junto a Report y Terms. Texto a revisar por un abogado antes del lanzamiento.
- "Delete my account" en "My reviews" / perfil: confirma, borra la cuenta y deja sus reseñas publicadas sin dueño (anónimas); opción de borrar también sus reseñas.
- **Listo cuando:** borrar la cuenta en el preview elimina el usuario y las reseñas quedan sin `author_id` (o borradas si lo pidió); RLS sigue sin exponer autores.

## Fase 8.12 — Datos y entornos
- ~~**Base para previews:** rama de Supabase (o proyecto aparte) conectada a los deployments Preview de Vercel.~~ → **descartado por el dueño (2026-12-18):** previews y producción comparten la base (Branching requiere plan Pro). Documentado en el README.
- **Seed:** script para borrar negocios y reseñas de prueba de producción antes del lanzamiento (`supabase/scripts/purge-seed.sql`; `seed.sql` queda para bases locales/nuevas).
- **Re-import FSQ automatizado** mensual (GitHub Action o cron de Vercel).
- **Negocios cerrados → soft delete:** ocultos de mapa, búsqueda y ficha junto con sus reseñas; si reabren, se restauran. (Reemplaza el banner "Reported closed" de la Fase 8.2.)
- **Negocios de usuarios:** se publican solos si pasan chequeos (dirección en Australia, sin duplicado cercano por nombre + ubicación); si no, `pending`.
- **Listo cuando:** producción sin datos "(seed)"; un negocio marcado cerrado desaparece y vuelve al reabrir.

## Fase 8.13 — Tests end-to-end
- Playwright contra el preview (o local con la base de previews): buscar negocio → ficha → empezar reseña sin sesión → login (usuario de test) → publicar → ver la reseña en la ficha; y Check my pay con un caso por debajo del mínimo.
- Correr en CI en cada PR (GitHub Action).
- **Listo cuando:** el flujo pasa en CI y falla si se rompe el form o el login.

## Fase 8.14 — Rebrand a KnowTheJob
- Reemplazar "BackpackerReview" por **KnowTheJob** en toda la UI: `SITE_NAME` en `src/lib/site.ts` (y la descripción), header/wordmark ("Know<span brand>TheJob</span>" o similar, mismo estilo que hoy), `<title>` y metadata de cada página, Open Graph, footer, textos legales (/terms, /privacy, /how-we-make-money, /report), emails de magic link y PostHog/Sentry si muestran el nombre.
- Tagline: "Know the job before you take it." (ya es el hero).
- Favicon/ícono nuevo simple con el wordmark (sin logo final todavía).
- Dominio: cuando el dueño registre `knowthejob.com`, agregarlo en Vercel como dominio principal y redirigir `backpacker-review.vercel.app` → nuevo dominio; `SITE_URL` (`src/lib/site.ts`) sale de `VERCEL_PROJECT_PRODUCTION_URL`, así que sitemap y canonical se actualizan solos al cambiar el dominio de producción; actualizar a mano la URL de Supabase Auth (Site URL + Redirect URLs).
- No cambia: nombre del repo, proyecto de Supabase, tablas ni slugs.
- **Listo cuando:** `grep -ri "backpackerreview\|backpacker review" src` no encuentra textos visibles; el preview muestra KnowTheJob en header, títulos y OG; login por magic link funciona con el dominio nuevo.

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

## Fase 11 — Cobro de avisos (proveedor a definir)
> Pendiente de decisión (2026-12-15): Stripe directo no sirve si el dueño cobra desde fuera de Australia; se evalúa merchant of record + créditos prepagos. No arrancar esta fase sin decisión.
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
