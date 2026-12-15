# Diseño

- **Design system** (fuente de verdad: colores, tipografía, voz, componentes): https://claude.ai/artifact/BnKUjCB1Jp47fceUJ8WFrR
- **Mockups MVP** (Home, Mapa, Ficha, Form de reseña): https://claude.ai/artifact/Wu7S4mLGjjYmWSpMMzTSQK
- **Prototipo clickeable de la nueva propuesta (Fases 8.6–8.9)**: https://claude.ai/artifact/8oLaJD7hDEDbVykX2eFVdR (sin la pregunta "Doing your 88 days?"; el form de reseña definitivo pide login al final)
- **Rediseño anterior (referencia)**: https://claude.ai/artifact/XREtzr3c6gQgKXMBb6ARBa · estudio UX/UI: https://claude.ai/artifact/22KYv6xxEZ6MBpzQuoDUAH
- `tokens.json`: copia de los tokens. `theme.css`: variables listas para shadcn/ui.

## Reglas rápidas para implementar
- Mobile-first, ancho base 390px. Margen lateral 16px, gap entre secciones 24px.
- Fuente única: Plus Jakarta Sans. Escala: display 32/38·800, title 24/30·700, heading 18/24·700, body 16/24, label 14/20·600, caption 12/16·500.
- Botones, buscador y chips: `rounded-full`. Cards: `rounded-2xl` (16px) + borde `--border`.
- Un solo CTA `--primary` por pantalla. Links en `--brand-strong`.
- Hechos de reseña = chips `good-soft/good` con ✓ o `bad-soft/bad` con ✕ (nunca solo color).
- Ratings con 5 segmentos (no estrellas). "Current employee" = badge oscuro sin fecha.
- Footer siempre con Report a review · Terms · Privacy + atribución Foursquare/OSM.
- Iconos: lucide-react, stroke 1.75. Sin emojis.
- Copy en inglés, basado en hechos ("Here's what people reported"). Nunca "scam", "exposed".
