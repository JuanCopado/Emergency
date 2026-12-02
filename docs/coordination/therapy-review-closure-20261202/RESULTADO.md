# Cierre focal de revisión de la pauta · 02/12/2026

## Identidad y alcance

Continuación aislada de PR185 `6858282c052025d8e34b7e0d1d25666e0c5a7c00`, árbol base `1591305a6f5dd798ce9733924f5f198ecdb2c694`, en `chatgpt/therapy-review-closure-20261202`. El recibo de publicación identifica el nuevo SHA/árbol y la CI correspondiente. Esta entrega no mueve PR185, PR184, main ni otras ramas protegidas.

Se corrigen los dos P1 y cinco P2 de [Claude PR185 v1](https://drive.google.com/file/d/1YojHC-T7ze1UqrNwP02DjEFjQUIGCYOn/view), revisión estática cotejada: 7.464 bytes, SHA-256 `bbef15b28123ae55a129bc371764b1274d035cf527163a8f3415e125edcc10b0`. Los hallazgos abarcan comportamientos anteriores y de PR185; no se atribuyen todos a ese incremento.

## Cambios y aceptación focal

| Hallazgo | Cambio y comprobación |
|---|---|
| P1-1 · prioridad de alerta obsoleta | Una incidencia detectada REVIEW y cualquier STOP conservan tono e icono de advertencia. La vigencia dice que requiere reevaluación; una comprobación antes sin incidencias no conserva su icono de confirmación al caducar. Prueba React y respuesta real del backend con alergia registrada. |
| P1-2 · avisos duplicados y actualización distante | Un único aviso de pauta con su acción de actualizar junto al texto. El cambio del caso se distingue de la revocación de autorización y de la edición libre. La actualización genera una propuesta; no reemplaza silenciosamente la pauta editada. |
| P2-3 · preparación de infusión | Plantilla es/en/pt/zh, manteniendo cantidades y precisión del motor. Diluyente y producto originales aislados con dirección automática; no se recalculan dosis ni velocidades. |
| P2-4 · acción general de duplicados | Solo la pareja canónica exacta, REVIEW y sin coincidencias exactas detectadas, recibe el rótulo «Revisión general» y una aclaración de que esa instrucción no significa que se hayan detectado duplicados. Mensaje, acción, cobertura y originales del motor se conservan; otros casos permanecen literales. |
| P2-5 · renovar vista previa | Acción explícita, carga, error y reintento; respuesta ligada al contenido completo y contexto actuales. Se descartan respuestas tardías. La copia permanece inactiva si la vista está obsoleta, cargando, bloqueada o con error. |
| P2-6 · motivos bloqueantes | Una región de alerta contiene encabezado y motivos originales. La interfaz RTL conserva la dirección de los textos recibidos. Una vista previa anterior no sigue anunciando bloqueos como actuales tras editar o recibir un error nuevo. |
| P2-7 · acceso en móvil | Navegación a las cinco secciones existentes y a Revisión médica con foco y desplazamiento correctos. No se pliegan por defecto STOP, incidencias, advertencias desconocidas o límites de cobertura. |

También se añade respuesta visible de éxito/fallo al copiar y se evita que escrituras concurrentes de dos versiones compitan por el portapapeles. El bloqueo compartido guarda únicamente un booleano; no persiste contenido clínico. Se comprueba que los enlaces internos a seguridad farmacológica y farmacología conservan episodio, edición y deshacer al volver.

## Verificación observada

- **98/98 pruebas focales**, sin omitidas ni TODO, en siete archivos: flujo, terapia de nota, entrada de tratamiento, cálculos FAST, transporte, identidad por versión y alergias registradas. Los nuevos casos reprodujeron los defectos antes de corregir. No se suman ejecuciones solapadas como cobertura adicional.
- TypeScript y compilación de producción PASS; ESLint focal sin errores, con los ocho avisos Fast Refresh existentes; `git diff --check` PASS. El primer build falló por tipado de una tupla en una prueba nueva; se conserva el log y se corrigió sin cambiar la aplicación.
- Revisión interna independiente por GPT-6.2 Sol high: resolvió dos hallazgos adicionales sobre carreras del portapapeles y anuncios de bloqueos antiguos. Acta SHA-256 `daf2be6232190d97d50d2ef1690acf6a6e2b83d1b4ffc3001f31a35d1bd22dc4`; no es dictamen de Antigravity ni aprobación clínica.
- Chromium 131.0.6778.0, Linux x64, build de producción y backend Python real en loopback, datos sintéticos. **12 estados de disposición** a 360/1366 px, claro/oscuro y variantes es/en/pt/zh/ar con fallback inglés donde procede: sin desbordamiento horizontal, errores JavaScript, consola ni respuestas HTTP fallidas en lo observado.
- Desde la navegación visible, un clic o Enter llega al encabezado y muestra los controles de revisión. Holgura frente a la cabecera: aproximadamente 15 px en móvil y 22 px en escritorio. El botón de validación queda dentro de la pantalla (posición superior 578/394 px). El atajo no constituye revisión ni habilita validación.
- **No se ha reducido la altura total:** móvil 4.935→5.279 px; escritorio 3.619→3.807 px en el caso comparado. La mejora es el acceso directo; se conservan advertencias y se añaden controles explícitos.
- Vista previa/copia real y actualización que preserva la pauta comprobadas. Bloqueo por consulta ambigua usa backend real y árbol de accesibilidad de Chromium. STOP y errores de transporte/vista previa usan fixtures identificados donde corresponden. No se acredita ensayo con lector de pantalla físico ni auditoría WCAG integral.
- La primera tanda de navegador falló solo en un selector que buscaba una región de alerta entre sus descendientes cuando el atributo estaba en el propio contenedor. Se conserva el FAIL y se confirmó ese bloque con idéntico build; no se altera el resultado bruto ni se repite una matriz cosmética.

Índice compilado SHA-256 `fbe596af6c02b778b91f43a82b8778678a5b47d728f4af41ac635d867b444edd`. Las cinco huellas de fuente se mantuvieron durante el build y figuran en `BUILD_SOURCE_SNAPSHOT.json`. El navegador declara correctamente el padre 6858282 y el trabajo aún sin commit; el recibo de publicación coteja esas huellas con el árbol del nuevo commit. No se atribuye la prueba a un SHA que aún no existía cuando se ejecutó.

## Work y continuidad sin recordatorios

[Work v6](https://drive.google.com/file/d/12VLmEBVxFqw-pQmjuQEHOsoxdwlJa23k/view), 11.969 bytes, SHA-256 `b808dcb17ab1f8d05e318d4bf22a93ca362d62043639c3506ffa9a49a1cb6355`, depositado en la carpeta común y descargado para cotejo. Encarga completar los originales físicos, revisión independiente externa, delta JUAN-C del nuevo SHA y entrega de evaluación. Define propietarios, modelos por tarea, economía, API/MCP/CLI primero, Computer Use al final y cierre por evidencia. Acuse de v6 aún pendiente al preparar este documento.

Está activo el seguimiento horario «Cierre Emergency con Work»: examina novedades de recibos/CI, continúa tareas accesibles y avisa solo de cambios materiales o decisiones indispensables. No acredita por sí mismo acceso al escritorio ni ejecución de Work. Se pausa al cerrar el alcance técnico de este ciclo. El plan documental diario y el respaldo existentes conservan sus alcances.

Se recibió y cotejó el expediente físico de **PR185**, no del nuevo incremento: [recibo de cotejo](https://drive.google.com/file/d/1QeTJbo7NRQvfBq6sOitJIS158IbQkDbs/view), SHA-256 `a527f52722959b6f404fee53927bc1e097f48a3748c2ee77e2fcca9542a95fef`. Los 41 hashes, ocho huellas de fuente con finales de línea de Windows y seis PDF/DOCX son consistentes. Work documenta 16 recorridos físicos y apertura de tres DOCX en Word; el cotejo independiente aquí no reproduce Windows ni la lectura visual de PDF. Faltan los bytes de dos JSON, el ZIP frontend anunciado y el recibo bruto exitoso de Claude. El paquete frontend no es instalador ni prueba de firma.

Antigravity conserva intentos fallidos sin dictamen. AI Studio sigue detenido por el diálogo que requiere al titular; no se elude. FID06 conserva 0/2 páginas originales y OCR pendiente: no repetir búsquedas sin pista nueva. Estas dependencias se distinguen del código corregido. Los eventos históricos «Aceite: Outro» y su procedencia no se reescriben como efecto lateral de esta entrega; la observación lingüística anterior conserva su alcance pendiente.

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false**. Canon clínico, backend, exportadores, dosis, fórmulas, autorizaciones, `STATE.md` y fuentes fijadas intactos. QA técnico no constituye aprobación asistencial.
