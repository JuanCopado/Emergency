# Revisión de evidencia, lote 4 de enero: infección, shock y trauma

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Verde significa marco de referencia aceptado, no exactitud ni autorización asistencial.

**Fecha:** 24/12/2026. **Estado:** aceptado por el propietario y aplicado; sin fusionar. Cinco módulos vencían el 12/01/2027; `urologic-emergencies`, de prioridad estándar, el 13/03/2027.

Preparación autorizada por el Dr. Juan Copado Ceballos el 24/12/2026: «Si», a la pregunta de preparar el lote 4 en un PR nuevo en borrador. El mismo día respondió «SI» a las siete preguntas del final. Ninguna de las dos respuestas autoriza la fusión ni el uso asistencial.

## Resultado

- **Ninguna dosis de fármaco cambia** en ninguna de las siete decisiones. `SEP-02` precisa con qué peso se calcula el volumen de cristaloide y no cambia los 30 mL/kg.
- **`soft-tissue-infections`: un plazo había quedado atrás.** El módulo recogía 12 h como máximo para operar la infección necrosante (WSES/SIS-E 2018). La vía clínica de 2022 de las mismas sociedades da 6 h; se añade.
- **`sepsis-shock`:** coincide con Surviving Sepsis Campaign (SSC) 2026. Se añaden las precisiones que faltaban de esa guía y el ensayo ARISE FLUIDS.
- **`urologic-emergencies`:** sin contradicciones. No decía que la imagen no debe retrasar la cirugía en la torsión probable, ni enlazaba su fuente; se corrige.
- **`trauma-major-hemorrhage`:** guías sin cambios. Se añaden los dos ensayos de 2026 sobre sangre total.
- **Sin contradicciones ni cambios, renovados:** `empiric-antibiotics` y `anaphylaxis`.
- **Resuelto del lote 3:** ninguna de las 129 recomendaciones de SSC 2026 para adultos trata de ketamina, etomidato ni de la inducción anestésica.

## Sepsis y shock séptico

Fuente: SSC 2026 de adultos, [página oficial de SCCM](https://www.sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026), 23/03/2026, 129 recomendaciones leídas.

| Punto | Módulo antes | SSC 2026 | Valoración |
|---|---|---|---|
| Antibiótico | 1 h en shock o sepsis probable; 3 h si es posible y sin shock | igual | Coincide |
| Cristaloide inicial | al menos 30 mL/kg en 3 h, individualizado | igual (condicional, baja) | Coincide |
| Peso para ese volumen | no lo dice | peso real; ajustado o ideal si IMC >30 kg/m² | **Falta** |
| Tipo de cristaloide | equilibrado | equilibrado (condicional, moderada); **salino 0,9 % si hay traumatismo craneoencefálico** | **Falta la excepción** |
| Hipoperfusión tras 30 mL/kg | reevaluar | estrategia liberal o restrictiva, según el paciente y el centro (condicional, baja) | **Falta** |
| Relleno capilar | no lo menciona | complemento de otras medidas de perfusión (condicional, baja) | **Falta** |
| Vasopresor y PAM | noradrenalina; 65 mm Hg, o 60–65 desde los 65 años; vía periférica | igual | Coincide |
| Corticoides | shock dependiente de vasopresor | igual (condicional, baja) | Coincide |
| Control del foco | precoz | idealmente ≤6 h desde el diagnóstico (condicional, muy baja) | Coincide; el módulo no da cifra |

**ARISE FLUIDS**, NEJM 2026;395:1387-1398, [10.1056/NEJMoa2516225](https://doi.org/10.1056/NEJMoa2516225). Adultos con shock séptico en urgencias; 1.000 aleatorizados y 963 analizados. Menos líquido con vasopresor precoz frente a más líquido con vasopresor posterior:

| Resultado | Vasopresor precoz | Más líquido | Diferencia |
|---|---|---|---|
| Días vivo y fuera del hospital a 90 días, mediana | 76 | 76 | 0,0 (IC 95 % −2,7 a 2,7) |
| Líquido i.v. en 24 h | — | — | −1.108 mL (IC 95 % −1.395 a −850) |
| Edema pulmonar | 0,6 % | 5,0 % | P <0,001 |

SSC 2026 es anterior al ensayo. No se encontró una guía que ya lo incorpore.

**En la app:** la calculadora de sepsis ya exige el peso de reanimación si hay obesidad (`verifiedAcutePlan.ts`). El plan escrito de adultos (`adultPlanSources.json`) daba los 30 mL/kg sin decir con qué peso. Ese plan es copia literal del perfil de sepsis, así que la frase aprobada va en un **perfil v7**, que solo añade esa frase. El v6 se conserva byte a byte, y `runtime_allowed` sigue en `false`.

### Texto aprobado y aplicado, `SEP-01`

Viñeta nueva en `sepsis-shock`, después de la de noradrenalina:

> - **Less fluid with earlier vasopressor, or more fluid with later vasopressor:** in ARISE FLUIDS (963 adults with septic shock analysed, enrolled in emergency departments; strategies applied for at least 6 h and up to 24 h), median days alive and out of hospital at day 90 were the same (76 versus 76; difference 0.0, 95% CI -2.7 to 2.7). The earlier-vasopressor group received less IV fluid in 24 h (median difference -1108 mL, 95% CI -1395 to -850) and had less pulmonary edema (0.6% versus 5.0%) ([10.1056/NEJMoa2516225](https://doi.org/10.1056/NEJMoa2516225)). This line selects neither strategy. [Safety note, not a trial recommendation: the trial postdates SSC 2026 and does not cancel its suggestion of at least 30 mL/kg in the first 3 hours; reassess after each increment, and stop fluid if congestion appears.]

### Texto aprobado y aplicado, `SEP-02`

En la viñeta de fluidos de `sepsis-shock`:

- Detrás de «individualize and reassess after each increment.» se ha añadido: «Calculate the weight-based volume with actual body weight, or with adjusted or ideal body weight when BMI is >30 kg/m2 (SSC 2026).»
- «Use balanced crystalloid,» pasa a «Use balanced crystalloid (SSC 2026 suggests 0.9% saline when sepsis coexists with traumatic brain injury),».
- Al final: «If hypoperfusion persists after 30 mL/kg, SSC 2026 suggests either a liberal or a restrictive strategy according to patient and health-system factors, and capillary refill time as an adjunct to other perfusion measures (both conditional, low certainty).»

En el plan escrito de adultos de la app, línea de fluidoterapia, se ha añadido: «Calcular con el peso real; con el ajustado o ideal si IMC >30 kg/m² (SSC 2026).»

## Partes blandas

IDSA 2014 y WSES/SIS-E 2018 siguen siendo las fuentes del módulo, con BOAST 2025. Faltaba la vía clínica WSES/GAIS/WSIS/SIS-E/AAST de 2022, [10.1186/s13017-022-00406-2](https://doi.org/10.1186/s13017-022-00406-2), leída completa en PubMed Central.

| Punto | Módulo antes | Vía de 2022 | Valoración |
|---|---|---|---|
| Plazo de la cirugía en infección necrosante | «at least within the first 12 h after admission» (3A-ST07, 2018); inmediata, sin horas (3A-ST06, BOAST 2025) | «as soon as possible, but at least within the first 6 h after admission» | **Contradicción con 3A-ST07** |
| Reexploración | cada 12–24 h | igual | Coincide |
| LRINEC | no descarta | igual | Coincide |
| Oxígeno hiperbárico | sin trasladar ni retrasar | igual | Coincide |
| Inmunoglobulina | considerar en estreptococo del grupo A | igual, con resultados variables | Coincide |
| Clindamicina o linezolid | incluir uno | igual | Coincide |
| Pauta antibiótica completa | sin dosis para infección necrosante | sí las imprime | **No se añade**; véase abajo |

La vía apoya las 6 h en un metaanálisis: mortalidad del 19 % con cirugía en 6 h y del 32 % después (OR 0,43; IC 95 % 0,26–0,70; diez estudios). Un consenso chino de 2025, [10.1093/burnst/tkaf031](https://doi.org/10.1093/burnst/tkaf031), pide cirugía precoz y asocia el retraso de más de 24 h con más mortalidad; no contradice las 6 h.

**Pauta antibiótica de 2022, no incluida.** La vía da vancomicina 25–30 mg/kg de carga y 15–20 mg/kg cada 8 h, sin máximo por dosis. El proyecto ya tiene máximos aprobados por el propietario. Añadirla exige una decisión propia, con ajuste renal y ficha técnica.

### Texto aprobado y aplicado, `PB-01`

Línea nueva detrás de 3A-ST07; el texto de 3A-ST07 se conserva y termina con «Later pathway from the same societies: 3A-ST32, 6 h.»

> - **3A-ST32 | WSES/GAIS/WSIS/SIS-E/AAST 2022 | international; timing of source control | necrotizing soft-tissue infection; age not declared | clinical pathway, no grade printed | [10.1186/s13017-022-00406-2](https://doi.org/10.1186/s13017-022-00406-2):** Surgical debridement should be performed "as soon as possible, but at least within the first 6 h after admission". The pathway cites a meta-analysis in which surgery within 6 h of presentation was associated with lower mortality than later surgery (19% versus 32%; OR 0.43, 95% CI 0.26--0.70; 10 studies). [Safety note, not printed in the pathway: 6 h is an outer limit, not a permitted wait, and replaces the 12 h of 3A-ST07 as the working limit. UK BOAST 2025 (3A-ST06) prints immediate debridement with no hour limit.]

## Urgencias urológicas

El registro citaba «EAU guidelines», 2026, sin enlace. Se leyeron las secciones de urgencias de la edición de 2026: **no contradicen el módulo**.

**No se copia ni se resume la EAU.** Sus condiciones de 2026 prohíben, sin permiso escrito, traducirla, reproducirla y usar sus textos o derivados en webs, software o aplicaciones externas, incluidas las de IA. El repositorio es público. Aquí solo se enlaza ([uroweb.org](https://uroweb.org/guidelines)). El texto añadido se apoya en otras fuentes, según PubMed:

| Tema | Fuente | Dato |
|---|---|---|
| Torsión y tiempo | Serie retrospectiva, 89 pacientes, [10.56434/j.arch.esp.urol.20267904.76](https://doi.org/10.56434/j.arch.esp.urol.20267904.76) | Testículo conservado: 96,8 % antes de 6 h; 62,1 % entre 6 y 12 h; 41,4 % después. Pide preparar la cirugía a la vez que la ecografía |
| Torsión y escala TWIST | 512 pacientes de hasta 15 años, [10.1136/emermed-2025-215067](https://doi.org/10.1136/emermed-2025-215067) | Sensibilidad 91 %: gradúa el riesgo, no excluye |
| Torsión e imagen | Cohorte pediátrica prospectiva, 189 pacientes, [10.1016/j.jemermed.2026.04.036](https://doi.org/10.1016/j.jemermed.2026.04.036) | Ecografía selectiva, sin retrasar la exploración quirúrgica |
| Obstrucción infectada | 9.172 adultos con sepsis, [10.1186/s12894-026-02119-z](https://doi.org/10.1186/s12894-026-02119-z) | Más mortalidad si se drena después de 24 h (OR 2,17; IC 95 % 1,38–3,41) |
| Obstrucción infectada | 744 pacientes, [10.1177/08927790251409715](https://doi.org/10.1177/08927790251409715) | Nefrostomía en menos de 6 h: menos ingresos en UCI y estancia más corta |
| En sentido contrario | 196 pacientes, [10.1007/s00345-023-04513-w](https://doi.org/10.1007/s00345-023-04513-w) | El tiempo hasta el drenaje no se asoció con sepsis posterior |

Todos son observacionales. La guía AUA 2026 de cálculos, [10.1097/JU.0000000000004842](https://doi.org/10.1097/JU.0000000000004842), solo se vio en resumen, que no imprime su recomendación sobre obstrucción infectada: **No verificado**.

La app ya avisaba de no demorar la cirugía por la imagen ante torsión probable (`decisionPaths.json`). El módulo no.

### Texto aprobado y aplicado, `URO-01`

En `urologic-emergencies`, al final de la segunda viñeta: «If torsion is clinically likely, call urology or the on-call surgeon at once and prepare exploration; imaging must not delay it.» Y tres viñetas nuevas:

> - **Testicular torsion, time and scores (observational data):** in 89 patients the testis was salvaged in 96.8% of those treated within 6 h of symptom onset, 62.1% at 6--12 h and 41.4% after 12 h ([10.56434/j.arch.esp.urol.20267904.76](https://doi.org/10.56434/j.arch.esp.urol.20267904.76)). In 512 patients aged 15 years or younger, the TWIST score had 91% sensitivity: use it to grade risk, not to exclude torsion ([10.1136/emermed-2025-215067](https://doi.org/10.1136/emermed-2025-215067)). [Safety note, not printed in the studies: elapsed time alone does not rule out a viable testis and does not cancel urgent surgical assessment.] In children use `pediatric-abdominal-surgical-emergencies`.
> - **Infected obstruction, timing:** SSC 2026 suggests source control ideally within 6 h of diagnosing sepsis or septic shock that requires it (conditional, very low certainty). In 9,172 adults with sepsis and an obstructing ureteral stone, decompression after 24 h was associated with higher in-hospital mortality than decompression within 24 h (OR 2.17, 95% CI 1.38--3.41; observational) ([10.1186/s12894-026-02119-z](https://doi.org/10.1186/s12894-026-02119-z)). [Safety note: 24 h is the study cut-off, not a permitted wait.]
> - **Related modules:** Fournier gangrene, `soft-tissue-infections`; priapism, `PROC-GU-008`; sepsis, `sepsis-shock`.

En el registro, `primary_source_url` pasa a `https://uroweb.org/guidelines`.

## Hemorragia traumática

| Fuente | Comprobado el 24/12/2026 |
|---|---|
| Guía europea, 6.ª ed., 2023, [10.1186/s13054-023-04327-7](https://doi.org/10.1186/s13054-023-04327-7) | Sigue siendo la última en PubMed. No se encontró corrección. No menciona la sangre total |
| NICE NG39 | Coincide con lo citado; última actualización, mayo de 2025 |
| Norma DGS 011/2013 | **No verificado:** su web rechaza la consulta. Los resultados de búsqueda siguen en la versión de 18/07/2017 |
| Andexanet, CIMA 1181345001 | Autorizado y no comercializado en España. Coincide con el módulo |

| Ensayo de 2026 | Pacientes analizados | Sangre total | Componentes | Resultado |
|---|---|---|---|---|
| SWiFT, [10.1056/NEJMoa2516043](https://doi.org/10.1056/NEJMoa2516043): muerte o transfusión masiva a 24 h | 616 | 48,7 % | 47,7 % | RR 1,02 (IC 95 % 0,80–1,31) |
| TOWAR, [10.1056/NEJMoa2602167](https://doi.org/10.1056/NEJMoa2602167): muerte a 30 días | 993 | 25,9 % | 20,5 % | OR ajustada 1,24 (IC 95 % 0,87–1,76) |

**Ácido tranexámico.** El módulo ya recogía PATCH-Trauma. Un análisis exploratorio posterior, [10.1016/j.annemergmed.2025.06.609](https://doi.org/10.1016/j.annemergmed.2025.06.609), sitúa el beneficio en los primeros 90 min. Las guías mantienen 3 h.

### Texto aprobado y aplicado, `TRA-01`

Viñeta nueva en `trauma-major-hemorrhage`, después de la de componentes sanguíneos:

> - **Prehospital whole blood (two 2026 randomized trials, up to 2 units):** neither showed superiority over blood components. SWiFT (616 analysed): death or massive transfusion within 24 h 48.7% versus 47.7% (RR 1.02, 95% CI 0.80--1.31) ([10.1056/NEJMoa2516043](https://doi.org/10.1056/NEJMoa2516043)). TOWAR (993 analysed): 30-day mortality 25.9% versus 20.5% (adjusted OR 1.24, 95% CI 0.87--1.76) ([10.1056/NEJMoa2602167](https://doi.org/10.1056/NEJMoa2602167)). [Safety note, not a trial recommendation: these prehospital trials do not settle in-hospital use; the local massive-haemorrhage protocol and blood bank decide the product.]

### Texto aprobado y aplicado, `TRA-02`

Al final de la viñeta de ácido tranexámico:

> **Time to first dose (exploratory analysis of PATCH-Trauma, 1,287 patients):** 28-day mortality was lower with tranexamic acid than with placebo when given within 90 min of injury (17% versus 25%; adjusted RR 0.64, 95% CI 0.50--0.82) and not after 90 min (adjusted RR 1.04, 95% CI 0.74--1.47) ([10.1016/j.annemergmed.2025.06.609](https://doi.org/10.1016/j.annemergmed.2025.06.609)). [Safety note: exploratory; the guideline window remains 3 h. Give it as early as possible, and do not withhold it between 90 min and 3 h because of this analysis.]

## Los dos módulos sin cambios

| Módulo | Fuente | Comprobado el 24/12/2026 |
|---|---|---|
| `empiric-antibiotics` | SSC 2026; IDSA, infección urinaria complicada 2025 | Coincide con SSC 2026 en tiempos, SARM, multirresistentes, anaerobios, antifúngicos y perfusión prolongada. La guía de IDSA sigue vigente y se publicó en Clin Infect Dis en 2026, p. ej. [10.1093/cid/ciaf459](https://doi.org/10.1093/cid/ciaf459) |
| `anaphylaxis` | RCUK 2021; NICE NG258, 27/05/2026 | [RCUK](https://www.resus.org.uk/library/additional-guidance/guidance-anaphylaxis/emergency-treatment-anaphylactic-reactions) declara vigente la edición de mayo de 2021, aunque su fecha de revisión impresa, mayo de 2026, ya ha pasado. NG258 coincide en la observación |

## Detectado y no tocado

- El plan de sepsis de adultos de la app (`adultPlanSources.json`) sigue rotulando «SSC 2021» en varias líneas, aunque ya añade una actualización de SSC 2026. Pasarlo a 2026 exige cotejar cada línea.
- El repositorio ya contiene datos anteriores atribuidos a la EAU: `clinical/references/adult-frequent-plans-20261205.md`, `clinical/qa/MED-C21-IMPLEMENTACION-20261208.md` y `clinical/references/closure-pack-20261130/`. No se han tocado. Pedir permiso a la EAU o retirarlos corresponde al propietario.
- `STATE.md` decía que quedaban 77 módulos por vencer entre el 12 y el 14/01/2027. Eran **78**: 23 el día 12 y 55 el 14. Tras renovar este lote quedan 73.

## Ventana de revisión

Sin cambios. Los seis módulos tienen fecha 24/12/2026: cinco vencen el **23/01/2027** y `urologic-emergencies`, el **24/03/2027**.

## Texto revisado

SHA-256 de cada sección, desde su `##` hasta el siguiente, en el tronco `00986f9`, es decir, antes de aplicar los cambios.

| Módulo | SHA-256 |
|---|---|
| `sepsis-shock` | `9192c12b5ca7b259373352f2df2da15a0769f5dc0adfe06372db22cd1f51dbc9` |
| `empiric-antibiotics` | `f8be99ad8c966dbbd9327aa055561b1dac5cdea09530fa2d0c36c9261b0647ed` |
| `soft-tissue-infections` | `0937ebc341814e34fb0eed49546b8bcae94553deb2b328c27b17cf440595e4b6` |
| `urologic-emergencies` | `6d05093a5f90134f87778dc378409c342db489676e33a11aae0dc249e3adfcf7` |
| `anaphylaxis` | `b221531d3844cc8bb26bab370c0783cb564576145024ce14e2e56b3b15341fd9` |
| `trauma-major-hemorrhage` | `36b4b0dda128d9907798239bb9cd2142e3ecf4f6a4092382715fddb71fd1e7c2` |

Después de aplicarlos cambian cuatro secciones; las otras dos son idénticas:

| Módulo | SHA-256 |
|---|---|
| `sepsis-shock` | `09ecf77cb8ef9295f819c8206b635801cb1323ca534acb5a62887cc1d3abce40` |
| `soft-tissue-infections` | `17885486a995aaecbda763e39cf866ef33b87368dad0de32f776f69f35459dcc` |
| `urologic-emergencies` | `75a1d8b2093ecb96267153fe3aa023c622657ed37cf2e05e00fdde5c703e5656` |
| `trauma-major-hemorrhage` | `24f3810de69ff7ccc20902b67590644830104bc37aae2afba8e1bbb5133f7a6e` |

## Límites

- Un solo lector. Es una revisión de vigencia, no una segunda lectura independiente.
- Los suplementos largos de `empiric-antibiotics` y `soft-tissue-infections` no se han vuelto a cotejar línea a línea con sus fuentes.
- De SSC 2026 se leyó la lista oficial de recomendaciones con sus observaciones, no el texto razonado.
- IDSA: su web no es accesible desde este entorno. No se encontró en PubMed una guía de partes blandas posterior a la de 2014: **No verificado** en su web.
- De los ensayos y estudios observacionales citados, solo el resumen de PubMed.
- El recuento automático de dosis con cita (`module-field-evidence-20261130.json`) sube de 532 a 539 porque busca enlaces dentro de cada viñeta. No significa que se haya verificado ninguna dosis más.

## Decisiones del propietario, 24/12/2026

Pregunta literal: «¿Aceptas las siete propuestas (N4-REF, PB-01, SEP-01, SEP-02, URO-01, TRA-01 y TRA-02) para que las aplique en el PR 366, que seguiría en borrador y sin fusionar?». Respuesta literal: «SI».

| ID | Pregunta | Respuesta | Efecto |
|---|---|---|---|
| `N4-REF-20261224` | ¿Renuevas `empiric-antibiotics` y `anaphylaxis` sin cambiar su texto? | SÍ | Fecha 24/12/2026 |
| `PB-01` | ¿Añades el límite de 6 h de la vía de 2022 para operar la infección necrosante, por delante de las 12 h de 2018, y renuevas `soft-tissue-infections`? | SÍ | Línea 3A-ST32 nueva y remisión en 3A-ST07 |
| `SEP-01` | ¿Añades el aviso de ARISE FLUIDS, sin elegir estrategia ni cambiar los 30 mL/kg? | SÍ | Una viñeta nueva |
| `SEP-02` | ¿Añades el peso para calcular el volumen, el salino si hay traumatismo craneoencefálico, la conducta tras 30 mL/kg y el relleno capilar, también el peso en el plan de la app, y renuevas `sepsis-shock`? | SÍ | Viñeta de fluidos ampliada, perfil de sepsis v7 y su copia en la app |
| `URO-01` | ¿Añades que la imagen no retrase la cirugía de la torsión probable, los datos de tiempo y las remisiones, sin texto de la EAU, y renuevas `urologic-emergencies`? | SÍ | Una viñeta ampliada, tres nuevas y el enlace en el registro |
| `TRA-01` | ¿Añades los dos ensayos de sangre total prehospitalaria y renuevas `trauma-major-hemorrhage`? | SÍ | Una viñeta nueva |
| `TRA-02` | ¿Añades el análisis de los 90 min del ácido tranexámico, sin cambiar la ventana de 3 h? | SÍ | Una frase nueva |

El registro queda igual: 129 verdes, 2 amarillos y 0 rojos.
