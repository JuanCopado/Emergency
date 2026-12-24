# Revisión de evidencia, lote 1 de enero: cardiovascular, aorta e ictus

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Verde significa marco de referencia aceptado, no exactitud ni autorización asistencial.

**Fecha:** 23/12/2026. **Estado:** aceptado por el propietario y aplicado; sin fusionar. Trece módulos que vencen el 12 y el 13/01/2027.

Preparación autorizada por el Dr. Juan Copado Ceballos el 23/12/2026, como PR en borrador: «si, empieza con el primer lote». El mismo día respondió «si si  si» a las tres preguntas del final. Ninguna de las dos respuestas autoriza la fusión ni el uso asistencial.

## Resultado

- **12 módulos:** ninguna fuente consultada obliga a cambiar su texto. Renovados el 23/12/2026. En `iv-antihypertensive-selection` solo cambian las citas de `2I-H172` a `2I-H179`.
- **`spontaneous-intracerebral-hemorrhage`: objetivo de presión cambiado y módulo en amarillo.** La guía AHA/ASA 2022 en la que se apoyaba su objetivo de presión fue reemplazada el 17/12/2026, cuatro días después del último cotejo.
- **Contradicción interna resuelta:** ese módulo elegía mantener la presión sistólica en 130–150 mm Hg, y `iv-antihypertensive-selection` ya recogía el objetivo nuevo, 130–140, en `2I-H172` a `2I-H178`.

## Hemorragia intracerebral: qué cambia

Fuente: guía AHA/ASA 2026, *Stroke*, en línea el 17/12/2026, [10.1161/STR.0000000000000541](https://doi.org/10.1161/STR.0000000000000541) (PubMed 43202381). Su resumen dice que reemplaza a la de 2022.

| Punto | Módulo antes | AHA/ASA 2026 | Valoración |
|---|---|---|---|
| Presión sistólica de entrada | 150–220 mm Hg | 140–220 (1/A). La sinopsis de la misma guía dice 150–220 | Discrepancia interna de la guía, también en la versión publicada |
| Objetivo | cerca de 140, mantener **130–150** | **130–140** en 30–60 min desde el inicio del tratamiento (1/A); 130 es el límite para detener el tratamiento | **Cambia** |
| Más de 220 mm Hg | sin pauta | bajada más lenta hasta 130–140, o reducción inicial menor del 30 % (160–180) (2a/B-NR) | **Falta** |
| ≥30 mL, NIHSS ≥20 o cirugía | individualizar, sin cifra | 130–140 puede ser razonable (2a/C-LD) | **Falta** |
| Velocidad | descenso temprano | más de 1 h si >220 mm Hg, >6 h de evolución, >30 mL o enfermedad renal crónica (figura 2, sin grado) | **Falta** |
| Reversión | inmediata | igual (1/C-LD), en ≤60 min desde la llegada (2a/C-LD) | Añade un plazo |
| Cerebelo | más de unos 15 mL o deterioro | ≥15 mL o deterioro (1/B-NR) | El límite exacto pasa a estar incluido |
| Cirugía supratentorial | solo posiciones ESO | opciones mínimamente invasivas y craneotomía guiada en pacientes seleccionados (1/B-R) | **Falta** |
| Límites de tratamiento | ESO: no antes de 24 h | aplazar nuevas órdenes de no reanimar ≥48 h si no hay voluntades previas documentadas (2a/B-NR) | **Falta** |
| Plaquetas, osmoterapia, corticoides, crisis, trombosis | — | — | Sin contradicción |

**Las guías vigentes no coinciden entre sí.** Todas estas posiciones están ya en el repositorio:

| Guía | Objetivo de presión sistólica | Dónde |
|---|---|---|
| AHA/ASA 2026, hemorragia intracerebral | 130–140 (1/A) | `2I-H172` |
| AHA/ACC 2025, hipertensión | 130 a <140; detener por debajo de 130 (2a/A) | `2I-H163` |
| ESO/EANS 2025, hemorragia intracerebral | <140 en <30 mL; no bajar activamente de 110 ni más de 70 mm Hg (consenso) | módulo |
| ESC 2024, hipertensión | 140–160 en las primeras 6 h (IIa/A) | `2I-H157` |
| ESH 2023, hipertensión | <140/90 puede considerarse en las primeras 6 h (II/B) | `2I-H160` |
| BIHS 2023, hipertensión | en general, 140–180 | `2I-H167` |

**Recomendación:** 130–140. Es la guía más reciente y específica, y usa datos individuales de 11.312 pacientes de los cuatro ensayos INTERACT. **En contra:** ESC 2024 y BIHS 2023 mantienen objetivos más altos, y en ATACH-II las bajadas grandes dieron más daño renal; por eso el texto propuesto conserva el límite de 130 y la bajada más lenta. El protocolo local prevalece.

**Comprobado:** las cifras y grados de `2I-H172` a `2I-H179`, escritos desde la prueba de autor, coinciden con la versión publicada. Se sustituye la etiqueta «author proof» por el DOI y se retiran los números de página, que eran los de la prueba.

### Texto aprobado y aplicado

Sustituye la línea que empezaba por «In adults with mild-to-moderate spontaneous ICH presenting with SBP 150--220 mm Hg»:

> In adults with spontaneous ICH presenting with SBP 140--220 mm Hg, start lowering as soon as possible, ideally within 6 hours of onset, and aim for SBP 130--140 mm Hg within 30--60 minutes of starting treatment (AHA/ASA 2026 §4.1: COR 1, LOE A); the greatest expected benefit is with NIHSS <20 and hematoma volume <30 mL. Treat 130 mm Hg as the stop-treatment threshold, and keep control smooth and sustained for several days. In mild-to-moderate ICH with SBP >220 mm Hg, lower more slowly toward 130--140 mm Hg, or by less than 30% initially (160--180 mm Hg) (COR 2a, LOE B-NR). With hematoma volume ≥30 mL, NIHSS ≥20 or surgical intervention and SBP 140--220 mm Hg, a 130--140 mm Hg target can be reasonable (COR 2a, LOE C-LD). Prefer reaching the target in more than 1 hour when SBP is >220 mm Hg, onset was >6 hours ago, volume is >30 mL or chronic kidney disease is present (Figure 2, ungraded). Individualize in impending herniation or suspected malperfusion; this target must not be transferred to traumatic intracranial hemorrhage.

También se actualizan la nota `2N-I28`, que atribuía el objetivo a la guía de 2022, y la cita de `2I-H172` a `2I-H179`. No cambia ninguna dosis, dilución ni velocidad de infusión. El aviso anterior, «lowering below 130 mm Hg can be harmful», queda sustituido por el límite explícito de 130 mm Hg para detener el tratamiento.

### Pendiente de conciliar, motivo del amarillo

- Plazo de reversión (≤60 min), cirugía supratentorial, límite exacto del cerebelo y límites de tratamiento, según la tabla anterior.
- Dos enlaces de la app siguen apuntando a la guía de 2022: evacuación cerebelosa y profilaxis de trombosis.
- `anticoagulation-reversal` cita la guía de 2022 para el concentrado de protrombina según INR (`procedures-pharmacology.md`). Corresponde a su propio lote.

## Fuentes de los otros doce módulos

| Módulo | Fuente principal | Comprobado el 23/12/2026 |
|---|---|---|
| `acute-coronary-syndrome` | ESC 2023, [ehad191](https://doi.org/10.1093/eurheartj/ehad191); ACC/AHA 2025, [1309](https://doi.org/10.1161/CIR.0000000000001309) | Correcciones leídas: [ehad870](https://doi.org/10.1093/eurheartj/ehad870), [1328](https://doi.org/10.1161/CIR.0000000000001328) y [1397](https://doi.org/10.1161/CIR.0000000000001397). La enoxaparina i.v. en ICP es 0,3 mg/kg, como ya imprime el módulo. |
| `pulmonary-embolism` | AHA/ACC 2026, [1415](https://doi.org/10.1161/CIR.0000000000001415) | [Corrección](https://doi.org/10.1161/CIR.0000000000001462) de la tabla 4, sin efecto. Dos ensayos no citados; ver abajo. |
| `hypertensive-emergencies` | AHA/ACC 2025, [1356](https://doi.org/10.1161/CIR.0000000000001356); ESC 2024 | [Corrección de mayo de 2026](https://doi.org/10.1161/CIR.0000000000001448): labetalol cada 10 min, no cada 2. |
| `iv-antihypertensive-selection` | ESC 2024, ESH 2023, BIHS 2023 y fichas | El módulo ya imprime cada 10 min. [ehaf031](https://doi.org/10.1093/eurheartj/ehaf031) corrige la fentolamina (bolo de 5 mg cada 10 min): `2I-H015` ya usa el valor corregido. [ehaf659](https://doi.org/10.1093/eurheartj/ehaf659) trata de preeclampsia, sin efecto. |
| `acute-heart-failure` | ESC 2026, [ehag100](https://doi.org/10.1093/eurheartj/ehag100) | [Corrección ehag1025](https://doi.org/10.1093/eurheartj/ehag1025), del 21/12/2026: umbrales de péptidos natriuréticos y otros. El módulo no imprime esos valores. |
| `cardiogenic-shock` | ACC 2025, [10.1016/j.jacc.2025.02.018](https://doi.org/10.1016/j.jacc.2025.02.018); SCAI 2022 | Sin sustitución. Consenso europeo de criterios diagnósticos de 2026 ([zuag100](https://doi.org/10.1093/ehjacc/zuag100)): solo se registra. |
| `acute-aortic-syndrome` | ESC 2024; ACC/AHA 2022; EACTS/STS 2024 | Leídas las dos correcciones de EACTS/STS que el módulo daba por no leídas ([ezae235](https://doi.org/10.1093/ejcts/ezae235), [ezag194](https://doi.org/10.1093/ejcts/ezag194)): sin efecto. Guía ESVS 2026 no citada; ver abajo. |
| `cardiac-tamponade-pericardial-emergency` | ESC 2025, ehaf192 | Sin sustitución ni corrección en los listados revisados. |
| `critical-valvular-disease` | ESC/EACTS 2025, ehaf194; ACC/AHA 2020 | [ehag625](https://doi.org/10.1093/eurheartj/ehag625) (clases NYHA II–IV en §9.2.4.2) y [ezag193](https://doi.org/10.1093/ejcts/ezag193): sin efecto. |
| `infective-endocarditis` | ESC 2023, ehad193; AHA 2026, [1466](https://doi.org/10.1161/CIR.0000000000001466) | [Corrección de noviembre de 2026](https://doi.org/10.1161/CIR.0000000000001496), no citada: el módulo ya imprime los valores corregidos. [ehad625](https://doi.org/10.1093/eurheartj/ehad625) queda superada por [ehae877](https://doi.org/10.1093/eurheartj/ehae877), ya aplicada (amoxicilina 12 g/día). |
| `abdominal-aortic-aneurysm` | ESVS 2024, [10.1016/j.ejvs.2023.11.002](https://doi.org/10.1016/j.ejvs.2023.11.002) | Sin sustitución. La guía ESVS 2026 cubre la aorta torácica descendente y toracoabdominal, no la abdominal aislada. |
| `acute-ischemic-stroke` | AHA/ASA 2026, [0513](https://doi.org/10.1161/STR.0000000000000513) | [Corrección de julio de 2026](https://doi.org/10.1161/STR.0000000000000530): comprobados los puntos sobre adrenalina, alteplasa, hipodensidad, traumatismo, ABCD2 y disfagia; ya recogidos. Una [carta](https://doi.org/10.1161/STROKEAHA.126.056478) propone otros cambios en la selección para trombectomía; no es corrección oficial y no se ha leído. |

**Fichas de producto.** Labetalol (DailyMed, versión 13, 15/06/2026) coincide con la citada. Nicardipino (versión 2, 21/04/2026), Cleviprex (Estados Unidos, versión 4, 18/11/2022; CIMA 76595, 26/12/2024) y Trandate (CIMA 55318, 03/07/2024): son las versiones publicadas hoy, sin problemas de suministro en CIMA. No se releyeron completas.

### Evidencia nueva que no obliga a cambiar

- **Embolia pulmonar de riesgo intermedio.** HI-PEITHO, [10.1056/NEJMoa2516567](https://doi.org/10.1056/NEJMoa2516567): fibrinólisis por catéter, episodio principal a 7 días 4,0 % frente a 10,3 %; hemorragia mayor 4,1 % frente a 2,2 % (p = 0,32). PEITHO-3, [10.1016/S0140-6736(26)02412-8](https://doi.org/10.1016/S0140-6736(26)02412-8), 14/12/2026: alteplasa i.v. a dosis reducida, no superior a placebo (4 % frente a 5 %; p = 0,29), con hemorragia grave en 6 pacientes frente a 0. Concuerdan con el módulo: reperfusión seleccionada y ninguna fibrinólisis sistémica habitual en el paciente estable. El módulo solo cita PRAGUE-26.
- **Disección de tipo B.** ESVS 2026, [10.1016/j.ejvs.2025.12.050](https://doi.org/10.1016/j.ejvs.2025.12.050): sistólica <120 mm Hg y frecuencia <60 lpm; endoprótesis inmediata si es complicada (I/C); tratamiento médico si no lo es (IIa/C). Concuerda. Difiere en grado: la endoprótesis en la no complicada de alto riesgo baja a IIb, y en úlcera o hematoma complicados es «debería considerarse».

## Ventana de revisión

No se propone ampliarla. Con 30 días, lo que se renueve hoy vence el **22/01/2027**, y otros 93 módulos vencen entre el 12 y el 14/01. Es mucha carga, pero en los diez días desde el último cotejo se publicaron en este lote una guía que cambia un objetivo, una corrección de guía y un ensayo mayor.

**Hecho:** la vigilancia semanal del repositorio no lo habría detectado. Su flujo no está en `main`, GitHub no lo registra y no hay ningún informe guardado. Además, su lista de ocho fuentes no incluye a la AHA. El 16/11/2026 se anotó una vigilancia externa; su estado actual es **desconocido**.

**Recomendación:** activar primero una búsqueda semanal que funcione y decidir después la ventana.

## Texto revisado

SHA-256 de cada sección, desde su `##` hasta el siguiente, en el tronco `a857631`, es decir, antes de aplicar los cambios.

| Módulo | SHA-256 |
|---|---|
| `acute-coronary-syndrome` | `e97f5561654cc4b274c1d96b31594e65aaf743bdcdcded329d2828d6ed402df7` |
| `pulmonary-embolism` | `db3d55cd93bfca379649639ca8f3abb76056be60f604336fd05da79ca4284aa7` |
| `hypertensive-emergencies` | `028bcab4c415ad860386d5fa71d2354ff4f4afe49b2507f184151af54542aec6` |
| `iv-antihypertensive-selection` | `7c53cc73ecfb3ce64f622ba5f9c6c23e14963d0b66564e176f7872215592e317` |
| `acute-heart-failure` | `ca99f8dee9f5eed5094b1a4175ce7d481bb2ba6241ccb6a63e1ee3f9990a746b` |
| `cardiogenic-shock` | `cec8eb9828b026a5c5f881f9ca7de11062e1c514202fd3eed5b900148dd14876` |
| `acute-aortic-syndrome` | `cde8b0f5840f930216dbd8757d1380bc96f5242922d43a0479d0e89fa10d3df6` |
| `cardiac-tamponade-pericardial-emergency` | `192ad1cfaadedea8bf98cc72509e2c358413ddc58eb10f81c030f1ad195140e9` |
| `critical-valvular-disease` | `a95b01706fe44c31c069555d8f7742687e57189694ee9f084f252bd491bba1bc` |
| `infective-endocarditis` | `e50f024c0902a14e43c8c352edccbf7841e237c423a570d8d08b3d44d7a41e29` |
| `abdominal-aortic-aneurysm` | `7eea4f52452cd4bad9b49cdd0513ced878fda0b675a05ca8e4d111342a20c57e` |
| `acute-ischemic-stroke` | `33d9cc786346bd5aa034c5e5200732da0acaae0c54a3a379d5748c3af3442d04` |
| `spontaneous-intracerebral-hemorrhage` | `86ad5cf9ca196378f408fe29c93d1fe85e6a1fc3b8e61c1b6c7bcf42a8d62789` |

Después de aplicarlos cambian dos secciones; las otras once son idénticas:

| Módulo | SHA-256 |
|---|---|
| `iv-antihypertensive-selection` | `216cf57030af84198728d7ba9620d53ae7cc987ee9c0c010ecd752071e0261d7` |
| `spontaneous-intracerebral-hemorrhage` | `d3ab0194e999e5cc4841d3d7c738276335625569558d6fb465c41673e796d67a` |

## Límites

- Es una revisión de vigencia: qué guía sigue en vigor, qué se ha corregido y si contradice el texto. Las guías ya cotejadas el 13 y el 14/12/2026 no se releyeron completas.
- De la guía de hemorragia intracerebral se leyeron el resumen, las novedades y las recomendaciones hasta la página 66 de 104, con un solo lector. Está en línea antes de su número definitivo; puede cambiar la paginación.
- Los datos de artículos proceden de PubMed. Las páginas de editores se leyeron con Firecrawl. PEITHO-3 y HI-PEITHO, solo en resumen.
- En PubMed se revisaron los títulos de cada búsqueda, no la totalidad de la literatura.
- No se añade texto de guías ESC, por la decisión sobre su licencia registrada en #209.

## Decisiones del propietario, 23/12/2026

Respuesta literal: «si si  si».

| ID | Pregunta | Respuesta | Efecto |
|---|---|---|---|
| `CN1-REF-20261223` | ¿Aceptas la referencia de los doce módulos, sin cambios de texto? | SÍ | Fecha 23/12/2026; próxima revisión, hasta el 22/01/2027 |
| `HIC-PA-01` | ¿Sustituyes el objetivo de 130–150 por el texto propuesto (130–140)? | SÍ | Cambia esa línea y se actualizan las citas |
| `HIC-REF-01` | ¿Registras AHA/ASA 2026 en lugar de la de 2022 y dejas el módulo en amarillo hasta conciliar reversión, cirugía y límites de tratamiento? | SÍ | Queda en 127 verdes y 4 amarillos |

**Sobre `HIC-REF-01`:** se sigue el precedente de `headache-sah` (U-01, 17/12/2026). La [política](../references/update-policy.md) reserva el rojo para una guía nueva que sustituye lo guardado o un umbral que ya no se sostiene. Con `HIC-PA-01` aceptada, el umbral queda corregido y el amarillo describe lo pendiente. La fecha de revisión del módulo no se renueva: sigue en el 13/12/2026.
