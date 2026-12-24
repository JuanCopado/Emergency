# Revisión de evidencia, lote 3 de enero: respiratorio y vía aérea

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Verde significa marco de referencia aceptado, no exactitud ni autorización asistencial.

**Fecha:** 24/12/2026. **Estado:** aceptado por el propietario y aplicado; sin fusionar. Nueve módulos que vencían el 12/01/2027.

Preparación autorizada por el Dr. Juan Copado Ceballos el 24/12/2026: «Si», a la pregunta de preparar el lote 3 en un PR nuevo en borrador. El mismo día respondió «Si a todo» a las cinco preguntas del final. Ninguna de las dos respuestas autoriza la fusión ni el uso asistencial.

## Resultado

- **Ninguna dosis cambia** en ninguna de las cinco decisiones.
- **Seis módulos sin contradicciones, renovados:** `acute-severe-asthma`, `oxygen-therapy-emergency`, `high-flow-nasal-oxygen`, `noninvasive-ventilation`, `life-threatening-hemoptysis` y `tension-pneumothorax`.
- **`copd-exacerbation`:** GOLD 2027 ya está publicado. Las pautas coinciden. Se actualizan dos citas y se añade el riesgo cardiovascular tras la agudización, que faltaba.
- **`airway-rsi`:** no mencionaba el ensayo RSI, que encontró más colapso cardiovascular con ketamina que con etomidato.
- **`acute-respiratory-failure`:** el apartado de SDRA solo recogía la guía de 2017. Las de 2023 y 2024 dicen lo contrario sobre las maniobras de reclutamiento; se añaden.

## EPOC

Fuente: GOLD 2027 v1.1, 20/11/2026, [informe](https://goldcopd.org/wp-content/uploads/2026/11/GOLD-Report-2027-FINAL-v1.1-20Nov2026_WMV.pdf), capítulo 4, y [resumen oficial de cambios](https://goldcopd.org/wp-content/uploads/2026/11/KEY-CHANGES-GOLD-2027-13Nov2026.pdf).

| Punto | Módulo antes | GOLD 2027 | Valoración |
|---|---|---|---|
| Broncodilatador inicial | acción corta; cada hora 2–3 dosis y luego cada 2–4 h; evitar dosis altas | igual | Coincide |
| Corticoide | 40 mg/día de prednisona, 5 días | igual | Coincide |
| Antibiótico, indicación | purulencia y otro síntoma; cultivo previo positivo; ventilación mecánica | igual | Coincide |
| Antibiótico, duración | 5–7 días; ≤5 en ambulatorios | texto: igual. Figura 4.7 y puntos clave: 5 días | Coincide con el texto; **GOLD no es uniforme** |
| Metilxantinas | no de rutina | no recomendadas por vía i.v. | Coincide |
| VNI en acidosis hipercápnica | inicial; el alto flujo no la sustituye | texto: VNI inicial. Figura 4.7: alto flujo primero si es hipoxémica y VNI si hay hipercapnia | Coincide |
| Riesgo cardiovascular tras la agudización | busca infarto, arritmia e insuficiencia cardíaca como causas; sin aviso posterior | mayor en la primera semana y hasta un año; puede ser aconsejable medir troponina y péptidos natriuréticos (evidencia «still weak») | **Falta** |

Los suplementos del mismo archivo ya citaban GOLD 2027. Solo dos viñetas del núcleo y los enlaces de la app seguían en GOLD 2026.

NICE NG115, citada en los suplementos: actualizada en julio de 2026 para añadir biológicos. No se encontró ningún cambio en agudizaciones; comprobado en resultados de búsqueda de nice.org.uk, sin abrir la guía completa.

### Texto aprobado y aplicado, `EPOC-01`

- «GOLD 2026 advises against routine high SABA doses» pasa a «GOLD 2027 advises against routine high SABA doses».
- «at most 5 days recommended for responding outpatients (GOLD 2026)» pasa a «at most 5 days recommended for responding outpatients (GOLD 2027)».
- En la app, los tres enlaces a GOLD 2026 de `evidenceLinks.json` y el de `decisionPaths.json` pasan al informe de 2027. Los tres primeros abren las páginas PDF 125 y 126.
- El registro pasa de «GOLD2026 v1.3» a «GOLD 2027 v1.1».

### Texto aprobado y aplicado, `EPOC-02`

Viñeta nueva al final de `copd-exacerbation`:

> - **Cardiovascular risk after an exacerbation (GOLD 2027 v1.1, chapter 4; narrative, no individual evidence grade):** the risk of a severe cardiovascular event or all-cause death rises after an exacerbation of any severity, most of all in days 1--7 (Figure 4.5: pooled hazard ratio 10.22, 95% CI 5.34--19.57), and can stay raised for up to one year. GOLD states that it may be advisable to measure troponin and brain-natriuretic peptides routinely during exacerbations, and describes the supporting evidence as still weak; investigate and treat abnormal results under cardiovascular recommendations. GOLD finds no evidence for routine preventive cardiovascular treatment, such as aspirin, during or after an exacerbation. [Safety note, not printed as such in GOLD: a raised marker alone does not establish acute coronary syndrome or heart failure, and a normal one does not replace the ECG when either is suspected.]

La nota entre corchetes es una **inferencia de seguridad**, no una cita.

## Intubación de secuencia rápida

DAS 2025 y SCCM 2023 siguen siendo las guías del módulo. No se encontró una edición posterior de ninguna, ni una guía de sociedad científica que ya incorpore el ensayo RSI.

| Fuente | Dato | Valoración |
|---|---|---|
| Ensayo RSI, NEJM 2026, [10.1056/NEJMoa2511420](https://doi.org/10.1056/NEJMoa2511420). 2.365 adultos críticos, sin traumatismo, abierto | Muerte hospitalaria a 28 días: 28,1 % con ketamina y 29,1 % con etomidato (diferencia −0,8 puntos; IC 95 % −4,5 a 2,9) | Sin diferencia |
| El mismo, resultado secundario | Colapso cardiovascular: 22,1 % y 17,0 % (5,1 puntos; IC 95 % 1,9 a 8,3). Con sepsis: 30,6 % y 20,9 % | **Peor con ketamina** |
| Análisis secundario, [10.1093/ajrccm/aamag666](https://doi.org/10.1093/ajrccm/aamag666) | PAS <80 mmHg: 14,6 % y 10,1 %. La diferencia se mantiene en todas las dosis | Bajar la dosis no la elimina |
| Metaanálisis, [10.1016/j.accpm.2026.101910](https://doi.org/10.1016/j.accpm.2026.101910) y [10.1177/08850666261460825](https://doi.org/10.1177/08850666261460825) | Mortalidad similar; más colapso o hipotensión con ketamina; más supresión suprarrenal con etomidato | Concuerdan |
| Cohorte de COVID-19, [10.3390/jcm15135050](https://doi.org/10.3390/jcm15135050) | Más mortalidad con etomidato (HR 1,11–1,16) | Observacional; no cambia el conjunto |

Las dosis del ensayo, ketamina 1–2 mg/kg y etomidato 0,2–0,3 mg/kg, son las mismas que ya usa el módulo.

**No verificado:** si la guía Surviving Sepsis Campaign 2026 de adultos ([10.1097/CCM.0000000000007075](https://doi.org/10.1097/CCM.0000000000007075)) se pronuncia sobre el inductor. No hay texto abierto. La pediátrica, ya recogida en `pediatric-airway-rsi`, desaconseja el etomidato (condicional, certeza baja); el ensayo RSI no incluyó niños y esa línea no se toca.

### Texto aprobado y aplicado, `IOT-01`

Viñeta nueva en `airway-rsi`, después de la línea de fármacos y dosis:

> - **Ketamine or etomidate in critically ill adults:** do not assume that ketamine protects blood pressure. In the RSI trial (2,365 adults, trauma excluded, open label; ketamine 1--2 mg/kg or etomidate 0.2--0.3 mg/kg IV), in-hospital death by 28 days was similar (28.1% versus 29.1%; difference -0.8 percentage points, 95% CI -4.5 to 2.9), but cardiovascular collapse during intubation, a secondary outcome, was more frequent with ketamine (22.1% versus 17.0%; difference 5.1 percentage points, 95% CI 1.9 to 8.3), also in sepsis (30.6% versus 20.9%) ([10.1056/NEJMoa2511420](https://doi.org/10.1056/NEJMoa2511420)). A secondary analysis found the difference across induction doses ([10.1093/ajrccm/aamag666](https://doi.org/10.1093/ajrccm/aamag666)). A single etomidate dose lowers cortisol production for up to 72 hours. This line selects neither drug and changes no dose. [Safety note, not a trial recommendation: with either drug, correct hypotension before induction when time allows and have a vasopressor ready.]

## Insuficiencia respiratoria y SDRA

El soporte no invasivo coincide con ATS 2026, [10.1093/ajrccm/aamag302](https://doi.org/10.1093/ajrccm/aamag302): alto flujo en hipoxémica (fuerte), VNI o CPAP (condicional), VNI en hipercápnica (fuerte) y alto flujo solo si es leve, pH >7,25 (condicional). **Leído solo el resumen:** PubMed Central no libera el texto completo hasta el 01/09/2027.

El apartado de SDRA cita la guía conjunta de 2017. ESICM 2023, [10.1007/s00134-023-07050-7](https://doi.org/10.1007/s00134-023-07050-7), y ATS 2024, [10.1164/rccm.202311-2011ST](https://doi.org/10.1164/rccm.202311-2011ST), declaran que la actualizan.

| Punto | Módulo antes (2017) | ATS 2024 | ESICM 2023 | Valoración |
|---|---|---|---|---|
| Maniobras de reclutamiento | las sugiere (condicional) | en contra de las prolongadas (fuerte, moderada) | en contra de las prolongadas, ≥35 cm H2O durante ≥1 min (fuerte, moderada), y de las breves de rutina (débil) | **Contradicción** |
| ECMO | sin recomendación definitiva | sugerida en casos graves seleccionados (condicional, baja) | recomendada con criterios EOLIA y en centro ECMO (fuerte, moderada) | **Cambia** |
| Prono | >12 h/día en SDRA grave | — | PaO2/FiO2 <150 con PEEP ≥5; ≥16 h seguidas (fuerte, alta) | **Cambia** |
| PEEP | más alta (condicional) | más alta, sin reclutamiento (condicional) | sin recomendación | Difieren |
| Bloqueo neuromuscular | nada | sugerido en SDRA grave precoz (condicional, baja) | en contra de la infusión continua de rutina (fuerte, moderada) | **Difieren** |
| Corticoides | nada | sugeridos (condicional, moderada) | fuera de su alcance | **Falta** |
| Volumen corriente 4–8 mL/kg de peso predicho | recogido | — | igual (fuerte) | Coincide |

El módulo ya rotulaba ese apartado como histórico y no seleccionado. Aun así, quien lo leyera encontraba una sugerencia que las dos guías posteriores desaconsejan.

### Texto aprobado y aplicado, `SDRA-01`

Las líneas de 2017 se conservan. Al final de las de reclutamiento y ECMO se añade: «Superseded by ATS 2024 and ESICM 2023, below.» Detrás de la de ECMO, dos viñetas nuevas:

> - **Adult ARDS, later guidance that updates the 2017 text above:** *recruitment maneuvers:* ATS 2024 ([10.1164/rccm.202311-2011ST](https://doi.org/10.1164/rccm.202311-2011ST)) recommends against prolonged maneuvers in moderate to severe ARDS (strong, moderate certainty); ESICM 2023 ([10.1007/s00134-023-07050-7](https://doi.org/10.1007/s00134-023-07050-7)) recommends against prolonged high-pressure maneuvers, airway pressure at least 35 cm H2O for at least one minute (strong, moderate), and suggests against routine brief ones, under one minute (weak, high level of evidence of no effect). *Prone position:* ESICM 2023 recommends it early in ARDS with PaO2/FiO2 <150 mm Hg and PEEP at least 5 cm H2O despite optimized ventilation, in sessions of 16 consecutive hours or more (strong, high). *ECMO:* ESICM 2023 recommends it in severe ARDS not due to COVID-19 that meets the EOLIA trial criteria, in an ECMO center that meets organizational standards (strong, moderate); ATS 2024 suggests venovenous ECMO in selected patients with severe ARDS (conditional, low). *Corticosteroids:* ATS 2024 suggests them (conditional, moderate); no drug or dose is supplied here.
> - **Differences shown without choosing between them:** *neuromuscular blockers:* ATS 2024 suggests them in early severe ARDS (conditional, low), while ESICM 2023 recommends against routine continuous infusion in moderate to severe ARDS not due to COVID-19 (strong, moderate). *PEEP:* ATS 2024 suggests higher rather than lower PEEP, without recruitment maneuvers, in moderate to severe ARDS (conditional, low to moderate); ESICM 2023 makes no recommendation. These are specialist critical-care decisions, not emergency-department orders.

En la línea «Pending evidence», «Current ATS/ESICM updates, cause-specific edema/ACS/shock treatment» pasa a «Cause-specific edema/ACS/shock treatment».

## Los seis módulos sin cambios

| Módulo | Fuente | Comprobado el 24/12/2026 |
|---|---|---|
| `acute-severe-asthma` | GINA 2026 | Sigue siendo la última edición; no se encontró corrección. La siguiente se espera hacia mayo de 2027 (**inferencia**, por su calendario habitual). |
| `oxygen-therapy-emergency` | BTS 2017 | Sigue vigente. La [BTS prepara](https://www.brit-thoracic.org.uk/quality-improvement/guidelines/emergency-oxygen-target-oxygen-saturation) una guía de saturación objetivo, prevista para 2027. |
| `high-flow-nasal-oxygen` | ATS 2026, ERS 2022, ROX 2019 | Concuerdan. ESICM 2023 también recomienda alto flujo frente a oxígeno convencional para reducir la intubación (fuerte, moderada). |
| `noninvasive-ventilation` | ATS 2026, ERS/ATS 2017, BTS/ICS 2016 | No se encontró edición nueva de la BTS para VNI aguda. |
| `life-threatening-hemoptysis` | SCII 2023, CIRSE 2022 | Sin guía internacional nueva. Los datos del tranexámico nebulizado son contradictorios; véase abajo. |
| `tension-pneumothorax` | ERC/RCUK 2025, BTS 2023, NICE NG39 | No se encontró guía ni ensayo nuevo que cambie el módulo. NG39: sin cambio de 2026 en la búsqueda, **no verificado** en su web. |

**Tranexámico nebulizado.** El módulo solo lo admite como puente en hemoptisis no catastrófica. Un ensayo de 2025 apoya ese uso, [10.4103/ijp.ijp_824_25](https://doi.org/10.4103/ijp.ijp_824_25), y otro no halló diferencia con la vía intravenosa, [10.4103/lungindia.lungindia_264_25](https://doi.org/10.4103/lungindia.lungindia_264_25). La cohorte ATHENE no redujo la recurrencia, [10.1016/j.resmer.2026.101331](https://doi.org/10.1016/j.resmer.2026.101331), y otra retrospectiva encontró más mortalidad, con probable sesgo de indicación, [10.2478/jccm-2025-0031](https://doi.org/10.2478/jccm-2025-0031). **Recomendación:** mantener la cautela actual sin ampliar el uso.

## Ventana de revisión

Sin cambios: 30 días. Los nueve módulos, renovados con fecha 24/12/2026, vencen el **23/01/2027**.

## Texto revisado

SHA-256 de cada sección, desde su `##` hasta el siguiente, en el tronco `69e3ca0`, es decir, antes de aplicar los cambios.

| Módulo | SHA-256 |
|---|---|
| `airway-rsi` | `24d3764ec12993e7f4d7315ac4f594907fd37a3f1ec5f10be46f53869a434e71` |
| `acute-respiratory-failure` | `fbff9e58055ff5692051bafa62c5d17ebf505d89cf593a0b107b23d3d82eaa7f` |
| `acute-severe-asthma` | `da3322044c213d76da40c8d55d023eeb58ed21635b2c761d5b0f5e3bf8deb3ee` |
| `copd-exacerbation` | `90479475addf0fd475b455f8d390047a93921d9c87c79f69ba65329397a8aab5` |
| `oxygen-therapy-emergency` | `c6593f185ad265d6b7bc589c5a786599f0f19a8af80af8641a6f2d9c9a40d7cc` |
| `high-flow-nasal-oxygen` | `f10c375d393514ab066b4195dffbf6df5842fb148463798f1c78b5f5b4e6fa8a` |
| `noninvasive-ventilation` | `d5fd21919807f24bb4bfc3a8248de25da2e5868669691e925ec622efa7ad9a12` |
| `life-threatening-hemoptysis` | `78c4de607d31af47e81ba009096f6f003a8c5b5ca1d7eaab314c9c2b3544875b` |
| `tension-pneumothorax` | `0ca8bb189fc7d843d3e05baba3502c99bdd217794bd6fcacba504388e0acf6c7` |

Después de aplicarlos cambian tres secciones; las otras seis son idénticas:

| Módulo | SHA-256 |
|---|---|
| `airway-rsi` | `188e35e39731c9a20587aff470f3990b356b803860c05312566caca1b4de1c9b` |
| `acute-respiratory-failure` | `dd1a69bdd99cbf46585de8bbb329fd7e53e1e05470268ecef5e1fe25d375c5fa` |
| `copd-exacerbation` | `f99b0b46f467394b4364c7f3967712c65834fb38beb8954bd8ba6592a233d8a5` |

## Límites

- Un solo lector. Es una revisión de vigencia: qué guía sigue en vigor, qué ha cambiado y si contradice el texto. No es una segunda lectura independiente.
- Los suplementos largos de los módulos no se han vuelto a cotejar línea a línea con sus fuentes.
- De GOLD 2027 se leyó el tratamiento de la agudización y el soporte respiratorio. Las figuras 4.8 a 4.10 son imágenes y no se leyeron. No se comprobó si la sugerencia de medir troponina ya estaba en la edición de 2026.
- De ATS 2024 y ATS 2026, solo el resumen. De ESICM 2023, sus recomendaciones. Del ensayo RSI, el artículo completo sin el suplemento.
- Los datos de artículos proceden de PubMed. Se revisaron los títulos y resúmenes de cada búsqueda, no toda la literatura.

## Decisiones del propietario, 24/12/2026

Respuesta literal: «Si a todo».

| ID | Pregunta | Respuesta | Efecto |
|---|---|---|---|
| `N3-REF-20261224` | ¿Renuevas `acute-severe-asthma`, `oxygen-therapy-emergency`, `high-flow-nasal-oxygen`, `noninvasive-ventilation`, `life-threatening-hemoptysis` y `tension-pneumothorax` sin cambiar su texto? | SÍ | Fecha 24/12/2026; vencen el 23/01/2027 |
| `EPOC-01` | ¿Pasas las citas de GOLD 2026 a GOLD 2027 en el módulo y en la app, sin cambiar ninguna pauta, y renuevas `copd-exacerbation`? | SÍ | Dos citas, cuatro enlaces de la app y el registro |
| `EPOC-02` | ¿Añades el aviso de riesgo cardiovascular tras la agudización, con la sugerencia de GOLD de medir troponina y péptidos natriuréticos? | SÍ | Una viñeta nueva |
| `IOT-01` | ¿Añades el aviso del ensayo RSI sobre ketamina y etomidato, sin elegir fármaco ni cambiar dosis, y renuevas `airway-rsi`? | SÍ | Una viñeta nueva |
| `SDRA-01` | ¿Marcas como superadas las líneas de 2017 sobre reclutamiento y ECMO, añades ATS 2024 y ESICM 2023, y renuevas `acute-respiratory-failure`? | SÍ | Dos líneas marcadas y dos viñetas nuevas |

El registro queda igual: 129 verdes, 2 amarillos y 0 rojos.

**Fuera de lo aceptado, sin tocar:** los perfiles candidatos sin activar y los expedientes antiguos siguen citando GOLD 2026, porque recogen lo que se leyó en su fecha.
