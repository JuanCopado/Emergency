# Noradrenalina (norepinefrina) · referencias terapéuticas documentadas (DEC-02)

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · `runtime_allowed=false`. Documento de **trazabilidad**: reúne lo que el repositorio ya contiene (módulo `vasoactive-inotrope-infusions` en `clinical/modules/cardiovascular.md`, `app/src/data/drugs.json` id `norepinephrine`, registro `clinical/references/evidence-registry.json`, comprobado el 2026-11-14). **No introduce ninguna dosis nueva, no fija un máximo universal y no aprueba dosis.** Las fuentes no se han vuelto a consultar en línea en esta sesión (No verificado frente a versiones posteriores).

## 1. Referencias documentadas, por tipo y fuente (sin mezclar contextos)

| Tipo | Referencia documentada | Fuente, ámbito y límite |
|---|---|---|
| Dosis de inicio, ficha de producto de EE. UU. | 8–12 microgramos/min; mantenimiento 2–4 microgramos/min | Ficha de producto EE. UU. de norepinefrina (adulto). Expresada en µg/min, no por kg. |
| Dosis de inicio, ficha de producto del Reino Unido | 0,4–0,8 mg/h (base) al inicio | SmPC del Reino Unido de noradrenalina; expresada en mg/h de base. No se extrapola a otros países. |
| Dosis de inicio, tabla de insuficiencia cardiaca | 0,2–1,0 microgramos/kg/min | ESC 2021 (insuficiencia cardiaca). Documentada como criticada por ser innecesariamente alta; el repositorio cita además 0,05 microgramos/kg/min para shock cardiogénico (AHA). |
| Referencia de inicio del catálogo (borrador) | 0,05–0,1 microgramos/kg/min, individualizada | `drugs.json`: `dosing.start`. Es un límite de **inicio**, no un máximo. |
| Titulación | Controlar la presión cada 2 min hasta el objetivo y luego cada 5 min (ficha EE. UU.); pasos pequeños (por ejemplo 0,02–0,05 microgramos/kg/min) cada 2–5 min hacia una PAM inicial de 65 mm Hg en shock séptico (60–65 mm Hg a partir de los 65 años) | Ficha EE. UU. y Surviving Sepsis Campaign (SSC), según el texto de `dosing.titration`. |
| Contexto de shock refractario / escalada | Sin máximo absoluto etiquetado. SSC 2021: la vasopresina suele iniciarse con noradrenalina a 0,25–0,5 microgramos/kg/min; SSC 2026 sugiere añadir vasopresina en lugar de escalar solo con noradrenalina. El módulo indica revisión por personal sénior/UCI, ecocardiografía, volemia, control de foco, insuficiencia suprarrenal y soporte mecánico cuando el requerimiento escala (por ejemplo dos vasopresores, o noradrenalina en torno a 0,25 microgramos/kg/min o más) | `dosing.max.text` y módulo. Es un **disparador de reevaluación**, no un límite de dosis ni una instrucción de suspender. |
| Preparación | Ejemplos de 40 y 80 microgramos/mL; norma local de 100 microgramos de BASE/mL (25 mg de base en 250 mL); recalcular siempre desde la concentración real y confirmar si la ampolla se expresa como base o sal | Módulo y decisiones locales del 2026-11-14 (`clinical/qa/LOCAL_INFUSION_DECISIONS_2026-11-14.md`). |

## 2. Incertidumbres que se mantienen explícitas

- **No existe en las fuentes un máximo universal inequívoco.** No se inventa ninguno ni se toma el de otro fármaco, otra indicación, otra población o otro país.
- Los intervalos de inicio difieren entre fichas y guías (unidades distintas: µg/min, mg/h de base, µg/kg/min); no son intercambiables sin la ficha del producto concreto y el protocolo local.
- Población pediátrica: fuera de alcance de este módulo (adulto).
- Portugal (DGS/INFARMED) u otros países: la ficha técnica nacional no está verificada en este documento; una aceptación local no certifica uso internacional.

## 3. Uso en la aplicación (sin cambiar motores ni contratos)

- La calculadora conserva los datos de `drugs.json` y sus avisos de límites documentados.
- La heurística de plausibilidad (DEC-01) usa como referencia más alta el límite de **inicio** (0,1 microgramos/kg/min) y lo rotula «límite superior de la dosis de inicio; no es un máximo», cita el texto documentado «sin máximo absoluto» y nunca lo presenta como límite terapéutico.

## 4. Única decisión médica material que queda abierta (SÍ/NO)

¿Se desea mostrar, como línea informativa y **no** como límite ni como aviso de dosis, la referencia documentada de «reevaluación a partir de aproximadamente 0,25 microgramos/kg/min» (módulo y SSC 2021) cuando se introduzca una dosis de noradrenalina igual o superior? Hasta recibir respuesta no se muestra nada nuevo.
