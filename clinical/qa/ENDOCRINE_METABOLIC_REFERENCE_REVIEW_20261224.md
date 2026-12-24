# Revisión de evidencia, lote 5 de enero: urgencias endocrinas y metabólicas

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Verde significa marco de referencia aceptado, no exactitud ni autorización asistencial.

**Fecha:** 24/12/2026. **Estado:** aceptado por el propietario y aplicado; sin fusionar. Los siete módulos vencían el 12/01/2027.

Preparación autorizada por el Dr. Juan Copado Ceballos el 24/12/2026: «prepara el lote 5 en un PR en borrador». El mismo día respondió «Si» a las seis propuestas del final. Ninguna de las dos respuestas autoriza la fusión ni el uso asistencial.

**Alcance:** los siete módulos endocrinos y metabólicos de `clinical/modules/renal-metabolic.md` que vencen ese día. Los otros once que vencen el 12/01/2027 quedan para el lote siguiente.

## Resultado

- **Ninguna dosis de fármaco cambia** en ninguna de las seis decisiones. `CAD-01` cambia un intervalo de tiempo.
- **Error de calcio en dos perfiles inactivos, corregido en su versión 2.** La versión 1 atribuye 6,8 mmol de calcio a 10 mL del cloruro cálcico español (CIMA 49072). La ficha técnica da 4,565 mmol, un tercio menos. UKKA fija la dosis en 6,8 mmol, así que 10 mL de ese producto se quedan cortos. El módulo `calcium-magnesium-emergencies` ya daba la cifra correcta; el de potasio daba los 10 mL sin avisar y ahora avisa.
- **`diabetic-ketoacidosis-hhs`:** la línea de trabajo citaba ADA 2026 para la insulina basal, 2–4 h antes de suspender la intravenosa. Pasa a ADA 2027, 2 h.
- **`potassium-emergencies`:** coincidía con UKKA de julio de 2026 salvo en un matiz: UKKA recomienda el ciclosilicato de sodio y circonio en la hiperpotasemia grave y el módulo decía «considerar»; ahora dice «usar». Se añade un ensayo de diciembre de 2026 que apoya el salbutamol añadido a insulina y glucosa.
- **Sin contradicciones ni cambios, renovados:** `adrenal-crisis`, `thyroid-storm`, `myxedema-coma`, `calcium-magnesium-emergencies` y `rhabdomyolysis`.

## Calcio: la sal cambia la cantidad

| Producto, 10 mL | Sal | Calcio | Fuente |
|---|---|---|---|
| Cloruro cálcico 10 %, jeringa precargada británica | dihidrato (inferencia por la masa) | 6,8 mmol | [UKKA, julio de 2026](https://guidelines.ukkidney.org/wp-content/uploads/2026/06/FINAL-VERSION-UKKA-CLINICAL-PRACTICE-GUIDELINE-MANAGEMENT-OF-HYPERKALAEMIA-IN-ADULTS-UPDATED-JULY-2026.pdf#page=166), apéndice 4A |
| Cloruro de Calcio Braun 100 mg/mL | **hexahidrato** | 9,13 mEq / 2 = **4,565 mmol** | [CIMA 49072](https://cima.aemps.es/cima/dochtml/ft/49072/FT_49072.html), revisión de junio de 2015 |
| Suplecal, gluconato cálcico 10 % | gluconato | 2,25 mmol, con el excipiente | [CIMA 69465](https://cima.aemps.es/cima/dochtml/ft/69465/FT_69465.html), revisión de enero de 2019 |

Comprobación: 1 g de cloruro cálcico hexahidrato (219,08 g/mol) son 4,565 mmol; 1 g de dihidrato (147,01 g/mol) son 6,80 mmol.

- **Equivalencia con gluconato:** 4,565 / 0,225 = 20,3 mL. Son unos 20 mL, no los 30 mL que daba la versión 1 de los perfiles.
- **Dosis de UKKA:** la recomendación 16.2a fija «an equivalent dose (6.8 mmol)», con 30 mL de gluconato o 10 mL de cloruro (2C). Con 49072, 10 mL aportan el 67 %.
- **Sentido del error:** se administra menos calcio del que se cree, no una sobredosis. UKKA (p. 78) recoge una revisión de la MHRA de varios casos de hiperpotasemia grave con dosis de gluconato consideradas insuficientes: cinco mortales y uno de desenlace desconocido.
- **Volumen:** 6,8 mmol de 49072 serían 14,9 mL (6,8 / 0,4565). **No se da como pauta:** ninguna fuente lo imprime y la ficha da de 2 a 4 mL en reanimación. Corresponde decidirlo al propietario con Farmacia.
- **Fuera de la parada** el módulo ya usa gluconato: 30 mL de 69465 son 6,75 mmol. El problema se limita a la parada y la periparada.
- **Alcance en España:** al buscar «cloruro de calcio» por nombre en CIMA el 24/12/2026, 49072 es el único inyectable que aparece.

| Dónde está el 6,8 atribuido a 49072 | Estado |
|---|---|
| `profile_admission_ready_tx_severe_hyperkalemia_adult_v1.json` | Perfil inactivo; corregido en la v2 |
| `profile_admission_ready_tx_major_trauma_hemorrhagic_shock_adult_v1.json` | Perfil inactivo; corregido en la v2 |
| `closure-pack-20261130/`: dos registros de adaptadores nacionales y dos catálogos de alertas | Archivo histórico, sin uso en la app; se conserva con una [nota de corrección](../references/closure-pack-20261130/NOTA_CORRECCION_CALCIO_49072_20261224.md) |

**En la app:** el plan escrito de adultos no incluye hiperpotasemia y ningún texto repite el error. La ficha de potasio traduce el módulo, con 10 mL de cloruro o 30 mL de gluconato, y no avisaba de la sal. El aviso está ahora en los 14 idiomas; las 13 traducciones siguen como borrador sin revisión médica.

### Texto aprobado y aplicado, `CA-01`

Viñeta nueva en `potassium-emergencies`, después de la del calcio, y su traducción en la ficha de la app:

> - **Check the calcium salt; the UKKA dose is 6.8 mmol, not only a volume:** UKKA July 2026 (16.2a, 2C; Appendix 4A) equates 10 mL of calcium chloride 10% with 30 mL of calcium gluconate 10% because its chloride syringe contains 6.8 mmol per 10 mL. The Spanish product CIMA 49072 is the hexahydrate: 9.13 mEq = 4.565 mmol per 10 mL, about two thirds of that dose and close to 20 mL of gluconate CIMA 69465 (2.25 mmol per 10 mL). [Safety note, calculated from the product labels, not printed in UKKA: this line changes no dose and does not authorize a larger volume. Record the product and the mmol given, reassess the ECG and repeat calcium according to response and protocol.] See `calcium-magnesium-emergencies`.

### Perfiles, `CA-02`

Versión 2 de los dos perfiles inactivos, con 4,565 mmol y unos 20 mL de gluconato como equivalencia de 49072. No cambian las dosis ni se activan. La versión 1 y el paquete de cierre se conservan sin tocar, y se añade una nota que remite a la corrección.

En el perfil de traumatismo, las dos opciones de la pauta no aportan el mismo calcio con los productos españoles: 10 mL de cloruro son 4,565 mmol y 30 mL de gluconato, 6,75 mmol. La versión 2 lo dice y conserva los dos volúmenes.

## Potasio

| Fuente | Comprobado el 24/12/2026 |
|---|---|
| [UKKA, julio de 2026](https://guidelines.ukkidney.org/wp-content/uploads/2026/06/FINAL-VERSION-UKKA-CLINICAL-PRACTICE-GUIDELINE-MANAGEMENT-OF-HYPERKALAEMIA-IN-ADULTS-UPDATED-JULY-2026.pdf) | Recomendaciones 14.2 a 18.3 leídas en su web. Coinciden con el módulo en calcio, insulina, glucosa, salbutamol, bicarbonato, resina, controles y diálisis. Diferencia: el ciclosilicato. Sin versión posterior, aunque su fecha de revisión impresa, octubre de 2026, ya ha pasado |
| [NICE TA1148](https://www.nice.org.uk/guidance/ta1148), 29/04/2026 | Ciclosilicato de sodio y circonio junto al tratamiento habitual en hiperpotasemia aguda con riesgo vital. Compatible con el módulo |
| Ensayo francés, JAMA Intern Med, 14/12/2026, [10.1001/jamainternmed.2026.6614](https://doi.org/10.1001/jamainternmed.2026.6614) | Apoya el módulo; véase abajo |
| PLATINUM, patiromer, [10.1136/bmjopen-2025-105103](https://doi.org/10.1136/bmjopen-2025-105103) | 111 pacientes, parado antes de tiempo: sin diferencias a 6 h. Compatible con «los captores no sustituyen» |

**El ensayo.** 13 urgencias, adultos con potasio ≥5,5 mEq/L, 410 aleatorizados y 398 analizados. Abierto.

| Grupo | Descenso a 60 min | Diferencia con la combinación |
|---|---|---|
| Salbutamol nebulizado 10 mg | 0,8 mEq/L | 0,44 (IC 95 % 0,28–0,59) |
| Insulina 10 U y 500 mL de glucosa 10 % | 1,1 mEq/L | 0,22 (IC 95 % 0,06–0,39) |
| Ambos | 1,3 mEq/L | — |

Los autores consideran incierto el beneficio clínico. El ensayo usó 50 g de glucosa; el módulo, 25 g.

### Texto aprobado y aplicado, `POT-01`

Viñeta nueva en `potassium-emergencies`, después de la de salbutamol, y su traducción en la ficha de la app:

> - **Salbutamol added to insulin-glucose (open-label randomized trial, 13 French emergency departments, 398 adults analysed, K at least 5.5 mmol/L):** mean K fall at 60 min was 1.3 mmol/L with nebulized salbutamol 10 mg plus IV insulin 10 units and 500 mL glucose 10%, 1.1 with insulin-glucose alone and 0.8 with salbutamol alone. The combination lowered K by 0.22 mmol/L more than insulin-glucose (95% CI 0.06--0.39) and 0.44 more than salbutamol (95% CI 0.28--0.59); clinical benefit remains uncertain ([10.1001/jamainternmed.2026.6614](https://doi.org/10.1001/jamainternmed.2026.6614)). [Safety note, not a trial recommendation: the trial gave 50 g of glucose over 30 minutes. It does not change this module's 25 g regimen, its glucose checks or the rule against salbutamol monotherapy.]

### Texto aprobado y aplicado, `POT-02`

En la viñeta de salbutamol de `potassium-emergencies`, y en su traducción en la ficha de la app:

- «consider sodium zirconium cyclosilicate for acute severe hyperkalemia and a current potassium binder according to the verified local pathway» pasa a «use sodium zirconium cyclosilicate in the emergency management of severe hyperkalemia (K at least 6.5 mmol/L; UKKA 16.6.1a, 1B) and consider it at K 6.0--6.4 mmol/L (UKKA 16.6.1b), subject to local availability and the verified local pathway».

La frase siguiente, que los captores no sustituyen la protección cardiaca, la redistribución ni la diálisis indicada, no cambia. No se añade dosis.

## Cetoacidosis y estado hiperosmolar

ADA 2027, sección 16, [10.2337/dc27-S016](https://doi.org/10.2337/dc27-S016), sustituye a la edición de 2026. El módulo ya recoge sus diferencias, tomadas del PDF depositado en el proyecto.

| Punto | ADA 2026 | ADA 2027 | Consenso internacional 2024 |
|---|---|---|---|
| Insulina basal antes de suspender la intravenosa | 2–4 h; 2 h en su párrafo general | **2 h** en los dos párrafos | 1–2 h |
| Mínimo de 1 U/h de insulina intravenosa | con protocolo de enfermería | en la mayoría de los casos | — |

Dos horas caben en los tres intervalos.

| Otras fuentes | Comprobado el 24/12/2026 |
|---|---|
| [NICE NG17](https://www.nice.org.uk/guidance/ng17) | Sin cambios desde el 17/08/2022. El 20/11/2026 anunció que actualizará la cetoacidosis aguda |
| Basal precoz, metaanálisis de 8 ensayos, 407 adultos, [10.1002/edm2.70277](https://doi.org/10.1002/edm2.70277) | Resolución 4,06 h antes (IC 95 % 2,58–5,53), sin más hipoglucemias. ADA 2026 y 2027 ya la comentan en el módulo; no se propone cambio |
| Tiamina, ensayo, [10.1186/s13054-026-05952-8](https://doi.org/10.1186/s13054-026-05952-8) | Sin diferencia en bicarbonato a 24 h |

### Texto aprobado y aplicado, `CAD-01`

En la línea de transición de `diabetic-ketoacidosis-hhs`:

- «administer the subcutaneous basal insulin 2--4 hours before stopping IV insulin (ADA 2026 section 16)» pasa a «administer the subcutaneous basal insulin 2 hours before stopping IV insulin (ADA 2027 section 16, S393; the 2026 edition printed 2--4 hours)».
- La línea «Transition — A27 text and general paragraph» ya no figura como decisión pendiente y remite a `CAD-01`. Las demás líneas de ADA 2026 y 2027 se conservan.
- El registro cita ADA 2027, sección 16, y mantiene el consenso de 2024.
- El perfil inactivo de cetoacidosis pasa de la v3 a una v4 con el mismo intervalo. No se activa. La v3 se conserva.

El mínimo de 1 U/h, el fosfato y la figura 16.1 de 2027 no se tocan.

## Los cinco módulos sin cambios

| Módulo | Fuente | Comprobado el 24/12/2026 |
|---|---|---|
| `adrenal-crisis` | Society for Endocrinology; NICE NG243 | [NG243](https://www.nice.org.uk/guidance/ng243), de 28/08/2024, sin cambios. Sin edición nueva de la Society en la búsqueda; **no verificado** en su web, que exige una comprobación antirrobots. Un registro noruego de 24 años, [10.1111/joim.70153](https://doi.org/10.1111/joim.70153), no cambia el tratamiento |
| `thyroid-storm` | Consenso ETA/BTA/SfE/WEDS 2026, [10.1530/ETJ-26-0043](https://doi.org/10.1530/ETJ-26-0043) | Sigue vigente; no se encontró corrección. La ATA 2016, fuente de comparación, sí tiene una; véase abajo |
| `myxedema-coma` | Consenso ETA/BTA/SfE/WEDS 2026, [10.1530/ETJ-26-0044](https://doi.org/10.1530/ETJ-26-0044) | Sigue vigente; no se encontró corrección |
| `calcium-magnesium-emergencies` | Society for Endocrinology 2016 y adenda de 2019; ERC 2025; fichas CIMA | Fichas de calcio releídas: coinciden. Sin guía de urgencia posterior en la búsqueda |
| `rhabdomyolysis` | AAST 2022, [10.1136/tsaco-2021-000836](https://doi.org/10.1136/tsaco-2021-000836); taller ENMC 2025, [10.1016/j.nmd.2025.105344](https://doi.org/10.1016/j.nmd.2025.105344) | Sin guía posterior. Una encuesta de 2026, [10.1177/22143602261493649](https://doi.org/10.1177/22143602261493649), confirma que no hay consenso internacional |

**Corrección que esta revisión no detectó.** La tabla 6 de la ATA 2016, escala de Burch-Wartofsky, tiene una corrección publicada en 2025, [10.1089/thy.2016.0229.correx2](https://doi.org/10.1089/thy.2016.0229.correx2). La aplicó otra entrega, el PR 346, con la decisión `VAL-03` del propietario del 23/12/2026 ([registro](CORRECCIONES_ACC_ATA_20261223.md)). Al integrar el tronco, `thyroid-storm` recibe esa tabla en la línea 2S-TS14; este lote no cambia su texto. Las dosis de tratamiento no varían.

## Detectado y no tocado

- `adult-cardiac-arrest` cita literalmente los 10 mL de cloruro cálcico 10 % de ERC y RCUK 2025, también sin avisar de la sal. Vence el 14/01/2027; el aviso se propondrá al revisar ese módulo.
- Dosis reducida de insulina en hiperpotasemia con insuficiencia renal: una revisión de 2026, [10.18773/austprescr.2026.040](https://doi.org/10.18773/austprescr.2026.040), y un estudio antes-después de un solo centro, [10.1093/ajhp/zxag071](https://doi.org/10.1093/ajhp/zxag071), la contemplan. UKKA 2026 mantiene 10 U en el módulo. Cambiarlo exige una decisión propia.
- La ficha de 49072 imprime la vía intracardiaca en reanimación y se contradice en otra sección. El módulo ya lo recoge como no ejecutable.
- «A Consensus-Based Approach», carta sobre rabdomiólisis, [10.1016/j.chest.2026.06.071](https://doi.org/10.1016/j.chest.2026.06.071): sin resumen en PubMed. **No verificado.**

## Ventana de revisión

Sin cambios: 30 días en los siete. Tienen fecha 24/12/2026 y vencen el **23/01/2027**.

## Texto revisado

SHA-256 de cada sección, desde su `##` hasta el siguiente, en el tronco `9f5f220`, es decir, antes de aplicar los cambios.

| Módulo | SHA-256 |
|---|---|
| `adrenal-crisis` | `814f8e21188c4bfb952033405b4a58375ae211627d08a0c9c0babb3ea0a5fba3` |
| `thyroid-storm` | `ac6efa875d5ac752732e391dd3e68093019c0afb24767296b6ae9ca1d589caac` |
| `myxedema-coma` | `5527237c9a358ca013087d957c0ddb05fdb906ff50ee8fe9b8a551da62d43734` |
| `potassium-emergencies` | `fcf17eaba65702e28b7323292004034666a87266d644c17faf59b500131f644a` |
| `diabetic-ketoacidosis-hhs` | `07c70105f1ebf4537fcd5a926a5930890f18cc70910031c0fca6677bda2df2d0` |
| `calcium-magnesium-emergencies` | `3c58b3e72eeb99ac59ade3207368202c9bcba477761da4098ffcafbdaa8d792c` |
| `rhabdomyolysis` | `583cbf75ebb4b63155bc40dc1ca8f9875371014970535f3fe804ba1fcbbf262d` |

Después de aplicarlos cambian dos secciones; las otras cinco son idénticas:

| Módulo | SHA-256 |
|---|---|
| `potassium-emergencies` | `40ea04119c5fc19140e3791b978171d24f828bdbec76a557e6bf96ca269599be` |
| `diabetic-ketoacidosis-hhs` | `a9ee5e65ad0957d1fefdfb910c1786148d93f70fa2ef7bb1ce70da5962d511cf` |

Al integrar después el PR 346, `thyroid-storm` pasa a `829409385b0e904e4502f3b75974d83ce0e32b95e4e19aece5367366190f3d78`, solo por la línea 2S-TS14.

## Límites

- Un solo lector. Es una revisión de vigencia, no una segunda lectura independiente.
- Los suplementos largos de los siete módulos no se han vuelto a cotejar línea a línea con sus fuentes.
- ADA 2027: PubMed no ofrece el texto completo. Las cifras son las ya recogidas en el módulo desde el PDF depositado, no releídas en este lote.
- Society for Endocrinology: su web exige una comprobación antirrobots y no se ha podido leer.
- UKKA: leídas las recomendaciones 14.2 a 18.3 y las páginas de calcio, no las 181 páginas.
- De los ensayos, metaanálisis y estudios citados, solo el resumen de PubMed.
- Las traducciones nuevas de la ficha de potasio son borradores automáticos, sin revisión médica.

## Decisiones del propietario, 24/12/2026

Pregunta literal: «¿Aceptas las seis propuestas (N5-REF, CA-01, CA-02, POT-01, POT-02 y CAD-01) para que las aplique en el PR 368, que seguiría en borrador y sin fusionar? Puedes responder «sí a todo» o indicar cuáles no.». Respuesta literal: «Si».

| ID | Pregunta | Respuesta | Efecto |
|---|---|---|---|
| `N5-REF-20261224` | ¿Renuevas sin cambiar su texto los cinco módulos sin cambios, y también `potassium-emergencies`, con lo que aceptes de `CA-01`, `POT-01` y `POT-02`? | SÍ | Fecha 24/12/2026 |
| `CA-01` | ¿Añades al módulo de potasio y a su ficha de la app el aviso de que el cloruro cálcico español aporta 4,565 mmol por 10 mL, sin cambiar dosis? | SÍ | Una viñeta nueva y su traducción |
| `CA-02` | ¿Corriges esa cifra con una versión nueva de los perfiles inactivos de hiperpotasemia y de traumatismo grave, sin activarlos? | SÍ | Dos perfiles v2 y una nota en el archivo histórico |
| `POT-01` | ¿Añades el ensayo de salbutamol con insulina y glucosa, sin cambiar dosis? | SÍ | Una viñeta nueva y su traducción |
| `POT-02` | ¿Pasas de «considerar» a «usar» el ciclosilicato en la hiperpotasemia grave, como recomienda UKKA, según disponibilidad y protocolo local, sin añadir dosis? | SÍ | Una frase cambiada y su traducción |
| `CAD-01` | ¿Adoptas ADA 2027, con la insulina basal 2 h antes de suspender la intravenosa en lugar de 2–4 h, también en una versión nueva del perfil inactivo, y renuevas `diabetic-ketoacidosis-hhs`? | SÍ | Línea de transición, registro, enlace de la ficha y perfil v4 |

El registro queda igual: 129 verdes, 2 amarillos y 0 rojos. **Sigue abierto:** qué volumen de cloruro cálcico 49072 usar en parada y periparada, a decidir por el propietario con Farmacia.
