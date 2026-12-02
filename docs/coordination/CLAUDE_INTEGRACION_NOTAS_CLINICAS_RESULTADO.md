# Integración inteligente de notas clínicas · resultado · 1/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · `runtime_allowed=false`. Rama aislada `claude/notas-clinicas-inteligentes-20261201`. No se ha tocado `main`, la rama candidata PR163 ni el instalador auditado. Sin contenido clínico canónico nuevo: es una herramienta de ordenación de texto con revisión del médico.

## 1. Qué se ha implementado

Un único motor local en la pantalla existente de notas (pestaña «Texto libre»), sin pantallas ni motores duplicados.

| Capacidad pedida | Estado |
|---|---|
| Área amplia de texto y carga múltiple | Hecho. El cuadro grande existente es el «texto pegado»; se añade carga múltiple de ficheros y un cuadro para transcripciones o historias previas |
| PDF e informes | Hecho para PDF con capa de texto (pdf.js existente, en el navegador), .txt, .csv, .json, .xml |
| Escaneados / imágenes / OCR | **No hecho (límite real).** No hay OCR local en el repositorio; se declaran como «no leídos», sin enviarlos a ningún servicio (apartado 4) |
| Analíticas, gasometrías, constantes | Hecho: valores con nombre, cifra y unidad copiados tal cual; verificación de unidad, plausibilidad y ambigüedad sin modificar nada |
| ECG, radiología, ecografía/POCUS | Hecho como apartados propios (texto del informe) |
| Dictado | Transcripciones como documento. No hay captura de voz en esta pantalla; el dictado del sistema operativo funciona sobre los cuadros de texto |
| 22 apartados pedidos + separación histórico/episodio | Hecho (23 con «sin clasificar»); antecedentes históricos, episodio actual e informes previos van separados |
| «Extraer y estructurar», apartados editables, consulta del original, incorporación progresiva | Hecho |
| Duplicidades, contradicciones, negaciones, fechas, unidades, información antigua | Hecho (21 tipos de aviso) |
| Conciliación farmacológica | Hecho: habitual / suspendido / prescrito / administrado / sin precisar, con discrepancias de dosis |
| Otro paciente | Hecho: sexo, edad e identificadores (comparados sin mostrarlos); bloquea aplicar y exportar hasta confirmar |
| Correcciones del médico | Hecho: por contenido, sobreviven a nuevos documentos y se listan (no se pierden) si su fragmento desaparece |
| Informes urgencias / evolución / alta / traslado | Hecho como texto |
| Exportación | Copia de texto y JSON con trazabilidad aquí; **PDF y DOCX por el circuito existente** («Usar como informe profesional» lo escribe en Alta, que ya exporta ambos); no hay un segundo exportador |
| Aplicar a la nota | Hecho: añade a los campos sin sobrescribir ni duplicar |

Contrato: el texto de cada elemento es un fragmento exacto de un documento (`raw === doc.text.slice(start, end)`); nada se resume, traduce, completa ni infiere. Lo que no consta es «no documentado», nunca normal. Las líneas con etiqueta de identificador directo (incluido ahora `NHC`) no entran en la nota.

## 2. Reutilizado

`textStructuring` (encabezados y `appendToField`), `readPdf` de pdf.js, `hasLocalIdentifierLabel`, el borrador en memoria del episodio, `discharge.report` y su exportación PDF/DOCX, los cuatro idiomas y la prueba de paridad de textos. Cambios en lo existente: `fold` exportada, `NHC` añadido a la lista de etiquetas de identificador, un campo `integration` en el borrador y el montaje del panel en `ClinicalNote.tsx`.

## 3. Arquitectura y privacidad

Todo en el navegador, sin red ni almacenamiento (el estado vive solo en el episodio abierto). La prueba en navegador real no registró ninguna petición a otro origen. Sin dependencias nuevas.

**¿Hace falta un LLM?** No para lo implementado (estructura explícita, cifras, unidades, negaciones simples, estado de medicación por indicios). Sí aportaría valor en: texto sin encabezados ni puntuación (dictado crudo), abreviaturas no listadas, relaciones temporales, y estado de medicación dentro de narrativa. Evaluación (no verificada con pruebas propias salvo donde se indica):

| Opción | Privacidad | Precisión esperada | Latencia/coste | Riesgo clave |
|---|---|---|---|---|
| Modelo local en navegador o servicio local | Máxima | Media; depende del modelo | Descarga de cientos de MB, CPU/GPU del puesto | Alucinación; calidad en español/portugués sin medir |
| Híbrido local + servicio externo con autorización expresa por documento | Depende de la autorización | Alta | Coste por uso | Salida de datos; incompatible con el estado actual del proyecto |
| Servicio externo | Peor | Alta | Coste | No permitido sin autorización |

Contrato preparado y probado (`verifyProposals`): cualquier motor semántico solo puede **proponer** fragmentos; se aceptan solo los que existan literalmente en el documento, de modo que la garantía extractiva y la trazabilidad se mantienen. **No hay ningún modelo implementado ni validado**; se deja como candidato.

OCR local (p. ej. WASM + datos de idioma de varios MB) se ha evaluado y no se incorpora: añade dependencia y descargas, y su fiabilidad en cifras y unidades sin validación clínica es el riesgo mayor.

## 4. Validación

Corpus **sintético** (14 casos, 21 documentos, 5.164 caracteres; ningún dato real) con anotación manual de referencia escrita por mí.

| Métrica | Resultado |
|---|---|
| Fidelidad: elementos que no están en el original | 0 de 116 |
| Cifras con nombre, valor y unidad exactos | 49 de 49 (58 cifras extraídas; 0 no presentes en el texto) |
| Omisiones | 0 de 97 elementos de referencia |
| Clasificación correcta | 97 de 97 |
| Alucinaciones (elementos o cifras inventados) | 0 |
| Trazabilidad (elemento resuelto a su fragmento exacto) | 116 de 116 |
| Avisos esperados / avisos prohibidos presentes | 12 de 12 / 0 de 26 |
| Correcciones manuales conservadas al añadir documentos | Probado (edición, borrado, cambio de apartado, elemento propio, desplazamiento del texto y huérfanas) |
| Casos reservados (3, escritos después de ajustar el motor) | 29 de 29 y 17 de 17 cifras |

**Lectura honesta de estos números.** El 100 % final procede de un corpus y una referencia míos y de un motor ajustado hasta pasarlo: **no estima el rendimiento sobre historias reales**. Resultados de primera pasada, antes de corregir:

- Caso de desarrollo A: 18 de 21 apartados correctos y 4 de 13 cifras (las líneas sin encabezado tras una sección se absorbían en ella).
- Casos reservados M, N y O: 26 de 29 apartados (89,7 %) y 16 de 17 cifras. Fallos reales: encabezados no estándar (`EA`, `Tto habitual`, `Dx`) que dejaban un fármaco bajo «Alergias»; «no conocidas» leído como alergia; «Troponina T hs» sin extraer.
- Defectos hallados por las pruebas unitarias: una línea «metformina…, enalapril suspendido…» marcaba metformina como suspendida; negaciones solapadas; `NHC` no se excluía como identificador.
- Defectos hallados en la demostración en navegador real: unidad `uL` en ASCII no reconocida, informe antiguo tratado como del episodio, fármaco sin tilde, «no documentado» sin avisar de que había texto sin clasificar.

Todos corregidos con prueba. Sigue sin medirse el rendimiento real; hace falta un conjunto de notas reales desidentificadas y una revisión humana para eso.

## 5. Demostración funcional (navegador real, compilación de producción)

Documentos sintéticos: historia pegada, dos PDF con texto (laboratorio actual e informe previo de 2025) y un PDF escaneado. Resultado: 26 elementos de 4 documentos; PDF leídos localmente; el escaneado declarado «no contiene texto legible» sin enviarlo; alergia contradictoria entre el pegado y el informe previo (aviso importante); metformina con dos dosis y enalapril habitual y suspendido; el informe de 2025 queda aparte del episodio; la edición del médico («penicilina (anafilaxia…)») sobrevive al añadir un documento; el original se muestra con el fragmento marcado; 0 peticiones externas y 0 errores de página. Capturas: `01_nota_estructurada.png`, `02_discrepancias.png`, `03_original.png`, `04_informe.png`.

## 6. Pruebas automatizadas

49 pruebas nuevas (motor, informes, ingestión, evaluación con corpus y panel de interfaz). Suite de la app: 122 archivos, 1.661 pruebas en verde antes de las últimas correcciones, y las 89 de `clinical-note` y la paridad de idiomas en verde después. Compilación y comprobación de tipos correctas; ESLint sin errores ni avisos nuevos. Cobertura de líneas de los ficheros nuevos 93 %.

## 7. Límites y riesgos

1. Solo texto con capa de texto; sin OCR, sin imágenes.
2. Texto sin encabezados queda «sin clasificar» (no se adivina); el médico lo asigna.
3. La medicación dentro de la narrativa (p. ej. «ha suspendido furosemida») no entra en la conciliación.
4. La comprobación alergia/medicación es por coincidencia de nombre, sin inferir clases farmacológicas.
5. Contradicción de negaciones y «otro paciente» son avisos de revisión; admiten falsos positivos y negativos.
6. Interfaz probada en español; las otras tres lenguas tienen textos que no ha revisado una persona.
7. No es un documento clínico validado: todo sigue requiriendo revisión del médico.

## 8. Decisiones para el propietario

1. Si se quiere explorar un modelo local para texto sin estructura: autorizar un piloto con notas reales desidentificadas y criterio de aceptación.
2. Si se quiere OCR local: decidir la dependencia y la validación de cifras.
3. Fusión de esta rama en la candidata (PR de borrador abierta, sin fusionar).
