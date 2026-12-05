# Revisión editorial de Emergency · 5 de diciembre de 2026

La [norma del proyecto](../../../AGENTS.md#norma-editorial-permanente-de-emergency) se aplica al contenido nuevo y existente en cualquier módulo, informe y exportación. Las instrucciones de Codex, Claude, Gemini, del área clínica y del plan IMPLEMENTACIÓN remiten al mismo texto. Los encargos activos «Cierre Emergency con Work» e «IMPLEMENTACIÓN Emergency» incorporan la norma. El trabajo parte de PR201, commit `c7fafa1fa59ceb6edfbf966cb549f109911cab57`.

## Qué cambió en la aplicación

| Superficie | Revisión | Comprobación |
| --- | --- | --- |
| 131 guías | Síntesis propia con objetivo, secuencia, decisión y bibliografía. Dos puntos de entrada, `/clinical/:id` y `/guides/:id`. | [Matriz de guías, con fuente, acceso, alcance e idioma por identificador](guias.csv). |
| 196 procedimientos en 16 familias | Indicaciones, precauciones, preparación, técnica, cuándo detenerse, cómo confirmar el resultado y qué vigilar después. La técnica y las decisiones siguen siendo específicas de cada ficha. | [Matriz de procedimientos, con referencias identificadas y lecturas complementarias por separado](procedimientos.csv). |
| Intubación de secuencia rápida | Ficha adulta con seis etapas, opciones de inducción y bloqueo, contraindicaciones e interacciones, confirmación con capnografía y cuatro ramas de actuación. Ficha pediátrica con preparación por peso y tamaño, selección farmacológica según población, ventilación de rescate y cuidados posteriores. | Citas junto a los pasos y los medicamentos. Comprobación en pantalla e impresión, incluidas las explicaciones de la secuencia y las alternativas. |
| Otros circuitos documentales | Se revisó el inventario de archivos publicados, las rutas de lectura y los usos de originales. Se preservó la procedencia de los documentos aportados por el paciente en notas, OCR y gasometría. | Los siete PDF que estaban versionados corresponden a tres fichas oficiales de productos en custodia, tres estímulos de estudio y una prueba histórica de impresión. Ninguno se servía como anexo desde `app/public`. |

La duplicación visible procedía en parte de mostrar, además de la ficha, su propio texto canónico. El lector y la impresión ordinarios se apoyan ahora en la explicación estructurada y las referencias. La procedencia sigue disponible para búsqueda y auditoría. Los PDF de lectura exportan contenido de Emergency. Los enlaces a una publicación o a un algoritmo oficial permiten consultar el original cuando se justifica.

Ocho guías incorporan además 28 explicaciones clínicas con citas junto a la conducta concreta. Cubren embolia pulmonar, síndrome coronario agudo, ictus isquémico, sepsis, sedoanalgesia, anafilaxia, crisis hiperglucémicas y abdomen agudo. La bibliografía de las fichas generales muestra el alcance de la fuente y hasta dónde se pudo consultar.

## Alcance científico y de idiomas

- Hay 393 resúmenes redactados en castellano, portugués europeo e inglés. Las 14 interfaces identifican el idioma real de los bloques disponibles. Se conservan 124 bifurcaciones en español y portugués y se añadieron siete en los tres idiomas. Una interfaz en otro idioma puede mostrar el resumen inglés y la bifurcación española, cada uno identificado. Las fichas de procedimientos conservan su contenido clínico en castellano.
- En los procedimientos hay 130 enlaces distintos. En 157 fichas se identifica al menos una publicación de la bibliografía consignada. Para las 39 restantes se indican lecturas complementarias con su ámbito. Es posible que el autor original se refiriese a otra edición o publicación.
- En las guías se recuperó una vista del recurso para 79 módulos y el registro editorial o bibliográfico para 38. En 12 sigue pendiente la lectura directa. Otro módulo tiene acceso principal restringido y una fuente complementaria consultada. Un módulo de gobernanza remite a una directriz interna. Cada fila conserva los límites comprobados.
- La auditoría del registro canónico resolvió 131 módulos. La revisión de evidencia de interpretación de imagen clínica figura vencida. Se preservan las discrepancias de fuentes y los estados de revisión. La aprobación clínica sigue pendiente.

## Comprobación de la entrega

Chromium abrió las 462 rutas de la compilación integrada. Se comprobaron 262 rutas de guías, 196 identificadores de procedimientos y cuatro alias. Cada ruta mostró pasos y una referencia externa, y ninguna incrustó un documento completo. En las cinco muestras de escritorio y móvil examinadas el contenido cupo en la anchura visible. La prueba de siete PDF cotejó contra el texto extraído la secuencia, la bibliografía, las alternativas aplicables y el estado de revisión clínica. En los procedimientos se comprobó por separado que la impresión predeterminada conservaba la parada, la confirmación, las complicaciones y las referencias en intubación rápida, REBOA y Seldinger.

La [muestra de intubación rápida del adulto](https://drive.google.com/file/d/1_W7a5FDmvqgaQukoqa6p1-OzX68vRo0b/view) es una exportación de la ficha en español, de tres páginas. El repositorio conserva la misma fuente que utilizan la pantalla y la impresión. El cambio se presenta en la [PR 202](https://github.com/JuanCopado/Emergency/pull/202) para revisión.

La compilación de producción y la verificación del service worker finalizaron correctamente. La suite de la aplicación registró 2.236 pruebas superadas, una omitida y una pendiente de implementación. Pasaron el análisis estático de los archivos modificados y las 22 pruebas del lector canónico de solo lectura. El seguimiento editorial se registra en IMPLEMENTACIÓN para preservar el archivo de estado cuya huella comprueba ese lector.
