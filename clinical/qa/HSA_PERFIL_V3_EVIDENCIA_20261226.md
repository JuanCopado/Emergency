# Hemorragia subaracnoidea aneurismática (HSA): evidencia para una v3 del perfil

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** 26/12/2026. HSA-03 a HSA-11 aceptadas por el propietario. La v3 está aceptada como referencia, sin activar.

- Perfil: `tx-ich-and-sah-adult`, v2 (`profile_admission_ready_tx_ich_and_sah_adult_v2_claude.json`), aceptada como referencia y sin activar.
- Alcance: solo la parte de HSA y sus datos de nimodipino. La parte de hemorragia intracerebral no cambia.
- Zona: Estados Unidos (AHA/ASA 2023) y Europa (ESO/EANS/ESMINT 2026), mostradas sin elegir una. Producto: España y Estados Unidos.

## Fuentes leídas el 26/12/2026

| Fuente | Qué se ha leído |
|---|---|
| ESO/EANS/ESMINT 2026, [10.1093/esj/aakag043](https://doi.org/10.1093/esj/aakag043) (PMC13151661) | Recomendaciones, consensos y texto de PICO 1b, 2, 4 y 7 |
| AHA/ASA 2023, [10.1161/STR.0000000000000436](https://doi.org/10.1161/STR.0000000000000436) | Texto de apoyo de §6, §8.3 y §8.5. Las tablas de recomendaciones se publican como imagen y no se han releído: los grados proceden del módulo `headache-sah` |
| Nimodipino Stadafarma 30 mg (CIMA 84780, 09/2024) y Brainal 30 mg (CIMA 58780, 08/2024) | Ficha técnica, 4.1 a 4.5 |
| Nimodipino Altan 0,2 mg/mL IV (CIMA 67042) | Ficha técnica, 4.3, parte de 4.2 y parte de 4.4 |
| Nimotop 30 mg (CIMA 58074) | Estado en CIMA: **anulado el 03/12/2026** |
| Nimodipine 30 mg cápsulas (DailyMed e65d5108) y Nymalize (e660fa26) | Posología, sonda, contraindicaciones, interacciones y advertencia de vía |

No releídas: NICE NG228, NCS 2023 y NCS 2026 (se citan según el módulo). No comprobado: Portugal.

## Errores encontrados en la v2

| N.º | Lo que dice la v2 | Lo que dicen las fuentes |
|---|---|---|
| 1 | Evitar PAS `> 160 mmHg`, junto a AHA/ASA 2023 | AHA/ASA no fija cifra: la evidencia es insuficiente para un objetivo concreto (§6) |
| 2 | Si hay hipotensión, `30 mg` cada 2 h antes de suspender | No está en las dos guías leídas ni en las cuatro fichas orales. Las españolas: intervalo «nunca inferior a 4 horas» |
| 3 | Nimotop 30 mg, CIMA 58074, como producto español verificado | Anulado. Comercializados: CIMA 84780 y 58780 |
| 4 | 2 comprimidos «VO o por SNG» | Las fichas españolas indican tragarlos sin masticar y no describen la sonda. La de EE. UU. sí, con cápsula o solución |
| 5 | Sin contraindicaciones ni interacciones de nimodipino | Las fichas tienen varias, algunas frecuentes en estos pacientes |
| 6 | «Beneficio demostrado en supervivencia» | ESO 2026: mejora el resultado funcional (OR 0,56; IC 95 % 0,40–0,76), no la letalidad (OR 0,74; 0,53–1,02) |
| 7 | Levetiracetam como indicación de AHA/ASA 2023 | AHA desaconseja la fenitoína como profilaxis y pide usar alternativas; no recomienda un fármaco concreto |
| 8 | No cita ESO 2026 ni las urgencias de hidrocefalia y hematoma con su grado | Ya están en `headache-sah` (HSA-01 y HSA-02) |

## Decisiones presentadas

### HSA-03 · Presión antes de asegurar el aneurisma
Sustituir `< 160 mmHg` en los cuatro lugares donde figura (dato de entrada, pauta, resolución de discrepancias y caso ICH-POS-02) por:

> **EE. UU. (AHA/ASA 2023 §6):** sin objetivo numérico. Control con fármacos de acción corta, evitando hipotensión e hipertensión graves y la variabilidad (1/C-EO). Si la hipertensión es grave (`> 180–200 mmHg`), descenso gradual, sin bajar de una PAM de `65 mmHg` y vigilando la exploración neurológica (texto de apoyo). **Europa (ESO/EANS/ESMINT 2026, PICO 1b):** sin recomendación basada en evidencia. Consenso de expertos (11/13): si la PAS sigue por encima de `160–180 mmHg` tras analgesia, nimodipino oral y sonda urinaria, considerar bajarla a unos `160 mmHg`, en perfusión continua de acción corta, sin diuréticos y sin reducir la PAM más del `10 %` en las primeras `2 h`.

AHA/ASA señala que `< 160` o `< 180` pueden ser razonables en la práctica, pero no los recomienda. **Recomendación: SÍ.**

### HSA-04 · Hipotensión por nimodipino
Retirar «dividir a `30 mg` cada 2 horas» y poner:

> Si hay hipotensión, tratarla con medidas habituales e intentar mantener el nimodipino; si causa variabilidad tensional importante, puede requerir una suspensión temporal (AHA/ASA 2023 §8.3, texto de apoyo). España (CIMA 84780 y 58780): reducir la dosis o interrumpir si es necesario, con un intervalo nunca inferior a `4 h`. El fraccionamiento de `30 mg` cada `2 h` no se propone: decisión del equipo especializado, fuera de ficha en España.

Evidencia, según PubMed:
- El fraccionamiento solo tiene detrás una cohorte retrospectiva: 175 pacientes, 86 con `30 mg` cada 2 h, sin asociación con peor resultado (RR 1,1; IC 95 % 0,8–1,4) ([10.1016/j.wneu.2021.11.016](https://doi.org/10.1016/j.wneu.2021.11.016)). No es prueba de equivalencia.
- Reducir la dosis se asoció a más isquemia cerebral diferida en otra cohorte retrospectiva de 205 pacientes, con posible confusión por gravedad ([10.1007/s10143-023-02273-0](https://doi.org/10.1007/s10143-023-02273-0)).

**Incertidumbre:** es una práctica extendida en algunos centros (**inferencia**, por estas publicaciones). **Recomendación: SÍ**, por el conflicto directo con la ficha española.

### HSA-05 · Producto español y pauta autorizada
Sustituir Nimotop por Nimodipino Stadafarma 30 mg (CIMA 84780) y Brainal 30 mg (CIMA 58780), y mostrar la diferencia de pauta:

> **AHA/ASA 2023 y ficha de EE. UU.:** `60 mg` enteral cada `4 h`; la ficha de EE. UU., durante `21 días` seguidos y con inicio en las primeras `96 h`. ESO/EANS/ESMINT 2026 recomienda nimodipino oral sin fijar dosis en lo leído. **Ficha española de los comprimidos:** `60 mg` cada `4 h` durante `7 días`, después de `5–14 días` de perfusión IV; máximo total de unas tres semanas. Los `21 días` por vía oral desde el inicio siguen a la ficha de EE. UU., no a la española.

La dosis no cambia. **Recomendación: SÍ.**

### HSA-06 · Paciente que no puede tragar
Retirar «2 comprimidos por SNG» para España y corregir el caso ICH-POS-02:

> **EE. UU.:** contenido de la cápsula extraído a una jeringa que no admita aguja, rotulada «no IV», por sonda y con `30 mL` de NaCl 0,9 %; o solución oral con su jeringa. **España:** la ficha de los comprimidos no describe la sonda; consultar a farmacia. Si la vía enteral no es adecuada, la solución IV autorizada (Nimodipino Altan, CIMA 67042) se usa solo en medio especializado (NICE NG228 1.2.2).

Además, precisar que la alerta «nunca IV» afecta a las **presentaciones orales**, para que no bloquee la solución IV autorizada. No se añade velocidad de perfusión. **Recomendación: SÍ.**

### HSA-07 · Contraindicaciones e interacciones de nimodipino
Añadir, por producto:

> **Comprimidos, España (84780 y 58780), 4.3:** hipersensibilidad; uso con rifampicina, fenobarbital, fenitoína o carbamazepina; insuficiencia hepática grave; edema cerebral generalizado; hipertensión intracraneal severa. **Precaución (4.4):** PAS `< 100 mmHg`, insuficiencia renal grave, enfermedad cardiovascular grave; reducir la dosis con peso `< 70 kg` (la ficha no da la cifra); no usar en HSA traumática. Con inhibidores de CYP3A4, incluido el ácido valproico, vigilar la presión y ajustar; no asociar macrólidos, salvo azitromicina. **EE. UU.:** cápsulas contraindicadas con inhibidores potentes de CYP3A4; con Nymalize, evitarlos en general. Cirrosis: `30 mg` cada `4 h`.

Discrepancias que quedarían visibles:
- Edema generalizado e hipertensión intracraneal: contraindicación en los comprimidos españoles y precaución en la solución IV. Las guías recomiendan nimodipino a todos los pacientes con HSA aneurismática. Propongo un aviso que exija decisión del especialista, no un bloqueo automático.
- Insuficiencia hepática grave: la ficha española la contraindica en 4.3 y habla de ajustar en 4.2 y 4.4.

**Recomendación: SÍ.**

### HSA-08 · Beneficio y crisis epilépticas
- Cambiar «beneficio demostrado en supervivencia» por «mejora el resultado funcional; sin reducción demostrada de la letalidad (ESO 2026)».
- Sustituir la línea de crisis por:

> Con crisis al inicio, tratamiento anticrisis durante `7 días` o menos es razonable (AHA/ASA 2023 §8.5: 2a/B-NR). Evitar la fenitoína: AHA/ASA la desaconseja como profilaxis (3, daño/B-NR) y la ficha española del nimodipino oral la contraindica, igual que carbamazepina y fenobarbital. Levetiracetam es una alternativa; la guía no fija fármaco ni dosis. La NCS 2026 admite levetiracetam o fenitoína en profilaxis (condicional, certeza muy baja).

**Recomendación: SÍ.**

### HSA-09 · Urgencias neuroquirúrgicas y fuente europea
Añadir ESO/EANS/ESMINT 2026 a las fuentes y llevar al perfil lo ya aceptado en HSA-01 y HSA-02, con su grado: hidrocefalia, hematoma con efecto masa, plazo de `24 h` y no usar estatinas ni magnesio de rutina. Sin contenido clínico nuevo. **Recomendación: SÍ.**

### HSA-10 · Nota del módulo sobre punción y drenaje lumbar
El módulo `headache-sah` dice que la contraindicación no figura «as such in either guideline». No es correcto: ESO 2026 (texto de PICO 7) la imprime para hidrocefalia obstructiva y edema cerebral importante, y advierte de muerte por herniación si hay efecto masa. Texto nuevo de la nota:

> [Safety note: do not use lumbar drainage or lumbar puncture with obstructive hydrocephalus, significant cerebral edema or a space-occupying hematoma. ESO/EANS/ESMINT 2026 PICO 7 supporting text states the contraindication for obstructive hydrocephalus and significant cerebral edema, and warns of fatal herniation with significant mass effect.]

Refuerza la advertencia y añade el edema. **Recomendación: SÍ.**

### HSA-11 · Preparar la v3
Con lo que se acepte: v3 sin activar, v2 conservada, casos de prueba corregidos o nuevos, y PR en borrador. La v3 se presentaría después para su aceptación como referencia. **Recomendación: SÍ.**

## Límites
- Un solo lector (Claude Code). No es una validación independiente.
- Las alertas y adaptadores del paquete de Gemini del 30/11 no se modifican. El índice español `national-adapters/ES.json` sigue citando `CIMA-58074-NIMOTOP`: se genera a partir de todas las versiones de los perfiles, y la v1 y la v2 lo citan. Se han añadido los productos nuevos; no se ha quitado el antiguo.
- La app ya trata Nimotop como anulado; no necesita cambios por ese motivo.
- La ficha española avisa de un efecto hipotensor sumado con antihipertensivos (4.5). No se presentó como decisión y no se ha añadido a la v3.

## Decisión del propietario

Pregunta literal: «¿SÍ a HSA-03 a HSA-11 y preparo la v3 sin activar, en una PR en borrador?». Respuesta literal del Dr. Juan Copado Ceballos, 26/12/2026: «Si». No autoriza la fusión ni el uso asistencial.

Después se le presentó la v3 con la pregunta literal: «¿Aceptas la v3 como referencia, sin activarla, y corrijo la frase de la vía lumbar en la app?». Respuesta literal, 26/12/2026: «Si».

| ID | Aplicado en |
|---|---|
| HSA-03 a HSA-09 | `profile_admission_ready_tx_ich_and_sah_adult_v3_claude.json`, solo la parte de HSA y los datos de nimodipino |
| HSA-10 | Nota de seguridad de `headache-sah` y su registro de evidencia, sin renovar la fecha de revisión |
| HSA-11 | v3 y `claude-profile-revisions-20261226-hsa.json`. La v3 pasa a candidato vigente, sin activar; la v2 y la v1 se conservan sin cambios |
| Frase de la vía lumbar en la app | Plan y ficha de HSA: se corrige la fuente y se añade el edema cerebral importante. Las dos confirmaciones previas a la vía lumbar preguntan también por el edema, para que coincidan con el aviso |

Casos de prueba de la v3: tres corregidos y seis nuevos.

## Qué sigue abierto

- Un segundo lector que no sea Claude Code.
