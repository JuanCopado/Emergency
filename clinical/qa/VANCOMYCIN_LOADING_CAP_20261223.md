# Carga máxima de vancomicina en meningitis del adulto, necrosis pancreática infectada y sepsis · 23/12/2026

ID: VANCOMYCIN-LOADING-CAP-20261223 v2 (choque entre perfiles precisado y resuelto) · Decisiones VAN-01 a VAN-03. Ninguna dosis cambia; no se modifican los perfiles ni la app.
Petición del propietario, 23/12/2026: «Si» a «¿Preparo la evidencia para decidir si meningitis y pancreatitis pasan de 2 g a 3 g de carga máxima de vancomicina?». Respuesta literal a VAN-01, VAN-02 y VAN-03, 23/12/2026: «SÍ a VAN-01 a VAN-03». No activa nada. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Decisiones aceptadas

| ID | Dónde | Decisión | Origen del límite |
| --- | --- | --- | --- |
| VAN-01 | Meningitis del adulto: perfil v1 y primera dosis de la app (`app/src/treatment-plans/sncB.ts`) | Mantener 2 g de carga máxima | Perfil: ya figuraba en la entrega de Gemini del 30/11/2026. App: límite conservador del propietario, registrado el 16/12/2026 (P2, [acta](IMP12_SNCB_RESIDUAL_20261216.md)) |
| VAN-02 | Necrosis pancreática infectada: perfil v8, NEC-11 | Mantener 2 g de carga máxima | Aceptado el 22/12/2026 ([acta](PANCREATITIS_PROFILE_V8_20261222.md)), entonces como inferencia de ficha |
| VAN-03 | Sepsis: perfil v5, SEP-VAN-02 | Mantener 3 g de carga máxima solo con alto riesgo de SARM, como hasta ahora, y completar su acta | Aceptado el 23/12/2026 ([acta](SEPSIS_PROFILE_V5_20261223.md)) con evidencia incompleta |

## Qué dicen las guías

| Fuente | Máximo de la carga | A quién se aplica |
| --- | --- | --- |
| ASHP/IDSA/PIDS/SIDP 2020, rec. 11 | 3 g por peso real (B-II) | SARM grave. Su alcance nombra la meningitis por SARM, pero sin datos de eficacia en ella. Extrapolar a otros patógenos, «with extreme caution» |
| NICE NG250 (02/09/2025), tabla 3 | «maximum 2 g per dose»; por su redacción incluye la carga (inferencia) | Neumonía hospitalaria por SARM en adultos |
| OMS, manual práctico de meningitis 2026, tabla 11 | No propone carga: 15–20 mg/kg cada 8–12 h, máximo 4 g/día | Meningitis |
| IDSA SARM 2011, rec. 61 | 25–30 mg/kg, sin máximo propio (C-III) | Sospecha de SARM en paciente grave, incluida la meningitis |
| SIS 2017, tabla 11 | No propone carga: 10–20 mg/kg cada 12 h | Infección intraabdominal |
| WSES 2017 y 2021 | 25–30 mg/kg, sin máximo | Infección intraabdominal |
| ESCMID 2016 (tabla 4.1), Reino Unido 2016 y Alemania 2023 | No proponen carga | Meningitis comunitaria |
| IDSA 2017, tabla 2 | 15 mg/kg, solo como opción antes de perfusión continua | Meningitis asociada a la asistencia |
| Japón 2022 | 30 mg/kg de peso real; pocos datos de seguridad por encima de 3 g | SARM |
| NHS Highland v6 (12/03/2026) | 2 g con más de 90 kg | Adultos, protocolo local escocés |
| Fichas ES 85651 y 73785, PT 54829, §4.2 | 25–30 mg/kg, sin máximo propio; los 2 g por dosis figuran junto a 15–20 mg/kg | §4.1 no incluye meningitis ni infección intraabdominal |

## Qué dicen los estudios (PubMed)

- **Payne 2024**, ensayo aleatorizado, abierto, un centro, 67 pacientes de más de 100 kg; 20 mg/kg con tope de 2 g o de 4 g. Primer valle en objetivo: 10 % frente a 43 % (p = 0,03). Sin mejora clínica. Nefrotoxicidad: 0/33 frente a 4/34 (p = 0,11), una con diálisis; los cuatro tenían sepsis y tres, enfermedad renal crónica. Los autores consideran segura la dosis alta.
- **Cohorte de 2026**, 300 adultos, retrospectiva: carga ≥ 2 g asociada a daño renal (OR ajustada 2,29; IC 95 % 1,08–4,87). No separa 2 g de 3 g.
- **Serie japonesa de 2026** (resumen), 209 pacientes con sobrepeso u obesidad: unos 20 mg/kg con techo de 2 g se asociaron a alcanzar pronto la exposición objetivo.
- **LCR:** con carga de 15 mg/kg, 7,2 mg/L (Ricard 2007, 14 adultos, después perfusión continua) y 11,2 mg/L (Shokouhi 2014, 27 adultos). En 64 pacientes neuroquirúrgicos, la concentración en LCR fue muy variable aun con exposición sérica correcta (2026).

## Por qué

- Los 3 g solo tienen respaldo directo en SARM grave, que es la condición del perfil de sepsis. El perfil de meningitis y la app usan vancomicina por neumococo resistente en la meningitis comunitaria.
- Ninguna guía consultada de meningitis o de infección intraabdominal fija 3 g de carga.
- **Inferencias:** el tope de 2 g actúa por encima de 67 kg (a 30 mg/kg) u 80 kg (a 25 mg/kg). Con 100 kg son 20 mg/kg y con 120 kg, el máximo de la app, 16,7 mg/kg. Por encima de 100 kg puede quedarse corto: se recomienda determinar niveles pronto antes que subir la carga.

## Correcciones a lo dicho antes al propietario

- Al pedir VAN-01 se dijo que el tope de meningitis no venía de Gemini, sino del propietario. Solo es cierto para la app: el del perfil ya estaba en la entrega de Gemini del 30/11/2026.
- Al pedir SEP-VAN-02 solo se citó la guía de 2020. Faltaban NICE NG250 y Payne 2024; se añaden al acta de sepsis.
- La v1 de esta acta decía que todo paciente con necrosis infectada, shock séptico y alto riesgo de SARM cumplía los dos perfiles (2 g y 3 g). Impreciso: solo ocurre si además hay reacción inmediata grave o SCAR por betalactámicos, porque sin ella el perfil de pancreatitis no usa vancomicina. Resuelto con NSV-01 y NSV-02 ([acta](NECROSIS_SEPSIS_VANCOMYCIN_20261223.md)).

## Sin resolver

- Meningitis por SARM: la guía de 2020 la incluye en su alcance (máximo 3 g, sin datos de eficacia) y el perfil de meningitis no nombra el SARM. No se dijo en la pregunta al propietario.
- Meningitis asociada a la asistencia, a neurocirugía o a derivación: el perfil solo indica cambiar a vancomicina con cefepime o meropenem, sin pauta propia. No se dijo en la pregunta al propietario.
- La OMS (2026, tabla 11) limita la vancomicina en meningitis del adulto a 4 g/día, o 3 g/día si no se pueden medir niveles. El perfil v1 no recoge un máximo diario. Falta decidir si la carga cuenta en ese total.
- La matriz de discrepancias del perfil de sepsis v5 no cita NICE NG250 ni Payne 2024: el perfil no se ha tocado.

## Alcance de la respuesta

- Cubre VAN-01 a VAN-03. No autoriza la activación, la liberación clínica ni la fusión de la PR.
- VAN-01 se aplica solo al adulto, como el perfil y la app. Precisado a petición del propietario, 23/12/2026: «Precisar «del adulto» en la próxima PR» e «Incluirlo en la PR 340». La vancomicina pediátrica tiene sus propios límites ([acta](PEDIATRIC_ANTIBIOTIC_GUARDS_20261223.md)).
- En la pregunta se presentaron ASHP/IDSA 2020, NICE NG250, OMS 2026, IDSA 2011, SIS 2017, WSES 2017 y 2021, Payne 2024, la cohorte de 2026, Ricard 2007 y Shokouhi 2014. El resto se consultó y se añade aquí.

## Límites

- No se ha encontrado ningún estudio que compare 2 g con 3 g.
- **No verificado:** BNF (acceso denegado), máximo de la carga en SIS 2024 y dosis de IDSA 2004 (tabla en imagen).

## Fuentes

- Guías: [ASHP/IDSA/PIDS/SIDP 2020](https://doi.org/10.1093/ajhp/zxaa036), [NICE NG250](https://www.nice.org.uk/guidance/ng250/chapter/Recommendations), [OMS 2026](https://iris.who.int/server/api/core/bitstreams/0bc42750-f512-4ef4-b8b0-93214d2d6921/content), [IDSA 2011](https://doi.org/10.1093/cid/ciq146), [SIS 2017](https://doi.org/10.1089/sur.2016.261), [WSES 2017](https://doi.org/10.1186/s13017-017-0141-6), [WSES 2021](https://doi.org/10.1186/s13017-021-00387-8), [ESCMID 2016](https://www.clinicalmicrobiologyandinfection.org/article/S1198-743X(16)00020-3/fulltext), [Reino Unido 2016](https://www.journalofinfection.com/article/S0163-4453(16)00024-4/fulltext), [Alemania 2023](https://doi.org/10.1186/s42466-023-00264-6), [IDSA 2017](https://academic.oup.com/cid/article/64/6/e34/2996079), [Japón 2022](https://doi.org/10.3390/pharmaceutics14030489), [NHS Highland](https://www.rightdecisions.scot.nhs.uk/tam-treatments-and-medicines-nhs-highland/adult-therapeutic-guidelines/antimicrobial-guidance/vancomycin-antimicrobial/intravenous-vancomycin-in-adults-intermittent-pulsed-infusion-for-wards-and-clinical-areas-antimicrobial/)
- Estudios (PubMed): [Payne 2024](https://doi.org/10.7759/cureus.70849), [cohorte de 2026](https://doi.org/10.3390/jcm15239373), [serie japonesa de 2026](https://doi.org/10.1002/bcp.70594), [Ricard 2007](https://doi.org/10.1086/510390), [Shokouhi 2014](https://doi.org/10.1016/j.jinf.2014.06.010), [LCR 2026](https://doi.org/10.1128/aac.00569-26)
- CIMA: [85651](https://cima.aemps.es/cima/pdfs/ft/85651/FT_85651.pdf), [73785](https://cima.aemps.es/cima/pdfs/ft/73785/FT_73785.pdf). Infomed: [buscador oficial](https://extranet.infarmed.pt/INFOMED-fo/), id 54829
