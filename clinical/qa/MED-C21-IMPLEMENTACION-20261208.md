# Implementación C21 · ictus, EPOC y gastroenteritis

Fecha: 2026-12-08/09. Base: `73208693` (`claude/agl50-reconciliacion`, CI 30/30 verde). Rama aislada: `claude/c21-implementacion-clinica-20261208`. Solo evaluación sintética.

Estado invariable: `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false`. Ninguna regla se habilita para la asistencia. HC→PLAN sigue inactivo. Ningún módulo cambia de color.

Autorización: aceptación expresa del propietario médico registrada el 2026-12-08 a las 23:27 UTC (documento `10H4QQ7CiwkdfA6vap3v4KEvSME4yiFEbVxzOM8Wd7f4`). Conciliación de Gemini: `GEMINI_C21_ENMIENDAS_DEFINITIVAS_20261208` (`1ez3SyPVDqzR89UPML8ZOahyHIsUd5s5MG2T1xOQHBdI`).

## Errata científica corregida

El documento de Gemini atribuía COR 1 al objetivo glucémico de 140–180 mg/dL en hiperglucemia persistente. La clasificación correcta, según AHA/ASA 2026 §4.5 ([10.1161/STR.0000000000000513](https://doi.org/10.1161/STR.0000000000000513)), es:

| Situación | Clase | Nivel |
| --- | --- | --- |
| Hipoglucemia <60 mg/dL: tratar | COR 1 | C-LD |
| Hiperglucemia persistente, objetivo 140–180 mg/dL | **COR 2a** (no COR 1) | C-LD |
| Insulina IV intensiva, objetivo 80–130 mg/dL | COR 3: No Benefit | A |

Verificación:
- **Hecho:** el resumen indexado de la guía primaria confirma que el objetivo 80–130 mg/dL no se recomienda.
- **Hecho:** «Guideline in Action», Stroke (PMC12841914), recoge 140–180 mg/dL como COR 2a, LOE C-LD, y 80–130 mg/dL como COR 3: No Benefit, LOE A.
- **No verificado directamente en la tabla de 2026:** COR 1 / C-LD para la hipoglucemia. Coincide con la orden del propietario, con la edición de 2019 y con resúmenes de 2026.

El intervalo glucémico aprobado (140–180 mg/dL) no cambia; solo se corrige su clase. No se ha cambiado ninguna recomendación a partir de otra fuente.

## Matriz de reglas

| ID | Regla anterior en el candidato | Regla C21 implementada | Archivo |
| --- | --- | --- | --- |
| MED-ICTUS-DISFAGIA-PA-20261205 v2.1 C21 | Solo había un texto de vigilancia: «No imponer PAS<140 tras EVT exitosa». No existía un control del objetivo propuesto. | Una orden de PAS <140 mmHg tras EVT de gran vaso anterior con mTICI 2b/2c/3, en ≤72 h y sin indicación independiente, queda **CONTRAINDICADO** con la etiqueta COR 3: Harm. La recanalización mTICI 3 no la justifica. | `verifiedFourPlan.ts` |
| ″ | — | El límite de 72 h es inclusivo: a las 72 h exactas sigue bloqueado. A partir de 72 h se exige individualización (CONDICIONAL con retención). Sin horas registradas: PENDIENTE DE DATOS. | ″ |
| ″ | — | Post-IVT con PAS <140 intensiva: **NO INDICADO**, COR 3: No Benefit, con objetivo <180/105. La clase se distingue de la de post-EVT. | ″ |
| ″ | — | Una indicación independiente documentada (transformación hemorrágica sintomática, disección aórtica, SCA o preeclampsia) da un objetivo individualizado por Neurología/Críticos. Queda CONDICIONAL y retenido, sin atribuirse a mTICI. | ″ |
| ″ | — | PAS espontánea <140 sin antihipertensivos: aviso, sin bloqueo ni vasopresor. Con un antihipertensivo activo, en ≤72 h y sin indicación independiente: alerta separada, no bloqueo. | ″ |
| ″ | Texto glucémico sin clases | Clases COR corregidas (tabla anterior). La plantilla de insulina intensiva solicitada queda **NO INDICADO**, COR 3: No Benefit, y no se genera ninguna línea de insulina. | ″ |
| ″ | Cribado de deglución, vía oral, sonda | Sin cambios. Se comprueba por regresión. | ″ |
| MED-EPOC-O2-VNI-GUARD-20261205 v2.2 C21 | Rama «failure» genérica | Nueva función pura `copdNivAssessment`. ERS/ATS: pH ≤7,35 y PaCO₂ >45 mmHg. BTS/ICS: pH <7,35 y pCO₂ >6,5 kPa con persistencia tras tratamiento óptimo. Los signos se aplican tal como están y no se convierten unidades: una unidad distinta de la de la guía deja la evaluación pendiente. | `copdNiv.ts`, `verifiedFrequentPlan.ts` |
| ″ | — | Tres estados. Estado 1: recomendación de VNI (CONDICIONAL). Estado 2: valoración médica obligatoria de alto riesgo por pH <7,25, GCS <8, vía aérea dudosa o inestabilidad no refractaria (CONDICIONAL y retenido; sin IOT automática ni VNI ciega). Estado 3: VNI contraindicada por parada, vía aérea perdida, vómitos o aspiración, shock refractario o fracaso de VNI (CONTRAINDICADO), más una acción de vía aérea/UCI CONDICIONAL. | ″ |
| ″ | — | EPOC estable sin datos gasométricos: sin cambios (regresión). Con la rama «failure» se exigen los datos. | ″ |
| MED-GASTRO-SEGURIDAD-FARMACOS-20261208 v2.2 C21 | Edad <18: retención genérica, con la línea de loperamida generada pero bloqueada | Edad <18: `FUERA_DE_ALCANCE_PLAN_ADULTO`, retención global y ninguna línea (ni SRO ni loperamida). Frontera: 17 queda fuera; 18 queda dentro. | `verifiedFrequentPlan.ts` |
| ″ | Diarrea con fiebre o sangre: línea mostrada y retenida | Sin línea de loperamida. Acción CONTRAINDICADO y retención conservada. | ″ |
| ″ | Loperamida 2 mg, máximo 12 mg/24 h (SmPC 14912) | Sin cambios: no se inventan dosis. Ver bloqueo B1. | ″ |

## Fuentes

- AHA/ASA 2026, ictus isquémico agudo, §4.3 y §4.5: [10.1161/STR.0000000000000513](https://doi.org/10.1161/STR.0000000000000513).
- ERS/ATS 2017, VNI, Question 1b: [10.1183/13993003.02426-2016](https://doi.org/10.1183/13993003.02426-2016).
- BTS/ICS 2016, Rec. 25–27, 32–35 y Box 1: [10.1136/thoraxjnl-2015-208209](https://doi.org/10.1136/thoraxjnl-2015-208209).
- IDSA 2017, diarrea infecciosa, Rec. 47: <https://www.idsociety.org/practice-guideline/infectious-diarrhea/>.
- La ficha técnica de loperamida se mantiene como fuente regulatoria separada (`loperamide`).

## Hipoglucemia y cistitis

No se modifican en este incremento.

- **MED-HIPOGLUCEMIA-RECUR-DESTINO-20261205 v2 · implementación parcial, no verificada en su totalidad.** En el candidato constan:
  - el gating por deglución y la elección de vía oral, IV al 10 % o IV al 20 %;
  - el aviso de supervisión ante sulfonilurea o recurrencia;
  - la advertencia de no retirar automáticamente la insulina basal en DM1.

  No consta la tiamina. No se ha cotejado regla a regla.
- **MED-CISTITIS-EXCLUSION-RENAL-20261208 v2.1 · implementación parcial, no verificada en su totalidad.** En el candidato constan:
  - la separación entre ClCr (fosfomicina) y eGFR (nitrofurantoína);
  - la duración de 5 días (EAU).

  La excepción AEMPS para eGFR 30–44 en MDR no está automatizada: el código la retiene. La restricción en varones es más amplia: cualquier perfil distinto de «mujer no gestante» se retiene.

## Bloqueos reales pendientes

- **B1 · Loperamida en adultos según jurisdicción.** La conciliación cita un máximo de 16 mg/día durante 2 días en España (Fortasec / Salvacolina) y 8 mg/día OTC o 16 mg/día con receta en EE. UU. Ninguna de esas reglas está implementada en este candidato, que conserva el máximo de 12 mg/24 h del producto SmPC 14912. No se implementan aquí porque la orden C21 prohíbe crear dosis nuevas. Requiere localizar la implementación aprobada (v2.1) o una orden expresa.
- **B2 · Hipoglucemia v2 y cistitis v2.1.** Falta el cotejo completo de la implementación (ver arriba).
- **B3 · Clase de la hipoglucemia <60 mg/dL.** COR 1 / C-LD no se ha leído directamente en la tabla de 2026.

## Pruebas

`app/src/test/c21-clinical-amendments.test.tsx` contiene casos sintéticos positivos, negativos y de frontera para las tres enmiendas. La regresión de `actionReview.test.ts` se ajustó al bloqueo explícito de loperamida, siguiendo el patrón PLAN-02. Los resultados figuran en el recibo de entrega.
