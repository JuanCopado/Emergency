# MED-C22 · Plan clínico integral transversal · cobertura incremental · 2026-12-09

Rama aislada `claude/c22-plan-integral-20261209` (base PR228 `28cf57b1` + contrato `fc081d43`).
`CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false`. Sin cambios de dosis.

## Qué cambia
1. Seguridad (P1): exclusión por opción CONTRAINDICADO/NO INDICADO separada de pendientes; la UI separa
   «Aplicable al caso», «Pautas de referencia» y «Excluido para este caso»; el texto documental nunca traslada
   la pauta de lo no aplicable. Avisos comunes listados una vez. Falta de texto libre ya no bloquea el algoritmo.
2. Documento común (P2/P3): `planDocument.ts` (contrato reutilizable) + `PlanDocumentView.tsx`, visible al abrir
   cada uno de los 18 planes, sin formulario; impresión/PDF A4 con el mismo contenido; BORRADOR NO VALIDADO.
   El plan individual sigue exportándose solo por la ruta revisada (PDF/DOCX con controles).
3. Idioma (P4): fuente canónica inglesa de farmacología aguda y documento de referencia fuera de español →
   «TRADUCCIÓN CLÍNICA PENDIENTE» con original voluntario.

## Regresiones obligatorias (ficticias)
- TEP en shock + hemorragia mayor activa + anticoagulación reciente + alteplasa: CONTRAINDICADO, sin dosis en
  UI aplicable ni en documento, plan no cerrable. Controles: elegible (100 mg TOTALES a 80 kg), hemorragia sin
  aclarar → REFERENCIA, solo anticoagulación reciente → REFERENCIA, cambio de caso.
- Bradicardia sintomática con bloqueo de alto grado/QRS ancho/trasplante: atropina NO INDICADO con motivo,
  pauta plegada, no trasladada, plan no bloqueado. Controles: sin bloqueo → aplicable; bloqueo sin aclarar →
  sin línea y pendiente; marco sin elegir → no se fabrica pauta.

## Matriz · 18 planes (documento de referencia generado desde los motores con caso vacío)
Columnas: ramas recorridas · pasos de algoritmo · pautas de referencia distintas · vigilancia/destino · fuentes.

| ID | Familia | Estado | Ramas | Algoritmo | Pautas | Vig./Destino | Fuentes | Opciones no generables sin datos | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| asma-adulto | frequent | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 2 | 4 | 3 | 0/2 | 2 | — | Vigilancia integrada en seguimiento (sin sección propia). |
| epoc-agudizado | frequent | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 2 | 4 | 2 | 0/2 | 5 | — | Vigilancia integrada en seguimiento (sin sección propia). |
| nac-no-grave | frequent | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 2 | 3 | 2 | 0/2 | 2 | — | Vigilancia integrada en seguimiento (sin sección propia). |
| cistitis-no-complicada | frequent | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 2 | 4 | 0 | 0/2 | 3 | Fosfomicina3 g · única dosis; Nitrofurantoína MR100 mg · EAU5 días | Ninguna pauta sin datos (función renal/embarazo). Vigilancia integrada en seguimiento (sin sección propia). |
| pielonefritis-estable | frequent | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 1 | 3 | 1 | 0/2 | 1 | — | Vigilancia integrada en seguimiento (sin sección propia). |
| colico-renal | frequent | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 1 | 3 | 1 | 0/2 | 2 | — | Vigilancia integrada en seguimiento (sin sección propia). |
| lumbalgia-aguda | frequent | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 1 | 3 | 1 | 0/2 | 2 | — | Vigilancia integrada en seguimiento (sin sección propia). |
| migrana-aguda | frequent | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 5 | 3 | 3 | 0/2 | 5 | Sumatriptán + ibuprofeno; Sumatriptán + paracetamol | Vigilancia integrada en seguimiento (sin sección propia). |
| urticaria-aguda | frequent | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 1 | 3 | 1 | 0/2 | 2 | — | Vigilancia integrada en seguimiento (sin sección propia). |
| anafilaxia-adulto | frequent | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 1 | 3 | 1 | 0/2 | 2 | — | Vigilancia integrada en seguimiento (sin sección propia). |
| hipoglucemia-adulto | frequent | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 4 | 4 | 3 | 0/2 | 1 | Glucosa IV10%; Glucosa IV20% | Vigilancia integrada en seguimiento (sin sección propia). |
| gastroenteritis-adulto | frequent | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 2 | 4 | 1 | 0/2 | 2 | SRO + loperamida si apto | Vigilancia integrada en seguimiento (sin sección propia). |
| sepsis-shock | acute | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 8 | 4 | 2 | 3/1 | 2 | — | Antimicrobianos por foco no generados sin datos (función renal/peso); selector de foco sin id esperado: no auditado por opción. |
| edema-agudo-pulmon | acute | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 3 | 4 | 2 | 2/1 | 4 | — | Nitrato/diurético dependen de PAS y dosis previa; no auditado por opción. |
| embolia-pulmonar | four | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 16 | 5 | 7 | 2/1 | 8 | Bajo riesgo · Fondaparinux; Categoría C · Fondaparinux; Categoría D · Fondaparinux | — |
| neumonia-grave | four | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 2 | 6 | 2 | 4/1 | 4 | — | Antibióticos no generados sin datos del caso; no auditado por opción. |
| bradicardia | four | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 8 | 3 | 3 | 1/2 | 2 | ERC · con compromiso · puente; AHA · con compromiso · puente | — |
| ictus-isquemico | four | PLAN COMPLETO (estructura) · CLINICALLY_PENDING | 7 | 9 | 2 | 3/1 | 3 | IVT estándar · tenecteplase; IVT estándar · alteplase; Control de PA previo a IVT · tenecteplase; Control de PA previo a IVT · alteplase | — |

## Resto del catálogo
- 131 secciones canónicas (`grep -oE '^## [a-z0-9-]+' clinical/modules/*.md`): 18 con plan interactivo
  (arriba); el resto **SOLO GUÍA** a efectos de este contrato, sin auditoría individual en este incremento.
- Contrato reutilizable para nuevos cuadros/procedimientos: aportar un productor `PlanSnapshot` y la lista de
  selectores de rama (`Variant`, con `expect` por opción); `referenceDocument`/`individualDocument` y la vista
  impresa no requieren cambios.
- **PENDIENTE (no inventariado aquí):** cuadros del catálogo sin sección canónica; procedimientos.

## Límites declarados
- No es cierre global: tres familias/18 planes con documento; alternativas dependientes de datos se declaran.
- PDF sintético generado por impresión del navegador (Chromium) del mismo DOM; DOCX no cambia (ruta individual).
- Pruebas físicas Windows: no ejecutadas.

## Seguimiento C30 (09/12)
- Farmacología aguda: el informe del backend (encabezados en español, contenido clínico en el original inglés) se etiqueta «TRADUCCIÓN CLÍNICA PENDIENTE · no es una traducción» junto a avisos, en el contenido de exportación y en la hoja impresa. `export_request` solo lee `format`, `calculation`, `expected_result` y `confirmed`: no se envía idioma (sería ignorado en silencio). Traducción verificada del informe: pendiente.
- Documento de referencia: fuera del español el botón dice «Imprimir el original en español, sin traducir», y la impresión lleva aviso de traducción en el cuerpo y en el encabezado repetido.
- PDF A4: encabezado `thead` repetido en las 4 páginas («BORRADOR NO VALIDADO · DOCUMENTO DE REFERENCIA · no ejecutable»); la página 1 ya no termina en encabezado huérfano; paridad 96/96 líneas.
- `clinical` unittest: 2449 pruebas, 22 errores, todos `ValueError: Configure el modelo OCR local verificado` (dependencia de entorno de las pruebas OCR de `blood_gas`, no del cambio). Log: `CLAUDE_C22_plan_integral_20261209_v2_clinical_unittest.log` en Drive.

## Seguimiento C31 (09/12)
- El aviso de idioma pasa al backend (`REPORT_LANGUAGE_NOTICE` en «Estado y límites de validación»): vista previa, impresión, JSON, PDF y DOCX llevan el mismo texto. La UI ya no añade una etiqueta que los archivos no tenían. La exportación sigue sin enviar idioma (claves: format, calculation, expected_result, confirmed). Etiquetar no equivale a traducir.
- Recorrido de amiodarona (`amiodarone-arrest-third`, caso ficticio) en ES/PT/EN con backend real y descargas reales: aviso presente en JSON/PDF/DOCX en los tres idiomas; secciones idénticas entre idiomas; impresión = vista previa; dosis de 300 mg sin cambios.
- OCR: se prepara el modelo fijado (tessdata_fast 4.1.0, SHA-256 7d4322bd…) con `scripts/prepare_blood_gas_model.py`, el mismo paso que la CI; la guarda no se toca. blood_gas focal 81/81 OK; suite clínica 2456 OK (16 omitidas).

## Seguimiento C32 / v4 (09/12)
- Corregido: el texto de la fuente (`monitoring_and_warnings`, idéntico a `source.body`) aparecía dos veces en PDF/DOCX. Ahora se imprime una vez («Vigilancia y advertencias · texto de la fuente (original en inglés)»).
- El informe humano queda separado del registro técnico. Contiene: estado del documento, caso confirmado, resultado u orientación clínica, siguientes pasos, límites, lo no especificado en la fuente, vigilancia y fuentes sin duplicar. No contiene claves internas, `null`/`None` ni volcado de campos.
- Anexo «Registro técnico de auditoría»: id de pauta, revisión de la fuente, huella SHA-256 del registro íntegro y preámbulo. La revisión del contrato se cita por ruta y SHA-256; su texto íntegro está en la exportación JSON, que conserva todo el registro.
- Apoyo a decisión (estatus refractario) en lenguaje clínico; «Tratamiento anestésico autorizado por este flujo: No» visible. No se calcula dosis.
- Encabezado «BORRADOR NO VALIDADO · Farmacología aguda · CLINICALLY_PENDING · no es una orden médica» en cada página. PDF y DOCX lo toman del backend; la impresión del navegador lo repite en `thead`.
- Paginación A4:
  - amiodarona: 3 páginas;
  - estatus refractario: 9 → 4 páginas. La prosa se divide por viñetas con el mismo texto, de modo que ya no hay página a medio llenar.
- Sin cambios en dosis, unidades, contraindicaciones ni resultados (`snapshot.result` = `result`; 300 mg sin cambios).
- Comprobado:
  - suite clínica: 2464 OK (16 omitidas);
  - pruebas focales: aguda 109 OK, exportación 55 OK;
  - app: vitest 3138 OK y build OK. Se hizo antes del último cambio de impresión; tras ese cambio, las pruebas focales de TEP, bradicardia, documento, aguda e impresión dan 99 OK, con tsc y build OK.
  - E2E con backend real en ES/PT/EN: vista previa = impresión = JSON = PDF = DOCX, con el encabezado en las 3 páginas de la impresión A4.
- Pendiente: CI sobre el SHA exacto (no hay disparador autorizado), pruebas físicas en Windows y traducción clínica verificada.

## Seguimiento C33 / v5 (09/12)
- El informe humano ya imprime siempre el alcance de la salida. Los valores proceden del propio resultado; no hay cálculos ni guardas nuevos.
  - «Tratamiento calculado por este flujo: Sí/No».
  - «Alcance de esta salida» con sus capacidades: dosis y tiempo, volumen a retirar, velocidad de bomba, escalada especializada y pauta anestésica.
  - Afecta a fenitoína y a estatus refractario, que antes no lo mostraban.
- Prueba `FullCoverageC33` sobre las 61 fixtures del banco V1.44, que cubren los 6 grupos:
  - cada campo clínico no vacío del resultado aparece con su etiqueta: límites, capacidades, tratamiento calculado y claves de decisión;
  - no aparece null/None/True/False;
  - el PDF y el DOCX reproducen el texto completo y en orden del informe. Del PDF solo se retiran el encabezado y el número de página; no se compara por prefijos.
- E2E con el navegador:
  - la vista previa, el JSON, el PDF del backend y el DOCX coinciden en texto completo;
  - el PDF impreso por el navegador, leído con Poppler, coincide en texto completo (0 caracteres PUA) y lleva el encabezado en cada página;
  - los 884 caracteres PUA que devuelve pypdf vienen del mapeo de fuentes de Chromium y se registran solo como dato informativo.
- Pendiente: CI sobre el SHA exacto, pruebas físicas en Windows y traducción verificada (#209 P1).

## Seguimiento CI PR229 / v6 (09/12)
- PR borrador JuanCopado/Emergency#229. La CI sobre `e9ef69be` falló en dos puntos:
  - ruff C901 nuevo en `_human_report`;
  - el verificador de contratos agudos en Chromium no encontraba enteros los párrafos que cruzan de página, porque la cabecera de borrador se extrae en cada salto.
- Correcciones en `8886fda5`, sin cambios clínicos:
  - `_human_report` se divide en funciones auxiliares; las secciones salen idénticas en las 61 fixtures, salvo los hashes de revisión;
  - el verificador retira por página la cabecera y el número de página antes de buscar cada párrafo, y exige la cabecera en todas las páginas;
  - la hoja de impresión aguda ya no tiene relleno inferior, que añadía una página A4 vacía en 2 de 21 casos.
- La CI sobre `8886fda5` pasó 13/13, incluidos `qa`, `ui` y `local-quality-lint`. La evidencia se depositó en Drive como `CLAUDE_C22_plan_integral_20261209_v6`.
- Pendiente: pruebas físicas en Windows y traducción verificada (#209 P1).
