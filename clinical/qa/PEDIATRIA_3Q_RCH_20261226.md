# 3Q, segunda tanda: cuatro guías de RCH · 26/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Módulos: `pediatric-adrenal-crisis` y `pediatric-hematology-oncology-emergencies`. Continúa `PEDIATRIA_SUPRARRENAL_HEMATOONCOLOGIA_20261225.md`. Texto exacto aprobado por el propietario el 26/12/2026 a las 20:00 (Bogotá), #209/8108095943; insertado literalmente desde el documento aprobado (SHA-256 `612806ea9faf4ba1da16f36de040c9546a4ae5eeef01526a4d0273c55dc3da1d`). **+6 líneas, 1 frase añadida, 1 aviso sustituido y 1 cifra de saturación corregida.** Además, la frase de la morfina, aprobada aparte a las 20:45 (#209/8108991857): 0,05 mg/kg pasa a valer solo de 1 a 12 meses. Ninguna otra dosis anterior cambia. Las correcciones C1 a C8 de la auditoría, aprobadas a las 21:31 (#209/8109880348), no cambian ninguna dosis.

## Qué cambia

| Línea | Contenido | Por qué |
|---|---|---|
| 3Q-HO08, frase añadida | Guía francesa (R19.5): transfusión en el priapismo persistente si fracasan los tratamientos o a partir de 4 h | Omisión señalada por la auditoría de #398 |
| 3Q-HO11 | RCH 2026: priapismo, sin transfusión aguda | Contradice a la francesa: se muestran las dos, sin elegir |
| 3Q-HO12 | RCH 2026: secuestro esplénico, volumen inicial y objetivo | La guía francesa no imprime volumen |
| 3Q-HO13 | RCH 2026: síndrome torácico agudo, ictus, crisis aplásica y límites de transfusión | Solo constaba la posición francesa |
| Línea «Acute chest syndrome: oxygen…» | Saturación atribuida a RCH: de >96 % a 95 % o más | Es lo que imprime la edición de septiembre de 2026 |
| 3Q-HO14 | RCH 2025: masa mediastínica | El canon no tenía contenido (3Q-D5) |
| 3Q-HO15 | RCH: vancomicina y fiebre prolongada en la neutropenia febril | El diagrama y la tabla de RCH difieren, y RCH difiere de la guía internacional |
| Línea «Sickle vaso-occlusive pain» | Morfina: RCH no imprime dosis en la guía de drepanocitosis; la de dolor agudo imprime 0,05 mg/kg solo de 1 a 12 meses. Para otras edades remite a 3S-BU06 | El canon la atribuía a RCH sin límite de edad |
| 3Q-AD03, sustituida | El hueco entre los 2 y los 3 años está en las dos tablas del original | Antes constaba como sin comprobar |
| 3Q-AD05 | A los 6 años, RCH imprime 12,5 mg en la tabla de crisis y 25 mg en la perioperatoria, cada 6 h | Discrepancia interna; se mantiene la de crisis |

## Lectura de las fuentes

| Archivo | Edición | Páginas PDF | Datos | Control | SHA-256 (inicio) |
|---|---|---|---|---|---|
| `3Q_H07_RCH_MASA_MEDIASTINICA_2025.pdf` | Diciembre de 2025 | 1, 2 | 12 de 12 | 5 de 5 | `c56ca814` |
| `3Q_H08_RCH_DREPANOCITOSIS_2026.pdf` | Septiembre de 2026 | 1, 3-7 | 21 de 21 | 8 de 8 | `11e2f23b` |
| `3Q_A02_RCH_ADRENAL_2024.pdf` | Octubre de 2024 | 2-4 | 17 de 17 | 7 de 7 | `d9659710` |
| `3Q_H01_RCH_NEUTROPENIA.pdf` | Sin fecha impresa | 1, 3-5, 7, 8 | 19 de 19 | 7 de 7 | `08e23caf` |

Morfina: `3Q_H13_RCH_DOLOR_AGUDO_2024.pdf` (octubre de 2024, PDF p. 5, SHA-256 `8dd8a5ce`), leída en imagen solo por Claude; coincide con 3S-BU06, que ya estaba en el canon.

Lector 1: Claude, en imagen. Lector 2: Antigravity (`gemini-4-hydrogen-high`), en imagen y a ciegas, 26/12/2026. «Control» son datos alterados a propósito que debía copiar tal como estaban. Ninguno de los dos puede auditar.

**Lectura única (Claude), a comprobar por el auditor:** morfina por edades; trombocitopenia y edad en el secuestro esplénico; que la radiografía no retrase el tratamiento; traslado a una unidad con recambio; signos de la masa mediastínica no preguntados; excepciones para no suspender amikacina y vancomicina; antifúngico en bajo riesgo.

## No ejecutable, y declarado en el texto

Alcalinización de la orina, antifúngicos, antibióticos en la drepanocitosis y fármacos en la masa mediastínica: sin dosis en estas páginas. Hidrocortisona entre los 2 y los 3 años: sin tramo impreso.

## Traducciones

Borradores automáticos de Claude, sin revisión médica, en los 13 idiomas distintos del inglés: las 6 líneas nuevas, las 2 cambiadas y la de la morfina. Cifras, unidades, operadores e intervalos coinciden con el original en las 117 (control automático; no acredita equivalencia clínica). La línea del oxígeno en el síndrome torácico agudo es una de las 19 anteriores de hematooncología que siguen sin traducir.

## Auditoría independiente y correcciones

OpenCode con DeepSeek V4.1 Flash, 26/12/2026, sobre `a4546398b9c91adadd284188c235e50ed5112ac6`: **FAVORABLE CON SALVEDADES, sin bloqueantes**; 60 de 60 errores de control detectados. Cifras, unidades, edades, plazos y negaciones coinciden con las imágenes. Correcciones aplicadas:

| | Línea | Corrección | PDF |
|---|---|---|---|
| C1 | 3Q-HO13 | No negar la transfusión en riesgo vital por falta de sangre de fenotipo compatible | p. 6 |
| C2 | 3Q-HO13 | Ictus: hematología y neurología urgentes o código ictus; traslado a una unidad con recambio | p. 4 |
| C3 | 3Q-HO11 | Si hace falta cirugía: hematología y considerar el traslado | p. 6, 7 |
| C4 | 3Q-HO15 | Amikacina y/o vancomicina, si se iniciaron; excepciones y antifúngico, con infecciosas | p. 3, 7, 8 |
| C5 | 3Q-HO14 | Signos de taponamiento, citometría de flujo; «considerar» en la TC y en la consulta a oncología | p. 2 |
| C6 | 3Q-HO12 | Página citada y nota del objetivo inicial de hemoglobina | p. 5, 7 |
| C7 | Dolor vasooclusivo | La guía de dolor agudo imprime otras dosis de morfina para otras edades | p. 5 |
| C8 | Traducciones | C1 a C7 en 13 idiomas y matices en turco, ruso, indonesio y otros (tumbarse en horizontal) | |

En C5 se escribe «muffled cardiac sounds» y no «heart sounds», como en el texto aprobado: el catálogo de cobertura lee «heart» como la escala HEART. El sentido no cambia.

No aceptado: valles de vancomicina y amikacina y factores de riesgo fúngico (seguimiento por oncología). Queda pendiente, por ser anterior a esta entrega, atribuir los antibióticos de la línea «Acute chest syndrome».

## Reauditoría y D1

Mismo auditor, 26/12/2026, sobre `3cc9314a2ae14674ba7ccb4195efd1b047b77978`: **FAVORABLE CON SALVEDADES, sin bloqueantes ni mayores**; 50 de 50 errores de control. Mejora D1, aprobada a las 22:31 (#209/8110893696): 3Q-HO13 avisa, como nota no impresa, de que hablar con hematología no debe retrasar una transfusión que salva la vida. Frase traducida por Codex a 13 idiomas y cabecera turca de esa línea precisada. Ninguna dosis cambia. La reauditoría de esa línea y su dictamen constan en #209.

## Pendiente

1. Aceptación clínica: sigue CLINICALLY_PENDING.
2. Líneas anteriores de hematooncología: traducidas en `PEDIATRIA_3Q_IDIOMAS_20261227.md`, en borrador.
3. Revisión médica de las traducciones.
4. Condiciones de reproducción de RCH, sin verificar: aquí se resume con palabras propias.
5. `last_checked` no se toca. Vence el 24/01/2027.
