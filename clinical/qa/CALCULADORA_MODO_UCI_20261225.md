# Calculadora: modo de cálculo al cambiar de fármaco y «UCI» del midazolam · 25/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Decisión del propietario, 25/12/2026, 16:44 (Bogotá): preparar una PR en borrador con estos cambios. La fusión no está autorizada.

- Modo de cálculo: al cambiar de fármaco, la calculadora seguía en «mL/h → dosis» si se había usado con el anterior, con la velocidad vacía. Ahora vuelve a «dosis → mL/h», también dentro de otra pantalla. El peso se conserva. Cambiar solo la preparación no cambia el modo.
- Midazolam: el título de la dosis de carga decía «UCI» en los 14 idiomas. Ahora lo dice cada uno en el suyo (por ejemplo «ICU», «ОРИТ», «YBÜ»). Las traducciones son borradores automáticos sin revisión médica (`machine_draft_unreviewed`). La ficha del fármaco usa el mismo texto, pero hoy no lo muestra, porque el midazolam no tiene ejemplos de carga.
- Registro: `CALCULADORA_IMPRESION_20261225.md` recoge ya la fusión de la PR #408.
- No cambian dosis, fórmulas, unidades ni límites.
- Pruebas: `calculator-mode-reset.test.tsx`. Las del cambio de modo fallan con el código anterior.

Son pruebas técnicas; no equivalen a una aprobación médica.
