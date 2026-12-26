# Cotejo de `pancreatitis` · 22/12/2026

ID: PANCREATITIS-COTEJO-20261222 v1 · Módulo: `clinical/modules/trauma-surgical.md`, sección `pancreatitis` · Base: `be19dd0d`
Estado: **aceptado por el propietario el 22/12/2026** y aplicado como referencia de adulto. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Resultado

- Ninguna de las cinco líneas existentes contradice la fuente registrada (ACG 2024).
- Existe una guía internacional posterior y más amplia: IAP/APA/EPC/IPC/JPS 2025. Según `references/update-policy.md`, el módulo no puede renovarse en verde sin conciliarla.
- Faltan dos excepciones de seguridad: hipercalcemia (no usar Ringer lactato) e hipertrigliceridemia (ayuno 48 h).
- Tras la aceptación, `last_checked` pasa de 2026-09-27 a 2026-12-22, fecha en que se leyeron las fuentes; el estado sigue en verde. Con la ventana de 90 días, próxima revisión: 22/03/2027.

## Fuentes leídas

| Fuente | Ámbito | Acceso | SHA-256 del texto obtenido |
| --- | --- | --- | --- |
| [IAP/APA/EPC/IPC/JPS 2025](https://doi.org/10.1016/j.pan.2025.04.020), Pancreatology 2025;25(6):770-814, PMID 40651900 | Internacional | Tabla de recomendaciones y apartados citados; copia en caché del 21/12/2026 | `8bc17802cf1b94715a0eacde55a1e6b83778f453e015cc46bf546a13edd71eed` |
| [iLATAM-AP 2026](https://doi.org/10.1002/ueg2.70190), UEG J 2026;14(5):e70190, PMID 42216617, PMC13240590 | Península Ibérica y Latinoamérica | Recomendaciones de los apartados 3.1.1 a 3.1.16 y texto de fluidos | `7725fede9d3243fd5533a63b81cb70281030088522b30ac97b5dedfd21f18358` |
| [ACG 2024](https://doi.org/10.14309/ajg.0000000000002645), Am J Gastroenterol 2024;119(3):419-437, PMID 38857482 | Estados Unidos | Diagnóstico, gravedad, manejo inicial, CPRE, antibióticos, nutrición y colecistectomía | `6ad36b31292968e791ffbcebad67f405ee12710cab4c9cd6940aa1a93e4fe549` |

Referencias bibliográficas obtenidas de PubMed. La [guía europea de dolor en pancreatitis aguda 2026](https://doi.org/10.1002/ueg2.70230) solo se ha leído en resumen y no sustenta ninguna línea.
El corrigendum enlazado en la página de la ACG lleva fecha de febrero de 2014; **inferencia**: corresponde a la guía de 2013. No se halló corrección de las tres guías; búsqueda no exhaustiva.

## Cambio aplicado

Diez líneas añadidas (PA-01 a PA-10), con localizador y grado de cada fuente. No se modifica ninguna línea previa.

| Línea | Qué añade | Motivo |
| --- | --- | --- |
| PA-01 | Dos de tres criterios, enzimas >3 × LSN; momento de la TC | El canon no daba umbral |
| PA-02 | Ringer lactato 1,5 mL/kg/h; bolo de 10 mL/kg solo con hipovolemia o hipotensión | «Moderately aggressive» no tenía cifra |
| PA-03 | Objetivos de perfusión, reevaluación a las 6-8 h, reducir o parar si hay sobrecarga | Seguridad |
| PA-04 | Calcio >14 mg/dL o hipercalcemia con alteración del sensorio: salino isotónico, no Ringer lactato | **Excepción de seguridad ausente** |
| PA-05 | Hipertrigliceridemia: ayuno 48 h, insulina según diabetes, plasmaféresis selectiva | **Excepción a la alimentación precoz ausente** |
| PA-06 | Indicaciones de antibiótico; los biomarcadores solos no lo inician | La frase sobre necrosis estéril era ambigua |
| PA-07 | Ecografía, CPRE en 24 h con colangitis, colecistectomía en el ingreso | Omisión |
| PA-08 | Opioide o AINE según intensidad; precaución renal | Omisión |
| PA-09 | Tromboprofilaxis en enfermedad moderada-grave o grave | Omisión |
| PA-10 | Criterios de UCI, vigilancia intermedia, traslado y alta | La línea de ingreso podía leerse como alta por defecto |

## Discrepancias conservadas

- **Término:** ACG dice «moderately aggressive»; IAP e iLATAM, «moderate». Las tres sitúan la tasa en 1,5 mL/kg/h, que la ACG da en el texto y como máximo si no hay hipovolemia.
- **Fuerza en fluidos:** IAP fuerte / moderada; iLATAM fuerte / alta; ACG condicional / baja. El ensayo principal (n = 249) excluyó enfermedad moderada-grave o grave basal y se detuvo por sobrecarga: 21 % frente a 6 %.
- **Volumen del bolo:** 10 mL/kg en ACG e iLATAM; la recomendación IAP no fija cifra.
- **Procalcitonina:** IAP rechaza iniciar antibiótico solo por ella; iLATAM la acepta como guía.
- **CPRE con colangitis:** 24 h en ACG e iLATAM; IAP define precoz como 24-72 h.
- **Plasmaféresis:** IAP, fallo orgánico persistente con triglicéridos altos; iLATAM, >5000 mg/dL sin respuesta a insulina, y solo en casos individuales.
- **Errata probable en IAP, Q82:** el comentario imprime proteína C reactiva «<150 mg/dL». No se usa esa cifra.

## Límites

- No se eligen fármacos ni dosis de analgesia, antibiótico, insulina o anticoagulante.
- Referencia de adulto; no se deriva dosis pediátrica.
- La redacción en los demás idiomas activos está pendiente.
- El perfil `tx_acute_pancreatitis_and_cholangitis_adult_v3` coincide en tasa y bolo, pero rotula «ACG 2024 Fuerte» en antibióticos y CPRE, que la ACG gradúa como condicionales, reevalúa cada 12 h y no recoge PA-04. No se modifica aquí: requiere una versión nueva del perfil.

## Pregunta

¿Aprueba añadir las líneas PA-01 a PA-10 a `pancreatitis`, exclusivamente como referencia de adulto, registrar IAP/APA/EPC/IPC/JPS 2025 como fuente primaria junto a ACG 2024 e iLATAM-AP 2026, y fijar `last_checked` en 2026-12-22? **SÍ / NO**

- **SÍ:** se retira el rótulo de candidato y se renueva el registro en esta misma PR.
- **NO:** no se añaden las líneas y el módulo pasa a amarillo antes del 27/12/2026.

## Decisión del propietario

Fecha: 22/12/2026. Respuesta literal: «SÍ a PA-01 a PA-10».

- Alcance: la pregunta anterior completa, es decir, las diez líneas como referencia de adulto, las fuentes y la fecha.
- No autoriza la liberación clínica, dosis no incluidas, el perfil `v3`, uso pediátrico ni la fusión de la PR.
