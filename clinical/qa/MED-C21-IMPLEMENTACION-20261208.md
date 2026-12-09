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
- **Evidencia verificada (B3):** tabla de recomendaciones AHA/ASA 2026 §4.5, verificada por el propietario (comentario PR228 7535943313): <60 mg/dL COR 1 / C-LD; 140–180 mg/dL COR 2a / C-LD; 80–130 mg/dL COR 3: No Benefit / A. Reproducción de la tabla: <https://eguideline.guidelinecentral.com/i/1542862-aha-asa-early-management-of-acute-ischemic-stroke-2026/20>. No autoriza cambios de dosis fuera del ictus. La normoglucemia no se trata como hiperglucemia persistente (prueba C21-B3).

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
| ″ | Texto global «producto 2 mg, máximo 12 mg» | **B1:** resolución por jurisdicción + medicamento/formulación + modalidad OTC/Rx (`loperamideProfiles.ts`). GB SmPC 14912: 12 mg/24 h. ES Fortasec CIMA 56523: 16 mg/día (8 cápsulas), máximo 2 días, suspender a 48 h. ES Salvacolina Flas CIMA 82401: 16 mg/día (8 comprimidos), interrumpir a 48 h o con fiebre, aspartamo. US Rx (DailyMed, ANDA073192): 16 mg/día. US OTC, «otra», sin producto o producto incoherente con la jurisdicción: PENDIENTE DE DATOS sin dosis. Sangre/fiebre y <18 años prevalecen. SRO se conserva. | `loperamideProfiles.ts`, `verifiedFrequentPlan.ts`, `frequentEvidence.json` |

## Fuentes

- AHA/ASA 2026, ictus isquémico agudo, §4.3 y §4.5: [10.1161/STR.0000000000000513](https://doi.org/10.1161/STR.0000000000000513).
- ERS/ATS 2017, VNI, Question 1b: [10.1183/13993003.02426-2016](https://doi.org/10.1183/13993003.02426-2016).
- BTS/ICS 2016, Rec. 25–27, 32–35 y Box 1: [10.1136/thoraxjnl-2015-208209](https://doi.org/10.1136/thoraxjnl-2015-208209).
- IDSA 2017, diarrea infecciosa, Rec. 47: <https://www.idsociety.org/practice-guideline/infectious-diarrhea/>.
- La ficha técnica de loperamida se mantiene como fuente regulatoria separada (`loperamide`).

## B2 · Hipoglucemia v2 y cistitis v2.1: matriz aprobado → implementado → prueba → pendiente

Contratos vecinos revisados antes de declarar ausencias: `frequentCatalog.ts` (texto inicial/seguimiento), `frequentAssessment.ts`, `frequentCanonicalBindings.json`, `CompleteFrequentPlan.tsx`, `clinical-guides/decisionPaths.json` y `clinical/modules/renal-metabolic.md`. Ninguno contenía guardas ejecutables de tiamina, destino o métrica AEMPS para estos planes.

### MED-HIPOGLUCEMIA-RECUR-DESTINO-20261205 v2

| Regla aprobada | Implementado (archivo/función) | Prueba | Pendiente |
| --- | --- | --- | --- |
| Rescate oral 15–20 g si vía oral segura; recontrol 10–15 min | Ya existía: `verifiedFrequentPlan` línea `oral-glucose` | fixture + `verified-frequent-plans` | — |
| Vía oral bloqueada con somnolencia, disfagia, vómitos o NPO | Existía (`hypo-oral-route` CONTRAINDICADO); etiqueta ampliada | C21-B2 «vía oral bloqueada» | — |
| Glucosa IV 10 % (150–200 mL) / 20 % (75–100 mL) en 15 min | Ya existía: 200 mL al 10 % / 100 mL al 20 % (20 g), dentro del intervalo | `verified-frequent-plans` | — |
| Glucagón 1 mg IM si no hay vía; ineficacia con hepatopatía/alcohol/sulfonilurea | Ya existía (`glucagon` + `glucagonSuitable`) | `verified-frequent-plans` | — |
| HC lentos 15–20 g solo tras ≥72 mg/dL, consciencia y tolerancia | **Nuevo:** `hypo-slow-carb` con guarda real: recontrol posterior con unidad nativa (≥4,0 mmol/L o ≥72 mg/dL, sin conversión ni redondeo) y `hypoRecovered`; si falta, PENDIENTE + retención | C21 auditoría P1-3 (70/71/72/73 mg/dL; 3,9/4,0 mmol/L; no recuperado; sin medida) | Conducta en la franja 70–71 mg/dL: revisión médica. |
| Tiamina IV en alcoholismo/desnutrición sin retrasar glucosa | `thiamineRisk`; profilaxis `hypo-thiamine` CONDICIONAL (100–200 mg IV aprobados en su contexto; sin línea de dosis sin producto verificado) | C21-B2 | — |
| **A-B2 (aprobada 09/12):** Wernicke sospechado separado de la profilaxis; 500 mg IV cada 8 h inicialmente 3 días, reevaluación diaria, sin suspensión automática a los 3 días | `wernickeSuspected`, `thiamineProduct`, `wernickeReadiness`. Línea `thiamine-wernicke` solo con producto IV verificado y preparación/acceso/monitorización/anafilaxia/conducta comprobados; si no, `hypo-wernicke` PENDIENTE sin dosis. Se lista después de la glucosa. Fuente `dhscAlcohol16` (DHSC cap. 16: 300–500 mg IV tres veces al día, 3–5 días); NICE CG100 no fija 500 mg/8 h | A-B2 (positiva; 3 negativas de producto/preparación; sin sospecha; sin aclarar; campos) | Dilución, velocidad y pauta posterior no se infieren: dependen de la ficha de la presentación. |
| Bloqueo de alta precoz (sulfonilurea, sobredosis basal/ultralenta, recurrencia, LRA/hepatopatía grave, sin soporte) | **Nuevo:** campo `hypoDischarge`; `hypo-early-discharge` CONTRAINDICADO + retención de destino | C21-B2 positiva (79 años, glibenclamida) | Horas de observación (12–24 h del caso sintético) no se automatizan. |
| Excepción: basal habitual DM1/DM2, episodio leve aislado, estable, con apoyo → alta permitida; no suspender basal en DM1 | **Nuevo:** `hypo-basal-discharge` CONDICIONAL sin retención | C21-B2 negativa (DM1 tras ejercicio) | — |
| Umbral de población <70 mg/dL | El plan corrige con <4 mmol/L (72 mg/dL, JBDS) | `verified-frequent-plans` (72 no trata) | Discrepancia 70 vs 72 mg/dL registrada; no se cambia sin orden. |

### MED-CISTITIS-EXCLUSION-RENAL-20261208 v2.1

Ficha AEMPS Furantoína 50 mg (CIMA 22974, rev. febrero 2019) leída el 09/12: §4.1 solo niñas >6 años, adolescentes y mujeres; §4.3 contraindicada con ClCr <45; §4.2.1/§4.4 30–44 solo con antecedente/sospecha de multirresistencia; §4.4 no indicada en ITU de varones ni vías altas.

| Regla aprobada | Implementado (archivo/función) | Prueba | Pendiente |
| --- | --- | --- | --- |
| Cistitis no complicada solo en mujer no gestante sin complicación | Ya existía (`sex`≠woman → retención); opciones `man` y «otro» explícitas | `verified-frequent-plans` | — |
| **C-B2 (aprobada 09/12):** TMP-SMX 160/800 mg VO cada 12 h × 7 días en varón con ITU baja localizada afebril apto | `maleProfile`, `urineCulture`, `tmpSafety`, `tmpProduct` (Septrin Forte CIMA 58501, solo ES), `crcl`. Línea `tmp-smx` solo si se cumplen todos los requisitos y ClCr >30. ClCr 15–30 (30 incluido): CONDICIONAL «mitad de dosis» sin pauta numérica. <15: NO INDICADO «no se recomienda» (no contraindicación absoluta). Fiebre/prostatitis/pielonefritis: NO INDICADO + derivación. Ficha 58501 §4.2 leída el 09/12 | C-B2 (positiva; fronteras 31/30/15/14,9/14; 8 requisitos incumplidos; derivación; sexo cruzado) | Otras jurisdicciones/productos: PENDIENTE sin dosis. Ajuste 15–30 sin formulación verificada. |
| ITU en varón: urocultivo + 7 días; sin Furantoína en España | **Nuevo:** `uti-male` CONDICIONAL; con `jurisdiction=ES`, `uti-male-nitro-es` **NO INDICADO · fuera de ficha** (§4.4 «no está indicado», no contraindicación §4.3); solo en España | C21-B2 negativa (varón 52 años) | Pauta TMP-SMX: ver fila C-B2. |
| Métrica: ClCr (AEMPS) frente a eGFR (MHRA), sin intercambiar | **Nuevo:** con ES el campo pasa a ClCr; fuera de ES se mantiene eGFR | C21-B2 | Sin jurisdicción se conserva el perfil EAU/MHRA aprobado. |
| Bloqueo duro <30 | **Nuevo:** `uti-nitro-renal` CONTRAINDICADO (ClCr en ES, eGFR fuera) | C21-B2 | — |
| ClCr 30–44 en España: no off-label; fosfomicina o valoración médica por MDR; sin autohabilitar | **Nuevo:** `uti-nitro-30-44` CONDICIONAL + retención | C21-B2 positiva (ClCr 38, BLEE) | — |
| Producto español Furantoína 50 mg | Sin línea: `uti-nitro-es-product` PENDIENTE DE DATOS | C21-B2 | La ficha da 50–100 mg cada 8 h, 5–7 días (§4.2.1). No se implementa sin orden expresa (no extrapolar la línea MR 100 mg). |
| Duraciones (fosfomicina 1 d; nitrofurantoína 5 d EAU / 5–7 d AEMPS) | Fosfomicina 3 g DU y nitrofurantoína MR 5 d (EAU) ya existían | `verified-frequent-plans` | Pivmecilinam no está en el plan. |
| No combinar fosfomicina + nitrofurantoína ni metoclopramida rutinaria | Ya existía (una sola opción + texto) | `verified-frequent-plans` | — |
| Gestación (urocultivo, 7 días, evitar nitrofurantoína en las 2 últimas semanas, G6PD) | Gestante queda fuera del perfil («otro» → retención) | `verified-frequent-plans` | Rama gestante no automatizada. |

Cierre B2: **implementación parcial autorizada + DELIMITACIÓN DOCUMENTADA** de lo pendiente. No es un PASS completo.

## Auditoría focal C21-B2 (PR228, comentario 7536671486) sobre `10baaad1`

| Hallazgo | Corrección | Prueba |
| --- | --- | --- |
| P1-1 · línea de loperamida visible con `diarrheaRisk` vacío | La línea solo se genera con `diarrheaRisk==='no'`; `yes` → CONTRAINDICADO sin dosis; vacío/desconocido → `gastro-loperamide` PENDIENTE DE DATOS sin dosis | Fortasec ES con riesgo `''` y desconocido |
| P1-2 · fosfomicina/nitrofurantoína visibles fuera de perfil | Con `sex`≠mujer no se crea ninguna línea de cistitis simple: acción de exclusión (`uti-male`, `uti-out-of-scope` NO INDICADO o PENDIENTE) y bloqueo conservado | varón ES + fosfomicina; «otro» + fosfomicina; varón GB + nitrofurantoína; perfil vacío |
| P1-3 · hidrato lento con guarda solo textual | Guarda real (ver matriz B2) | 70/71/72/73 mg/dL; 3,9/4/4,0 mmol/L; 73 no recuperado; sin medida o sin unidad |
| P2-1 · semántica de Furantoína en varón | NO INDICADO · fuera de ficha, bloqueo de producto/país solo en España | varón ES; varón GB sin la regla AEMPS |

### Conciliación Gemini A y B (B2) · solo informe, ninguna pauta promovida

| Tema | Gemini A / B | Estado en el plan |
| --- | --- | --- |
| Tiamina | Ambos: profilaxis 100–200 mg IV sin retrasar la glucosa; proponen una rama nueva de Wernicke a 500 mg IV/8 h. La auditoría señala citas imprecisas: NICE CG100 §1.2.1.4 exige tiamina parenteral ≥5 días sin fijar 500 mg/8 h; la guía UK §16.9.4 da 300–500 mg IV 3 veces/día para encefalopatía de Wernicke y 200–300 mg/día para profilaxis de alto riesgo. | Sin dosis. Acción CONDICIONAL. Rama de Wernicke **no aprobada**: no se codifica. |
| Umbral 70/72 | A: alerta preventiva en 70–71 mg/dL. B: hidrato rápido de 15–20 g en perfil JBDS. Son conductas distintas. | No hay selección automática de protocolo. 70–71 queda por debajo del umbral aprobado para el hidrato lento y marcada para revisión médica. El umbral de rescate (<4 mmol/L) no cambia. |
| TMP-SMX en varón | EAU 2026: 160/800 mg cada 12 h ×7 días. AEMPS FT 58501: dosis estándar con función renal >30; la mitad con 15–30; «no se recomienda» con <15. | **No aprobado.** Sin línea ni ajuste automático. |

## Auditoría incremental A-B2/C-B2 (PR228, comentario 7537030244) sobre `7ede6e9d`

| Hallazgo | Corrección | Prueba |
| --- | --- | --- |
| P1: las guardas generales retenían pero no impedían `add('tmp-smx')` ni `add('thiamine-wernicke')` | `generalExclusion` (caso, edad adulta, alcance, alergia, revisión, productos, criterios y, fuera de anafilaxia/hipoglucemia/asma, banderas rojas) entra en `tmpWhy` y en `wWhy`; sin línea y con PENDIENTE | 11 negativos TMP-SMX (edad 17/vacía, alcance, productos, criterios, revisión, banderas sí/vacío, alergia presente con `tmpSafety` sí, alergia sin aclarar, caso vacío); 7 negativos Wernicke |
| Glucosa urgente no retrasada | La línea de glucosa se mantiene primera con cualquier guarda de tiamina | `lines[0]` = `iv-glucose` en los 7 negativos; control oral (`oral-glucose`) con Wernicke retenido |
| Trazabilidad A-B2 | Campo de texto `thiamineProductRef` (presentación y referencia de ficha/protocolo); obligatorio (≥3 caracteres) para la línea; el nombre y la administración citan la referencia; no se infieren dilución ni velocidad | 3 negativos (vacío, espacios, 2 caracteres) |
| Profilaxis como sustituto | `hypo-thiamine` solo con `wernickeSuspected='no'`; si está vacío: retención + `hypo-wernicke` PENDIENTE, ninguna acción de tiamina CONDICIONAL | Prueba específica |
| Ruta UI/exportación | `CompleteFrequentPlan`/`PlanTreatments` muestran `plan.lines` del motor: la corrección se hereda. Entrada de texto (no decimal) para la referencia | Suite completa |

No se amplía la indicación ni se modifican dosis, umbrales ni fuentes.

## Decisiones explícitas del propietario (PR228, comentario 7542791393; confirmadas en sesión)

| Decisión | Implementación | Prueba |
| --- | --- | --- |
| «Redondea a 72» (recontrol 70–71 mg/dL) | 70 ≤ recontrol < 72 mg/dL cuenta como 72 para el hidrato lento; la acción muestra el valor medido y la etiqueta «redondeo operativo a 72 mg/dL». mmol/L sin cambio ni conversión; guardas de recuperación/deglución, recurrencia y destino intactas | 69 PENDIENTE; 70, 71 CONDICIONAL con etiqueta; 72, 73 sin etiqueta; 71 no recuperado PENDIENTE; 3,9 mmol/L PENDIENTE; 4,0 CONDICIONAL |
| Ajuste al 50 % con ClCr 15–30 (TMP-SMX, varón) | Línea 80/400 mg (1 comprimido de Septrin 80/400 mg, Nº reg. AEMPS 48670; ficha conjunta con Forte 58501, §2/§3/§6.5/§8) cada 12 h × 7 días; vigilancia plasmática de sulfametoxazol según la ficha. El Forte no se fracciona (ranurado sin división en dosis iguales acreditada). >30: Forte estándar; <15: «no se recomienda» | ClCr 14,9 sin línea; 15 y 30 línea al 50 %; 30,1 estándar; Forte con 15/30 → PENDIENTE; exclusiones con ClCr 20 sin línea |

~~Dato técnico no verificado: número de registro propio de la presentación 80/400 (consta dentro de la ficha 58501).~~ **Superado (PR228 7543392783, Work):** ficha técnica AEMPS conjunta, rev. julio 2026, §8: Septrin 80/400 mg Nº reg. **48.670**; Septrin Forte 160/800 mg Nº reg. **58.501** (cotejado en CIMA 48670 el 09/12/2026). Identificador corregido `septrin-80-400-58501` → `septrin-80-400-48670`, rótulo de la línea y exportación «Nº reg. AEMPS 48670», fuente propia `septrin80400`. El identificador provisional anterior (solo en a1ce1e64) no se reasigna: queda PENDIENTE y pide reseleccionar. Pauta, tramos y no fraccionamiento sin cambios. El registro no acredita disponibilidad física local.

## Bloqueos reales pendientes

- **B1 · Loperamida:** implementado (resolución por jurisdicción/producto/modalidad). Residual: etiqueta OTC de EE. UU. y otras jurisdicciones sin perfil → PENDIENTE DE DATOS sin dosis; regla de suspensión de la etiqueta US Rx no verificada.
- **B2:** A-B2 y C-B2 implementadas tras la aprobación del propietario (acta `1-ah2qgnya1O12VTAbcQAJkZkLM2Wc0adtF0sDdxKt2o`). Pendiente: ~~franja 70–71 mg/dL~~ (resuelta por 7542791393: redondeo operativo a 72), horas de observación, pauta de Furantoína ES, rama gestante y dilución/velocidad de la tiamina (según la ficha de la presentación).
- **B3:** resuelto documentalmente (evidencia verificada por el propietario).

## Pruebas

`app/src/test/c21-clinical-amendments.test.tsx` contiene casos sintéticos positivos, negativos y de frontera para las tres enmiendas. La regresión de `actionReview.test.ts` se ajustó al bloqueo explícito de loperamida, siguiendo el patrón PLAN-02. Los resultados figuran en el recibo de entrega.
