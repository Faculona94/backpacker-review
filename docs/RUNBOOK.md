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
