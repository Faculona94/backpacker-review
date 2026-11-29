# SPEC — BackpackerReview (MVP)

## Problema
Backpackers en Australia aceptan trabajos (farm, hospitality, hostels) sin saber si pagan bien,
si hay trial no pago, cash sin recibo o si firman los 88 días. Esa info hoy vive dispersa en grupos de Facebook.

## Usuario
- Principal: backpacker / working holiday (WHV 417/462). Nunca paga.
- Admin: vos (moderación).

## MVP — 3 flujos
1. **Buscar** un negocio por nombre (autocomplete de Google Places, restringido a AU).
2. **Explorar en mapa**: mapa de Google (ya muestra todos los negocios). Click en cualquier POI → ficha.
   Los negocios con reseñas se marcan con pin propio.
3. **Leer y dejar reseña** en la ficha del negocio.

## Reseña (hechos, no opiniones sobre personas)
- Rol (enum), tipo de empleo (actual / anterior), período (mes/año; oculto si es actual).
- Paga por hora (AUD) o por pieza (sí/no) · ¿recibió payslip? · ¿cash sin recibo? · ¿trial no pago?
- ¿Cuenta para 88 días? (sí / no / no aplica) · horas semanales aprox.
- Puntaje 1–5 en: paga, condiciones, trato, alojamiento (opcional).
- Tags curados (lista cerrada, sin texto libre de tags).
- Comentario libre opcional (máx. 1000 chars) con microcopy que empuja a hechos.

## Reglas legales (no negociables)
- Toda reseña nace `pending`; se publica solo tras moderación.
- `/reportar` (canal de quejas) y bajar reseña a `removed` en < 7 días.
- Footer con `/reportar` y `/terminos` en todas las páginas.
- Anonimato: nunca se muestra nombre/email del autor; "empleado actual" sin fecha.
- Copy: nunca "escrachar/denunciar/vengarse". Encuadre: condiciones laborales.

## Datos de Google (respetar términos)
- Se guarda `google_place_id` indefinidamente (permitido).
- Nombre/dirección/lat-lng: caché con `refreshed_at`; job mensual re-consulta (límite 30 días).
- Mapa siempre de Google cuando se usa contenido de Places + atribución.

## Fuera de alcance (v2)
Respuestas del empleador, job board, pagos, verificación por payslip, app nativa, notificaciones,
multi-país, i18n (MVP en inglés).

## Métrica de éxito MVP
50 reseñas publicadas en una región piloto en el primer mes.

## Fases
0. Scaffold + deploy vacío en Vercel + Supabase conectado.
1. Schema SQL + RLS + seed.
2. Auth (Google + magic link).
3. Búsqueda (Places Autocomplete) + ficha de negocio (upsert por place_id).
4. Mapa (click en POI → ficha; pines propios).
5. Form de reseña → `pending` (+ Turnstile).
6. Admin: cola de moderación + `/reportar` + `/terminos`.
7. Agregados en ficha + SEO básico (páginas de negocio indexables).
8. Analytics (PostHog) + errores (Sentry) + lanzamiento piloto.
