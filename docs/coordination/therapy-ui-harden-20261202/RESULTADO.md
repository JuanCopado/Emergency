# Alertas terapéuticas legibles y vigencia de la consulta FAST

## Identidad y alcance

Incremento aislado sobre `c8a02ae2908d25027e7884fc04d97128865c436a`, candidato de PR184, en `chatgpt/therapy-ui-harden-20261202`. El SHA y el árbol publicados se fijan en el recibo del incremento. PR184 permanece como candidato de referencia mientras se revisa esta propuesta separada.

La captura móvil recibida en el paquete `EMERGENCY_NOTAS_USABILIDAD_c8a02ae_20261202.zip` mostraba cabeceras partidas entre columnas, códigos internos destacados y avisos estáticos en inglés dentro de la pantalla en español. Esa captura pertenece al corte del recorrido que declara el recibo anterior; no se presenta como una ejecución nueva.

El trabajo continúa la directiva de Juan: una herramienta práctica, estructurada y legible para el médico de urgencias. Conserva la identidad visual y las decisiones clínicas vigentes.

## Cambios aplicados

- Las alertas tienen un título comprensible, gravedad y estado en una línea que puede continuar de forma natural, seguidos del mensaje y la acción. Los códigos, la gravedad original y el texto original de los avisos traducidos quedan accesibles mediante un desplegable nativo. `STOP` permanece visible y con indicación textual de bloqueo, incluso cuando el caso requiere reevaluación.
- Se traducen seis parejas estáticas de mensaje y acción únicamente si coinciden íntegramente con el código y los dos textos conocidos del motor, y la gravedad es `REVIEW`. Un cambio de texto, un aviso con datos variables, una gravedad distinta o un código desconocido conserva el contenido recibido. No se traduce arbitrariamente el texto clínico de una nota o de un informe.
- Los tipos de prueba y las ocho procedencias del esquema tienen etiquetas de interfaz. Los valores desconocidos conservan su representación original. Se distinguen `pending_review`, `recorded_acceptance` y `recorded_calculation`, manteniendo los límites de extracción numérica y atestación.
- La huella completa de la referencia se consulta desde un desplegable. Las advertencias de alcance, la revisión médica, los datos usados y las acciones siguen visibles. El texto clínico con dirección mixta queda aislado sin alterar sus caracteres; no se cambia la regla global de dirección de la aplicación.
- Las alertas de una propuesta FAST reciben el mismo estado obsoleto que su contenedor. Cambiar un dato del caso ya no deja una tarjeta con un resultado de cobertura presentado como vigente junto al aviso de reevaluación.
- Se corrige una segunda incidencia reproducida: editar únicamente el cuadro de consulta permitía mantener aplicable la propuesta anterior, y una primera respuesta tardía podía aplicarse tras cambiar la consulta. Cada solicitud captura por separado el contenido visible del cuadro. Tanto la recepción como la aplicación cotejan ese valor con el actual. Los espacios exteriores son equivalentes; una edición sustantiva o vaciar el cuadro invalida la propuesta. La preparación directa conserva su consulta canónica independiente aunque el cuadro FAST contenga texto. La edición del cuadro por sí sola no modifica la nota ni su revisión.

Los recursos de este bloque mantienen su alcance previo: español, inglés, portugués y chino. Los demás idiomas usan el fallback existente. Una comprobación en una interfaz árabe acredita dirección y legibilidad; no acredita una traducción al árabe del bloque terapéutico.

## Verificación

La batería focal final ejecutó **66 pruebas, todas satisfactorias y sin omisiones**, en cuatro suites: revisión terapéutica de la nota (32), panel FAST (22), entrada a tratamiento (9) y cálculos transportados desde FAST (3). Se conservan los resultados JSON.

Para el defecto de consulta se ejecutaron primero dos regresiones que fallaron y un control de preparación directa que pasó. Tras corregirlo, los tres casos pasaron. Las otras 29 pruebas de ese archivo se excluyeron deliberadamente en ese ensayo focal; la ejecución final de 66 sí las incluye. Se conservan ambos resultados, sin sumarlos como pruebas independientes.

TypeScript, lint focal y `git diff --check` pasaron. El lint mantiene ocho avisos preexistentes de Fast Refresh y cero errores. Se contrastaron de forma independiente las seis parejas inglesas con el AST del motor Python. La revisión interna de solo lectura cerró los hallazgos de obsolescencia y dirección mixta y no dejó P0/P1/P2 en el control de vigencia de consulta revisado; no es un dictamen de Antigravity.

El build de producción final se hizo con las huellas SHA-256 de los cinco archivos de aplicación idénticas antes y después de compilar. El expediente conserva su índice, la copia exacta de los recursos de idioma y el registro de compilación. Una primera ejecución se detuvo antes de capturar porque una etiqueta cambió después del build inicial; se conserva ese fallo y no se atribuye al build final.

El recorrido posterior en Chromium 131.0.6778.0, Linux x86_64, usa el backend Python real y datos sintéticos. Deja 12 capturas nativas y diez estados documentados: propuesta e informe original, teclado, temas claro y oscuro, anchos de 1366 y 360 píxeles y comprobación de idioma/dirección. No se observó desbordamiento de página o tarjeta. Enter abre el detalle y Espacio lo cierra, conservando un contorno de foco visible de 2 px. El menor contraste medido en los textos seleccionados de las alertas fue 5,71:1; no equivale a una auditoría de contraste de toda la aplicación. La prueba de `STOP` con contenido desconocido usa una respuesta simulada expresamente identificada.

El backend real respondió 200 a las dos consultas terapéuticas. Cambiar únicamente la consulta dejó las cinco alertas de esa propuesta pendientes de reevaluación, deshabilitó su aplicación y conservó vigente el borrador existente. Cambiar después el peso dejó pendientes ambas listas, diez tarjetas. Cambiar el idioma de la interfaz también modifica el idioma de salida cuando este está configurado como «interfaz»; la obsolescencia observada en esa variante es el comportamiento existente de vinculación al contexto.

Los fallos del arnés se conservan expresamente. Un prefijo de API ausente en su proxy causó dos respuestas 404 del catálogo de medicación en la primera matriz. La confirmación con el proxy corregido registró catálogo 200 y cero errores de recursos, consola o JavaScript; su proceso conservó `FAIL` porque una aserción exigía dos llamadas al catálogo y se observó una. Se corrigió el criterio a una o más respuestas correctas, sin alterar el registro bruto. Una comprobación mínima posterior, limitada a la red del navegador y sin otra matriz ni capturas, terminó con código 0: catálogo real 200, 46 pautas y cero errores de carga, consola o JavaScript. Esa comprobación usa los mismos cinco archivos de aplicación y el mismo build. No se presenta el `FAIL` original como una ejecución íntegra satisfactoria.

Las capturas, medidas, respuestas y registros quedan en el expediente por ejecución. La CI válida es la asociada al SHA publicado, referenciada en el recibo.

## Coordinación y pendientes externos

[Work v5](https://drive.google.com/file/d/1VN4AxkZ9SqOFUPcIWBRCsEy_19ho7jZi/view) está depositado en la [carpeta común oficial](https://drive.google.com/drive/folders/16bzYgGHQ3n7qSXUZlScXwdsOIvdIyMWb): 7.739 bytes, SHA-256 `742ece2c864ec666b93e3093d17b5c61dc0c161fc9872dcc78176d0f07364e79`, cotejados después de descargar. Incluye modelos por tarea, ahorro de tokens según la preferencia del propietario, API/MCP/CLI antes que Computer Use y un único responsable por archivos. La entrega de una orden no acredita su recepción ni ejecución.

Work debe coordinar la prueba física en JUAN-C/ARM64 y Word sobre un SHA fijado, recuperar las dos páginas originales de FID06 para el OCR, recoger la auditoría externa de Antigravity y la revisión de usabilidad de Claude/AI Studio sobre el producto real. Cada resultado anterior mantiene su candidato y alcance; el cambio de interfaz requiere verificar el delta del nuevo candidato. La revisión humana de traducciones sigue pendiente. Los originales, las versiones y los fallos se conservan en la carpeta común con tamaño y SHA-256 verificados.

Este incremento no cambia dosis, fórmulas, fuentes canónicas ni las compuertas clínicas. No se despliega ni se fusiona en `main`. `STATE.md` y sus fuentes fijadas para el MCP permanecen intactos; la continuidad se registra aquí y en `docs/IMPLEMENTACION.md`.

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false**.
