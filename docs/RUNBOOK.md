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
- Tablas: `profiles` (1:1 auth.users, `role` user|admin), `businesses` (fsq_place_id único nullable, name, address, locality, region, category, location geography(Point), source fsq|user, status, refreshed_at), `reviews` (campos del SPEC, status pending|published|removed, author_id), `reports` (review_id, reason, status).
- RLS: público lee businesses `published`/fsq y reviews `published`; autor crea review `pending`; admin todo. Índices: GIST en location, trigram en name.
- `src/lib/constants.ts` con enums y tags curados. Tipos TS generados de Supabase. Seed de 5 negocios + 10 reseñas de ejemplo.
- **Listo cuando:** `get_advisors` de Supabase sin errores de seguridad; RLS probada con queries anon.

## Fase 2 — Auth
- Login con Google + magic link (Supabase Auth). Página `/login`, botón en header, logout, perfil creado por trigger.
- Rutas protegidas: crear reseña, `/admin` (solo role admin).
- **Listo cuando:** login y logout funcionan en el preview.

## Fase 3 — Negocios + búsqueda
- `scripts/import-fsq.ts` (DuckDB): lee FSQ OS Places de Hugging Face, filtra Australia + región piloto + categorías útiles + abiertos; upsert por `fsq_place_id`. `npm run import:fsq`.
- Búsqueda server-side (trigram) con autocomplete en home. Página `/b/[slug]` (ficha) según mockup.
- **Listo cuando:** buscar "farm" en la región piloto devuelve resultados y abre la ficha.

## Fase 4 — Mapa
- `/map` con MapLibre GL + OpenFreeMap; pines por bbox (RPC PostGIS), clusters; seleccionado → bottom sheet.
- "Add a business": form simple → `businesses` con `source=user`, `status=pending`.
- **Listo cuando:** mover el mapa carga pines; tocar uno abre la card.

## Fase 5 — Reseñas
- Form `/b/[slug]/review` según mockup; validación Zod en Server Action; Turnstile verificado en server; nace `pending`. Rate limit simple (1 reseña por negocio por usuario).
- **Listo cuando:** enviar una reseña la deja `pending` y no aparece pública.

## Fase 6 — Moderación y legal
- `/admin`: colas de reseñas, negocios y reportes; publicar / rechazar / remover con 1 click.
- `/report` (form público, también desde cada reseña), `/terms`, `/privacy` (texto provisto en `docs/legal/`).
- **Listo cuando:** flujo reportar → remover funciona; footer en todas las páginas.

## Fase 7 — Agregados + SEO
- Vista/RPC de agregados solo sobre `published` (promedios, % payslip, % 88 días, paga media). Ficha según mockup.
- Metadata dinámica, `sitemap.xml`, `robots.txt`, OG image simple.
- **Listo cuando:** ficha muestra agregados reales; Lighthouse mobile ≥ 90 en SEO/Accesibilidad.

## Fase 8 — Observabilidad
- PostHog (eventos: search, view_business, start_review, submit_review) y Sentry, ambos plan free, solo en production.
- **Listo cuando:** eventos visibles en PostHog y un error de prueba en Sentry.
