# IMP-12 2I · Adrenalina 40 microgramos/mL en el canon · 23/12/2026

ID: IMP12-2I-ADRENALINA-40-20261223 v1 · Base: tronco `c6314896`. Escritor: Claude, que no puede auditar este cambio.
Estado: **borrador, sin fusionar**. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Motivo

El propietario retiró el bloqueo el 22/12/2026 (#209, comentarios 7970351916 y 7970624607), pero `vasoactive-inotrope-infusions` lo seguía indicando en cinco puntos. La decisión no aprueba dosis ni uso asistencial.

## Cambios en `clinical/modules/cardiovascular.md`

| Punto | Antes | Ahora |
| --- | --- | --- |
| Adrenalina, preparación | «BLOCKED pending pharmacy validation» | Bloqueo retirado; receta, diluyentes, fuentes y límites |
| Adrenalina, estabilidad | Sin aviso | La adrenalina en solución se deteriora con rapidez con el aire o la luz (decisión del propietario, 23/12/2026) |
| Adrenalina, ejemplo de 70 kg | «blocked 40 micrograms/mL local concentration» | «arithmetic at 40 micrograms/mL» |
| Nota local de adrenalina | Bloqueada desde el 18/12/2026 | Bloqueo retirado el 22/12/2026 |
| Nota del aviso fuera de ficha | «stays BLOCKED pending pharmacy» | Remite a la nota anterior |
| 2I-V001 | Dos preparaciones bloqueadas | Solo noradrenalina 100 microgramos/mL |

No cambian dosis, cantidades, volúmenes, concentración ni cálculos. 2I-V004 queda igual: no aprueba concentraciones. El bloqueo de noradrenalina 100 microgramos de base/mL se conserva.

## Fuentes

| Dato | Fuente | Límite |
| --- | --- | --- |
| Bolsa de 10 mg/250 mL en NaCl 0,9 % | DailyMed, setid 61b0e2a2-71ed-43d6-b1a7-36d2dae651b5 | PDF obtenido el 23/12/2026 (SHA-256 `2dd9af3f…`); faltan las dos lecturas en imagen |
| 20 y 40 microgramos/mL, adultos | ASHP, Standardize 4 Safety | Recomendación voluntaria |
| 4 mg hasta 100 mL finales | NSW Health CEC, Australia, 2026 | Consultada el 22/12/2026; acceso público retirado después, de forma provisional y sin motivo clínico indicado |
| Glucosa 5 % o NaCl 0,9 % | Galway University Hospitals | La ficha del vial de EE. UU. no recomienda el salino solo |
| Deterioro rápido con el aire o la luz | DailyMed 61b0e2a2, sección 11 | Describe la solución de adrenalina, no esta mezcla en particular |
| Uso inmediato tras diluir | AEMPS 68552 y 85059 | Sin plazo en horas para esta mezcla |

## Antes de fusionar

1. Dos lecturas en imagen de la ficha 61b0e2a2, como pide el comentario 7970351916.
2. Auditoría independiente: hecha sobre `e0faedf6` (favorable con salvedades). Falta releer la frase sobre el aire y la luz, añadida después.
3. CI verde del SHA exacto y autorización expresa del propietario.
4. Fusión coordinada con la PR #323, que lleva la misma receta a la calculadora.
