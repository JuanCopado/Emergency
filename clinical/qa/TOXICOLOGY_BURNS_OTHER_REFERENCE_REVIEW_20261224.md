# Revisión de evidencia, lote 6 de enero: toxicología, quemaduras y otras nueve urgencias

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Verde significa marco de referencia aceptado, no exactitud ni autorización asistencial.

**Fecha:** 24/12/2026. **Estado:** aceptado por el propietario y aplicado; sin fusionar. Los once módulos vencían el 12/01/2027.

Preparación autorizada por el Dr. Juan Copado Ceballos el 24/12/2026: «sí, prepara el lote 6 en un PR en borrador». El mismo día respondió «sí a todo» a las seis propuestas del final. Ninguna de las dos respuestas autoriza la fusión ni el uso asistencial.

**Alcance:** los once módulos que quedaban con vencimiento el 12/01/2027. Los 55 del 14/01/2027 quedan para el lote siguiente.

## Resultado

- **Ninguna decisión cambia una dosis.**
- **Quemaduras:** un ensayo de 2026 en JAMA encontró más mortalidad con vitamina C intravenosa a dosis altas. El módulo ya decía que no se puede recomendar; ahora recoge el dato de daño y avisa de no usarla fuera de un ensayo.
- **Toxicología:** las recomendaciones internacionales de 2026 sobre carbón activado amplían el plazo de 1 h a 6 h en muchos tóxicos. El módulo conserva la postura de 2005 y añade el plazo de 2026.
- **Contradicción en digoxina y otros glucósidos cardiacos:** el módulo dice que no se recomienda el carbón en dosis múltiples; el consenso de 2026 lo considera apropiado. Queda anotada, sin pauta.
- **Correcciones publicadas:** cuatro, dos de ellas en fuentes de este lote. Se han buscado en todas las fuentes de los once módulos, también en las de comparación.
- **Sin cambios de texto:** los otros nueve módulos.

## Correcciones publicadas

| Guía | Corrección | Qué cambia | Efecto |
|---|---|---|---|
| ESGE, hemorragia digestiva baja, 2021, [10.1055/a-1496-8969](https://doi.org/10.1055/a-1496-8969) | [10.1055/a-1528-2092](https://doi.org/10.1055/a-1528-2092), 17/06/2021 | El nombre de un autor y las instituciones de otro, según los extractos del buscador. **No verificado** en la editorial | Ninguno clínico conocido. Solo se anota en el registro |
| WMS, víboras de foseta de EE. UU. y Canadá, 2026, [10.1177/10806032261451823](https://doi.org/10.1177/10806032261451823) | [10.1177/10806032261498706](https://doi.org/10.1177/10806032261498706), 08/11/2026 | **Desconocido** | `TOX-03`. El módulo cita de esa guía dosis de antiveneno |
| ERC 2025, circunstancias especiales, [10.1016/j.resuscitation.2025.110753](https://doi.org/10.1016/j.resuscitation.2025.110753) | [10.1016/j.resuscitation.2026.111314](https://doi.org/10.1016/j.resuscitation.2026.111314), 21/09/2026 | **Desconocido** | Ningún módulo de este lote la cita. Lote siguiente |
| ERC 2025, soporte vital avanzado del adulto, [10.1016/j.resuscitation.2025.110769](https://doi.org/10.1016/j.resuscitation.2025.110769) | [10.1016/j.resuscitation.2026.111313](https://doi.org/10.1016/j.resuscitation.2026.111313), 12/10/2026 | **Desconocido** | Afecta a `adult-cardiac-arrest`. Lote siguiente |

Las correcciones salen de PubMed. No se encontraron retractaciones, republicaciones ni expresiones de preocupación. Las webs de Thieme, SAGE y Elsevier exigen un control antirrobots, que no se ha intentado saltar.

## Carbón activado

[10.1080/15563650.2025.2609807](https://doi.org/10.1080/15563650.2025.2609807), Clinical Toxicology 2026;64(6):419–475, de tres sociedades internacionales de toxicología. Solo se ha podido leer el resumen de PubMed.

| Punto | Texto anterior del módulo (AACT/EAPCCT 2005) | Consenso de 2026 |
|---|---|---|
| Plazo de la dosis única | Hasta 1 h; no se excluye beneficio después | Hasta 6 h en muchos tóxicos, con valoración individual; más tarde si la absorción continúa |
| Dosis múltiples en glucósidos cardiacos | No recomendadas (2T-TX14) | Apropiadas |
| Dosis adicional para completar la descontaminación | No figura | Apropiada en carbamazepina, paracetamol, paraquat, fenobarbital, salicilatos, talio, teofilina, valproico y verapamilo |
| Intubar o poner sonda solo para darlo | Contraindicado con vía aérea no protegida | No intubar solo para darlo si no se esperan complicaciones relevantes; no poner sonda sin intubación solo para darlo |
| Dosis | 25–100 g (2T-TX181) | El resumen no la da |

- **Calidad de la evidencia:** sobre todo baja o muy baja, según los autores.
- **Ya coinciden con 2026:** litio, plomo, talio, isoniazida y valproico.
- **En la app:** la ficha del procedimiento `PROC-SP-008` ya cita el consenso de 2026 y remite al módulo de toxicología para la dosis. El módulo ahora también lo recoge.

### Texto aprobado y aplicado, `TOX-01`

Viñeta nueva en `toxicology`, después de «Carbón activado no rutinario»:

> - **Plazo del carbón activado, consenso internacional de 2026** (Clinical Toxicology Recommendations Collaborative, [10.1080/15563650.2025.2609807](https://doi.org/10.1080/15563650.2025.2609807); evidencia sobre todo baja o muy baja): tras valorar el riesgo de cada caso, es apropiado hasta 6 h después de la ingesta en muchos tóxicos, y más tarde si se sospecha absorción continuada: farmacobezoar, algunas formulaciones de liberación modificada o una carga de fármaco que supera su solubilidad. El plazo depende del tóxico y de la formulación. Sin papel en arsénico, cesio, cobre, etanol, metanol, etilenglicol, hierro, plomo, litio ni metformina. No intubar solo para darlo si no se esperan complicaciones clínicamente relevantes, ni poner una sonda sin intubación solo para darlo. [Nota de seguridad: tomado del resumen, que no da dosis ni el plazo de cada tóxico. No autoriza a darlo con la vía aérea sin proteger ni anula las contraindicaciones de 2T-TX180. Decidir con Toxicología.]

En 2T-TX180 se añade al final, sin cambiar lo que hay:

> [Update note, 24/12/2026: this is the 2005 position. The 2026 international consensus extends the window beyond 1 hour for selected poisons; see the 2026 line in the base text. The contraindications above are kept.]

### Texto aprobado y aplicado, `TOX-02`

En 2T-TX14 se añade al final, sin cambiar lo que hay:

> [Update note, 24/12/2026: source conflict. The 2026 international consensus ([10.1080/15563650.2025.2609807](https://doi.org/10.1080/15563650.2025.2609807)) considers multiple-dose activated charcoal appropriate to enhance elimination of cardiac glycosides, and also of carbamazepine, colchicine, dapsone, phenobarbital, phenytoin, thallium and theophylline. Read from the abstract, which prints no dose or interval: not executable as a regimen. Decide with a toxicologist or poison centre. It does not replace or delay digoxin-specific Fab when Fab is indicated.]

### Texto aprobado y aplicado, `TOX-03`

Viñeta nueva en `toxicology`, antes de 2T-TX127:

> - **WMS 2026 corrigendum, applies to 2T-TX127 to 2T-TX137:** a correction to this guideline was published on 8 November 2026 ([10.1177/10806032261498706](https://doi.org/10.1177/10806032261498706)). Its content could not be read: **not verified**. [Safety note: check it before using any antivenom dose or rate from these lines. They are not applicable to European vipers.]

## Quemaduras

| Fuente | Comprobado el 24/12/2026 |
|---|---|
| ABA, reanimación del shock por quemadura, [10.1093/jbcr/irad125](https://doi.org/10.1093/jbcr/irad125) | Sin edición posterior ni corrección en la búsqueda |
| VICTORY, JAMA 2026;336(11):929–938, [10.1001/jama.2026.10616](https://doi.org/10.1001/jama.2026.10616) | Vitamina C: posible daño. Véase abajo |
| ABRUPT2, Annals of Surgery, 18/05/2026, [10.1097/SLA.0000000000007096](https://doi.org/10.1097/SLA.0000000000007096) | Albúmina: menos líquido, sin diferencia en mortalidad. Véase abajo |

**VICTORY.** 24 centros, doble ciego, 238 adultos con quemaduras profundas de al menos el 20 % que necesitaban injerto. Vitamina C 50 mg/kg cada 6 h durante 96 h, o placebo. Se paró en el primer análisis intermedio por futilidad o daño.

| Resultado | Vitamina C, 120 | Placebo, 118 | Riesgo relativo ajustado |
|---|---|---|---|
| Muerte a 28 días o disfunción orgánica persistente, principal | 40,8 % | 29,7 % | 1,28 (IC 95 % 0,99–1,65) |
| Muerte a 28 días | 15,0 % | 7,6 % | 1,96 (IC 95 % 1,32–2,90) |
| Muerte en el hospital | 23,3 % | 16,1 % | 1,44 (IC 95 % 1,03–2,00) |

Los autores concluyen que no reduce el resultado principal y que es posiblemente dañina.

**ABRUPT2.** Adultos con al menos un 25 % de superficie quemada y un 20 % de espesor total. Ringer lactato solo, o dos tercios de Ringer lactato y un tercio de albúmina al 5 %. Se paró con 99 pacientes por falta de reclutamiento, y 26 de los 51 del grupo de Ringer (51 %) pasaron a albúmina.

### Texto aprobado y aplicado, `QUE-01`

Viñeta nueva en `major-burns`, después de 2U-BU03:

> - **High-dose IV vitamin C, VICTORY 2026 (double-blind randomized trial, 24 burn centers, 238 adults with deep burns of at least 20% TBSA requiring grafting):** vitamin C 50 mg/kg IV every 6 h for 96 h was compared with placebo and the trial was stopped at the first interim analysis for futility/harm. Mortality at 28 days was 15.0% with vitamin C and 7.6% with placebo (adjusted RR 1.96, 95% CI 1.32--2.90); hospital mortality was 23.3% and 16.1% (adjusted RR 1.44, 95% CI 1.03--2.00). The primary outcome, 28-day death or persistent organ dysfunction, was 40.8% and 29.7% (adjusted RR 1.28, 95% CI 0.99--1.65). The authors conclude that it is possibly harmful ([10.1001/jama.2026.10616](https://doi.org/10.1001/jama.2026.10616)). [Safety note, not a guideline recommendation: do not use high-dose IV vitamin C for burn resuscitation outside a trial. The regimen above is the study intervention, not a prescription.]

### Texto aprobado y aplicado, `QUE-02`

Viñeta nueva en `major-burns`, después de 2U-BU02:

> - **Albumin during resuscitation, ABRUPT2 2026 (multicenter randomized trial, 99 adults, burns of at least 25% TBSA with at least 20% full thickness):** two thirds lactated Ringer's plus one third albumin 5% was compared with lactated Ringer's alone. The Ringer's group received on average 1.5 mL/kg/%TBSA more fluid at 24 h (95% CI 0.59--2.3) and 2.1 more at 48 h (95% CI 1.0--3.1), with no difference in mortality, time to healing or acute kidney injury. The trial stopped early for slow enrollment and 51% of the Ringer's group crossed over to albumin ([10.1097/SLA.0000000000007096](https://doi.org/10.1097/SLA.0000000000007096)). [Safety note: read from the abstract, whose wording mixes a difference and a ratio; the figures are taken here as differences. This supports less fluid, not better survival, and sets no albumin dose or start time.]

## Los nueve módulos sin cambios

| Módulo | Fuente | Comprobado el 24/12/2026 |
|---|---|---|
| `acute-liver-failure` | ACG 2023, [10.14309/ajg.0000000000002340](https://doi.org/10.14309/ajg.0000000000002340) | Sin guía nueva de ACG, AASLD ni EASL en la búsqueda. Dos ensayos pequeños, en «Detectado y no tocado» |
| `acute-mesenteric-ischemia` | ESVS 2025, [10.1016/j.ejvs.2025.06.010](https://doi.org/10.1016/j.ejvs.2025.06.010); WSES 2022, [10.1186/s13017-022-00443-x](https://doi.org/10.1186/s13017-022-00443-x) | Siguen vigentes. El consenso internacional de noviembre de 2026 está en el módulo como artículo en prensa; no se encontró la versión definitiva |
| `lower-gi-bleeding` | ESGE 2021; ACG 2023; ASGE 2026, [10.1016/j.gie.2026.06.046](https://doi.org/10.1016/j.gie.2026.06.046) | Corrección de ESGE sin efecto clínico conocido. El módulo ya cita ASGE con su número de enero de 2027 |
| `medication-selection-safety` | ISMP 2024; OMS; fichas de ácido tranexámico | Sin lista ISMP posterior a enero de 2024 en la búsqueda. Fichas de la AEMPS y etiqueta de EE. UU.: solo vía intravenosa, igual que el módulo. OMS: **no verificado** |
| `obstetric-emergencies` | ACOG PB 222; [NICE NG133](https://www.nice.org.uk/guidance/ng133) | Sin sustituto de PB 222 en la búsqueda. NG133, sin cambios desde abril de 2023. Web de ACOG: **no verificado** |
| `pediatric-emergencies` | ERC y RCUK 2025 | Página de RCUK de 27/10/2025, sin aviso de corrección. Guía pediátrica de ERC, sin corrección en PubMed |
| `sedoanalgesia` | ACEP 2026, partes 1 y 2; RCEM 2022 | Sin corrección ni edición posterior en la búsqueda |
| `smoke-inhalation-toxic-injury` | Ficha europea de Cyanokit; CDC; ABA | Ficha de la EMA de 16/12/2025: 5 g en 15 min, segunda dosis de 5 g, máximo 10 g; coincide. Página de los CDC: acceso denegado, **no verificado** hoy |
| `suicide-risk` | [NICE NG225](https://www.nice.org.uk/guidance/ng225) | Revisada el 16/08/2024 solo en su presentación. Sin cambios en la práctica |

**También en `toxicology`:** las 14 publicaciones EXTRIP, sin correcciones. Coinciden las fichas europeas de Cyanokit, Proveblue y Voraxaze. Las etiquetas de EE. UU. nuevas de DigiFab, Nithiodote, Anascorp, BAT y Chemet cambian solo formato, fabricante o dirección.

## Detectado y no tocado

- **`pediatric-toxicology`** usa el plazo de 1–2 h del Royal Children's Hospital para el carbón activado. Vence el 14/01/2027; se comparará con el consenso de 2026 al revisarlo.
- **ILCOR 2026**, resumen anual con soporte vital pediátrico, [10.1161/CIR.0000000000001473](https://doi.org/10.1161/CIR.0000000000001473), 05/11/2026. No leído. Se verá con los módulos de parada.
- **ABA 2025, transfusión en quemados**, [10.1093/jbcr/iraf021](https://doi.org/10.1093/jbcr/iraf021): umbral restrictivo de hemoglobina en adultos hospitalizados y tranexámico en la escisión. Es perioperatoria, no de la atención inicial.
- **Fallo hepático agudo.** Un ensayo abierto apoya la depuración renal continua precoz, sin diferencia de supervivencia a 28 días, [10.1111/apt.70794](https://doi.org/10.1111/apt.70794). Otro, de 40 adultos, no encontró menos mortalidad con recambio plasmático, 65 % en ambos grupos, [10.1016/j.jceh.2025.103178](https://doi.org/10.1016/j.jceh.2025.103178). El módulo ya sugiere la depuración precoz y mantiene el recambio detrás de ella.
- **Labetalol en el embarazo.** La ficha española (CIMA 89082) da perfusión desde 20 mg/h, doblando cada 30 min hasta 160 mg/h, y un total de 200 mg en bolos en la hipertensión grave. El módulo usa los bolos de ACOG con un máximo de 300 mg en 24 h. Son pautas distintas; unificarlas exige una decisión propia.
- **Emulsión lipídica en la toxicidad por anestésicos locales:** según el buscador, ASRA prevé actualizar su lista a principios de 2027. La de 2020 sigue vigente.
- **Intoxicación por tóxico desconocido**, RCEM y NPIS 2026, [10.1136/emermed-2025-215194](https://doi.org/10.1136/emermed-2025-215194): enfoque por síndromes tóxicos, compatible con el módulo.

## Ventana de revisión

Sin cambios: 30 días en los once. Tienen fecha 24/12/2026 y vencen el **23/01/2027**.

## Texto revisado

SHA-256 de cada sección, desde su `##` hasta el siguiente, en el tronco `8aaf375`, es decir, antes de aplicar los cambios.

| Módulo | SHA-256 |
|---|---|
| `acute-liver-failure` | `162aebebf985d9b285a84ed0910f2de900107be72627a9d7875518139fdcf861` |
| `acute-mesenteric-ischemia` | `b75effb63fc2a0a00fe321348de7da51735297960177a4f844eb8a870d377045` |
| `lower-gi-bleeding` | `53ffc1d6f0425bc4018f2eb6f26a7ac98cb4cf31cf9b1186befa791caa58d75b` |
| `major-burns` | `15a741e32d98577fb90f81aed210e819e62d77f490814e65dc5f4c560b1693d1` |
| `medication-selection-safety` | `0886521d7c02c94465b3c76aa3bee9a6bacaf26cff36e8578ed0d0eaac96b0ff` |
| `obstetric-emergencies` | `8892312318d6f628485883e01c1271d098e9b552ec54c26b7a6bcde9704d63cb` |
| `pediatric-emergencies` | `23df2a80ca348ceba761c8931599471141a082209ae6f878d50e5093b96488af` |
| `sedoanalgesia` | `e68d618adc9a49b9060484d43c03636ece9f58706e87e8ec213afca4759b1016` |
| `smoke-inhalation-toxic-injury` | `bd7ba129014370acc87f023c1131e46e3f1392b09951adaf1a82a3afbcfc7b6b` |
| `suicide-risk` | `725f0490f6f5e6bbc69f15f24cc57b52265a5cc1bd6e8445854ed3b2801df317` |
| `toxicology` | `e1240da7d2f086b8c7c293519f2cd3f3dbbc185f27815224a5de354a05b895b0` |

Después de aplicarlos cambian dos secciones; las otras nueve son idénticas:

| Módulo | SHA-256 |
|---|---|
| `major-burns` | `961fc5608d33f37c8400366b854ba1579321ca23d9787bb44fee1f86b9df1655` |
| `toxicology` | `dae3f2f4ad54853694d06bc5a4baa65c24e5236f0e822cc0b76fa56a7d4d7b7d` |

## Límites

- Un solo lector. Es una revisión de vigencia, no una segunda lectura independiente.
- Los suplementos largos de los once módulos no se han vuelto a cotejar línea a línea con sus fuentes.
- De los artículos, ensayos y consensos nuevos, solo el resumen de PubMed. El plazo del carbón activado para cada tóxico está en el texto completo, no leído.
- Contenido de las correcciones de WMS y ERC: desconocido.
- No comprobados hoy: OMS, CDC, ACOG, y las fichas de Dimaval, Legalon SIL y Viperfav.
- La búsqueda de correcciones de este lote no se ha repetido en los lotes 1 a 5.

**PDF que resolverían lo pendiente:** el consenso de carbón activado y las correcciones de WMS y de las dos guías ERC.

## Decisiones del propietario, 24/12/2026

Pregunta literal: «¿Aceptas las seis propuestas (N6-REF, QUE-01, QUE-02, TOX-01, TOX-02 y TOX-03) para que las aplique en el PR 373, que seguiría en borrador y sin fusionar? Puedes responder «sí a todo» o indicar cuáles no.». Respuesta literal: «sí a todo».

| ID | Pregunta | Respuesta | Efecto |
|---|---|---|---|
| `N6-REF-20261224` | ¿Renuevas sin cambiar su texto los nueve módulos sin cambios, y también `major-burns` y `toxicology`, con lo que aceptes de las demás? | SÍ | Fecha 24/12/2026 en los once |
| `QUE-01` | ¿Añades a `major-burns` el ensayo VICTORY y el aviso de no usar vitamina C intravenosa a dosis altas fuera de un ensayo? | SÍ | Una viñeta nueva |
| `TOX-01` | ¿Añades a `toxicology` el plazo de 2026 para el carbón activado, hasta 6 h en muchos tóxicos, sin dosis nueva? | SÍ | Una viñeta nueva y una nota en 2T-TX180 |
| `TOX-02` | ¿Anotas en 2T-TX14 la contradicción sobre dosis múltiples en glucósidos cardiacos, sin pauta y a decidir con Toxicología? | SÍ | Una nota en 2T-TX14 |
| `TOX-03` | ¿Avisas de que la guía WMS de víboras americanas tiene una corrección sin leer? | SÍ | Una viñeta nueva |
| `QUE-02` | ¿Añades a `major-burns` el ensayo ABRUPT2 sobre albúmina, sin dosis? | SÍ | Una viñeta nueva |

El registro queda igual: 129 verdes, 2 amarillos y 0 rojos. **Sigue abierto:** leer el consenso completo de carbón activado y la corrección de WMS, y comparar con ella las líneas 2T-TX127 a 2T-TX137.
