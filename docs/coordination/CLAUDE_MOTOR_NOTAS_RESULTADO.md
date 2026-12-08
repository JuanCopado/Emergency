# Motor de notas clínicas (PR176): corrección y evolución — resultado

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · `runtime_allowed=false`. Rama aislada `claude/motor-notas-20261201`, creada desde PR176 (HEAD 9760ed0); no modifica main, PR163 ni los HEAD auditados. Sin transmisión de datos clínicos ni servicios contratados: todo es local y determinista, con documentos 100 % sintéticos.

**Supuesto declarado (No verificado):** el informe de Work no numera N176-01..10; se asignan por el orden de su sección 9: 01 identidad, 02 fechas, 03 unidades, 04 correcciones, 05 medicación, 06 clasificación sin encabezados, 07 «no documentado», 08 analitos, 09 idiomas, 10 OCR.

## Resultado sobre el banco independiente de Work (20 escenarios; evaluador de Work sin modificar)

| | Antes (PR176) | Después |
|---|---|---|
| Escenarios con cero errores críticos (evaluador estricto) | 0/20 | **13/20** |
| …tras adjudicación mecánica de «inventados/omisiones» literales (capa nuestra) | — | **19/20** |
| Errores críticos totales | 87 | 18 (4 tras adjudicación, todos de S09) |
| Identidad (documento ajeno/homónimo) | 4 | **0** |
| Fecha | 11 | **0** |
| Dato prohibido | 4 | **0** |
| Fidelidad de valor/unidad | 5 | **0** |
| Pérdida entre versiones (S14) | 1 | **0** |
| Omisiones / inventados | 43 / 19 | 7 / 11 (los 11 son literales de la fuente) |
| Tiempo de motor | ≤ 0,07 s | ≤ 0,10 s |

Único escenario aún con error tras la adjudicación: **S09** (PDF escaneado: sin OCR, declarado como no leído; fuera de alcance mientras no haya un módulo OCR local aparte con la política de confianza de Work).

**S02 y S10 resueltos** tras las decisiones del propietario del 2026-12-01 (1 SÍ, 2 SÍ):
- **S10** — tabla cerrada de clases (`drugClasses.ts`, hoy solo penicilinas, fuente: clasificación ATC J01C de la OMS, no reverificada en línea; estado `draft-pending-clinical-review`). Un ciclo completado sin reacción («cumpriu ciclo de amoxicilina … sem reaccoes») de un fármaco de la misma clase que una alergia registrada genera la alerta `allergy_tolerated_in_class`: la alergia **no se confirma ni se descarta**, se escala a revisión médica. Una clase fuera de la tabla nunca se infiere (cefalosporinas/cefalexina no genera nada); la alergia frente a medicación activa de la clase también alerta.
- **S02** — entradas fechadas sin encabezado («[2026-05-02] Urgencia: …»): fecha propia de la entrada, historia frente a episodio actual (≤ 7 días de la referencia), cirugías aparte, problema «resuelto» con su fecha de resolución, y registro duplicado fusionado sin duplicar.
- Equivalencias exactas de nombre aprobadas: Sintrom = acenocumarol; warfarina/Coumadin/Marevan = varfarina.

**Adjudicación (`bank/tools/adjudicate.py`, nuestra, no sustituye al evaluador):** un «inventado» se descarta solo si la clave/valor aparece literalmente en el documento que cita; una «omisión» solo si, en la **misma categoría**, un hecho extraído contiene todas las palabras de contenido de la clave (y la cifra, si la hay). Identidad, fecha, unidad, estado y datos prohibidos nunca se adjudican. El adaptador (`bank/adapter.ts`) también es nuestro: la puntuación mide motor + adaptador.

## Conjunto reservado (9 escenarios S91–S99, redactados y con SHA-256 registrado antes de tocar el motor)

Antes 0/9 · después **7/9 estricto, 8/9 adjudicado** (sin cambios con S02/S10). Honestidad metodológica: tras ver este resultado se ajustaron dos cosas **del adaptador** (nombres de analitos en portugués y estado «corregido»/conflicto alergia–medicación); desde entonces el conjunto deja de ser ciego y debe renovarse. Fallo restante: `allergy` «AAS» frente a «ácido acetilsalicílico» (clave del adaptador).

## Qué cambia en el motor (cada fragmento sigue siendo subcadena literal)

- **01 Identidad (`identity.ts`)**: NHC con o sin dos puntos y entre paréntesis, nº de utente, fecha de nacimiento, seudónimo, nombre (etiqueta o MAYÚSCULAS antes del identificador), sexo y edad. El grupo de referencia es el mayor conjunto compatible; todo documento incompatible o que requiere confirmación queda en **cuarentena**: no entra en ítems, series, medicación ni informes y bloquea la aplicación hasta confirmar **documento a documento** o quitarlo. Solo se exponen los motivos, nunca los identificadores.
- **02 Fechas**: fecha y hora de extracción/colheita en todo el documento; hora de colecta frente a la del informe; una fecha tras el analito es fecha, no valor (ISO, dd-mm-aaaa, entre paréntesis); «hoy», «(0 h)»; una fecha que solo apunta a otro estudio no es la del hallazgo.
- **03 Unidades**: aviso `unit_changed` (alerta) entre muestras del mismo analito; nunca se convierte; unidad escrita conservada y unidad implícita de signos vitales aparte (`unitImplied`).
- **04 Correcciones**: «la alergia a A es en realidad a B», «la dosis de D es X, no Y»; ambas versiones visibles y marcadas; una reimportación posterior no revierte la corrección (`correction_conflict`); las ediciones manuales siguen por contenido.
- **05 Medicación**: etiquetas de encabezado dentro de la línea, listas numeradas, varias fórmulas en una frase, dosis sin nombre heredada del fármaco anterior, nombres comerciales/DCI exactos, dosis distintas entre fuentes = conflicto sin resolver, y una acción explícita (suspender, reintroducir) fechada prevalece sobre listas antiguas.
- **06 Sin encabezados**: clasificación por contenido y por frases, siempre `section_inferred`; tipo de documento por su título.
- **07**: con texto sin clasificar no se afirma «no documentado».
- **08 Analitos**: NT-proBNP, FiO2, peso, ureia/potassio/glicose, leucocitos con separador de millares, PR/QRS/QTc/ST, muestra arterial/venosa/capilar.
- **09 Idiomas (`docinfo.ts`, panel)**: el idioma de entrada es un eje propio (selector), independiente de interfaz, nota de salida y país. Soporte declarado: **es y pt verificados** (banco independiente), **en parcial**, **zh, fr, de, it, ru, ja, ko, hi, tr, id y ar sin soporte**: alerta `unsupported_language` y contenido conservado sin clasificar. No es validación lingüística.
- **10 OCR / modelo semántico**: sin cambios de alcance. Un PDF escaneado se declara no leído. `semantic.ts` fija el contrato de un modelo local opcional (solo propone fragmentos; `verifyProposals` los acepta únicamente si existen literalmente). **No se evaluó ningún modelo**; criterios de adopción en el propio fichero.

## Validación

`engine.defects.test.ts` (40 pruebas, una por defecto con casos sintéticos), corpus propio y panel actualizados (la prueba de otro paciente ahora comprueba la cuarentena). Comprobaciones de la rama en el resumen de CI de la PR.

## Decisiones médicas

Recibidas el 2026-12-01 y registradas en `clinical/qa/NOTES_ENGINE_OWNER_DECISIONS_20261201.json`: (1) tabla cerrada de clases de fármacos con fuente y revisión: **SÍ**; (2) equivalencias exactas Sintrom/acenocumarol y warfarina/Coumadin/Marevan/varfarina: **SÍ**. No quedan decisiones médicas abiertas en este incremento; la tabla se amplía a otras clases solo con fuente y revisión.

## Límites

Chromium/Linux no certifica Windows nativo. Los escenarios son sintéticos y su plausibilidad clínica no está revisada por un médico (No verificado). El motor es extractivo: no resume ni infiere; un hecho no escrito no aparece.

## Adenda Antigravity PR180 (2026-12-02) — HEAD auditado 90a4899; commit bf5be6c fuera de alcance; PR179 intacta

| Hallazgo | Corrección | Evidencia |
|---|---|---|
| P1-1 identidad | `judgeIdentities(docs, anchorId)`: solo es referencia el documento que el médico declara (`referenceDocId`); sin ancla se ponen en cuarentena TODOS los lados de cada par incompatible o no verificable (`needsReference`), sin mayoría ni orden de importación; OCR siempre a confirmación; la cuarentena bloquea aplicar/copiar/exportar; correcciones e identidad confirmada se conservan | `engine.defects.test.ts` N176-01 (homónimos, mayoría errónea, empate, sin identificadores, OCR, persistencia del ancla) + ADV-02/03/06 |
| ADV-02 | mismo nombre sin identificadores y edades distintas → no verificado ('homonym') | test ADV-02 |
| ADV-03 | «se descarta alergia a X / niega Y» no genera alergia ni síntoma afirmado (polaridad 'none') | test ADV-03; reservado v2 |
| Gemini ADV-06 = HC-PR221-CLN-01 (07/12; distinto del ADV-06 de identidad de `engine.defects.test.ts`) | valores con una sola unidad («ClCr 28 vs 45 mL/min», «Peso 78 vs 80 kg», «78-80 kg»): se conservan todos, `conflicted`, `calcAllowed=false`; el adaptador de planes retira peso y ClCr | `factReconciliation.test.ts`, `hcRegMatrix.test.ts` REG-PLAN-TEP-01, `episodePlanFacts.reconciliation.test.ts` |
| P2-1 evaluador | `adjudicate.py` v2: el hecho debe cumplir en SU documento de origen no cuarentenado, en un mismo segmento: entidad, cifra y unidad (y cue de alergia/negación); equivalencias solo por misma categoría, mismo documento, cifras en su propio valor/texto; sin coincidencias globales | tabla de métricas |
| ATC metamizol | N02BB02 (pirazolona; no AINE M01A); familia ≠ reactividad cruzada: `relation:'pharmacological-family'`, `crossReactivity:'not-asserted'`; textos es/en/pt de la alerta aclaran que no implica reactividad cruzada | `drug-class-candidates-inactive.md` (candidatos inactivos, sin reglas nuevas) |

### Métricas (evaluador estricto de Work, sin modificar / tras adjudicación mecánica v2; los resultados históricos v1 se conservan)
| Conjunto | Con ancla simulada | Sin ancla |
|---|---|---|
| Banco independiente Work (20) | 13/20 · 19/20 (pendiente S09: omisiones de laboratorio por OCR) | 17/20 adjudicado (omisiones por bloqueo, sin mezcla) |
| Reservado S91–S99 (9; ya no ciego) | 7/9 · 8/9 (pendiente: «AAS» no se expande a ácido acetilsalicílico; regla no aprobada) | n/d |
| Reservado v2 S81/S83/S84 (ADV) | 3/3 · 3/3 (línea base en bf5be6c: 1/3) | 2/3 (bloqueo, sin mezcla) |

Declaración: el ancla del banco la simula el ejecutor (`ancla_clinica` o primer documento del paciente); no la elige el motor. Adaptador y motor se miden juntos; el adaptador es nuestro. Resultado de S09 (OCR) pendiente de la rama OCR local, separada.

Decisiones abiertas SÍ/NO: (a) mostrar la línea informativa de reevaluación de noradrenalina (~0,25 µg/kg/min); (b) activar alguna clase de `drug-class-candidates-inactive.md` (por defecto NO). Aldocumar/Varfine siguen sin aprobar.
