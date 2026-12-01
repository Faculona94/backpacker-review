# SPEC — BackpackerReview (MVP)

## Problema
Backpackers en Australia aceptan trabajos (farm, hospitality, hostels) sin saber si pagan bien,
si hay trial no pago, cash sin recibo o si firman los 88 días. Esa info hoy vive dispersa en grupos de Facebook.

## Usuario
- Principal: backpacker / working holiday (WHV 417/462). Nunca paga.
- Admin: vos (moderación).

## MVP — 3 flujos
1. **Buscar** un negocio por nombre (autocomplete sobre nuestra tabla `businesses`, pg_trgm).
2. **Explorar en mapa**: MapLibre + tiles de OpenFreeMap, con los negocios de nuestra DB como pines
   (clusters; destacados los que tienen reseñas). Click → ficha.
   Si el negocio no existe: botón "Agregar negocio" (queda `pending` para moderación).
3. **Leer y dejar reseña** en la ficha del negocio.

## Reseña (hechos, no opiniones sobre personas)
- Rol (enum), tipo de empleo (actual / anterior), período (mes/año; oculto si es actual).
- Paga por hora (AUD) o por pieza (sí/no) · ¿recibió payslip? · ¿cash sin recibo? · ¿trial no pago?
- ¿Cuenta para 88 días? (sí / no / no aplica) · horas semanales aprox.
- Puntaje 1–5 en: paga, condiciones, trato, alojamiento (opcional).
- Tags curados (lista cerrada, sin texto libre de tags).
- Comentario libre opcional (máx. 1000 chars) con microcopy que empuja a hechos.

## Reglas legales (no negociables)
- **Auto-moderación** (ver abajo): la reseña se publica sola si pasa los chequeos; si no, queda `held`.
- `/report` (canal de quejas accesible) y bajar contenido reportado en < 7 días (defensa s.31A, digital intermediaries).
- Footer con `/reportar` y `/terminos` en todas las páginas.
- Anonimato: nunca se muestra nombre/email del autor; "empleado actual" sin fecha.
- Copy: nunca "escrachar/denunciar/vengarse". Encuadre: condiciones laborales.

## Auto-moderación (sin aprobación manual por defecto)
Al enviar, una función server-side decide el `status`:
- **Siempre se publican** los datos estructurados (rol, paga, sí/no, ratings, tags curados).
- **Comentario libre → `held`** si detecta: teléfono, email, URL, insultos/acusaciones penales (lista en `constants.ts`),
  nombres de personas (heurística), o texto en mayúsculas/spam. Si no, `published`.
- **Señales de abuso → `held`**: cuenta < 24 h, >3 reseñas del mismo negocio en 24 h, paga fuera de rango plausible.
- **Reportes**: 2 reportes de usuarios distintos → `hidden` automático. Todo reporte sin resolver a los 5 días → `removed` automático
  (garantiza el plazo de 7 días sin depender del admin).
- **Aviso antes de enviar**: las mismas reglas de texto corren en vivo en el form (server sigue siendo la autoridad) y marcan
  el problema en línea con cómo arreglarlo (ej. "Remove the phone number", "Describe conditions, don't name people").
  El usuario puede enviar igual: queda `held` con aviso "Your review will be checked before it's published".
- **Después de enviar**: si quedó `held`, el usuario ve el motivo en "My reviews" y puede **editarla**; al guardar se re-evalúa.
  Motivos por señales de abuso (cuenta nueva, volumen) se muestran genéricos ("Extra check for new accounts") para no enseñar a esquivarlos.
- El admin solo ve la cola de `held` y reportes; puede publicar, remover o restaurar.
- Cada decisión guarda `moderation_reason` para auditar y ajustar reglas.

## Datos de negocios (Foursquare OS Places, Apache 2.0)
- Import a Supabase de POIs de Australia, filtrado por categorías útiles (hospitality, alojamiento,
  agro, retail, turismo) y sin `date_closed`. Cobertura: **toda Australia**. El script reporta el tamaño; si la tabla supera ~250 MB
  (plan free = 500 MB), recortar categorías de menor valor antes que regiones.
- Se guarda `fsq_place_id`, nombre, dirección, categoría, `location` (PostGIS). Re-import mensual.
- Negocios creados por usuarios: `source='user'`, `status='pending'` hasta moderación.
- Atribución visible: "Places data © Foursquare (Apache 2.0)" + "© OpenStreetMap contributors / OpenFreeMap".
- Costo $0, sin tarjeta, sin API keys de mapas.

## Fuera de alcance (v2)
Respuestas del empleador, job board, pagos, verificación por payslip, app nativa, notificaciones,
multi-país, i18n (MVP en inglés).

## Métrica de éxito MVP
50 reseñas publicadas en el primer mes, concentradas en la región de lanzamiento (se elige en la etapa de piloto; no afecta al código).

## Fases
0. Scaffold + deploy vacío en Vercel + Supabase conectado.
1. Schema SQL + RLS + seed.
2. Auth (Google + magic link).
3. Import Foursquare (script `scripts/import-fsq`) + búsqueda + ficha de negocio.
4. Mapa MapLibre (pines/clusters → ficha) + "Agregar negocio".
5. Form de reseña → `pending` (+ Turnstile).
6. Auto-moderación + admin (solo held/reportes) + `/report` + `/terms` + recursos.
7. Agregados en ficha + SEO básico (páginas de negocio indexables).
8. Analytics (PostHog) + errores (Sentry) + lanzamiento piloto.
