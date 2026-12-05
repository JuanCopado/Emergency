# HC-LIBRE-CENTRAL-P1-20261205 · Historia clínica desde texto libre (issue #208)

Estado: `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false`. Rama aislada, sin fusión ni despliegue. Base: `qa/zh-clinical-image-20261205` @ `1280b217`.

## Inventario previo (HEAD de la base)
| Pieza | Estado real antes de este incremento |
|---|---|
| PR176/PR180 · motor extractivo `integration/engine.ts` | Presente (vía PR183). Literal, trazable, negaciones, unidades, correcciones, medicación, identidad. **Sin encabezados, el relato, los antecedentes y la exploración quedaban en `unassigned`** (medido). |
| PR139 · «Texto libre» (original/propuesta/final) | Presente (`FreeTextWorkspace`); solo reordena encabezados ya escritos. |
| PR183/PR192 · importación, nota final, transferencia | Presente. Exportación DOCX/PDF por backend (`/api/clinical-note/export`). |
| Historia de 10 secciones, paneles analíticos, informes por modalidad, demografía explícita, discordancias focales | **No existía.** |

## Qué se implementa (extensión, no motor paralelo)
1. `engine.ts`: opción `integrate(state, { narrative: true })` con un clasificador léxico es/pt/en para frases sin encabezado (marcadas `section_inferred`). **Desactivada por defecto**: el panel de integración y su oro conservan su conducta. Excluye discurso referido y dictado sin puntuar.
2. `engine.ts` (global, endurecimiento): «No toma X» / «Tomó X hace…» ya no crean medicación actual; «Pendiente de confirmar alergias» ya no crea una alergia positiva.
3. `history/clinicalHistory.ts`: 10 secciones; demografía solo explícita; paneles (hemograma, bioquímica, renal, electrolitos, hepático, coagulación, gasometría, cardíacos, inflamatorios); anomalía solo frente a intervalo **aportado**; tendencia solo entre valores ordenables de igual unidad, rotulada como calculada; informes ECG/RX/TC/eco/RM reproducidos del texto, sin análisis de imagen; temporalidad (actual/antecedente/no confirmado), certeza (documentado/sospecha/descartado), «No consta» ≠ «Niega» ≠ «Desconocido»; discordancias (peso, edad/sexo, lateralidad, alergias desconocidas y avisos del motor) con pregunta focal solo si es material; versión determinista y hash por sección.
4. `history/historyDocument.ts`: documento profesional editable es/pt/en con procedencia por aportación.
5. `history/contract.ts`: contrato `emergency.hc-libre.plan-input` **0.1.0-draft · PROPOSED_PENDING_WORK_AGREEMENT**, unidireccional historia→plan, sin propuestas. No conectado a ningún componente común hasta acuerdo con Work.
6. `history/ClinicalHistoryWorkspace.tsx`: cuadro central en la pestaña «Texto libre» (encima de los paneles existentes). Varias tandas, originales inmutables y recuperables (retirar/recuperar), fuente por dato, corrección de extracción, documento final editable (no se sobrescribe; aviso si la estructura cambia), revisión ligada a la versión e invalidada nombrando solo las secciones cambiadas, TXT/JSON locales y «Usar como informe» → exportación DOCX/PDF existente. Solo memoria.

## Pruebas (observadas en esta rama)
- `history/clinicalHistory.test.ts`: TEST-HC-01…09 + discurso referido (10). Incluye detector automático de cifras no presentes en la entrada.
- `history/ClinicalHistoryWorkspace.test.tsx`: recorrido completo y no sobrescritura del texto final (2).
- `history/deliverables.test.ts`: los archivos de esta carpeta coinciden con lo que genera el código.
- `clinical/tests/test_hc_libre_export.py`: DOCX (todas las líneas, orden de las 10 secciones, sin duplicados) y PDF (cifras, unidades, secciones) por `export_note_bytes`.
- App: `npm test` 166 archivos / 2222 pruebas en verde; `npm run build` correcto. Clínico: `validate_modules.py` correcto; `unittest` con 3 módulos de gasometría/PDF en error **idénticos en la base sin cambios** (dependencias de raster PDF del contenedor).
- Navegador real (Chromium 158, Vite local): `NAVEGADOR_RESULTADO.json`, sin errores de página; capturas en Drive.

## Comparación con el banco independiente reservado (12 escenarios)
`BANCO_RESERVADO_COMPARACION.txt`. Candidatos idénticos entre modo por defecto y modo narrativo salvo S96 (`fibrilhacao auricular`: `symptom`→`dx`, la categoría esperada). Métrica **propia simplificada** (no el evaluador de Work, ausente en el repositorio): 26/46 → 27/46 aciertos; 0 hechos prohibidos en ambos. Los 19 esperados no recuperados siguen sin resolver y no se ocultan. Pruebas sintéticas: **no permiten afirmar exactitud general**.

## Límites conocidos
- Clasificación léxica: frases ambiguas pueden quedar sin clasificar (se conservan en «Texto no clasificado») o inferidas en sección errónea (marcadas «inferida»).
- Recalcula toda la historia de forma determinista; la invalidación de revisión es por sección.
- La versión depende del identificador de cada aportación: el mismo texto en otra sesión da otra versión (en la captura `hc-48c7f328` frente a `hc-5ca75839` del archivo).
- Dictado: no se añade servicio; se puede pegar texto dictado. Sin almacenamiento persistente.
- No se modifica `AGENTS.md` ni `STATE.md` (fijado por el MCP: `SOURCE_CHANGED`); el contrato persistente queda pendiente de las reglas de sincronización y de Work.

## Archivos
`HC_SINTETICA_FINAL_es.txt`, `HC_SINTETICA_FINAL_pt.txt` (documento final del caso ficticio de 4 aportaciones en orden inverso, con una en portugués), `EXTRACCION_SINTETICA.json` (original, entradas con procedencia, analítica, informes, discordancias, contrato), `CONTRATO_HC_PLAN_0.1.0-draft.md`.
