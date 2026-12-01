# Seguridad asistencial y mejoras residuales — resultado

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · `runtime_allowed=false`. Rama `claude/seguridad-asistencial-20261201`, creada desde la cabeza de la PR177 (df31df2) sin modificar PR163, PR176 ni PR177.

## P1 · D-01 plausibilidad en la calculadora
- Causa raíz (hecho): las alertas existentes solo se activaban con `dosing.max.value` o `dosing.range.max`; fármacos sin ese dato (noradrenalina: solo inicio 0,05–0,1) no producían ningún aviso.
- Módulo `app/src/lib/plausibility.ts`: compara la dosis (en la unidad de referencia del fármaco) con la referencia numérica documentada más alta (`max`, `range.max` o `start.max`) y la más baja. No usa límites de otros fármacos ni valores inventados. La etiqueta indica la base; un límite de inicio nunca se presenta como máximo.
- Bloque «Plausibilidad clínica», separado del resultado matemático, con `role="alert"`. Cobertura: coma decimal/unidad/peso/concentración (×10 aviso, ×100 alerta fuerte; ÷10 y ÷100 por defecto); concentración personalizada frente a las preparaciones documentadas (×10 / ÷10); fármaco sin límite numérico → aviso explícito «no hay límites verificables».
- Se conservan las alertas previas (`aboveMax`, `aboveRange`, `belowRange`) y los bloqueos.
- **Decisión pendiente del propietario (SÍ/NO):** ¿aprueba los umbrales provisionales 10× (aviso) y 100× (alerta fuerte) sobre la referencia documentada más alta, y 0,1× / 0,01× por debajo de la más baja? Están en `PLAUSIBILITY_THRESHOLDS` y se muestran en pantalla como provisionales.

## P2 · defectos residuales
- D-02: motivos explícitos (coma, letras/unidad, negativo, cero, formato) en dosis, ritmo y peso; la política de decimal con punto no cambia.
- D-03: búsqueda sin distinción de tildes ni mayúsculas, alias de búsqueda (epinefrina, norepinefrina, adrenalina, noradrenalina, cetamina…) y salida a Farmacología aguda cuando no hay coincidencia (p. ej. amiodarona). Los alias no son datos clínicos.
- D-04: el acceso a T06 se oculta en la instalación individual (`VITE_INDIVIDUAL_INSTALLATION=1`); la ruta sigue registrada.
- D-05: enlaces de texto de /scores con área táctil ≥ 44 px.
- D-06: el botón deshabilitado de insulina UCI indica el motivo (`aria-describedby`).
- D-07: título de pestaña por pantalla («<encabezado> · Emergency»); además corrige el sujeto de favoritos.

## P3 · barrido visual (Playwright/Chromium, `vite preview` de la compilación)
14 idiomas × claro/oscuro × 360/768/1280 px × inicio, calculadora (70 kg, 100 mcg/kg/min), scores y fármacos = 336 combinaciones: 0 desbordamientos horizontales y 0 textos recortados (excluidos elementos solo para lectores de pantalla); `dir="rtl"` en árabe; bloque de plausibilidad presente en 84/84 calculadoras.
- Limitación real: en los 10 idiomas de borrador automático (fr, de, it, ru, ja, ko, hi, tr, id, ar) el aviso de plausibilidad aparece en inglés (no está en el subconjunto traducido). No se añadieron traducciones automáticas de un aviso de seguridad sin revisión; se señala para decisión.
- Chromium/Linux no certifica Windows nativo ni accesibilidad; las traducciones automáticas no están validadas clínicamente.

## Verificación
`npm test` (123 archivos), `tsc`, `eslint` (0 errores), `npm run build`, guardia R5-1 y comprobación de rutas: PASS en local. Casos sintéticos: noradrenalina 70 kg 100 y 10 mcg/kg/min (10 500 / 1 050 mL/h) alertan; ×10/×1000 en los 17 fármacos; concentración ×12,5 y ×1000; peso 7 kg en sentido inverso.
