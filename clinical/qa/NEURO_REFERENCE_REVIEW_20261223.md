# Revisión de evidencia, lote 2 de enero: neurológico y reversión de anticoagulantes

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Verde significa marco de referencia aceptado, no exactitud ni autorización asistencial.

**Fecha:** 23/12/2026. **Estado:** aceptado por el propietario y aplicado; sin fusionar. Siete módulos que vencían el 12/01/2027.

Preparación autorizada por el Dr. Juan Copado Ceballos el 23/12/2026: «Si», a la pregunta de empezar el lote 2 en un PR en borrador. El mismo día respondió «sí a todo» a las seis preguntas del final. Ninguna de las dos respuestas autoriza la fusión ni el uso asistencial.

## Resultado

- **Cuatro módulos sin cambios de texto:** `status-epilepticus`, `cns-infection`, `acute-spinal-cord-compression` y `cauda-equina-conus-emergency`. Ninguna fuente consultada los contradice. Renovados.
- **`anticoagulation-reversal`:** las dosis se mantienen. Se actualiza una cita de 2022 y se añade un aviso de la ficha de idarucizumab que faltaba.
- **`spontaneous-intracerebral-hemorrhage`:** AHA/ASA 2026 cambia o añade cuatro puntos. Con ellos aplicados, el módulo vuelve a verde.
- **`headache-sah`:** el módulo no decía nada de la hidrocefalia ni del hematoma con efecto masa, dos urgencias en las que las dos guías coinciden. También faltaban el tratamiento del aneurisma y la isquemia cerebral diferida. Con los cuatro añadidos, vuelve a verde.

## Hemorragia intracerebral

Fuente: AHA/ASA 2026, [10.1161/STR.0000000000000541](https://doi.org/10.1161/STR.0000000000000541), en línea el 17/12/2026. El objetivo de presión ya se cambió en el lote 1 (`HIC-PA-01`).

| Punto | Módulo antes | AHA/ASA 2026 | Valoración |
|---|---|---|---|
| Reversión | inmediata, sin plazo | lo antes posible (1/C-LD); iniciarla en ≤60 min desde la llegada (2a/C-LD) | Añade un plazo |
| Cerebelo | volumen «above about 15 mL» | ≥15 mL, deterioro, compresión del tronco o hidrocefalia obstructiva: evacuación urgente (1/B-NR, mortalidad) | **Cambia** el límite |
| Drenaje ventricular solo, en cerebelo | sin aviso | en teoría puede ser perjudicial, sobre todo con cisternas basales comprimidas (texto de apoyo) | **Falta** |
| Límites de tratamiento | solo ESO: 24 h | aplazar ≥48 h las nuevas órdenes de no reanimar o la retirada de soporte, si no hay voluntades previas documentadas (2a/B-NR) | **Falta** |
| Cirugía supratentorial | solo posiciones ESO | evacuación mínimamente invasiva o craneotomía guiada en pacientes seleccionados (1/B-R) | **Falta** |
| Plaquetas y antiagregantes | sin rutina; excepción quirúrgica | daño sin cirugía urgente (3 Harm/B-R); puede considerarse con ella (2b/C-LD) | Concuerda; cierra la comparación pendiente con AHA de `2N-I11` |
| Trombosis, osmoterapia, corticoides, crisis | — | — | Sin contradicción |

**Discrepancias que se conservan a la vista**

- **Cerebelo:** ESO/EANS 2025 usa >15 mL (débil, certeza muy baja); 15 mL exactos solo quedan incluidos en AHA (`2N-I16`, `2N-I27`).
- **Límites de tratamiento:** ESO/EANS 2025 pide al menos 24 h, por consenso (`2N-I05`).
- **Cirugía supratentorial:** AHA da clase 1 y ESO/EANS 2025, una sugerencia débil con certeza baja (`2N-I13`). La propia AHA apoya su clase 1 en un solo ensayo de alta calidad y metaanálisis. El plazo «less than 24–48 h» es ambiguo en el original y se copia igual.

### Texto aprobado y aplicado, `HIC-02`

Se añade al final de la línea que empieza por «Stop antithrombotic drugs and activate agent-specific reversal immediately»:

> When reversal is indicated, start it as soon as possible after diagnosis (AHA/ASA 2026 §4.2.1: COR 1, LOE C-LD) and within 60 minutes of emergency department arrival (COR 2a, LOE C-LD).

Sustituye la línea que empieza por «Seek immediate neurosurgical/neurocritical input»:

> Seek immediate neurosurgical/neurocritical input. In cerebellar ICH with neurologic deterioration, brainstem compression and/or hydrocephalus from ventricular obstruction, or hematoma volume ≥15 mL, obtain urgent neurosurgical evaluation for evacuation with or without external ventricular drainage; evacuation is recommended over medical management alone to reduce mortality (AHA/ASA 2026 §5.1.4: COR 1, LOE B-NR), while functional benefit is uncertain. Do not rely on external ventricular drainage alone in cerebellar ICH with hydrocephalus: it is potentially harmful in theory, especially with compressed basal cisterns (supporting text, ungraded). Use ventricular drainage when hydrocephalus contributes to a decreased level of consciousness, or for large intraventricular hemorrhage with impaired consciousness, to reduce mortality (§4.5 and §5.1.2: COR 1, LOE B-NR), according to specialist assessment.

Línea nueva, antes de `2N-I05`:

> In patients without pre-existing documented requests to limit life-sustaining therapy, provide initial aggressive care and postpone new do-not-attempt-resuscitation (DNAR) orders or withdrawal of medical support for at least 48 hours (AHA/ASA 2026 §6.2: COR 2a, LOE B-NR). DNAR status applies solely to resuscitation and must not limit other medical or surgical interventions unless the patient or surrogate explicitly says so (COR 3: Harm, LOE B-NR).

En `2N-I11`, «the AHA/NCS comparison remains pending» pasa a «AHA/ASA 2026 §4.2.2 agrees with the retained line (COR 3: Harm, LOE B-R, without planned emergency surgery; COR 2b, LOE C-LD, before emergency neurosurgery); the NCS comparison remains pending».

En la app, los dos enlaces que aún llevan a la guía de 2022 (evacuación cerebelosa y profilaxis de trombosis, `app/src/clinical-guides/evidenceLinks.json`) pasan al DOI de la de 2026. La de 2026 mantiene la compresión neumática desde el día del diagnóstico (1/B-R) y la heparina a dosis baja a las 24–48 h (2b/C-LD).

### Texto aprobado y aplicado, `HIC-CIR-01`

Línea nueva, antes de `2N-I12`:

> Supratentorial surgery is a specialist decision, never an automatic order; refer early, because eligibility is time-limited. AHA/ASA 2026 recommends, to improve functional outcome over medical management alone, minimally invasive evacuation (§5.1.1: within "less than 24--48 h" of onset) or craniotomy with stereotactic guidance (§5.1.3: within 24 h) in lobar ICH of 30--80 mL with GCS 5--14, age <80 years and no baseline disability (mRS 0--1); the minimally invasive recommendation also requires a moderate to severe deficit (both COR 1, LOE B-R). In supratentorial ICH of 30--80 mL with GCS 5--14 and age <80 years, minimally invasive evacuation can be useful to reduce mortality (COR 2a, LOE B-R). In deteriorating lobar ICH <100 mL with GCS >7, craniotomy within 48 h might be considered as a lifesaving measure (COR 2b, LOE C-LD). Functional benefit is uncertain in deep ICH with either technique (COR 2b, LOE B-R).

## Hemorragia subaracnoidea

Fuentes: ESO/EANS/ESMINT 2026, [10.1093/esj/aakag043](https://doi.org/10.1093/esj/aakag043), y AHA/ASA 2023, [10.1161/STR.0000000000000436](https://doi.org/10.1161/STR.0000000000000436). NICE NG228 (2022) no tiene actualización.

| Punto | Módulo antes | ESO/EANS/ESMINT 2026 | AHA/ASA 2023 | Valoración |
|---|---|---|---|---|
| Antifibrinolíticos, nimodipino, presión, plazo de 24 h, volumen del centro | recogidos | — | — | Conciliados; sin cambios |
| Hematoma con efecto masa | **nada** | clipaje y evacuación inmediatos (consenso, 11/13) | evacuación urgente si es recuperable (1/B-R) | **Falta; coinciden** |
| Hidrocefalia sintomática | **nada** | drenaje si baja la conciencia (consenso, 13/13) | derivación urgente (1/B-NR) | **Falta; coinciden** |
| Coiling o clipaje | nada | coiling si WFNS I–III y ambos son viables (fuerte, certeza alta) | coiling: 1/A en circulación anterior con buen grado; 1/B-R en posterior | **Falta; coinciden** |
| Estatinas y magnesio i.v. | nada | en contra (fuerte, certeza moderada) | sin beneficio (3/A) | **Falta; coinciden** |
| Diagnóstico de isquemia cerebral diferida | nada | sin recomendación; consenso: TC y TC de perfusión | angio-TC o TC de perfusión (2a/B-NR) | **Falta** |
| Doppler transcraneal | nada | sin sugerencia (10/13) | razonable (2a/B-NR) | **Difieren** |
| EEG continuo si no es valorable | solo AHA | no de rutina (13/13) | razonable (2a/B-NR) | **Difieren** |

**Profilaxis anticonvulsiva.** Hay una guía nueva de la Neurocritical Care Society, de 2026, que no está en el repositorio: [10.1007/s12028-026-02614-z](https://doi.org/10.1007/s12028-026-02614-z). Admite usarla o no (condicional, certeza baja) y no distingue entre levetiracetam y fenitoína o fosfenitoína (condicional, certeza muy baja). AHA/ASA 2023 desaconseja la fenitoína por daño (3 Harm/B-NR). **Recomendación:** mantener la línea de AHA, que es la más prudente, y mostrar la otra como posición distinta.

### Texto aprobado y aplicado, `HSA-01`

Viñeta nueva, después de «Initial confirmed-aSAH management»:

> **Hydrocephalus and space-occupying hematoma (emergency neurosurgical call):** in aSAH with acute symptomatic hydrocephalus, perform urgent CSF diversion by external ventricular drain and/or lumbar drainage (**AHA/ASA 2023 §8.4 rec 1: COR 1, LOE B-NR**). **ESO/EANS/ESMINT 2026 (PICO 7)** makes no evidence-based recommendation (very low certainty); by **expert consensus** it suggests CSF drainage when radiological hydrocephalus coexists with a decreased level of consciousness (13/13), an external ventricular drain when it is obstructive (13/13), lumbar drainage or repeated lumbar punctures as first choice when it is communicating (11/13), and no drainage when consciousness is normal (12/13). [Safety note, not printed as such in either guideline: do not use lumbar drainage or lumbar puncture with obstructive hydrocephalus or a space-occupying hematoma.] In a salvageable patient with depressed consciousness from a large intraparenchymal hematoma, perform emergency clot evacuation to reduce mortality (**AHA/ASA 2023 §7 rec 5: COR 1, LOE B-R**); **ESO/EANS/ESMINT 2026** suggests immediate aneurysm clipping and hematoma removal when a poor or worsening condition is caused by a space-occupying intracerebral or subdural hematoma (**expert consensus, 11/13**).

La nota entre corchetes es una **inferencia de seguridad**, no una cita: ninguna de las dos guías la imprime así.

### Texto aprobado y aplicado, `HSA-02`

Dos viñetas nuevas a continuación:

> **Aneurysm treatment (specialist team decision):** when both techniques are suitable, primary coiling is preferred over clipping: **AHA/ASA 2023** in good-grade anterior-circulation aneurysms for 1-year functional outcome (§7 rec 9: COR 1, LOE A), with both techniques reasonable for long-term outcome (§7 rec 10: COR 2a, LOE B-R), and in posterior-circulation aneurysms amenable to coiling (§7 rec 4: COR 1, LOE B-R); **ESO/EANS/ESMINT 2026 PICO 3a** in WFNS I--III, either circulation (strong recommendation, high certainty). Do not use stents or flow diverters in a ruptured saccular aneurysm amenable to coiling or clipping (**AHA/ASA 2023 §7 rec 13: COR 3: Harm, LOE B-NR**).

> **Delayed cerebral ischemia (DCI):** reassess neurologic status frequently (**AHA/ASA 2023 §8.1 rec 2: COR 1, LOE B-NR**). With suspected vasospasm or a limited examination, CTA or CT perfusion can be useful (**AHA/ASA 2023 §8.2 rec 1: COR 2a, LOE B-NR**). **ESO/EANS/ESMINT 2026 PICO 6a** makes no evidence-based recommendation; by expert consensus it suggests noncontrast CT plus CT perfusion on clinical deterioration (11/13), and at least once between days 4 and 14 in patients who cannot be assessed and are at high risk (10/13). Do not give statins or intravenous magnesium routinely (**AHA/ASA 2023 §8.3 recs 6--7: COR 3: No Benefit, LOE A**; **ESO/EANS/ESMINT 2026 PICO 4: strong recommendation against**, moderate certainty, also covering tirilazad and endothelin receptor antagonists). Intra-arterial vasodilators and angioplasty are specialist rescue options only (**AHA/ASA 2023 §8.3 recs 4--5: COR 2b, LOE B-NR**; **ESO/EANS/ESMINT 2026 PICO 5b: no recommendation**). For induced hypertension in symptomatic DCI, ESO/EANS/ESMINT 2026 (PICO 5a) also makes no recommendation; by consensus it is considered only with the aneurysm treated and after standard therapy has failed. **Differences shown without choosing between them:** transcranial Doppler is reasonable for AHA/ASA 2023 (§8.2 rec 2: COR 2a, LOE B-NR), while ESO/EANS/ESMINT 2026 gives no suggestion (10/13); continuous EEG can be useful for AHA/ASA 2023 to predict DCI in high-grade aSAH (§8.2 rec 3: COR 2a, LOE B-NR) and is reasonable to detect seizures in the situations listed below (§8.5 rec 1), while ESO/EANS/ESMINT 2026 does not suggest its routine use in patients who cannot be assessed (expert consensus, 13/13).

En «Fluid status and seizure management» se añade, al final de la comparación sobre anticonvulsivos:

> **NCS 2026** ([10.1007/s12028-026-02614-z](https://doi.org/10.1007/s12028-026-02614-z)), in patients without prior seizures, suggests that prophylaxis may be used or withheld (conditional, low certainty), with either levetiracetam or phenytoin/fosphenytoin (conditional, very low certainty) and an individualized duration (conditional, moderate certainty). This does not replace the AHA/ASA 2023 warning above against phenytoin.

## Reversión de anticoagulantes

| Punto | Comprobado el 23/12/2026 | Valoración |
|---|---|---|
| Concentrado de protrombina en hemorragia intracerebral | AHA/ASA 2026: 10–20 UI/kg si INR 1,3–1,9 (2b) y 25–50 UI/kg si INR ≥2,0 (1). Vitamina K 10 mg i.v. (1) | Mismas cifras; **solo cambia la cita** |
| Idarucizumab | EMA, ficha de 23/04/2026, §4.2: 5 g, y segunda dosis de 5 g en casos definidos | Coincide |
| Idarucizumab, avisos | [CIMA 1151056001](https://cima.aemps.es/cima/publico/detalle.html?nregistro=1151056001), §4.4: 4 g de sorbitol por dosis; riesgo grave en intolerancia hereditaria a la fructosa | **Falta en el módulo** |
| Andexanet | EMA: autorizado, condicional, ficha de 14/11/2025. La revocación de la licencia en Estados Unidos (91 FR 79711, 04/12/2026) ya está en el módulo | Sin cambios |
| Protamina | DailyMed, Fresenius Kabi, versión 6 (14/02/2025): no más de 50 mg en 10 min. [CIMA 86529](https://cima.aemps.es/cima/publico/detalle.html?nregistro=86529), LEO Pharma: el mismo máximo | Coincide |
| BSH 2026, andexanet | [10.1111/bjh.70509](https://doi.org/10.1111/bjh.70509): corrección de mayo de 2026, solo de afiliación | Sin efecto |
| CHEST 2026 | [10.1016/j.chest.2026.11.048](https://doi.org/10.1016/j.chest.2026.11.048): siete recomendaciones condicionales | No contradice; **solo resumen** |

**Dato para Farmacia, sin cambio propuesto:** según la ficha de LEO Pharma, 10 mg de protamina neutralizan unas 1.400 UI de heparina, es decir, 1 mg por cada 140 UI. El módulo usa 1 mg por cada 100 U, la referencia de la ficha estadounidense. La equivalencia depende del producto.

**Coincidencia con otro PR:** el 346, de otra sesión y aún abierto, corrige en este módulo la selección de dosis de andexanet de la ACC (`2M-AR14` y `2M-AR15`). No toca las líneas de este expediente. El que se fusione segundo tendrá que recalcular los hashes.

### Texto aprobado y aplicado, `REV-01`

- En la línea «Hemorragia vital/mayor», «Para ICH, AHA/ASA 2022:» pasa a «Para ICH, AHA/ASA 2026 ([10.1161/STR.0000000000000541](https://doi.org/10.1161/STR.0000000000000541)):». El resto queda igual.
- En la línea de andexanet se corrigen dos espacios: «el18/12/2025» y «desde22/12/2025».
- Línea nueva en «Dabigatrán»:

> **Aviso de idarucizumab (Praxbind §4.4):** la dosis de 5 g contiene **4 g de sorbitol**. En la **intolerancia hereditaria a la fructosa**, el sorbitol parenteral se ha asociado a hipoglucemia, hipofosfatemia, acidosis metabólica, hiperuricemia, insuficiencia hepática aguda y muerte: valorar el riesgo frente al beneficio urgente y, si se administra, intensificar la vigilancia durante la exposición y las 24 h siguientes.

## Los cuatro módulos sin cambios

| Módulo | Fuente | Comprobado el 23/12/2026 |
|---|---|---|
| `status-epilepticus` | [NICE NG217](https://www.nice.org.uk/guidance/ng217) | Actualizada el 05/08/2026 (sultiamo); el estado epiléptico no cambia. El registro pasa de «Jan2025» a «Aug2026». ACEP 2024: sin edición nueva encontrada, **no verificado** en su web. |
| `cns-infection` | OMS 2025; EAN/ESCMID 2026, [10.1111/ene.70647](https://doi.org/10.1111/ene.70647) | Sin edición posterior de la OMS; su [manual práctico](https://www.who.int/publications/i/item/9789240121027), del 26/05/2026, desarrolla esa guía. Las recomendaciones de EAN/ESCMID concuerdan; se registra su DOI, que faltaba. La guía británica de encefalitis del adulto, [10.1016/j.jinf.2026.106873](https://doi.org/10.1016/j.jinf.2026.106873), no lo contradice. |
| `acute-spinal-cord-compression` | [NICE NG234](https://www.nice.org.uk/guidance/ng234) | Última revisión, 19/03/2026, solo de presentación. RM en ≤24 h, dexametasona 16 mg y 8 Gy coinciden con el módulo. Consenso español de 2026, [10.1007/s12094-026-04345-1](https://doi.org/10.1007/s12094-026-04345-1): no contradice; **solo resumen**. |
| `cauda-equina-conus-emergency` | GIRFT, marzo de 2026 | Sigue vigente. Consenso Delphi de Estados Unidos, [10.1016/j.wneu.2026.125446](https://doi.org/10.1016/j.wneu.2026.125446): no obliga a cambiar. |

## Ventana de revisión

Sin cambios: 30 días. Lo renovado hoy vence el **22/01/2027**.

## Texto revisado

SHA-256 de cada sección, desde su `##` hasta el siguiente, en el tronco `6155ac5`, es decir, antes de aplicar los cambios.

| Módulo | SHA-256 |
|---|---|
| `spontaneous-intracerebral-hemorrhage` | `d3ab0194e999e5cc4841d3d7c738276335625569558d6fb465c41673e796d67a` |
| `headache-sah` | `e4a19931254a4c3d002bc68a8a512404aec3cf4b55d6598296f3e2c4a606022b` |
| `anticoagulation-reversal` | `fa9507273fec41737652fc8cda818540617438a58c40bf808235f26af493d044` |
| `status-epilepticus` | `05ffd0c222e0b965bb69a5f33705e980eed5d0696c3938f62c364b17176945b1` |
| `cns-infection` | `3c6154f9ffc9a9fbc984fc36cc7df770d13a823221f85a79d48ab81b99ac1648` |
| `acute-spinal-cord-compression` | `8124e4a7bd37854a7f35c84b049ca1459eb1419178146f3cf8013ea3ec5fbee2` |
| `cauda-equina-conus-emergency` | `1edf0a1dd925cd7d2b0ba3ed6d3f592b19b7b5617bdd15c4e8045ab442899e1d` |

Después de aplicarlos cambian tres secciones; las otras cuatro son idénticas:

| Módulo | SHA-256 |
|---|---|
| `spontaneous-intracerebral-hemorrhage` | `13d2131c2dafd4129b6b8cc8b36e3e8c5198a0f91ac608aa06ae4344eb126a9b` |
| `headache-sah` | `17a779a9dc24b021969b498c776156e3fb7d4dc6d732ae9665b95e7773a50738` |
| `anticoagulation-reversal` | `f03c29b69e98ef1eff5a9a8f54817a61e003a4ca9f0a59c6d438942765157767` |

## Límites

- Un solo lector. Es una revisión de vigencia: qué guía sigue en vigor, qué ha cambiado y si contradice el texto. No es una segunda lectura independiente.
- De AHA/ASA 2026 se leyeron el resumen, las novedades y las recomendaciones hasta la página 66 de 104. Está en línea antes de su número definitivo.
- CHEST 2026 y el consenso español de compresión medular, solo en resumen. La guía británica de encefalitis infantil, no leída.
- Los datos de artículos proceden de PubMed. Se revisaron los títulos de cada búsqueda, no toda la literatura.
- No se añade texto de guías ESC (#209).

## Decisiones del propietario, 23/12/2026

Respuesta literal: «sí a todo».

| ID | Pregunta | Respuesta | Efecto |
|---|---|---|---|
| `N2-REF-20261223` | ¿Renuevas `status-epilepticus`, `cns-infection`, `acute-spinal-cord-compression` y `cauda-equina-conus-emergency` sin cambiar su texto? | SÍ | Fecha 23/12/2026; próxima revisión, hasta el 22/01/2027 |
| `REV-01` | ¿Actualizas la cita, añades el aviso de fructosa del idarucizumab y renuevas `anticoagulation-reversal`? | SÍ | Ninguna dosis cambia |
| `HIC-02` | ¿Aceptas el plazo de reversión de 60 min, el cerebelo desde 15 mL inclusive con el aviso sobre el drenaje solo, y aplazar 48 h los límites de tratamiento? | SÍ | Cambian tres puntos y los dos enlaces de la app |
| `HIC-CIR-01` | ¿Añades los criterios de cirugía supratentorial de AHA/ASA 2026, como decisión del especialista? | SÍ | Con `HIC-02`, el módulo vuelve a verde |
| `HSA-01` | ¿Añades la hidrocefalia y el hematoma con efecto masa, con la nota de seguridad sobre la punción lumbar? | SÍ | Cubre dos urgencias ausentes |
| `HSA-02` | ¿Añades el tratamiento del aneurisma, la isquemia diferida y la posición de la NCS 2026, dejando visibles las discrepancias? | SÍ | Con `HSA-01`, el módulo vuelve a verde |

El registro queda en 129 verdes, 2 amarillos y 0 rojos.

**Fuera de lo aceptado, sin tocar:**

- El perfil candidato `profile_admission_ready_tx_ich_and_sah_adult_v1.json`, sin activar, y la fuente que comparten `hypertensive-emergencies` e `iv-antihypertensive-selection` siguen citando AHA/ASA 2022.

## HSA-APP-01: ficha y plan de la app, 24/12/2026

Pregunta: ¿añadir las dos urgencias de `HSA-01` a la ficha y al plan de `headache-sah` de la app? Respuesta literal del propietario: «sí, añade la hidrocefalia y el hematoma a la app».

- **Plan** (`guideCase.ts` y `guideInterventions.ts`, en `app/src/treatment-plans/`): dos ramas nuevas, `sah-acute-hydrocephalus` y `sah-space-occupying-hematoma`, antes de la de nimodipino. Van separadas porque todos los criterios de una rama se exigen a la vez.
- **Ficha** (`guideReference.ts`): las dos urgencias, y la nota sobre la vía lumbar al principio de «evitar».
- **Contenido:** traducción de lo que ya dice el módulo aceptado en `HSA-01`. Sin dosis, sin fármacos nuevos y sin cambios en el módulo clínico.
- **Aviso a neurocirugía:** es la primera acción, no un criterio. Como criterio, responder «no» marcaría la rama como no indicada.
- **Fuera de este cambio:** el tratamiento del aneurisma y la isquemia diferida de `HSA-02` siguen solo en el texto completo.
- **Dónde se ve:** la página de planes, con la ficha y el plan, solo se abre en evaluación local. La app compilada muestra un aviso en su lugar; ahí las dos urgencias aparecen en el texto completo de la guía, en inglés.
