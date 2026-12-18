# SPEC — KnowTheJob (MVP)

> Nombre: **KnowTheJob** (decidido 2026-12-18; antes "BackpackerReview"). Dominio: `knowthejob.com` (a registrar por el dueño).
> Última actualización de decisiones: 2026-12-15 (ver "Decisiones 2026-12-15" al final).

## Problema
Backpackers en Australia aceptan trabajos (farm, hospitality, hostels) sin saber si pagan bien,
si hay trial no pago, cash sin recibo o si firman los 88 días. Esa info hoy vive dispersa en grupos de Facebook.

## Usuario
- Principal: backpacker / working holiday (WHV 417/462) y cualquier trabajador casual de hospitality, farm, etc. Nunca paga.
- Admin: vos (moderación). La moderación es automática por defecto; el admin solo ve excepciones.

## MVP — 3 flujos
1. **Buscar** un negocio por nombre (autocomplete sobre nuestra tabla `businesses`, pg_trgm).
2. **Explorar en mapa**: MapLibre + tiles de OpenFreeMap, con los negocios de nuestra DB como pines
   (clusters; destacados los que tienen reseñas). Click → ficha. Cobertura: **toda Australia**.
   Si el negocio no existe: botón "Agregar negocio" (se publica solo si pasa los chequeos, ver abajo).
3. **Leer y dejar reseña** en la ficha del negocio.

## Home y primera visita
Objetivo: que el backpacker entienda el valor en < 10 s **aunque todavía haya pocas reseñas**.
Mockup e investigación: https://claude.ai/artifact/8oLaJD7hDEDbVykX2eFVdR
- Hero con la propuesta de valor + buscador.
- Dos herramientas con valor inmediato, sin depender de reseñas: **Check my pay** (calculadora) e **Is it legit?** (red flags).
- Hechos agregados de la región (conteos, no porcentajes con n chico) y metas por pueblo ("7 of 20 reports").
- Feed de últimas reseñas como tarjetas de hechos; estados vacíos que piden la primera reseña.
- El mapa no se carga en la home mobile (performance: LCP < 2,5 s).
- Sin pregunta "Doing your 88 days?" (descartada).

## Reseña (hechos, no opiniones sobre personas)
**Requiere login.** El formulario se completa primero y el login (Google o magic link) se pide **al final**,
al tocar "Publish", con el borrador guardado. Nada se publica sin cuenta.

**Límite: 1 reseña por usuario, por negocio, por trimestre calendario.** Si ya tiene una en el trimestre, el
form abre esa reseña para **editarla** (al guardar se re-evalúa con la auto-moderación). En otro trimestre puede dejar una nueva.

Formulario en **pasos cortos con barra de progreso** (un tema por paso). Campos:
1. **Tipo de trabajo** (lista cerrada: farm, hospitality / café, bar, hostel (solo como trabajo), construcción, minas, limpieza, otros).
2. **Rol**, según el tipo de trabajo (lista cerrada por tipo).
3. **Tipo de contrato**: casual / part-time / full-time (necesario para comparar con el mínimo correcto).
4. **Paga**: por hora (AUD) o por pieza (monto y unidad).
5. **¿Recibió payslip?** (sí / a veces / no). Más adelante: adjuntar payslip para certificar la reseña (badge, el archivo nunca se publica).
6. **¿Le pagaron a tiempo?** (sí / no).
7. **¿Le pagaron superannuation?** (sí / no / no sé).
8. **¿Cash sin recibo?** (sí / no).
9. **¿Trial no pago?** (no / unas horas / un día o más).
10. **¿Cuenta para 88 días?** (sí / no / no aplica).
11. **Alojamiento del empleador**: sí / no; si sí, costo por semana y si se descuenta del sueldo.
12. **Horas semanales aprox.** y **período** (mes/año; oculto si es empleado actual).
13. **Puntaje 1–5** en: paga, condiciones, environment, alojamiento (opcional).
14. **Pros y cons**: tags curados (lista cerrada, sin texto libre de tags).
15. **Comentario libre opcional** (máx. 1000 chars) con microcopy que empuja a hechos.

Obligatorios: 1–4, 5, 8, 9, 10. El resto, opcional.

- **Hostels:** solo se reseña el **trabajo** en el hostel, no la estadía como huésped.
- **Visibilidad:** se muestran todas las reseñas; los agregados de la ficha priorizan los **últimos 12 meses**.

## Reglas legales (no negociables)
- **Auto-moderación** (ver abajo): la reseña se publica sola si pasa los chequeos; si no, queda `held`.
- `/report` (canal de quejas accesible **para cualquiera**, incluidos los negocios) y bajar contenido reportado en < 7 días
  (defensa s.31A, digital intermediaries; no rige en WA ni SA).
- Footer con `/report`, `/terms` y `/privacy` en todas las páginas.
- Anonimato: nunca se muestra nombre/email del autor; "empleado actual" sin fecha.
- Copy: nunca "escrachar/denunciar/vengarse". Encuadre: condiciones laborales.
- **Las empresas no pueden pagar para borrar ni ocultar reseñas.** Pagar nunca cambia, oculta ni ordena reseñas.
- **Privacidad:** página `/privacy` (qué datos guardamos, para qué, cuánto tiempo) y botón **"Delete my account"**.
  Al borrar la cuenta, sus reseñas quedan publicadas sin dueño (anónimas) salvo que pida borrarlas.
- Antes del lanzamiento: un abogado australiano revisa términos y privacidad.

## Auto-moderación (sin aprobación manual por defecto)
Al enviar, una función server-side decide el `status`:
- **Siempre se publican** los datos estructurados (rol, paga, sí/no, ratings, tags curados).
- **Comentario libre → `held`** si detecta: teléfono, email, URL, insultos/acusaciones penales (lista en `constants.ts`),
  nombres de personas (heurística), o texto en mayúsculas/spam. Si no, `published`.
- **Señales de abuso → `held`**: paga fuera de rango plausible; varias cuentas nuevas reseñando el mismo negocio en poco tiempo
  (patrón de reseñas falsas a favor o en contra).
- **Sin** regla por antigüedad de cuenta (se eliminó "cuenta < 24 h") y sin regla de volumen por negocio:
  el límite de 1 por usuario/negocio/trimestre la reemplaza.
- **Anti-spam de cuentas:** Turnstile en el login + bloqueo de dominios de email descartables (lista en `constants.ts`).
- **Reportes:**
  - Botón "Report" en la app: solo **cuentas con historial** (al menos 1 reseña publicada y cuenta de 7 días o más).
    2 reportes de cuentas con historial distintas → `hidden` automático.
  - `/report` (abierto a todos, incluidos negocios): crea un caso para revisión (bot de reglas + admin); **no oculta nada automáticamente**.
  - Todo reporte sin resolver a los 5 días → `removed` automático (garantiza el plazo de 7 días sin depender del admin).
- **Aviso antes de enviar**: las mismas reglas de texto corren en vivo en el form (server sigue siendo la autoridad) y marcan
  el problema en línea con cómo arreglarlo (ej. "Remove the phone number", "Describe conditions, don't name people").
  El usuario puede enviar igual: queda `held` con aviso "Your review will be checked before it's published".
- **Después de enviar**: si quedó `held`, el usuario ve el motivo en "My reviews" y puede **editarla**; al guardar se re-evalúa.
  Motivos por señales de abuso se muestran genéricos ("Extra check") para no enseñar a esquivarlos.
- El admin solo ve la cola de `held` y reportes; puede publicar, remover o restaurar.
- Cada decisión guarda `moderation_reason` para auditar y ajustar reglas.

## Herramientas de la home
- **Check my pay:** calcula $/h por hora o por pieza (piezas/hora × pago por pieza) y lo compara con el mínimo del **award**
  que corresponde (Horticulture, Hospitality, Pastoral; si no aplica ninguno, el mínimo nacional), según tipo de contrato
  (casual incluye loading). Tarifas versionadas con fecha de vigencia en `constants.ts`; se actualizan con la última data de
  Fair Work (cada 1 de julio). Fecha visible + "General info, not legal advice". No guarda nada.
- **Is it legit?:** checklist de red flags con explicación de cada una (1 línea + link a Fair Work), cruce con lo que ya
  reportaron otros si se busca el negocio, resultado en 3 niveles (Looks OK / Ask before you go / High risk) con qué hacer,
  preguntas para hacerle al empleador y botón para compartir.

## Datos de negocios (Foursquare OS Places, Apache 2.0)
- Import a Supabase de POIs de Australia, filtrado por categorías útiles (hospitality, alojamiento,
  agro, retail, turismo) y sin `date_closed`. Cobertura: **toda Australia**. El script reporta el tamaño; si la tabla supera ~250 MB
  (plan free = 500 MB), recortar categorías de menor valor antes que regiones.
- Se guarda `fsq_place_id`, nombre, dirección, categoría, `location` (PostGIS). **Re-import mensual automatizado.**
- **Negocios cerrados: soft delete.** Se ocultan de mapa, búsqueda y ficha (con sus reseñas); si reabre, se restaura todo.
- Negocios creados por usuarios: `source='user'`; **se publican solos si pasan los chequeos** (dirección válida en Australia,
  sin duplicado cercano por nombre + ubicación). Si no, quedan `pending` para el admin.
- Atribución visible: "Places data © Foursquare (Apache 2.0)" + "© OpenStreetMap contributors / OpenFreeMap".
- Costo $0, sin tarjeta, sin API keys de mapas.

## Entornos y datos
- **Antes del lanzamiento se borra el seed** de producción (negocios/reseñas de prueba).
- **Sin base aparte para previews** (decidido 2026-12-18; Branching de Supabase requiere plan Pro): previews y producción comparten
  la base, así que lo que se prueba en un preview es real. Se puede retomar si el plan cambia.
- Tests end-to-end (Playwright) del flujo de reseña además de los unitarios; los PRs los revisa y mergea el dueño.

## Monetización (sin cobrarle nunca al backpacker)
- Antes del lanzamiento: **afiliados en /resources** y **avisos de backpackers emprendedores** (/services).
- Proveedor de cobro y modelo de precios: **a definir** (pendiente: merchant of record + créditos prepagos por comisiones fijas).
- v2: claim de ficha y planes pagos para empresas (verificado, responder reseñas, estadísticas).

## Fuera de alcance (v2)
Respuestas del empleador, job board, verificación por payslip, app nativa, notificaciones (incluido "Watch this place"),
tracker de 88 días, multi-país, i18n (MVP solo en inglés).

## Lanzamiento
- **Pilotos:** Margaret River (WA) y Byron Bay (NSW). El mapa cubre toda Australia.
- **Captación:** grupos de Facebook/WhatsApp/Telegram de las zonas piloto (herramientas primero, pedido de reportes después), red propia, botón compartir de la app y SEO. **Sin** QR ni acciones presenciales en hostels (descartado 2026-12-18).
- **Métrica de éxito MVP:** 50 reseñas publicadas en el primer mes, concentradas en las regiones piloto.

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
Etapa 2 (post-MVP): ver `docs/RUNBOOK.md`.

## Decisiones 2026-12-15
- Login obligatorio para reseñar, pedido al final del form con borrador guardado.
- 1 reseña por usuario/negocio/trimestre; dentro del trimestre se edita la existente.
- Sin regla de antigüedad de cuenta ni de volumen; Turnstile en login + emails descartables bloqueados.
- Reportes de la app solo con cuentas con historial; `/report` abierto a todos va a revisión.
- Hostels: solo trabajo. Agregados priorizan últimos 12 meses.
- Calculadora con awards actualizados. Red flags con explicación, cruce con reportes, 3 niveles y compartir.
- Privacy Policy + borrar cuenta en el MVP.
- Soft delete de negocios cerrados; negocios de usuarios se auto-publican si pasan chequeos.
- Borrar seed antes de lanzar; base separada para previews; tests e2e.
- Pilotos Margaret River y Byron Bay; solo inglés; sin "Watch this place".

## Decisiones 2026-12-18
- Nombre: **KnowTheJob** (rebrand en la Fase 8.14).
- Sin QR ni acciones presenciales en hostels para el lanzamiento.
- Pagos: a definir más adelante.
