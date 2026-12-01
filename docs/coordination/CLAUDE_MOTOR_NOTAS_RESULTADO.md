# Motor de notas clínicas (PR176): corrección y evolución — resultado

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · `runtime_allowed=false`. Rama aislada `claude/motor-notas-20261201`, creada desde PR176 (HEAD 9760ed0); no modifica main, PR163 ni los HEAD auditados. Sin transmisión de datos clínicos ni servicios contratados: todo es local y determinista, con documentos 100 % sintéticos.

**Supuesto declarado (No verificado):** el informe de Work no numera N176-01..10; se asignan por el orden de su sección 9: 01 identidad, 02 fechas, 03 unidades, 04 correcciones, 05 medicación, 06 clasificación sin encabezados, 07 «no documentado», 08 analitos, 09 idiomas, 10 OCR.

## Resultado sobre el banco independiente de Work (20 escenarios; evaluador de Work sin modificar)

| | Antes (PR176) | Después |
|---|---|---|
| Escenarios con cero errores críticos (evaluador estricto) | 0/20 | **11/20** |
| …tras adjudicación mecánica de «inventados/omisiones» literales (capa nuestra) | — | **17/20** |
| Errores críticos totales | 87 | 20 (6 tras adjudicación) |
| Identidad (documento ajeno/homónimo) | 4 | **0** |
| Fecha | 11 | **0** |
| Dato prohibido | 4 | **0** |
| Fidelidad de valor/unidad | 5 | **0** |
| Pérdida entre versiones (S14) | 1 | **0** |
| Omisiones / inventados | 43 / 19 | 9 / 11 (los 11 son literales de la fuente) |
| Tiempo de motor | ≤ 0,07 s | ≤ 0,10 s |

Escenarios aún con error tras la adjudicación (reales, sin ocultar): **S02** (diagnóstico «resuelta» en una historia con entradas fechadas sin encabezado), **S09** (PDF escaneado: sin OCR, declarado como no leído), **S10** (conflicto «alergia a penicilinas» frente a «tolerar amoxicilina» exige clasificar amoxicilina como penicilina).

**Adjudicación (`bank/tools/adjudicate.py`, nuestra, no sustituye al evaluador):** un «inventado» se descarta solo si la clave/valor aparece literalmente en el documento que cita; una «omisión» solo si, en la **misma categoría**, un hecho extraído contiene todas las palabras de contenido de la clave (y la cifra, si la hay). Identidad, fecha, unidad, estado y datos prohibidos nunca se adjudican. El adaptador (`bank/adapter.ts`) también es nuestro: la puntuación mide motor + adaptador.

## Conjunto reservado (9 escenarios S91–S99, redactados y con SHA-256 registrado antes de tocar el motor)

Antes 0/9 · después **7/9 estricto, 8/9 adjudicado**. Honestidad metodológica: tras ver este resultado se ajustaron dos cosas **del adaptador** (nombres de analitos en portugués y estado «corregido»/conflicto alergia–medicación); desde entonces el conjunto deja de ser ciego y debe renovarse. Fallo restante: `allergy` «AAS» frente a «ácido acetilsalicílico» (clave del adaptador).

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

`engine.defects.test.ts` (31 pruebas, una por defecto con casos sintéticos), corpus propio y panel actualizados (la prueba de otro paciente ahora comprueba la cuarentena). Comprobaciones de la rama en el resumen de CI de la PR.

## Decisiones médicas materiales abiertas (SÍ/NO)

1. ¿Se autoriza una **tabla cerrada de clases de fármacos** (p. ej. amoxicilina ∈ penicilinas), con fuente y revisión, para cruzar alergias? Sin ella S10 no puede detectarse (el motor no infiere clases).
2. ¿Se confirman las equivalencias exactas añadidas: Sintrom = acenocumarol; warfarina/Coumadin/Marevan = varfarina?

## Límites

Chromium/Linux no certifica Windows nativo. Los escenarios son sintéticos y su plausibilidad clínica no está revisada por un médico (No verificado). El motor es extractivo: no resume ni infiere; un hecho no escrito no aparece.
