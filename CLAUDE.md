# KnowTheJob

> Antes "BackpackerReview" (el repo y algunos nombres internos lo conservan).

Reseñas de condiciones laborales para backpackers en Australia. Spec: @docs/SPEC.md (leer solo si la tarea lo requiere).

## Stack
- Next.js (última estable, App Router) + TypeScript strict + Tailwind + shadcn/ui
- Supabase: Postgres + PostGIS + Auth + RLS
- Datos de negocios: Foursquare OS Places (import propio). Mapa: MapLibre GL + OpenFreeMap
- Vercel (deploy), Cloudflare Turnstile (anti-spam)
- UI: seguir `docs/design/README.md` y `docs/design/theme.css` (leer solo en tareas de UI)

## Comandos
`npm run dev` · `npm run build` · `npm run lint` · `npm run typecheck` · `npx supabase db push`

## Convenciones
- Sin `any`. Server Components por defecto; `"use client"` solo con interacción.
- Mutaciones con Server Actions + validación Zod en el server.
- Enums y tags en `src/lib/constants.ts`; en DB se guarda el slug, nunca el label.
- Migraciones SQL en `supabase/migrations/`; nunca editar una migración ya aplicada.
- Commits: `feat|fix|chore(scope): descripción`.

## Reglas críticas (no romper)
- `reviews.status`: `published | held | hidden | removed`, decidido por la auto-moderación (`src/lib/moderation.ts`), nunca por el cliente.
- Agregados solo sobre `published`. RLS: el público solo lee `published`.
- Nunca exponer autor. "Empleado actual" se muestra sin fecha.
- `/report`, `/terms` y `/privacy` siempre en el footer. Reportes sin resolver a los 5 días → `removed` automático.
- Reseñar requiere login; 1 reseña por usuario/negocio/trimestre (dentro del trimestre se edita). Las empresas nunca pueden pagar para borrar u ocultar reseñas.
- Copy sobre hechos; nunca "escrachar/denunciar/vengarse". Sin tags de texto libre.
- Atribución Foursquare + OpenStreetMap siempre visible en mapa y fichas. Nada de Google Maps.

## Forma de trabajo
- Seguir el protocolo de `docs/RUNBOOK.md`: una fase por sesión, branch `fase-N-<nombre>`, plan → OK → código → PR.
- Criterio: lo más simple que cumpla el "Listo cuando". Nada de abstracciones especulativas ni features fuera de la fase.
- Ante ambigüedad real o conflicto con SPEC: preguntar. Ante detalles menores: decidir, anotarlo en el PR y seguir.
- No construir nada de "Fuera de alcance".
