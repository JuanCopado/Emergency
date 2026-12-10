# C46 · auditoría independiente de PR232 y regresiones F2/F3/F4

**10/12/2026 · CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.**

Resultado: cinco defectos técnicos confirmados y corregidos sobre el candidato de Claude, sin reimplementar F2/F3/F4. Ocho tests fallaban en la base exacta y pasan con la corrección. Verificación dirigida final: **140 PASS**; typecheck y `git diff --check` PASS. No se acredita una suite completa ni validación clínica.

## Identidad, alcance y autorizaciones

| Elemento | SHA verificado |
|---|---|
| [PR232](https://github.com/JuanCopado/Emergency/pull/232), base de esta auditoría | `8d2a23a54e36ff34c5157fe779c6c36d6d1aa9d3` |
| Base de PR232, utilizada para distinguir el delta de Claude | `f5578c730ce76814768fd1315066bd98f5767ec9` |
| [PR233](https://github.com/JuanCopado/Emergency/pull/233), reconciliación ITU/W1, no incorporada | `517c22a65391dbd2d8b063cc17d635edcd477d70` |
| main, observado antes y al terminar, sin modificación | `4f37263f581c41874fd3253147e6679b0b0685d8` |
| Correcciones y pruebas, rama `codex/c46-pr232-audit` | `4dd110566aacadb9baf1c27d7ccf87ff4d61eefa` |

PR232 y PR233 estaban abiertas, en borrador y sin fusionar. Se consultaron sus metadatos y comentarios; los HEAD remotos seguían coincidiendo al cerrar la verificación. Se leyeron AGENTS.md, STATE.md, CODEX.md y las instrucciones clínicas. Se contrastó la delimitación W1/ITU del [recibo de PR231](https://github.com/JuanCopado/Emergency/pull/231#issuecomment-7588907590); sus cambios permanecen fuera de esta corrección.

La descripción publicada de PR232 declara decisiones del propietario de 10/12/2026: F2 SÍ, F3 SÍ, F4 SÍ. Se preservan la resolución estructurada de referencias, la selección contextual de constantes y el completado explícito de edad/sexo vacíos con procedencia. No se importaron los bloqueos generales de candidatos C44 anteriores. **Límite documental:** el archivo `CLAUDE_F2_F3_F4_DECISIONES_APROBADAS_20261210.md` citado por PR232 no se recuperó; la declaración de PR232 no se presenta como un recibo original independientemente autenticado. Esta auditoría no amplía esas decisiones ni vuelve a someterlas a voto.

## Defectos reproducidos y correcciones mínimas

| ID / prioridad técnica | Antes, en `8d2a23a` | Después | Impacto clínico y revisión |
|---|---|---|---|
| C46-01 · F2 · P1 | Una pauta revisada con `frequent/paracetamol` seguía exportando tras recargar un catálogo con otra fuente para el mismo ID. La revisión vinculaba IDs, pero no el snapshot citado. | El digest incorpora referencias resueltas exclusivamente por el servidor, con estado, versión y hashes. El cambio invalida la revisión; JSON/PDF/DOCX se bloquean. Regenerar y revisar el nuevo snapshot permite exportar. | Evita atribuir al documento una fuente distinta de la revisada. Requiere nueva revisión médica de esa versión, sin autorización nueva de recomendaciones. |
| C46-02 · F3 · P1 | `PA 130/80 mmHg (2026-01-01). PA 110/70 mmHg (2026-12-10).` sin fecha explícita del episodio seleccionaba enero. También se aceptaban cifras iguales de fechas diferentes. | Si un campo contiene varias fechas y no hay fecha explícita de episodio, se retiene, aparece como conflicto y se limpia su copia del contexto local. Con fecha explícita diciembre se selecciona exclusivamente 110/70. Se prueba también peso repetido de fechas distintas. | Evita reutilizar una observación antigua por la primera fecha del documento. El profesional debe aclarar la temporalidad; no se infiere la fecha clínica desde el reloj del equipo. |
| C46-03 · F4 · P1 | Corregir un fragmento de «Varón de 52 años» a «Mujer de 60 años» todavía ofrecía completar 52/male desde los metadatos originales. Una segunda fuente sin editar ocultaba el conflicto con la corrección. | Los fragmentos editados no aportan completado automático desde su demografía original. Su texto efectivo participa en el censo de contradicciones. | Impide completar datos descartados por una corrección. Para ese fragmento se requiere entrada/revisión manual; se conserva la fuente original. |
| C46-04 · F4 · P2 | Tras modificar el caso, el borrador mantenía la cita del completado previo porque el valor escalar ocupado no cambiaba. | Los cambios del texto original o de las fuentes de integración revocan la procedencia almacenada. No se sobrescriben edad ni sexo ocupados. Los mecanismos existentes invalidan las revisiones del caso. | Evita atribuir el dato retenido a evidencia que ya no corresponde. El profesional revisa los campos ocupados; no hay actualización ni validación automática. |
| C46-05 · F4 · P2 | El servidor aceptaba edad 45/sexo unknown junto con procedencia que afirmaba 60/female. | `DEMOGRAPHICS_PROVENANCE_MISMATCH` de severidad STOP comprueba correspondencia con edad en años y sexo del encuentro; también rechaza atribuir una cita en años a una edad en meses. | Evita exportar una atribución demográfica internamente contradictoria. No certifica la verdad de una cita externa ni la identidad de quien revisa. |

Delta de producción: cinco archivos, **31 líneas añadidas y cuatro sustituidas/eliminadas**. Se reutilizan los motores, el contrato y los recibos existentes. Los restantes archivos añadidos son tests, arnés de auditoría, registros e informe.

## Matriz de pruebas antes/después

PASS significa la expectativa técnica concreta de la fila, no autorización clínica. Las nuevas expectativas fallidas se ejecutaron sin cambiar código de producción en un segundo checkout del SHA base.

| Área / caso | Antes | Después | Evidencia verificable |
|---|---|---|---|
| F2 · título/URL/hash suministrados por cliente; catálogo inválido | PASS: contrato rechaza | PASS | `test_canonical_references.py` |
| F2 · IDs desconocidos | PASS: `not_verifiable`, sin título/URL inventados | PASS | Mismo test; no se cambia esta decisión |
| F2 · NHS legítimo por canal estructurado, incluso con pauta revisada | PASS | PASS, JSON/PDF/DOCX | `test_canonical_references.py`, `test_c46_integrity_regressions.py` |
| F2 · NHS copiado al texto clínico y falsos DNI/MRN/passport/NHS number | PASS: detector bloquea | PASS: sigue bloqueando | `test_canonical_references.py`, `test_privacy_document_guardrails.py` |
| F2 · snapshot canónico modificado después de revisión | FAIL: permitía salida | PASS: invalida y exige regeneración/revisión | Nuevo test de recarga del catálogo, tres formatos |
| F2 · distinto orden de propiedades JSON | PASS | PASS | Nuevo test `test_client_object_order_does_not_change_source_binding` |
| F3 · PA/peso actuales con SpO₂ basal en la misma línea | PASS | PASS, literal y procedencia conservados | `episodePlanFacts.f3.test.ts` |
| F3 · dos PA antiguas/actuales; cifras iguales en distinta fecha; peso repetido en distinta fecha | FAIL en los tres contraejemplos | PASS: retenidos sin fecha explícita | `episodePlanFacts.c46.test.ts` |
| F3 · episodio fechado explícitamente | PASS | PASS: solo su observación | Mismo test |
| F3 · peso dudoso, contradictorio o sin unidad | PASS: no se infiere | PASS | Nuevo test y `episodePlanFacts.reconciliation.test.ts` |
| F3 · correcciones, recibos ajenos/obsoletos, contexto local y revisión por acción | PASS | PASS | `episodePlanFacts.reconciliation.test.ts`, `clinical-note-therapy.test.tsx` |
| F4 · edad/sexo únicos; ausentes; contradictorios; destinos ocupados | PASS | PASS, sin inferir ni sobrescribir | `demographicFill.test.ts`, `f4-demographics-fill.test.tsx` |
| F4 · literal y procedencia visibles en UI/JSON/PDF/DOCX | PASS | PASS | `f4-demographics-fill.test.tsx`, `test_clinical_note_demographics_provenance.py` |
| F4 · fragmento editado y otra fuente coincidente con el original | FAIL en ambos contraejemplos | PASS: no reaplica original; muestra conflictos | `demographicFill.c46.test.ts` |
| F4 · modificación posterior del caso con destinos ocupados | FAIL: cita persistía | PASS: cita revocada; campos conservados | `c46-demographics-provenance.test.tsx`, proveedor real del borrador |
| F4 · procedencia incompatible con el encuentro | FAIL | PASS: STOP del servidor | `test_c46_integrity_regressions.py` |
| Revisión/exportación · recibos ausentes, falsos, de otra versión, cambios posteriores | PASS en batería del candidato | PASS | `clinical-note-therapy.test.tsx`, `test_therapeutic_plan_workflow.py` |

Resultados registrados:

- Frontend, mismos nueve archivos: **76 PASS / 6 FAIL antes → 82 PASS después**.
- Backend nuevo: **2 PASS / 2 FAIL antes → 4 PASS después**.
- Backend existente después: **54 PASS**: referencias 6, procedencia demográfica 6, workflow 23, privacidad 12, procedencia general 7. Referencias y procedencia demográfica también se repitieron en la base: 12 PASS.
- Typecheck: `tsc -b app --noEmit`, exit 0. Comprobación del diff: exit 0.
- Suite completa: **no completada**. Ambos intentos fueron interrumpidos; sus logs se conservan sin declararlos PASS. El fallo observado de dermatología `DERM_SCAN_LINK_FORBIDDEN` se reprodujo independientemente en la base (14 PASS / 1 FAIL), fuera de F2/F3/F4. No se modifica para obtener verde artificial.

## Auditoría de integridad, cálculos y riesgo residual

Se revisó el delta final respecto a PR232. `clinical/qa/clinical-note-privacy-policy.json`, incluido `labelled_identifier`, permanece idéntico. No cambian expresiones regulares de privacidad, catálogos de evidencia, dosis, fórmulas, recomendaciones ni ORQUESTACION.json. El cliente sigue enviando únicamente `{catalog,id}`; el servidor resuelve el contenido después del escaneo. La revisión vincula ahora ese contenido canónico al documento. El catálogo conserva su caché por proceso: la prueba modela una recarga/reinicio o sustitución del snapshot, no promete vigilancia automática de archivos en caliente.

Los nuevos conflictos temporales se aplican después de la conciliación, por lo que un recibo o un valor local no los restaura: `contextForPlan` elimina sus valores y `episodeActionBlocks` bloquea el cierre del plan. Las revisiones siguen ligadas a versión/fingerprint; las ediciones invalidan el estado previo. La corrección de procedencia usa `validate_for_analysis`, compartido con el workflow, además del gate de salida. No se añade ninguna vía de cálculo o de aceptación automática.

Se conserva el comportamiento ya presente y declarado aprobado en PR232: un dato actual, único y explícito puede estar disponible en su circuito existente; completar demografía requiere aplicar la propuesta y las salidas terapéuticas requieren revisión. **No se afirma que el candidato bloquee universalmente toda cifra extraída antes de cualquier cálculo**: esa sería una modificación distinta de las decisiones preservadas. Esta entrega no activa cálculos ni cambia sus autorizaciones.

Límites: una fecha única sin anclaje del episodio no permite demostrar actualidad clínica; no se compara con el calendario real. Una cita aportada por el cliente puede comprobarse contra el valor del encuentro, pero no autenticarse como documento externo con el contrato actual. Las pruebas son sintéticas y técnicas; no equivalen a validación médica ni a una auditoría clínica exhaustiva de todo el repositorio.

## Entrega y decisiones pendientes

Implementado: cierre de C46-01 a C46-05, regresiones y evidencia antes/después. No se deja una reimplementación propuesta pendiente ni se introducen recomendaciones clínicas nuevas. Las revisiones individuales exigidas por el flujo continúan a cargo del profesional; la autorización de publicación clínica permanece pendiente y fuera de esta tarea.

Informe y evidencias en esta rama aislada. [Instrucciones de reproducción](evidence/c46/README.md) y [manifest de integridad](evidence/c46/manifest.json). Los hashes del manifest distinguen bytes del log local y contenido del blob Git para permitir comprobación en otros sistemas. El commit posterior al de corrección solo incorpora documentación/metadatos de auditoría. No se modifica main, no se fusiona PR232/PR233, no se despliega ni se habilita runtime.
