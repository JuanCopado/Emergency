# C47 · Correcciones y auditoría del candidato final

**Cierre técnico de los siete hallazgos reproducidos.** En el SHA final pasaron las 265 pruebas dirigidas (201 de frontend, 58 de backend y 6 de exportación independiente). La comprobación TypeScript terminó con código 0. El [registro verificable](verification.json) identifica el SHA y los hashes de las cuatro salidas.

El candidato de la rama `codex/c47-correcciones` es `1811f89e40de2d1f12f4c75d691deb696b9bed39`. Se partió de la auditoría C46 `53419e57b327042b8c969a48f01453be94f3e185`, que contiene las correcciones de `4dd11056`. El [informe C47 de partida](https://github.com/JuanCopado/Emergency/blob/db9ac3cfd8819e39b1e038fcf891fb13bc249f19/CODEX_C47_AUDITORIA_SEGURIDAD_PR232.md) corresponde a PR232 en `8d2a23a5`. El SHA de la rama de corrección queda fijo. Las evidencias posteriores se depositan por separado.

| Hallazgo | Antes en PR232 | Después en el candidato y comprobación |
|---|---|---|
| F2-01 · fuente revisada | Un cambio del catálogo conservaba la validez del recibo | Se conserva el digest de C46. Cambiar la URL canónica después de revisar bloqueó JSON, PDF y DOCX. La fuente NHS sin cambios exportó con un recibo válido. |
| F3-01 · temporalidad | El primer valor fechado de PA, peso, ClCr, NIHSS o edad llegaba al contexto | El adaptador registra las fechas de los campos antes de seleccionar la observación. Las discrepancias se retienen después de la conciliación y se limpia la copia local. Se repitieron los cinco contraejemplos, el caso de cifras iguales en fechas distintas y los controles de fecha de episodio explícita. |
| F3-02 · unidad de PA | 16/10 kPa entraba como 16/10 en campos de mmHg | La extracción conserva el texto y distingue la unidad escrita de la implícita. Una presión con unidad incompatible se retiene sin conversión, incluso con SpO₂ basal en la misma línea y con valores previos en el contexto. Se mantienen las pruebas de PA válida y de selección por cláusula. |
| F4-01 · demografía ambigua | «52 años o de 60 años» y «edad no confirmada» completaban 52. Dos identidades en una frase completaban la primera | La alternativa y el calificador de duda impiden completar el campo. Se verificó el clic en Aplicar, el conflicto que devuelve el extractor y que el canal del plan tampoco recupere una edad ambigua almacenada. |
| F4-02 · fragmento editado | Se volvía a ofrecer la identidad anterior a la corrección | Se reutiliza el veto C46 al fragmento editado y el censo de contradicciones con el texto efectivo. Pasan las regresiones de edición con una y dos fuentes. |
| F4-03 · cita caducada | La cita seguía atribuida al texto anterior después de modificar el caso | Se reutiliza la invalidación del borrador en C46. Cambiar la fuente revoca la procedencia y mantiene los campos ya ocupados para revisión. |
| F4-04 · discrepancia en servidor | Se exportaba edad estructurada 45 con procedencia 60 | El STOP de C46 sigue bloqueando el dato incompatible por API y por los escritores de JSON, PDF y DOCX. Se verificaron edad y sexo. |

## Evidencia antes y después

En PR232 hubo 15 fallos y 125 pruebas dirigidas pasaron. En la base C46 elegida se ejecutaron las siete expectativas residuales antes de editar y fallaron las siete. El número de pruebas aumenta en el candidato por los controles nuevos y por la cobertura de integración. Se conservan los [fallos antes de editar](../c47-fix/before.txt) y el [arnés de repetición](../c47-fix/audit.py).

La auditoría se ejecutó en otro worktree con HEAD separado en el SHA indicado. El arnés comprueba el SHA y la limpieza de los archivos versionados al empezar y terminar. También se repitieron las dos sondas originales publicadas en C47. Las salidas están junto a este informe. Los controles de revisión comprueban recibos ausentes, falsos o caducados, edición de la pauta o del caso y tratamiento legado sin pauta revisada. Los controles de privacidad cubren datos sintéticos, títulos o URL de cliente rechazados e IDs desconocidos. La política de privacidad, los catálogos y las fórmulas no se modificaron en esta corrección.

Para repetir desde el candidato con las dependencias de la app instaladas, ejecutar desde la raíz:

```sh
python evidence/c47-fix/audit.py --sha 1811f89e40de2d1f12f4c75d691deb696b9bed39 --out ../resultados-c47
```

El dictamen se limita a los siete hallazgos reproducidos y a los controles indicados. El reconocimiento de texto libre no cubre todas las formulaciones posibles. Cuando el fragmento contiene varias fechas sin atribución inequívoca, o la unidad de PA es dudosa, se conserva el literal para aclaración profesional. No se ejecutó la suite completa, no se autorizó uso clínico y no se modificaron las condiciones de liberación. No hubo fusión ni despliegue.

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
