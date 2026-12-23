# Bloqueos en tres pautas antibióticas pediátricas · 23/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false

Versión examinada: PR #338, `0483903`. Código: `clinical/scripts/pediatric_antibiotic_guards.py`. Dosis, máximos y registros JSON sin cambios.

## Decisiones del propietario

Respuesta literal del Dr. Juan Copado Ceballos, 23/12/2026, en la sesión de trabajo, a las tres preguntas juntas: «Si todo».

| ID | Pregunta | Alcance aceptado | Respuesta |
|---|---|---|---|
| PED-ABX-01 | ¿Aceptas los límites de ceftriaxona neonatal de la tabla? | `sepsis-newborn-community-ceftriaxone`: <28 días, >40 semanas corregidas, nacido a término, sin calcio IV en curso ni previsto y sin riesgo de bilirrubina | SÍ |
| PED-ABX-02 | ¿Aceptas que en pielonefritis solo se calcule la banda por peso? | `pyelonephritis-ceftriaxone` y `pyelonephritis-ceftriaxone-3m-11y`: 3 meses a 11 años y hasta 50 kg; a los 9–11 años, 50 kg exactos pide revisión. La banda fija de 1–2 g no se añade | SÍ |
| PED-ABX-03 | ¿Aceptas el corte de más de 90 días para vancomicina? | `meningitis-vancomycin-pneumococcal-risk`: >90 días | SÍ |

La aceptación se limita a estos bloqueos. No aprueba otras pautas y no cambia el estado clínico. El propietario autorizó aparte, el mismo día, fusionar el PR #338 en `work/c49-ev01-evidencia-0c66629b`.

## Evidencia

Las guías se cotejaron con la página original el 23/12/2026, después de la respuesta del propietario. Los tres límites se confirman; ninguno cambia.

| Fuente | Versión | Qué confirma |
|---|---|---|
| NICE NG254, 1.8.6 | 19/11/2025 | <28 días, sepsis comunitaria: 50 mg/kg cada 24 h si >40 semanas corregidas y sin perfusión IV de calcio en curso; si no, cefotaxima |
| AEMPS 64538 y 83903, 4.3 | CIMA, leído el 23/12/2026 | Prematuridad, bilirrubina y calcio IV requerido o previsto |
| NICE NG111, tabla 3 | 31/10/2018 | 3 meses a 11 años (hasta 50 kg), 50–80 mg/kg cada 24 h, máximo 4 g al día; 9–11 años (50 kg o más) y 12–15 años, 1–2 g |
| RCH, vancomicina | Julio de 2024 | 0–90 días: perfusión continua o dosis individualizada; >90 días: 15 mg/kg cada 6 h, máximo 750 mg. Solo con función renal normal |

- **Discrepancia dentro del RCH, corregida:** la tabla general de antimicrobianos (octubre de 2026) da 15 mg/kg cada 6 h en meningitis a **mayores** de 2 meses; en menores de 2 meses remite a la guía de vancomicina sin dosis. Al propietario se le describió al revés, a partir de un extracto de buscador. Entre los 2 meses y los 90 días las dos páginas no coinciden; se mantiene el corte aceptado, más restrictivo.
- **Control de coherencia propio, no de guía:** se rechaza una edad posmenstrual que implique nacer después de 44 semanas.

## Fuera de alcance

- Función renal, alergias, diluyente, cobertura de Listeria y monitorización no se evalúan en estas pautas.

## Cuarta decisión: vancomicina en neutropenia febril

PR #339, versión examinada `c36df68`. Respuesta literal del Dr. Juan Copado Ceballos, 23/12/2026, en la sesión de trabajo, a esta pregunta: «si». Se limita a este bloqueo: no autoriza fusionar el PR #339 ni cambia el estado clínico.

| ID | Pregunta | Alcance | Respuesta |
|---|---|---|---|
| PED-ABX-04 | ¿Aceptas que la vancomicina en neutropenia febril pediátrica solo se calcule con más de 90 días de edad? | `febrile-neutropenia-vancomycin-severe-allergy`: exige fechas de nacimiento y valoración; >90 días. Se mantienen 15 mg/kg cada 6 h y el máximo de 500 mg | SÍ |

- **Hecho:** la guía de neutropenia febril del RCH, leída el 23/12/2026, da 15 mg/kg (máximo 500 mg) cada 6 h y no indica límite de edad. No se ha localizado su fecha de actualización en el texto leído.
- **Inferencia:** el corte de 90 días procede de la guía de vancomicina del RCH (julio de 2024), que no trata la neutropenia febril en particular.
- **Discrepancia:** la tabla general del RCH (octubre de 2026) da 15 mg/kg con máximo de 750 mg en el paciente neutropénico mayor de 2 meses con posible infección de la vía. Se conserva el máximo de 500 mg, como ya fija `special-populations.md`.
- **Sin evaluar:** función renal. La guía de vancomicina se limita a función renal normal y pide consultar a un especialista en la insuficiencia renal moderada o grave.

## Quinta decisión: edad que ya declara cada entrada

PR #342, versión examinada `59d787e`. Respuesta literal del Dr. Juan Copado Ceballos, 23/12/2026, en la sesión de trabajo, a dos preguntas juntas (PED-ABX-05 y fusión del PR #339): «si si». No autoriza fusionar el PR #342 ni cambia el estado clínico.

El motor calculaba 13 pautas solo con el peso, aunque su identificador y su síndrome declaran una edad. Ahora exigen las fechas de nacimiento y valoración, y solo calculan dentro de esa edad. Dosis, máximos y registros JSON sin cambios.

| ID | Pregunta | Respuesta |
|---|---|---|
| PED-ABX-05 | ¿Aceptas que estas 13 pautas solo se calculen dentro de la edad de la tabla? | SÍ |

| Edad exigida | Pautas |
|---|---|
| Desde 2 meses | `meningitis-ceftriaxone-ge2mo`, `meningitis-cefotaxime-ge2mo`, `meningitis-dexamethasone-ge2mo` |
| 1 a 2 meses (menos de 3) | `cap-severe-coamoxiclav-iv-1to2mo` |
| 1 mes a 11 años (menos de 12) | `cap-severe-clarithromycin-iv-1mto11y`, `cap-severe-clarithromycin-iv-1m-11y` |
| 3 meses a 11 años (menos de 12) | `lower-uti-trimethoprim-3m-11y`, `lower-uti-nitrofurantoin-3m-11y`, `lower-uti-cefalexin-3m-11y`, `pyelonephritis-cefalexin-3m-11y` |
| 3 meses a 17 años (menos de 18) | `cap-severe-coamoxiclav-iv-ge3mo`, `cap-severe-coamoxiclav-iv-3m-17y`, `cellulitis-coamoxiclav-iv-3m-17y` |

- **Hecho:** las edades son las que ya constan en `pediatric-antibiotics.json` y `pediatric-antibiotics-by-syndrome.json`. Las guías que citan no se han vuelto a leer para este cambio.
- **Interpretación:** «2 meses», «11 años» y «17 años» incluyen el mes o el año completo, como en PED-ABX-02. Se cuentan meses de calendario.
- **Sin edad máxima en meningitis:** esas tres entradas no la declaran y no se añade ninguna.
- **Declarado en el registro y sin comprobar:** FGe ≥45 mL/min en `lower-uti-nitrofurantoin-3m-11y`, bajo riesgo de resistencia en trimetoprima y criterios de corticoide en dexametasona.
- **Sin dosis máxima en el registro:** nitrofurantoína, las dos de cefalexina y amoxicilina-clavulánico de 1 a 2 meses.
- **Corrección:** la versión anterior de este registro decía que otras 10 pautas «no declaran una edad utilizable». Es inexacto: siete la declaran en su campo `syndrome`, no en su identificador. Se tratan en la sexta decisión.

## Sexta decisión: las 10 pautas restantes

PR #345, versión examinada `cd99c27`. Respuesta literal del Dr. Juan Copado Ceballos, 23/12/2026, en la sesión de trabajo, a cinco preguntas juntas (PED-ABX-06 a 09 y fusión del PR #345 tras el #342 y con la CI en verde): «Si». Se registra como SÍ a las cinco. No cambia el estado clínico.

Exigen las fechas de nacimiento y valoración. Con ellas, ninguna pauta por peso de los dos registros calcula ya sin contexto. Dosis, máximos y registros JSON sin cambios.

| ID | Pautas | Edad exigida | Origen del límite | Respuesta |
|---|---|---|---|---|
| PED-ABX-06 | `sepsis-newborn-community-cefotaxime` | Menos de 28 días | Entrada y NICE NG254, 1.8.6 | SÍ |
| PED-ABX-06 | `pyelonephritis-coamoxiclav-iv`, `pyelonephritis-gentamicin-initial`, `pyelonephritis-amikacin-initial` | 3 meses a 15 años (menos de 16) | Mínimo: entrada y NICE NG111. Máximo: NG111, tabla 3 | SÍ |
| PED-ABX-06 | `lower-uti-trimethoprim`, `lower-uti-nitrofurantoin` | 3 meses a 11 años (menos de 12) | Entrada y NICE NG109, tabla 4 | SÍ |
| PED-ABX-06 | `cellulitis-flucloxacillin-iv` | 1 mes a 17 años (menos de 18) | Entrada y NICE NG141, tabla 2 | SÍ |
| PED-ABX-07 | `febrile-neutropenia-piptazo` | Desde 6 meses | RCH, tabla general | SÍ |
| PED-ABX-08 | `febrile-neutropenia-cefepime` | Desde 2 meses | Fichas técnicas AEMPS | SÍ |
| PED-ABX-09 | `febrile-neutropenia-ciprofloxacin-severe-allergy` | Desde 1 año | Inferencia | SÍ |

Fuentes leídas el 23/12/2026:

| Fuente | Fecha | Contenido relevante |
|---|---|---|
| NICE NG254, 1.8.6 | 19/11/2025 | Cefotaxima 50 mg/kg cada 6–12 h según la edad, en menores de 28 días |
| NICE NG111, tabla 3 | 31/10/2018 | IV desde 3 meses, en menores de 16 años: amoxicilina-clavulánico 30 mg/kg cada 8 h (3 meses a 15 años), gentamicina 7 mg/kg y amikacina 15 mg/kg iniciales. Menores de 3 meses: derivar a pediatría |
| NICE NG109, tabla 4 | 31/10/2018 | Trimetoprima 4 mg/kg (máximo 200 mg) y nitrofurantoína 750 microgramos/kg, de 3 meses a 11 años |
| NICE NG141, tabla 2 | 27/09/2019 | Flucloxacilina IV 12,5–25 mg/kg (máximo 1 g), de 1 mes a 17 años |
| RCH, neutropenia febril | No localizada | Las tres pautas, sin límite de edad |
| RCH, tabla general de antimicrobianos | Octubre de 2026 | Paciente neutropénico: piperacilina-tazobactam 100 mg/kg cada 6 h, **cada 8 h en menores de 6 meses** |
| AEMPS 72750 y 83499, cefepima, 4.2 | 24/05/2017 y 04/10/2018 | Neutropenia febril: 50 mg/kg cada 8 h desde 2 meses. Entre 1 y 2 meses, 30 mg/kg, con experiencia limitada |
| AEMPS 71601 y 89485, piperacilina-tazobactam, 4.2 | 14/04/2026 y 24/02/2025 | Neutropenia febril, 2 a 12 años: 80 mg/kg cada 6 h. Seguridad y eficacia no establecidas en menores de 2 años |
| AEMPS 67554 y 62646, ciprofloxacino, 4.2 y 4.4 | 16/04/2026 y 01/10/2026 | Sin edad mínima explícita. Ensayos de seguridad de 1 a 17 años. 67554: otras infecciones graves, 10 mg/kg cada 8 h |

- **Discrepancia en piperacilina-tazobactam:** la ficha técnica es más restrictiva en edad (2 años) y en dosis (80 mg/kg) que el RCH (100 mg/kg). Se fija en 6 meses porque por debajo la frecuencia guardada, cada 6 h, no coincide con la fuente de la propia entrada. Entre 6 meses y 2 años el uso queda fuera de la ficha técnica.
- **Inferencia en ciprofloxacino:** el límite de 1 año no figura en ninguna fuente como edad mínima; es el inicio de los datos de seguridad de los ensayos.
- **Discrepancia en ciprofloxacino:** el RCH da la dosis cada 12 h y la ficha técnica 67554 cada 8 h en otras infecciones graves. Se conserva la del registro.
- **Neutropenia febril sin edad máxima:** las entradas no la declaran y no se añade.
- **Sin evaluar:** función renal, FGe ≥45 mL/min en nitrofurantoína, resistencia, alergia, prematuridad y niveles de aminoglucósidos. La cefotaxima neonatal mantiene «cada 6–12 h según la edad»; el motor no elige el intervalo.
- **Sin dosis máxima en el registro:** cefotaxima neonatal, gentamicina, amikacina y nitrofurantoína. La tabla pediátrica de NG111 tampoco la da para gentamicina ni amikacina; la de adultos limita la amikacina a 1,5 g por dosis.
