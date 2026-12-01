# Ejecución de decisiones médicas aprobadas (DEC-01, DEC-02, DEC-03) — resultado

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · `runtime_allowed=false`. Rama `claude/decisiones-plausibilidad-20261201`, basada en PR178 (HEAD 171f6ef09bd182429370b2e7354d3eba8f4444a8); no modifica main, PR163, PR176, PR177 ni PR178. Registro de decisiones: `clinical/qa/PLAUSIBILITY_OWNER_DECISIONS_20261201.{json}` (aprobaciones no solicitadas de nuevo; hora exacta de recepción: No verificado).

## DEC-01 · multiplicadores aprobados
- Parámetros únicos en `PLAUSIBILITY_THRESHOLDS`: 10× aviso, 100× reforzado, 0,1× y 0,01× por debajo de la referencia documentada más baja, 10× / 1/10 en concentración personalizada. Se comprueba una prueba que fija esos cinco valores.
- Texto en pantalla: heurísticas de detección de errores de introducción; **no** límites terapéuticos, garantía de seguridad, recomendación de dosis ni autorización. Se conservan los límites documentados de cada medicamento (avisos `aboveMax`, `aboveRange`, `belowRange`).

## DEC-02 · noradrenalina (solo documentación)
`clinical/references/norepinephrine-dose-references.md` reúne, desde el repositorio, inicio (ficha EE. UU., SmPC Reino Unido, ESC 2021, referencia del catálogo), titulación, contexto de shock refractario/escalada y preparación, sin máximo universal inventado, sin extrapolar entre países, indicaciones ni poblaciones. Las fuentes no se volvieron a consultar en línea (No verificado frente a versiones posteriores). En pantalla, el límite de inicio nunca se llama máximo y se cita el texto documentado «sin máximo absoluto».
**Única decisión médica material abierta (SÍ/NO):** mostrar o no, como línea informativa, la referencia documentada de reevaluación a partir de ~0,25 microgramos/kg/min. Mientras tanto no se muestra nada nuevo.

## DEC-03 · 14 idiomas
- `calc.plaus.*` (26 claves), `calc.errors.reason.*`, `calc.errors.*`, `calc.warn.*` y `bolus.check*` en ES, EN, PT, ZH y los diez idiomas de borrador (FR, DE, IT, RU, JA, KO, HI, TR, ID, AR). Los diez son **borradores automáticos**, `machine_draft_unreviewed`, **no validados clínica ni lingüísticamente**.
- Comprobaciones automáticas existentes (variables, cifras, unidades, negaciones por idioma, sin copiar inglés): 82/82. Se ajustaron frases para que cada negación del original se conserve y ninguna afirmación se vuelva negación.
- Barrido visual (Chromium/Linux): 14 idiomas × claro/oscuro × 360/768/1280 px × 2 pantallas = 168 combinaciones, 0 desbordes/recortes; árabe en RTL; el aviso aparece traducido en todos. Corrección RTL: cifra+unidad aislada como bloque izquierda→derecha y cita del catálogo en inglés marcada `lang="en" dir="ltr"`.

## Hallazgos residuales de Antigravity
| Hallazgo | Resolución |
|---|---|
| Extremos de la tabla de titulación | Ambos extremos se evalúan con las mismas referencias documentadas; aviso sobre la tabla. |
| Bolos de carga | Campo opcional «Comprobar una dosis de carga» frente al rango de carga documentado de ese fármaco solo (milrinona, levosimendán, midazolam, ketamina); nunca se usan límites de perfusión; si la unidad difiere se informa y no se convierte. Los motores (`computeBolus`) no cambian. |
| Familias de unidades incompatibles | Aviso explícito si la unidad elegida no encaja con la concentración (se mostraba la unidad de referencia en silencio) o si la concentración es de otra familia (masa/unidades). Nunca se convierte. |
| Falsa tranquilidad | Dosis válida sin anomalía: nota neutra «no confirma que la dosis sea adecuada ni es una autorización»; sin línea de umbrales. |
| Duplicidad y fatiga de alertas | La alerta de magnitud sustituye al aviso genérico de rango/máximo cuando cita la misma referencia; la línea de umbrales solo aparece con alertas. |

## Validación
- `npm test`: 123 archivos, 1 673 pruebas; `tsc -p tsconfig.app.json`, ESLint (0 errores, 12 avisos previos), `npm run build`, guardia R5-1 y comprobación de rutas: PASS. Clínico: `validate_modules` (131 módulos) y `unittest` (2 386, OK, 16 omitidas): PASS.
- Casos sintéticos (`src/test/plausibility-decisions.test.tsx`, `src/lib/plausibility.test.ts`, `calculator-plausibility`): ×10, ×50, ×100 y ×1000 sobre la referencia más alta de los 17 fármacos (incluido el límite exacto, sin falsos negativos); ÷10, ÷100, ÷1000 sobre la más baja; concentración personalizada ×12,5, ×1000 y ÷10 y unidad mg/mL equivalente; titulación; bolos (dentro, ×10, ×100, bajo, otra unidad, sin referencia); familias de unidades; fármaco sin referencia numérica; ningún mensaje en inglés afirma «seguro/aprobado/autorizado» sin negación.
- Limitación: las heurísticas se calibran sobre las referencias documentadas del catálogo (borrador pendiente de revisión clínica); no detectan una dosis errónea dentro de un intervalo plausible.
