# Material aislado de revisión lingüística

Los archivos full.*.json son traducciones automáticas experimentales con errores de significado, terminología, unidades y fragmentos sin traducir. **No utilizar para asistencia, prescripción, enseñanza clínica ni exportación a pacientes.** Permanecen fuera de la aplicación. No importar estos archivos desde el lector.

Cada clave identifica una guía de generatedClinicalGuides.json. sourceHashes.json recoge el SHA-256 en UTF-8 del preámbulo, un salto de línea y la sección original. Comparar antes de revisar. Los borradores conservan la secuencia de cifras en la comprobación inicial, que no descarta errores en signos, decimales, dosis, negaciones o condiciones. Revalidar tras cada edición.

La revisión debe cotejar cada párrafo con el original y la fuente primaria, incluidos población, contraindicaciones, unidades, vías, tiempos, límites, excepciones y derivación. Registrar revisor, alcance, fecha, discrepancias y referencia. No trasladar automáticamente el estado de la fuente a una traducción.

El informe de impresión examina resúmenes con el original cerrado. No acredita traducción íntegra ni revisión visual. Para repetir el análisis desde la raíz con Python y pypdf, ejecutar python docs/translation-review/check_pdf.py CARPETA_PDF. Los documentos de entrada deben llamarse identificador-idioma.pdf.
