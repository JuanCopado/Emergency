# Notas clínicas: resolución de incidencias de PR184

Fecha: 02/12/2026. Padre: `7fa223a3aee5f8a06a8b3976b4d578b61af3be6e`.
Rama: `chatgpt/notes-effective-plan-review-20261202`.
Destino: [PR184](https://github.com/JuanCopado/Emergency/pull/184), conservada en borrador.
Estado: **CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false**.

## Evidencia recibida y decisión del propietario

El [informe de Claude](https://drive.google.com/file/d/1ytyX-Xm-GzVRjgUnx39MrMRk5xkSU9sB/view) tiene 9.370 bytes y SHA-256 `c109c92feba5624ff054d062aa50ba8fc346458ce2b8ee97746d891aca295ab1`, cotejados con el archivo descargado. Su [manifiesto](https://drive.google.com/file/d/1GyqOZmT0Lz0OCv5zRkBnUTHj-8Nyf7Af/view) se conserva por separado. La lectura de Claude fue estática sobre el padre, sin reproducción en navegador. Sus P1-P3 se convirtieron en regresiones y cambios de código; no se presenta el informe como auditoría del commit posterior.

**DEC-UI-NOTES-EVOL-PAUTA-20261202: SÍ de Juan, 02/12/2026.** La Evolución revisada se incorpora, junto con el Plan, a la sección existente que el médico elige. No se crea otra sección. Esta autorización de producto no equivale a validar clínicamente el contenido del episodio.

También se recuperaron entregas anteriores de Claude: informes de rutas y capturas reales, mejoras pediátricas, y prueba física sobre `435e15b`. Esas evidencias se mantienen vinculadas a sus versiones. La propuesta textual de diseños de Stitch carece de capturas preservadas que acrediten su implementación. La prueba física anterior no valida el incremento de PR184.

## Resultado práctico

1. **Aplicar la nota completa.** Se reprodujo en `7fa223a` que se detectaban siete secciones pero Evolución quedaba sin destino. Ahora se añaden las siete, se informa qué se aplicó y repetir no duplica el contenido. Pruebas y Evolución conservan procedencia; no se inventa una hora.
2. **Corregir y deshacer con confianza.** El deshacer restaura solamente lo aplicado por ese paso y conserva informes, eventos y correcciones posteriores ajenos. El documento final reconoce los eventos de la propuesta para no añadir otra copia por cambiar de etapa.
3. **Trasladar a la pauta.** Con una pauta estructurada activa, Plan y Evolución quedan pendientes de la transferencia explícita a un destino existente. Se conserva su orden y texto. Los encabezados dependen del idioma de salida de la nota (es/pt/en/zh), no del idioma de la interfaz. Modificar la pauta invalida su revisión anterior.
4. **Leer las alertas del contenido efectivo.** La revisión utiliza la pauta activa y declara si está libre, pendiente, revisada o desactualizada. Detecta las coincidencias ya admitidas de alergia aunque no haya medicación habitual. Reevaluación dentro de esa pauta no oculta sus fármacos. Una prohibición no se prolonga a una instrucción afirmativa posterior ni a otra sección; las listas negadas permanecen negadas. No se añade una base farmacológica ni se convierte el cotejo en conciliación completa.
5. **Exportar sin perder la trazabilidad.** PDF/DOCX completo y profesional pueden presentar una sola copia de Evolución en la pauta, con referencia y procedencia en la cronología. Solo se aplica a un evento propio, sin hora, cuyo bloque completo tiene una correspondencia literal única. Eventos ajenos, con hora, repetidos o ambiguos se conservan. Se rechazan metadatos de traslado parciales o desactualizados. El JSON, el borrador, la identidad y el contexto firmado siguen intactos.
6. **Usar teclado y pantallas estrechas.** Aplicar dirige el foco a Deshacer; deshacer lo devuelve al selector. Los mensajes de estado permanecen montados, la gravedad tiene texto accesible y el contenido bidireccional conserva su dirección. Las etiquetas nuevas de procedencia en PDF/DOCX son comprensibles para el lector.

## Banco sintético de Gemini

Fuente íntegra: `GEMINI_FIDELIDAD_20261202.json`, 28.557 bytes, SHA-256 `d35cd3c923caa9615cda4539c518c952a9dd4f068bbcb59de0b6b1f5600fec38`.
La copia de prueba está en `app/src/clinical-note/integration/__fixtures__/gemini-fidelity-20261202.json`.

| Caso | Resultado verificado y alcance |
|---|---|
| FID01 | Distingue afirmación, negación y falta de documentación. |
| FID02 | Separa antecedente remoto, intervención previa y síntomas actuales en las entradas del banco. |
| FID03 | Distingue medicación domiciliaria, administración del episodio y tratamiento del alta; conserva dosis ausentes como desconocidas. |
| FID04 | Separa impresión, extracción, ECG previo y hora desconocida; no hereda una hora cuando el texto dice que no consta. |
| FID05 | Conserva orden y literalidad de pruebas repetidas. Con pauta activa, Plan y Evolución esperan el traslado explícito aprobado. |
| FID06 | Transcripción y marca de ilegibilidad comprobadas. **OCR, reconstrucción de filas y confirmación de campos bloqueados:** faltan las dos páginas escaneadas originales. |
| FID07 | Conserva las dos fuentes y señala la discrepancia posible; no decide cuál es correcta. |
| FID08 | Conserva literalidad multilingüe y advierte del pasaje francés no admitido. |

Son siete casos textuales resueltos y un caso parcialmente comprobado, no una validación OCR de ocho casos. El adaptador JSON del banco no expone todas las horas por elemento; los casos temporales se verifican en el motor y sus hechos/series, sin atribuir esa cobertura al JSON exportado.

## Verificación y vínculo con el código

- Ejecución conjunta final: **291 PASS, 1 omitida, 1 TODO**; 18 archivos ejecutados y uno omitido. El ejecutor de banco externo necesita `NOTES_BANK_DIR` y `NOTES_BANK_OUT` y no se ejecutó en ese comando. FID06 conserva su TODO explícito. Registro: `resolution-final-frontend-tests.log`.
- Exportación Python: `test_note_course_presentation.py` 5/5; `test_final_text_export_fidelity.py` 3/3; `test_legacy_note_export_regression.py` 5/5. Incluyen documentos realmente generados y leídos, casos negativos de metadatos, preservación de JSON y rechazo de revisión obsoleta. No se suman los grupos anteriores solapados.
- Build definitivo y TypeScript PASS; ESLint sobre los 19 archivos de código cambiados PASS; `git diff --check` PASS.
- Chromium **131.0.6778.0, Linux**, producción Vite y API Python real en loopback: primera aplicación 7/0, repetición 0/7, deshacer, informe ajeno, alergia, revisión por versión, traslado, teclado y ocho descargas PDF/DOCX/JSON leídas. Trece capturas incluyen 1366 y 360 px, tema oscuro, árabe RTL y salida portuguesa con interfaz española; sin desbordamiento horizontal ni errores JavaScript observados.
- Ese recorrido está en `EVOLUTION_NATIVE_FINAL`, con SHA-256 del diff de los archivos ya versionados de `app/src` y `clinical/scripts` frente al padre `409d3c04016a72b1241f9d61a82c0891b122bc0f617c3f13183de47ee4ccbbc2`. El último ajuste posterior solo acota una prohibición antes de una cláusula afirmativa. Su build definitivo y comprobación específica en navegador están en `EVOLUTION_NATIVE_SEMICOLON_FINAL`: diff de esos archivos `c385a41e7986313fbadabd2abf794c873ee4bff7ac801abc039ea77639ffcf3b`; chunk `ClinicalNote-D2sOm9Fn.js`, SHA-256 `73784ee82b3dbf8edf31746f5e66113a9521f5bfa98ffd02110e61b64a3347f7`. Estos hashes se obtuvieron antes de añadir las nuevas pruebas y el fixture al índice; el manifiesto final también incluye esos archivos. Las ocho descargas no se atribuyen al build posterior.
- Revisión independiente interna de solo lectura: cerró los casos reproducidos de negación, tiempo y presentación. Último ajuste, cuatro comprobaciones afirmativas/negativas PASS. No es el dictamen externo de Antigravity.
- Los fallos iniciales, los cortes intermedios y la evidencia de sus correcciones se conservan. La CI se debe consultar para el SHA publicado en PR184; el verde del padre no demuestra el resultado del hijo.

### Incidencia de integridad MCP al publicar

En `61ef46b`, añadir una entrada de continuidad a `STATE.md` produjo `SOURCE_CHANGED` en el [workflow MCP](https://github.com/JuanCopado/Emergency/actions/runs/46922352129). La comparación de blobs mostró 26/26 huellas válidas en el padre y 25/26 en ese candidato; el merge de CI tenía los mismos archivos. Localmente, el padre pasó 22/22 pruebas y el candidato reprodujo 21 PASS más ese error. Windows fue cancelado durante la instalación y no verificó stdio.

Se retira exclusivamente la nueva entrada de `STATE.md`, preservando su versión fijada; IMPLEMENTACIÓN, CHANGELOG y este resultado mantienen la continuidad. No se modifican el manifiesto de fuentes, sus pins ni el protocolo. Los archivos de aplicación y exportación permanecen idénticos a `61ef46b`, de modo que sus pruebas y capturas mantienen ese alcance. El recibo del commit corrector identifica las comprobaciones MCP ejecutadas y su CI; no se atribuye al nuevo SHA un workflow omitido por filtros de rutas. El fallo previo y su diagnóstico se incluyen en el paquete.

## Continuidad de Work y entrega entre agentes

Todo intercambio se realiza en la [carpeta común oficial](https://drive.google.com/drive/folders/16bzYgGHQ3n7qSXUZlScXwdsOIvdIyMWb). El paquete de este incremento y `WORK_COORDINACION_AGENTES_20261202_v4.md` identifican candidato, modelo realmente usado, tarea, resultado, límites y manifiesto. Tamaño y SHA-256 se cotejan tras descargar. Se conservan versiones, originales y fallos; el enlace del recibo se añade a PR184. Depósito no implica recepción; recepción no implica ejecución. Se actualiza el registro de coordinación existente y no se abre otra matriz.

La prioridad siguiente es el recorrido del médico: importar/pegar, estructurar, revisar la procedencia, corregir, aplicar, trasladar y exportar sin omisiones ni pasos innecesarios. En las capturas actuales el bloque terapéutico sigue siendo largo y muestra códigos técnicos y textos ingleses dentro de la interfaz española. Work y Claude deben dar nombres humanos, facilitar el detalle progresivo y corregir las cabeceras a 360 px, preservando todos los avisos y bloqueos; no se declara acabado visual completo.

Pendientes concretos: prueba del nuevo SHA en JUAN-C/ARM64 con Word y PDF; recuperación y OCR de las dos páginas originales de FID06; auditoría externa de Antigravity; revisión humana de traducciones. Google AI Studio debe trabajar sobre evidencia actual del producto, y NotebookLM sobre fuentes identificadas. No se da por recibida ni ejecutada una tarea sin acuse y evidencia.

Este incremento no modifica dosis, fórmulas ni contenido clínico canónico. No constituye liberación clínica.
