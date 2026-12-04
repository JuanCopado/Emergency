# Emergency · continuidad v19 · 4 de diciembre de 2026

Rama fix/idioma-pr191. Borrador para revisión, sin autorización de uso clínico. Se mantienen los requisitos pendientes de v18.

## Evidencia
107 de 320 enunciados tienen cotejo documental de alcance acotado. Los seis añadidos corresponden a traumatismo y hemoderivados pediátricos del Royal Children’s Hospital. No inferir la pauta de plaquetas a exactamente 15 kg. Quedan 213, incluidos tres de Horta que precisan el documento institucional vigente. Regenerar con python docs/build_evidence_v16.py --v19.

## Auditoría lingüística
114 correcciones por idioma y fragmento. Se conservan cifras, signos e identificadores de escalas en las entradas revisadas. De 2192 alertas quedan 2151. La heurística no detecta todos los errores. Se observó texto repetitivo en bloques sin alerta, por lo que también se requiere revisión semántica independiente. No publicar estos borradores como pautas asistenciales.

## Pantalla e impresión
En el banco de auditoría de la v17, seleccionar el botón de idioma único para ocultar la columna original. Conservar la advertencia en impresión. Se imprimió la guía de escalas con el desplegable inicialmente cerrado en los 14 idiomas y se verificaron dos identificadores en cada PDF. QA_SINGLE=1 y QA_SAMPLE=clinical-scores-calculators permiten reproducir la muestra en una carpeta vacía con print_workbench.cjs. El lote comparativo suma 1834 archivos, 7164 páginas y 25186 bloques sin incidencias de los controles técnicos existentes. Queda integrar y verificar el contenido de 129 guías en la aplicación clínica, incluidas pautas, desplegables e impresión. No lista para reevaluación integral.
