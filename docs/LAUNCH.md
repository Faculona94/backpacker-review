# Plan de lanzamiento (tareas manuales, sin código)

## L0 — Pre-lanzamiento (después de las Fases 8.1–8.5)
- [ ] Supabase → Auth → URL Configuration: Site URL = URL de producción; Redirect URLs = `https://*.vercel.app/**`.
- [ ] Turnstile: agregar el hostname de producción de Vercel.
- [ ] Borrar datos de prueba (reseñas/usuarios de test).
- [ ] Probar todo el flujo desde el celular: buscar → ficha → login → reseña → My reviews → reportar.
- [ ] Cargar 20–30 reseñas reales (propias y de conocidos), en una región.
- [ ] Elegir región de lanzamiento.

## L1 — Lanzamiento (semanas 1–4)
- [ ] Post en 5–10 grupos de Facebook (región + nacionales) y r/WorkingHolidayAus: "¿Trabajaste en X? Contá cómo pagan".
- [ ] Hablar con 2–3 hostels/working hostels de la región para que compartan el link.
- [ ] Revisión semanal en PostHog: búsquedas sin resultado, abandono del form, reseñas `held` → ajustar reglas.
- [ ] Meta: 50 reseñas publicadas al mes 1.

## L2 — Monetización base (en paralelo a Fase 9)
- [ ] Registrarse en programas de afiliados (tax return, super, cursos RSA/White Card, Wise, banco/SIM) y cargar URLs en `src/lib/partners.ts`.
- [ ] Botón de donaciones (Ko-fi) en el footer.

## L3 — Con tracción (≈ 500+ reseñas o ingresos)
- [ ] Dominio propio.
- [ ] Revisión legal de términos/privacidad (+ edad mínima, privacidad, reclamos de identidad del autor).
- [ ] Pty Ltd + seguro de responsabilidad (medios/difamación).
- [ ] Vercel Pro (uso comercial); ABN.
- [ ] Postular a un grant con datos de 3–6 meses.
