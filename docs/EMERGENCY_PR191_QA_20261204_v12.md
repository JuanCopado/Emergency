# Emergency · continuidad v12 · 4 de diciembre de 2026

Rama fix/idioma-pr191. Simulación exclusivamente. La versión oficial permanece fuera de este cambio.

## Discrepancias

Se revisó la detección de diferencias de los 393 borradores. El contador anterior trataba letras dentro de palabras acentuadas y abreviaturas como unidades, flechas como desigualdades y cifras dentro de direcciones web como datos clínicos. La comparación del texto visible conserva los enlaces en la fuente original. Queda pendiente verificar por separado cada referencia en las traducciones.

Se corrigieron 23 párrafos aislados, entre ellos las unidades del bicarbonato, la concentración de calcio, los decimales portugueses y los signos de comparación de anticoagulación y toxicología. No usar los borradores para asistencia. El informe conserva 13 alertas en 11 guías. Doce son compatibles con agrupaciones de miles y una con desigualdades escritas con palabras en la fuente. Esta clasificación requiere cotejo humano. La ausencia de alertas no certifica el significado ni la seguridad clínica.

El criterio de bicarbonato del estado hiperglucémico hiperosmolar se contrastó con la tabla de la ADA, sección 6, https://diabetesjournals.org/clinical/article/doi/10.2337/cd25-a006/158045/Section-6-Glycemic-Goals-and-Hypoglycemia . Los otros cambios son cotejos lingüísticos con el repositorio, sin actualización clínica independiente.

## Texto íntegro

Otras imágenes clínicas se suma a ictus en el perfil de desarrollo. Abrir http://127.0.0.1:5191/guides/other-clinical-image?reviewLang=pt y cambiar el idioma. Se generaron 14 PDF con la fuente inglesa y 13 traducciones. Se comprobó la presencia del texto en pantalla y se corrigió la división del bloque impreso. La extracción automática del árabe, hindi y japonés sigue pendiente de cotejo visual y lingüístico. TypeScript y 156 pruebas focalizadas superadas antes del último ajuste de paginación.

## Pendiente

129 módulos sin texto íntegro localizado en todos los idiomas, referencias y controles auxiliares, revisión independiente de las traducciones y aceptación médica explícita por alcance. No iniciar validación clínica ni liberar la versión.
