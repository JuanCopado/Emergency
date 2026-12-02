# Emergency · Mejoras de notas y conservación del trabajo · 02/12/2026

Informe de la primera entrega, publicada en `f634d98`. La continuación sobre mapeo y exportación se documenta en [F09_RESULTADO.md](F09_RESULTADO.md).

Entrega de ChatGPT preparada mediante dos agentes internos de implementación y una revisión interna independiente. No es un dictamen de Antigravity.

## Alcance y base

- Rama aislada: `chatgpt/notes-import-ux-20261202`.
- Base final de integración: `fa2531f40f76c6ee29928cea7f03312470b27989`, de PR182.
- La revisión inicial comenzó en `4b36df80110dba2a804b7c6a3efb78b09d6aa5ad`. Se incorporaron después los avances de Claude: continuidad de edad/peso, sugerencias de apartados para texto sin encabezados (`e8ce0ae`) y su corrección de tipado (`fa2531f`). Sus funciones y confirmaciones se conservan.
- Ámbito: interacción y preservación de texto en la nota individual. Sin cambios de dosis, fórmulas, catálogo clínico, decisiones del propietario o requisitos de identidad/OCR.
- Estado: **CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false**. Entrega candidata; no instalación ni despliegue.

## Mejoras implementadas

| Mejora | Comportamiento observable | Evidencia automatizada |
|---|---|---|
| Importación sin pérdida de correcciones | Un PDF se incorpora sobre el estado vigente. Se conservan ediciones, documentos retirados, texto añadido y decisiones realizadas durante su lectura. | Promesas de lectura controladas, edición concurrente y cambio de episodio. |
| Progreso y recuperación | Se anuncia el archivo y su posición en el lote. El selector evita una segunda selección mientras se procesa. Un error conserva lo anterior y permite reintentar. | Lectura demorada, segunda selección y fallo recuperable. |
| Salida de lotes completos | Aplicar, copiar, JSON y usar como informe esperan a que termine todo el lote. La edición permanece disponible. | Dos documentos con el segundo demorado y una identidad incompatible. |
| Fuente junto al dato | «Ver en el original» abre el fragmento dentro del elemento revisado. Cerrar o Escape devuelve el foco, también después de mover el elemento de apartado. | Foco de apertura, retorno y cambio de apartado. |
| Continuación de escaneados | El aviso dirige al lector OCR de la misma pantalla. Si falta el idioma, enfoca su selector; después conduce al panel OCR. | PDF sin capa de texto y navegación de la acción. |
| Deshacer selectivo | Restaura solo lo que aún coincide con la sustitución aplicada. Conserva correcciones o borrados posteriores y explica qué ha preservado. | Comparación de valores, restauración parcial y conservación de edición posterior. |
| Discrepancias visibles al exportar | Exportar identifica cambios pendientes, bloques sin destino compatible y apartados explícitamente vacíos. «Revisar texto final» vuelve al editor y lo enfoca. | Componentes y recorrido real de App entre pestañas. |

Los nuevos mensajes de revisión/deshacer y de importación disponen de recursos para los 14 idiomas de interfaz. El resto de Texto libre conserva sus cuatro diccionarios completos y su fallback previo. Esto no certifica revisión humana de traducciones ni extracción clínica en 14 idiomas.

## Verificación

La batería conjunta ejecutada tras corregir las incidencias pasa **1.903 pruebas, con cero fallos y una omitida** (144 archivos de pruebas pasan; uno omitido). Comando: `npm test -- --maxWorkers=2`. La compilación `npm run build` y ESLint de los TypeScript modificados pasan. El detector estático HardenUI no emitió hallazgos; esto no acredita una prueba visual.

La alineación final con `fa2531f` conserva exactamente la corrección de tipado de Claude. No cambia la clasificación: únicamente sustituye la forma equivalente que se había preparado localmente. Después de alinearla, pasan las **23 pruebas de tres archivos** de sugerencias, recorrido de Texto libre y aviso de Exportar, y vuelve a pasar `npm run build`. Estas 23 pruebas se solapan con la batería completa y no se suman a las 1.903. El recibo de entrega registra el commit exacto y el estado observado de CI. Las regresiones de lote incompleto y retorno de foco al mover un elemento fallaron antes de su corrección y pasaron después.

Se preserva la evidencia de incidencias encontradas durante el cierre:

- El nuevo recurso de mensajes de revisión se separó del diccionario completo de Texto libre. La prueba de paridad conserva sus controles y compara claves, textos no vacíos y variables en todos los idiomas declarados.
- La comprobación previa de país por zona horaria asumía implícitamente una zona anfitriona sin país único. El código y la prueba eran idénticos a la base. Se aísla ese test con zonas explícitas simuladas, manteniendo los resultados esperados y sin cambiar datos geográficos ni producción.
- La composición con `e8ce0ae` reveló dos accesos de array no estrechados para TypeScript en la aportación de sugerencias de Claude. La entrega final conserva su corrección posterior en `fa2531f`, sin un cambio propio adicional al clasificador.

## Límites que siguen abiertos

1. **F09 sigue parcial.** Esta entrega hace visibles las discrepancias; no completa la sustitución trazable de Pruebas, Evolución y texto sin destino desde el documento final, ni el caso de Plan con un plan terapéutico estructurado activo. No debe anunciarse fidelidad integral de PDF/DOCX/JSON.
2. La instalación y disponibilidad del OCR en JUAN-C no se han cambiado. El nuevo acceso conduce al lector existente; no instala Tesseract ni acredita una nueva prueba ARM64.
3. La comprobación visual de esta entrega en navegador/ordenador físico está pendiente: el navegador disponible no pudo acceder a la copia local y su política bloqueó ese acceso. Las pruebas de componentes no sustituyen una inspección de diseño, contraste y disposición móvil.
4. No se han generado ni comprobado nuevos PDF/DOCX reales en esta entrega. Los contratos de exportación existentes se conservan.
5. La revisión interna y los tests no son auditoría Antigravity ni autorización clínica.

## Recepción por Claude Code y Antigravity

La entrega se ofrece como rama/PR independiente para revisión. Comparar el commit recibido con el HEAD vigente de PR182 antes de incorporar; conservar avances posteriores de Claude. Verificar la CI de la PR nueva por su SHA. La existencia del archivo en la carpeta común no prueba que un agente externo lo haya leído o aceptado.

La siguiente entrega funcional de mayor valor es cerrar el mapeo de Pruebas/Evolución y la coherencia del Plan con el documento final, con sustitución explícita, procedencia y lectura de los archivos PDF/DOCX/JSON reales. El rediseño visual de Stitch puede integrarse después sobre este recorrido, preservando estas protecciones de edición.

## Recorrido manual sintético de aceptación

Usar exclusivamente un entorno de evaluación de esta rama, sin datos de pacientes.

1. En Texto libre, pegar texto sintético con Antecedentes, Medicación habitual, Alergias, Motivo y Plan. Estructurarlo y comprobar que el original no cambia. Las sugerencias sin encabezado de Claude permanecen excluidas hasta confirmarlas.
2. Integrar documentos y editar un elemento durante la lectura. La corrección debe mantenerse. Mientras quede un archivo por leer, las salidas de integración deben estar deshabilitadas y explicar que la lectura sigue en curso.
3. Consultar el original de un elemento; comprobar el fragmento marcado, cerrar con Escape y continuar desde el botón de origen. Repetir tras moverlo de apartado.
4. En el documento final, modificar dos apartados y aplicarlos. Corregir después uno desde Historia. Deshacer la sustitución: el campo intacto vuelve a su valor previo y la segunda corrección permanece.
5. Escribir únicamente «Evolución: TEXTO SINTÉTICO REVISADO» en el documento final. Ir a Exportar. Debe aparecer el aviso sobre ese bloque aunque no exista cambio aplicable a los ocho campos básicos. «Revisar texto final» debe llevar al editor, conservando el contenido.

Pendiente de registrar como prueba visual real; este guion no declara su ejecución.
