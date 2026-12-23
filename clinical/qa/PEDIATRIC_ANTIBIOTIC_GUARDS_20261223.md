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
- **Siguen calculando solo con el peso, porque no declaran una edad utilizable:** `sepsis-newborn-community-cefotaxime`, `pyelonephritis-coamoxiclav-iv`, `pyelonephritis-gentamicin-initial`, `pyelonephritis-amikacin-initial`, `lower-uti-trimethoprim`, `lower-uti-nitrofurantoin`, `cellulitis-flucloxacillin-iv`, `febrile-neutropenia-piptazo`, `febrile-neutropenia-cefepime` y `febrile-neutropenia-ciprofloxacin-severe-allergy`.
