# Definición de «alto riesgo de SARM» en sepsis, pancreatitis y Fournier · 24/12/2026

ID: MRSA-HIGH-RISK-CRITERIA-20261224 v1 · Decisiones SRG-01 a SRG-05 · Perfiles del adulto: sepsis v9, pancreatitis v12 e infección necrosante/Fournier v7. Las versiones anteriores se conservan byte a byte.
Petición del propietario: «Preparar la evidencia». Respuesta literal a «¿Aceptas SRG-01 a SRG-05?», 24/12/2026: «SÍ a SRG-01 a SRG-05». No activa nada. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Qué faltaba

Los tres perfiles usaban «alto riesgo de SARM» sin definirlo. En sepsis decide si se añade vancomicina. En necrosis pancreática infectada con sepsis o shock y alergia grave a betalactámicos, y en Fournier, decide si la carga máxima es de 3 g o de 2 g.

## Decisiones aceptadas

| ID | Contenido | Base |
| --- | --- | --- |
| SRG-01 | Basta uno: (a) SARM aislado, como infección o colonización, en los últimos 12 meses; (b) hospitalización y antibiótico IV en los últimos 90 días | (a) SURFAST 2025 y WSES 2022. (b) ATS/IDSA 2019, neumonía grave, con validación local. Inferencia: aplicarlo a otros focos |
| SRG-02 | Dos o más: residencia de larga estancia, hemodiálisis, catéter u otro dispositivo invasivo de larga duración, herida crónica o infección cutánea de repetición, uso de drogas inyectadas, contacto domiciliario con SARM, SARM hace más de 12 meses | Factores en SSC 2021, SURFAST, WSES o cohortes. Inferencia: exigir dos |
| SRG-03 | Una prevalencia local de SARM > 20 % en *S. aureus* invasivos no basta sola, pero reduce a uno los factores de SRG-02 | WSES 2018 (1C), abscesos cutáneos. Inferencia: la regla combinada |
| SRG-04 | Un cribado nasal negativo no retira la cobertura inicial si hay alto riesgo. Con cultivos negativos, apoya suspenderla a las 48–72 h. En infección necrosante no se usa para suspenderla | Valor predictivo negativo (abajo). Inferencia: el plazo; ATS/IDSA habla de 48 h en neumonía |
| SRG-05 | Sin antecedentes: «no determinado», nunca «bajo riesgo». Consultar cultivos previos y decide el médico, sin retrasar el resto del antibiótico | Inferencia de seguridad; SSC 2021 incluye la gravedad entre los factores |

## Evidencia

- [SSC 2021](https://doi.org/10.1007/s00134-021-06506-y), rec. 17 y 18: cubrir SARM con alto riesgo es una declaración de buena práctica; con bajo riesgo sugiere no cubrirlo (débil, calidad baja).
- [SSC 2026](https://doi.org/10.1007/s00134-026-08361-1), rec. 25 y 26, condicionales, para multirresistentes. Leído solo el resumen de la SCCM.
- [ATS/IDSA 2019](https://doi.org/10.1164/rccm.201908-1581ST), tabla 4 y rec. 11: SARM previo, y hospitalización reciente con antibiótico parenteral; no hay puntuación validada.
- [SURFAST 2025](https://doi.org/10.1186/s13054-025-05664-5), [WSES 2018](https://doi.org/10.1186/s13017-018-0219-9) y [WSES 2022](https://doi.org/10.1186/s13017-022-00406-2): factores, plazos y umbrales.
- [Cohorte de Denver](https://doi.org/10.5811/westjem.2019.2.41939), 135 bacteriemias por *S. aureus*: SARM previo, OR 8,9 (IC 95 % 2,7–29,7).
- [Cohorte francesa](https://doi.org/10.1007/s10096-019-03556-5), 151 bacteriemias por *S. aureus*: residencia, SARM previo y enfermedad renal crónica; SARM en el 5 % sin factores y en el 100 % con los tres.
- [17 430 sepsis con cultivo positivo en EE. UU.](https://doi.org/10.1001/jamanetworkopen.2020.2899): SARM en el 11,7 %; más mortalidad con cobertura insuficiente (OR 1,19) y con cobertura innecesaria (OR 1,22).
- Cribado nasal, valor predictivo negativo: [veteranos](https://doi.org/10.1093/cid/ciz974), 96,5 % en bacteriemia y 98,6 % en foco abdominal; [metaanálisis de piel de 2026](https://doi.org/10.1093/ofid/ofag221), 87 %, con pocas infecciones necrosantes.

## Discrepancias

- SURFAST acepta un solo factor, incluidos inmunosupresión y betalactámico o fluoroquinolona en 3 meses. SRG-02 es más restrictivo: puede no clasificar como alto riesgo a un paciente con un único factor.
- Prevalencia: WSES 2018 usa > 20 %; WSES 2022, > 10 % en celulitis purulenta.

## Qué cambia

- El mismo texto en los tres perfiles, como dato requerido `high_mrsa_risk_criteria`, y una entrada de discrepancias común. Ninguna dosis cambia.
- **Sepsis v9:** la condición de vancomicina remite a los criterios. La recomendación de SSC 2021 figura como buena práctica; antes decía «Fuerte», que no es su grado.
- **Pancreatitis v12:** SRG-04 no sirve para suspender la vancomicina de la opción C, porque su indicación (NEC-11) incluye enterococo y otros grampositivos. Es una consecuencia del alcance de SRG-04, que solo trata de SARM.
- **Fournier v7:** la cobertura de SARM sigue siendo para todos; los criterios deciden el máximo de la carga.
- **App, plan de sepsis:** el campo de cobertura de SARM muestra los criterios como ayuda. No selecciona ni deduce nada. El campo homónimo de neumonía grave no cambia: queda fuera de este alcance.

| Perfil | Archivo | SHA-256 |
| --- | --- | --- |
| tx-sepsis-septic-shock-adult v9 | `profile_admission_ready_tx_sepsis_septic_shock_adult_v9_claude.json` | `715cca5736a30e06306ae7d9de4374621a013a6aba29ade5b490dc54d980410f` |
| tx-acute-pancreatitis-and-cholangitis-adult v12 | `profile_admission_ready_tx_acute_pancreatitis_and_cholangitis_adult_v12_claude.json` | `e469be1496a1ae5c84b91b33b3033554c763e23295396b908e978f4f355816af` |
| tx-sjs-ten-and-necrotizing-soft-tissue-infection-fournier-adult v7 | `profile_admission_ready_tx_sjs_ten_and_necrotizing_soft_tissue_infection_fournier_adult_v7_claude.json` | `35b3b9f93fee585ef31dedd02b243285fa4093c3390be89cc314cb96f0ef882a` |

La numeración salta una versión: sepsis v8, pancreatitis v11 y Fournier v6 son revisiones de formato de cifras (OP-06) que entraron antes en el tronco. Estos perfiles parten de ellas; el texto aceptado no cambia. Registro: `clinical/references/claude-profile-revisions-20261224-sarm.json`.

## Alcance y límites

- Cubre SRG-01 a SRG-05 en estos tres perfiles. No autoriza la activación, la liberación clínica ni la fusión de la PR.
- **No verificado:** porcentaje actual de SARM en España y Portugal, texto completo de SSC 2026 y guías IDSA 2014 y 2016. SRG-03 necesita el dato local.
- No se ha validado esta combinación de criterios en ninguna cohorte.
