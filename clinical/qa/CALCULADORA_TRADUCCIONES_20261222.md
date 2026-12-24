# Traducciones de la calculadora de perfusiones · 22/12/2026

ID: CALCULADORA-TRADUCCIONES-20261222 v1 · Base inicial: `bf5eedc1` (PR #323); base auditada: `3bfe1361`. Decisión del propietario, 22/12/2026, 19:20 (Bogotá): «Si» a traducir los textos clínicos de la calculadora a los 14 idiomas, como borrador rotulado y en PR aparte sin fusionar.
Estado: **borrador automático sin revisión médica** en los 13 idiomas distintos del inglés. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Alcance

- 200 textos de `app/src/data/drugs.json`: precauciones, dosis, preparaciones, ejemplos, reglas de módulo y fuentes de los 17 fármacos. El original inglés no cambia.
- Nuevos: zh, fr, de, it, ru, ja, ko, hi, tr, id, ar (`app/src/i18n/infusionTexts/`). Español y portugués ya existían y pasan a verse en producción.
- Sustituye la lista cerrada del 18/12/2026, que en producción solo mostraba traducido el aviso de adrenalina fuera de ficha.

## Qué ve el usuario

- El texto en su idioma, con el aviso de borrador sin revisión médica una vez por pantalla.
- El original inglés, solo si lo pide, junto a cada traducción.
- Si el original cambia o una cifra no coincide, la traducción se retira y se dice en el idioma activo.

## Decisiones de redacción que debe conocer quien revise

| Punto | Decisión | Motivo |
| --- | --- | --- |
| Miles | Sin separador: 1600, 21000. Español y portugués, con espacio | «1,600» se lee 1,6 en alemán, francés, italiano, ruso, turco e indonesio |
| Decimales | Coma en fr, de, it, ru, tr, id, es y pt; punto en el resto | Igual que las cifras que calcula la app en cada idioma |
| Unidades | Símbolo internacional: µg, mg, mL, h, min. «Units», con palabra completa; en árabe, en inglés | Permite el control automático y evita la «U» suelta |
| Adrenalina y noradrenalina | El aviso de confusión añade «epinephrine» y «norepinephrine» entre paréntesis | En diez idiomas el título de la app sigue en inglés |
| Ruso, presión arterial media | «среднее АД (MAP)», nunca «САД» | «САД» también significa presión sistólica |
| Árabe | Marca invisible de dirección antes de cada cifra | Evita que intervalos y signos se vean invertidos |

## Correcciones en español y portugués

Nueve textos por idioma. Siete, para igualar cifras, unidades o fuentes con el original (concentración británica de noradrenalina, ajuste renal de milrinona, intervalo de dexmedetomidina, años de SSC y PADIS, DOI). Dos cambiaban el matiz: vasopresina decía «segunda línea» y el original «no es de primera línea»; angiotensina II decía «prefiere» y el original «sugiere». Las demás traducciones previas son más breves que el original y no se han reescrito.

## Defecto corregido en la app

En árabe, la pantalla ponía la cifra detrás de la unidad: «mcg/mL 40», «mg / 100 mL 4». Corregido en la calculadora y en la ficha del fármaco.

## Comprobaciones

| Comprobación | Resultado |
| --- | --- |
| Cifras, unidades y orden de los valores de cada unidad, frente al original | 2600 de 2600 textos |
| Rechazo de cifra cambiada, valores intercambiados, otra unidad, signo perdido y miles leídos como decimal | Correcto, con casos negativos |
| Idiomas tomados del registro de la app: un idioma o texto nuevo sin traducir hace fallar la prueba | Correcto |
| Versión de producción a 390 px, 5 fármacos, calculadora y ficha, 14 idiomas | Sin desbordamiento ni textos clínicos en inglés no pedidos |

## Correcciones del 23/12/2026

La auditoría independiente de la PR #323 cambió tres textos ingleses de adrenalina. Sus 39 traducciones (tres textos en 13 idiomas) se rehicieron en esas frases: fecha de consulta de NSW Health (22/12/2026) y retirada posterior del acceso público, en las dos preparaciones; y protección de la luz referida a las ampollas en su embalaje, no a la mezcla. Un solo traductor, sin segunda lectura. La fecha de borrador que ve el usuario sigue siendo 22/12/2026.

Después de la relectura independiente de esas 39 traducciones se añadió una frase al aviso de uso inmediato, en los 14 idiomas: la adrenalina en solución se deteriora con rapidez con el aire o la luz (DailyMed 61b0e2a2). Esa frase no tiene lectura independiente.

### Lectura independiente de los 200 textos

Dos lecturas por idioma con modelos Gemini distintos (Hydrogen High y Carbon High), del mismo proveedor, con cinco errores de control en cada una. Las 26 lecturas se completaron el 23/12/2026 a las 21:56 (Bogotá) sobre `6f197c12` y todas detectaron sus cinco controles.

Primera tanda de correcciones, en 10 idiomas. Las de más riesgo: en alemán, un umbral de remifentanilo se leía «por debajo de» en vez de «a»; en ruso, la sigla de creatincinasa significaba aclaramiento de creatinina; en francés, «en amont» en una vena señalaba el lado contrario; en portugués, el plazo de uso podía leerse como «al cabo de 4 horas»; en turco y chino, dos frases eran ambiguas. La segunda tanda corrigió además ruso (volumen final en las diluciones de morfina e hidromorfona), japonés, coreano («volumen final» se escribía con la palabra que también significa dosis), hindi, turco, indonesio (analgesia alternativa «instaurada», no solo «preparada», antes de suspender remifentanilo) y árabe («por debajo del objetivo RASS» podía leerse «sin objetivo»). Son 67 textos corregidos en los 13 idiomas y necesitan una nueva lectura.

Por decisión del propietario del 23/12/2026, el literal aprobado en español del aviso de adrenalina fuera de ficha dice «en la ficha técnica local» en lugar de «en RCM local». El resto del literal no cambia; en portugués se mantiene «RCM».

### Auditoría independiente del código

Gemini Hydrogen High, 23/12/2026, sobre `6f197c12` (base `3bfe1361`), solo por lectura, sin ejecutar pruebas. Dictamen: **DESFAVORABLE**. Cotejo del escritor:

| Hallazgo | Gravedad dada | Resultado |
| --- | --- | --- |
| 1. En árabe se invierten signos, ecuaciones y flechas | Bloqueante | **No se confirma.** Medida la posición de cada carácter en Chrome con los 200 textos: 130 de 130 signos, intervalos y operaciones en orden |
| 2. El control de cifras deja pasar errores | Bloqueante | **En parte.** Ahora rechaza comparaciones y flechas invertidas y cifras en dígitos nativos, y reconoce `mcg`. No compara el orden entre unidades distintas ni las unidades fuera de su lista (días, m²) |
| 3. Máximo documentado en inglés sin pedirlo (noradrenalina, propofol) | Mayor | Confirmado, anterior a esta PR. Corregido, con prueba |
| 4. Un idioma nuevo sin avisos propios los vería en inglés | Mayor | Confirmado como riesgo futuro. Una prueba lo impide |
| 5. El aviso de estado decía que las alertas salen en inglés | Mayor | Confirmado. Corregido en los 14 idiomas; sin lectura independiente |
| 6. Impresión y exportación sin comprobar; base del registro desfasada | Mayor | Confirmado. Impresión y exportación siguen pendientes; base actualizada |
| 7. Límites de dosis en árabe sin aislar; `prepLabel` en inglés | Mayor | Lo primero, corregido en la calculadora. Lo segundo no se confirma: la app muestra «Standard» |
| 8. Reintento de carga y original inglés sin rótulo visible | Menor | Confirmado. Corregido |
| 9. La prueba de miles no cubría español ni portugués | Menor | Confirmado. Corregido |

### Segundo dictamen del código y relectura de los textos corregidos

24/12/2026, sobre `e9e4c012`. Gemini Hydrogen High, solo por lectura: **FAVORABLE CON SALVEDADES**, sin defectos bloqueantes ni mayores. Confirma, aplicando UAX #9, que en árabe no se invierte nada. Después se corrigieron dos huecos menores del control de cifras: decimales sin cero inicial añadidos y una dosis escrita tras «doi:».

Dos relecturas (Gemini Hydrogen High y Carbon High) de los 67 textos corregidos y del aviso de estado en 13 idiomas, con seis errores de control cada una: detectaron los seis. Quedaron tres detalles menores (adrenalina en español y portugués; «volumen» en un texto coreano), ya corregidos.

Menores sin corregir: el control no detecta una flecha «→» suprimida; el aviso de estado dice que el contenido sin traducir sale en inglés, y en la calculadora solo sale si se pide; «· UCI» queda fijo en el rótulo de bolo en todos los idiomas; el reintento de carga y el aislamiento en árabe no tienen prueba propia.

## Límites

- Lecturas hechas por modelos de IA. Sin revisión médica ni de un hablante nativo.
- El control de cifras no detecta una negación perdida, un fármaco cambiado, una población equivocada ni un cambio de orden entre unidades distintas.
- En los diez idiomas con interfaz parcial siguen en inglés los rótulos de la calculadora («Dose», «Patient weight»); las alertas de cálculo sí están traducidas, como borrador, y en todos los idiomas distintos del inglés no se han revisado las referencias por país ni la referencia IV de la ficha.
- Impresión y exportación de estas pantallas, sin comprobar.
