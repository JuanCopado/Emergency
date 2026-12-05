# Material aislado de revisión lingüística

Los archivos full.*.json son traducciones automáticas experimentales con errores de significado, terminología, unidades y fragmentos sin traducir. **No utilizar para asistencia, prescripción, enseñanza clínica ni exportación a pacientes.** Permanecen fuera de la aplicación. No importar estos archivos desde el lector.

Cada clave identifica una guía de generatedClinicalGuides.json. sourceHashes.json recoge el SHA-256 en UTF-8 del preámbulo, un salto de línea y la sección original. Comparar antes de revisar. Los borradores conservan la secuencia de cifras en la comprobación inicial, que no descarta errores en signos, decimales, dosis, negaciones o condiciones. Revalidar tras cada edición.

La revisión debe cotejar cada párrafo con el original y la fuente primaria, incluidos población, contraindicaciones, unidades, vías, tiempos, límites, excepciones y derivación. Registrar revisor, alcance, fecha, discrepancias y referencia. No trasladar automáticamente el estado de la fuente a una traducción.

El informe de impresión examina resúmenes con el original cerrado. No acredita traducción íntegra ni revisión visual. Para repetir el análisis desde la raíz con Python y pypdf, ejecutar python docs/translation-review/check_pdf.py CARPETA_PDF. Los documentos de entrada deben llamarse identificador-idioma.pdf.

## Visor local de auditoría comparativa

Uso exclusivo de traductores y revisores. Los textos de workbench son borradores experimentales, incluidos títulos y referencias. Pueden contener errores de medicamento, indicación, signo, unidad, negación, cifra o sentido. No prescribir, tratar, exportar a pacientes ni incorporar estos archivos a la aplicación. Los avisos de cada párrafo no se pueden interpretar como una validación de los demás párrafos.

Desde la raíz del repositorio, ejecutar en una terminal independiente

    python -m http.server 5192 --bind 127.0.0.1 --directory docs/translation-review/workbench

Abrir http://127.0.0.1:5192/#es/sodium-emergencies y elegir idioma y guía. La columna de origen contiene el texto normalizado de los módulos, principalmente en inglés y en parte en español. El procesamiento separa marcas de formato y destinos de enlaces. Las referencias detectadas quedan al final. Para verificar fórmulas, tablas, enlaces o Markdown se debe cotejar también el fichero identificado en el encabezado. Una marca 123 indica diferencia en secuencias numéricas. El símbolo ≤ señala diferencias de operadores. La marca = señala un fragmento largo idéntico y … una diferencia extrema de longitud. Pueden quedar errores clínicos sin marcar.

Los comentarios se guardan en localStorage del navegador y puerto actuales. Sin datos de pacientes. Exportar las notas como JSON antes de cambiar de equipo. Una nota identifica idioma, guía, huella de origen y número de bloque. No otorga aprobación. La impresión conserva las dos columnas y excluye las anotaciones. En este visor de auditoría se incluyen también las versiones automáticas de los dos módulos que ya disponen de un borrador redactado aparte en el lector de desarrollo.

Los paquetes de comparación se leen directamente desde los JSON versionados. build_workbench.py es una utilidad de preparación para la caché de traducción de este PC. No es necesaria para consultar los paquetes. Se usaron modelos Argos locales con CTranslate2 y segmentación por frases, con paso intermedio por inglés para las secciones españolas que lo requerían. No se enviaron los textos a un servicio de traducción externo. La herramienta de auditoría previa que compara unidades solo cubre los tres archivos full.*.json.

Para reproducir las pruebas de impresión con el servidor anterior activo, Edge y playwright-core disponibles, ejecutar desde la raíz

    node docs/translation-review/print_workbench.cjs RUTA_ABSOLUTA_DE_SALIDA
    python docs/translation-review/check_workbench.py RUTA_ABSOLUTA_DE_SALIDA

El segundo comando necesita pypdfium2. Las comprobaciones cubren presencia en el DOM, ancho a 390 píxeles, recuento de páginas y marcadores extraíbles. No certifican corrección lingüística, legibilidad de todos los glifos ni equivalencia clínica. Los PDF de comparación solo se generan en la carpeta local indicada.

## Revisión del borrador chino de interpretación de imágenes

Se han cotejado los 36 bloques de `zh/clinical-image-interpretation` con el original identificado por `296e52c0c0a0136cde3826f2bf3c2279dc270237cab601fa74f1389ea4bd1144`. Las enmiendas reproducibles están en `corrections-zh-clinical-image.json`. El CSV v26 conserva el corte histórico. Para obtener la cola del candidato, ejecutar `python docs/translation-review/export_alerts.py alertas-actuales.csv` desde la raíz. Los bloques 4 y 33 dejan de aparecer en esa cola. Los recuentos de páginas de la matriz corresponden a la impresión v26 en Edge. La revisión clínica del módulo sigue pendiente.

## Comparador del lote AG-L50

`agl50/reconcile.py` reconcilia los dos ZIP (o directorios) de AG-L50 sin red ni dependencias externas y genera un `index.html` autónomo con original, borrador, propuesta, filtros, títulos, advertencias con URL, repetidos, diferencias literales y versiones posteriores, además de JSON/CSV y manifiesto SHA-256. No modifica los catálogos ni los textos clínicos.

```powershell
python docs/translation-review/agl50/reconcile.py `
  C:\Users\juanc\CC-L50-RECON-20261205\input\EMERGENCY_AG_L50_REVISION_IDIOMAS_20261205.zip `
  C:\Users\juanc\CC-L50-RECON-20261205\input\ANTIGRAVITY_AG-L50-20261205_ENTREGA_FINAL.zip `
  --output C:\Users\juanc\CC-L50-RECON-20261205\output --open
python -m unittest discover -s docs/translation-review/tests -p "test_agl50*.py" -v
```

Instrucciones, interpretación de estados y límites: `agl50/README.md`.

## WORK-AGL50-658-20261205 · aplicación documental

Los 658 dictámenes se recuperaron de la matriz de Work, vinculada a `e41f0054456920be924535b4cdfe5bbbd834cead`; su aplicación exacta en esta rama cambia 657 bloques y conserva el rechazado. Véase `agl50/WORK_AGL50_658_APPLICATION.json` para huellas, clave, resultados y advertencias. El `workbench` continúa siendo material de revisión aislado, no una fuente asistencial. Los recuentos de alertas heurísticas de la matriz/resumen se actualizaron; páginas, anchos e incidencias de render conservan la evidencia histórica previa y no acreditan el nuevo texto. Las alertas restantes no se borraron artificialmente. Pendientes: pruebas Python del comparador/exportador y revisión visual focal cuando proceda. No hay nueva validación médica ni cambio de estado.
