# KnowTheJob

> Antes "BackpackerReview" (el repo conserva el nombre).

Working conditions reported by backpackers in Australia. Spec: `docs/SPEC.md` · Fases: `docs/RUNBOOK.md`.

## Setup
1. `npm install`
2. `cp .env.example .env.local` y completar con los datos de Supabase (Project Settings → API).
3. `npm run dev`

Checks: `npm test && npm run typecheck && npm run lint && npm run build`.

## Entornos y datos
- **Una sola base de Supabase** para Production y Preview en Vercel (sin base aparte de previews: Branching requiere plan Pro).
  Lo que se crea al probar un preview (reseñas, negocios, reportes, avisos) **es real**: borrarlo después desde `/admin` o SQL.
- **Migraciones:** `supabase/migrations/`, se aplican a esa base (MCP de Supabase o `npx supabase db push`). Nunca editar una ya aplicada.
- **Seed:** `supabase/seed.sql` es solo para una base local o nueva. Para sacarlo de una base: `supabase/scripts/purge-seed.sql`
  (producción ya no tiene seed desde el 2026-12-18).
- **RLS:** `supabase/tests/rls_anon.sql` (corre en una transacción con rollback; no deja datos).
- **Negocios (Foursquare OS Places):** `.github/workflows/import-fsq.yml` re-importa todos los meses (día 20) y se puede correr a mano
  (Actions → Import Foursquare places → Run workflow). Necesita los secrets `DATABASE_URL` (pooler en modo session) y `HF_TOKEN`.
  El import marca `closed` los cerrados con reseñas, reabre los que FSQ vuelve a dar abiertos y borra los cerrados sin reseñas.
- **Negocios cerrados (soft delete):** `likely_closed` y `closed` no se muestran en mapa, búsqueda ni ficha (404), con sus reseñas.
  Nada se borra: se reabren desde `/admin` ("Closed (hidden)" → Reopen / Still open) o solos si FSQ los vuelve a traer abiertos.
- **Backup:** `.github/workflows/backup-db.yml` (semanal, cifrado).
