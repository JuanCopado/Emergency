# Registro de cambios sin entradas repetidas · 25/12/2026

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Sin cambio clínico: solo se toca `clinical/CHANGELOG.md` y se añade una prueba.

## Qué pasaba

`clinical/CHANGELOG.md` repetía entradas. Vienen de integraciones entre ramas: al resolver un conflicto en este archivo se conservaron las dos versiones y la misma línea quedó dos o más veces. El informe del 23/12/2026 lo anotó como R-20. Sobre el tronco `fbc1ee68` había 18 entradas repetidas, con 38 copias de más; una estaba siete veces.

Un bloque de entradas del 22 al 24 de diciembre, y dos párrafos de las versiones 1.31 y 1.32, habían quedado además copiados cerca del principio del archivo (líneas 11 a 28), por encima de entradas del 25.

## Qué se hace

- Se quitan las 38 copias de más. De cada entrada repetida queda la aparición más baja del archivo, que es la más antigua: el archivo va de lo nuevo a lo viejo y las copias se añadieron por encima.
- Entrada es una línea que empieza por una fecha `dd/mm/aaaa`, o un párrafo de una sola línea.
- El archivo pasa de 1412 a 1361 líneas: 38 entradas y 13 líneas en blanco que quedaban dobles o triples al quitarlas. Después se añade la entrada de este cambio con su línea en blanco, y queda en 1363.
- No se pierde ninguna entrada distinta: las 976 líneas no vacías distintas de antes siguen todas después. Con la entrada de este cambio son 977. No se reordena nada.

## Qué no se toca

- Dos líneas que aparecen dos veces cada una y no son entradas: cada aparición está dentro de un párrafo distinto de varias líneas, con texto antes y después («intactos; CLINICALLY_PENDING global. Navegador nuevo: NO EJECUTADO.», en las líneas 813 y 834 del archivo de antes, y «Las19 ramas automáticas bloqueadas se conservan; CLINICALLY_PENDING global.», en las líneas 887 y 898).
- Dos pares de líneas en blanco seguidas que ya estaban cerca del final del archivo, junto a los párrafos de las versiones 1.31 y 1.32.
- Dos entradas del 22/12/2026 que están en dos versiones con texto distinto, la corta y la que añade las frases corregidas por decisión del propietario: «IMP-12 2X (`dvt`)» e «IMP-12 2X, segunda tanda». No son copias exactas; se dejan las dos.
- El orden del archivo, que sigue sin ser estrictamente cronológico.

## Prueba nueva

`clinical/tests/test_changelog_entries_unique.py` falla si una entrada se repite, y dice cuál. Cuatro casos sintéticos fijan qué cuenta como entrada: línea con fecha repetida dentro de un bloque, párrafo de una línea repetido, líneas iguales dentro de párrafos distintos de varias líneas (permitidas) y dos versiones de una entrada con texto distinto (permitidas).

Quien integre una rama y tenga conflicto en este archivo debe dejar cada línea una sola vez.

## Comprobación independiente

Antigravity (`gemini-4-hydrogen-high`), aislado y sin el repositorio, con una copia de control que llevaba ocho errores puestos a propósito. Dos pasadas.

- Primera, sobre `b85d6649`: control 8 de 8. Las 38 líneas quitadas eran idénticas a la copia que queda. Cuatro hallazgos, ninguno de pérdida de contenido: tres frases de esta acta y tres líneas en blanco seguidas. Corregidos en `83efa469`, junto con un recuento de líneas que el auditor no podía comprobar (1413 por 1412).
- Segunda, sobre `83efa469`: control 8 de 8. Sin hallazgos. Dictamen favorable.

El auditor no pudo comprobar lo que pide el repositorio entero: que la prueba se ejecuta (en local, 5 casos correctos) y qué más toca el cambio (solo esta acta).

## Después de la comprobación

Las cifras y los números de línea de esta acta son sobre el tronco `fbc1ee68`. El tronco añadió después entradas nuevas (PR #384, #289, #393, #391, #397 y #399, hasta `802543fe`), ninguna copia de otra; el archivo tiene por eso más líneas que las que cuenta esta acta. Las 38 líneas quitadas son las mismas.

La entrada de este cambio no va en la primera línea del archivo, sino junto a las del 25/12: en la primera chocaba con la entrada que cada rama nueva añade ahí. `STATE.md` no se toca: la frase que un commit anterior de esta rama le añadió se retiró, porque obligaba a regenerar las huellas y chocaba con cada fusión del tronco.
