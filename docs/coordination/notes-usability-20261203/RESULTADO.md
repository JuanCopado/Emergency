# Notas clínicas y arranque local — 3 de diciembre de 2026

Base: `10730fc305364e132bc3dbb09d2976514acccd53`, rama `fix/idioma-pr191`.
Entrega: rama aislada `chatgpt/usability-notes-local-20261203`.

## Resultado implementado

- Acceso a PDF y ficheros de texto desde el inicio de Texto libre, conectado al selector existente.
- Un texto pegado nuevo o modificado exige extracción antes de copiar, descargar o aplicar su informe. Sustituir o retirar la referencia de identidad invalida las decisiones que dependían de ella.
- Retirar el último fragmento mantiene disponible Restaurar y conserva tanto la edición como la cita original.
- Un documento final generado conserva su relación con el original. Si cambia el original, aplicar, copiar, descargar y transferir al Plan requieren regenerar o comparar y confirmar. Se mantienen las ediciones, los finales redactados directamente y el deshacer de una transferencia anterior.
- Las expresiones de ausencia de pauta se conservan como documentación incompleta, sin interpretarlas como una prescripción nueva. Una orden positiva explícita sigue diferenciándose del tratamiento habitual. No se añaden dosis ni frecuencias.
- Los análisis, otros resultados y la evolución actuales se transfieren a los apartados de la nota con su literal y una referencia de origen. La repetición no duplica la transferencia. Las correcciones y retiradas de filas propias ya aplicadas se anuncian y requieren confirmación; cancelar no cambia la nota. Las entradas ajenas o modificadas por otra vía quedan protegidas.
- `OPEN_LOCAL_REVIEW.cmd` abre la nota después de comprobar la API a través de la misma ruta que usa la interfaz. El modo de notas evita exigir T05/T06; permite otro par de puertos y mantiene el token entre procesos fuera del navegador. El origen API de la revisión local queda fijado al propio origen.

## Verificación ejecutada

| Comprobación | Resultado |
|---|---|
| Unión focal de 15 suites de notas, integración y T06 | 263 PASS; 1 TODO previo sin ejecutar |
| Salud y publicación de recibos del launcher, Python | 7 PASS |
| TypeScript y ESLint focal | PASS |
| `git diff --check` | PASS |
| Recorridos reales Chromium 158 en Linux | 7 PASS; cero errores de página |
| Apertura nativa del acceso `.cmd` en Windows | Pendiente en el PC de destino |

La unión de suites evita sumar recuentos solapados de las iteraciones anteriores. El TODO FID-06 necesita dos páginas escaneadas originales para contrastar OCR y reconstrucción; la comprobación de la transcripción sí se ejecutó. No se presenta el TODO como prueba aprobada.

El recorrido de navegador utiliza el PDF sintético creado por `app/scripts/check-notes-usability-local.mjs`, el parser real y la API local real. Comprueba el selector, texto pegado pendiente, aplicación repetida, PDF/DOCX, recuperación del último fragmento, final generado obsoleto y ancho de 390 px. Las exportaciones exigen las confirmaciones de revisión de la nota; el test las marca exclusivamente para el caso sintético. Comprueba POST al mismo origen, igualdad entre bytes de la respuesta y descarga, contenido leído mediante pypdf y XML del DOCX, y `STOP.json` al terminar. No sustituye estos transportes por mocks.

Los cinco literales exigidos en ambos documentos son el antecedente, el motivo pegado, la medicación sin pauta, la hemoglobina con su unidad y la evolución. El recuento de siete recorridos no equivale a una validación clínica ni a una auditoría general de todas las funciones.

Se comprobaron también sesiones HTTP simultáneas de notas e integración completa en Linux, rechazo de peticiones sin credencial o de otro origen, puertos inválidos/ocupados y desactivación de T05/T06 en el perfil de notas. No se ha declarado una prueba física ARM64 ni una prueba Windows por estos resultados.

## Revisión y modelos

Implementación de notas, clasificación textual, colecciones y revisión independiente: `gpt-6.2-astra`, esfuerzo alto. Arranque y revisión del acceso Windows: `gpt-6.2-sol`, esfuerzo alto. La revisión independiente examinó el código y las regresiones; después leyó los recibos de Chromium y de cierre. Dictamen favorable para evaluación técnica con datos sintéticos, sin objeciones bloqueantes en este alcance.

## Límites de esta entrega

El perfil de desarrollo admite PDF con texto. El OCR de notas pertenece al runtime individual; no se habilita aquí. T05, T06 y visión externa permanecen desactivados en el modo de notas. Las fechas u horas que figuran solo en cabeceras no se convierten automáticamente en la fecha de toma de una prueba o de un evento. Los documentos de episodios previos, fragmentos sin destino y resultados sustituidos permanecen disponibles en el informe integrado para revisión y no se convierten en datos actuales.

Esta rama no reemplaza el instalador firmado de PR191 (`d2f45fe`, contador 16). No se modifican `main`, `STATE.md`, las dependencias fijadas, las dosis o fórmulas ni los estados de liberación clínica. La CI de esta entrega se consulta sobre su commit publicado; no se heredan aprobaciones de otro candidato.

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.**
