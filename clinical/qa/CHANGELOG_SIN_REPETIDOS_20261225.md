# Registro de cambios sin entradas repetidas · 25/12/2026

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Sin cambio clínico: solo se toca `clinical/CHANGELOG.md` y se añade una prueba.

## Qué pasaba

`clinical/CHANGELOG.md` repetía entradas. Vienen de integraciones entre ramas: al resolver un conflicto en este archivo se conservaron las dos versiones y la misma línea quedó dos o más veces. El informe del 23/12/2026 lo anotó como R-20. Sobre el tronco `fbc1ee68` había 18 entradas repetidas, con 38 copias de más; una estaba siete veces.

Un bloque de entradas del 22 y el 23 de diciembre, y dos párrafos de las versiones 1.31 y 1.32, habían quedado además copiados al principio del archivo, por encima de las entradas del 25.

## Qué se hace

- Se quitan las 38 copias de más. De cada entrada repetida queda la aparición más baja del archivo, que es la más antigua: el archivo va de lo nuevo a lo viejo y las copias se añadieron por encima.
- Entrada es una línea que empieza por una fecha `dd/mm/aaaa`, o un párrafo de una sola línea.
- El archivo pasa de 1413 a 1364 líneas: 38 entradas y 11 líneas en blanco que quedaban dobles al quitarlas. Después se añade la entrada de este cambio.
- No se pierde ninguna entrada distinta: el conjunto de líneas no vacías distintas es el mismo antes y después. No se reordena nada.

## Qué no se toca

- Dos líneas iguales que no son entradas: son el final de dos párrafos distintos de varias líneas («intactos; CLINICALLY_PENDING global. Navegador nuevo: NO EJECUTADO.» y «Las19 ramas automáticas bloqueadas se conservan; …»).
- Dos entradas del 22/12/2026 que están en dos versiones con texto distinto, la corta y la que añade las frases corregidas por decisión del propietario: «IMP-12 2X (`dvt`)» e «IMP-12 2X, segunda tanda». No son copias exactas; se dejan las dos.
- El orden del archivo, que sigue sin ser estrictamente cronológico.

## Prueba nueva

`clinical/tests/test_changelog_entries_unique.py` falla si una entrada se repite, y dice cuál. Cuatro casos sintéticos fijan qué cuenta como entrada: línea con fecha repetida dentro de un bloque, párrafo de una línea repetido, líneas iguales dentro de párrafos distintos de varias líneas (permitidas) y dos versiones de una entrada con texto distinto (permitidas).

Quien integre una rama y tenga conflicto en este archivo debe dejar cada línea una sola vez.
