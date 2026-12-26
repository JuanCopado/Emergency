# Máximo de vancomicina en 24 h en meningitis del adulto · 23/12/2026

ID: MENINGITIS-VANCOMYCIN-DAILY-MAX-20261223 v1 · Decisiones MDV-01 a MDV-03 · Perfil `tx-acute-bacterial-meningitis-adult` v2 (deriva de v1, entrega de Gemini, SHA-256 `74b3ada4…`, que se conserva byte a byte).
Petición del propietario, 23/12/2026: «Si» a «¿Preparo la evidencia del máximo diario de vancomicina en meningitis del adulto?». Respuesta literal a «¿Aceptas MDV-01, MDV-02 y MDV-03 para la vancomicina en meningitis del adulto?», 23/12/2026: «Si». No activa nada. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Qué faltaba

El perfil v1 limita la dosis a 2 g, pero no el total diario: cada 8 h permitía hasta 6 g/día.

## Decisiones aceptadas

| ID | Contenido | Base |
| --- | --- | --- |
| MDV-01 | Máximo de 4 g en 24 h con función renal normal. Si los niveles quedan bajos con 4 g, el perfil no propone más dosis: deciden Infecciosas o UCI | OMS 2026, tabla 11. La derivación es una inferencia |
| MDV-02 | Máximo de 3 g en 24 h si no se pueden medir niveles | OMS 2026, tabla 11, nota d |
| MDV-03 | La carga cuenta en el total de las primeras 24 h | Inferencia de seguridad: la OMS no propone carga ni lo aclara |

## Efecto (cálculo propio)

- Cada 12 h y con niveles, no cambia nada: 2 g de carga más 2 g suman 4 g.
- Cada 8 h, el tope actúa por encima de unos 67 kg (a 20 mg/kg) u 89 kg (a 15 mg/kg).
- Sin niveles y con 2 g de carga, queda 1 g para el resto de las primeras 24 h: 12,5 mg/kg en un paciente de 80 kg, por debajo de 15–20 mg/kg. Se dijo al propietario como el punto más discutible de MDV-03.

## Qué dicen las guías y las fichas

| Fuente | Máximo en 24 h | A quién se aplica |
| --- | --- | --- |
| OMS, manual práctico 2026, tabla 11 | 4 g/día; 3 g/día en adultos si no se puede medir el valle | Meningitis |
| ESCMID 2016 | Ninguno: 10–20 mg/kg cada 8–12 h, valle 15–20 mg/L | Meningitis comunitaria |
| Reino Unido 2016 | Ninguno: 15–20 mg/kg cada 12 h, valle 15–20 mg/L | Meningitis comunitaria |
| IDSA 2017, tabla 2 | Ninguno en gramos: 30–60 mg/kg/día | Meningitis asociada a la asistencia |
| ASHP/IDSA/PIDS/SIDP 2020 | En obesidad no suele pasar de 4.500 mg/día (B-II); vigilar pronto y a menudo la AUC, sobre todo por encima de 4.000 mg/día (A-II) | SARM grave |
| Fichas ES 85651, 73785 y 78672, §4.2 | Ninguno general para el adulto por vía intravenosa; 2 g por dosis | §4.1 no incluye meningitis |

El límite de 60 mg/kg/día de la ficha 85651 (§4.4) se refiere a la población pediátrica: no se usa aquí.

## Estudios (PubMed)

- **[Lodise 2008](https://doi.org/10.1128/AAC.01602-07)**, cohorte de 246 adultos con vancomicina, no específica de meningitis: nefrotoxicidad del 34,6 % con ≥ 4 g/día (26 pacientes) y del 10,9 % con menos (220). Razón de riesgos ajustada 4,37 (IC 95 % 2,96–6,45). El riesgo ya aparece con 4 g: el máximo no equivale a una dosis segura.
- **[Ricard 2007](https://doi.org/10.1086/510390)**, 14 adultos, 13 con meningitis neumocócica, con dexametasona: 15 mg/kg de carga y 60 mg/kg/día en perfusión continua; 7,2 mg/L en LCR. En 80 kg serían 4,8 g/día, por encima del máximo aceptado. Es el estudio más cercano a este uso.
- **[Perfusión continua, 2020](https://doi.org/10.1093/jac/dkz531)**, 146 parejas: menos daño renal que con dosis intermitentes para el mismo objetivo. No es de meningitis; el perfil no la propone.

## Qué cambia

- Perfil v2: el máximo en 24 h en los tres esquemas que incluyen vancomicina, dos entradas requeridas, una línea de monitorización, tres fuentes, una entrada de discrepancias y cuatro casos. El resto de v1 no cambia; una prueba lo comprueba.
- App: el mismo máximo en el texto de referencia de la primera dosis (`app/src/treatment-plans/sncB.ts`) y en el contraste de fuentes de la guía (`guideRegimens.ts`). El cálculo no cambia: primera dosis con tope de 2 g.

## Alcance de la respuesta

- Cubre MDV-01 a MDV-03 y solo al adulto. No autoriza la activación, la liberación clínica ni la fusión de la PR.
- La carga máxima de 2 g no cambia (VAN-01, [acta](VANCOMYCIN_LOADING_CAP_20261223.md)).

## Límites y asuntos abiertos

- Ningún estudio encontrado compara máximos diarios en meningitis. El riesgo del tope es una exposición baja en LCR en pacientes de más peso o con eliminación renal alta.
- La app no suma lo administrado en 24 h ni sabe si hay niveles: quien prescribe debe comprobarlo.
- Meningitis por SARM y meningitis asociada a la asistencia, neurocirugía o derivación: el perfil sigue sin pauta propia.
- El adaptador US del perfil atribuye 25–30 mg/kg y 15–20 mg/kg al producto. Las cinco etiquetas intravenosas consultadas en openFDA indican 2 g/día como dosis habitual del adulto y no recogen esa carga. Sin modificar: a revisar por Gemini.
- **No verificado:** dosis de vancomicina en las guías española (SEIMC) y francesa (SPILF).

## Fuentes

[OMS 2026](https://iris.who.int/server/api/core/bitstreams/0bc42750-f512-4ef4-b8b0-93214d2d6921/content), [ESCMID 2016](https://www.clinicalmicrobiologyandinfection.org/article/S1198-743X(16)00020-3/fulltext), [Reino Unido 2016](https://www.journalofinfection.com/article/S0163-4453(16)00024-4/fulltext), [IDSA 2017](https://academic.oup.com/cid/article/64/6/e34/2996079), [ASHP/IDSA/PIDS/SIDP 2020](https://doi.org/10.1093/ajhp/zxaa036), CIMA [85651](https://cima.aemps.es/cima/dochtml/ft/85651/FT_85651.html), [73785](https://cima.aemps.es/cima/dochtml/ft/73785/FT_73785.html) y [78672](https://cima.aemps.es/cima/dochtml/ft/78672/FT_78672.html).
