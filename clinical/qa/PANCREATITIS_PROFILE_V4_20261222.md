# Perfil de pancreatitis y colangitis, versión v4 · 22/12/2026

ID: PANCREATITIS-PROFILE-V4-20261222 v1 · Perfil: `tx-acute-pancreatitis-and-cholangitis-adult` · Base: `4dddd704`
Estado: **aceptado por el propietario el 22/12/2026** como referencia de adulto; no activado. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## Resultado

- Archivo nuevo: `references/profile-candidates-p1-batch5/profile_admission_ready_tx_acute_pancreatitis_and_cholangitis_adult_v4_claude.json`. Es una revisión de Claude Code, no una entrega de Gemini.
- El v3 de Gemini se conserva byte a byte (SHA-256 `4e7ecca2…`). El lote 5 apunta ahora a v4; nada se activa.
- Sin cambios: dosis, productos, adaptadores de España, Portugal, Estados Unidos y Reino Unido, y alertas e interacciones previas.

## Cambios pedidos

| Cambio | v3 | v4 | Fuente |
| --- | --- | --- | --- |
| Hipercalcemia | Ringer lactato sin excepción | Calcio >14 mg/dL (3,5 mmol/L, convertido) o hipercalcemia con alteración del sensorio: salino isotónico, no Ringer lactato; reducir el calcio; sin suplementos de calcio ni vitamina D | IAP Q63, declaración de buena práctica; PA-04 |
| Profilaxis antibiótica | «ACG 2024 Fuerte» | IAP Q19 e iLATAM 3.1.10, fuerte/alta; ACG R8, condicional/muy baja | Texto de cada guía |
| CPRE sin colangitis | «ACG 2024 Fuerte» | IAP Q28, fuerte (alta si leve prevista, moderada si grave prevista); ACG R5, condicional/baja; iLATAM 3.1.13, débil/moderada | Texto de cada guía |

## Cambios añadidos para no contradecir las líneas ya aceptadas

| Línea | v3 | v4 |
| --- | --- | --- |
| PA-03 | Reevaluar cada 12 h | Control no más tarde de 6-8 h tras el ingreso |
| PA-05 | Dieta precoz sin excepción | Hipertrigliceridemia: ayuno 48 h y después dieta blanda baja en grasas |
| PA-01 | Lipasa ≥3 × LSN | Dos de tres criterios; lipasa o amilasa >3 × LSN |
| PA-06 | La regla de profilaxis solo exceptuaba infección demostrada | También exceptúa la sospecha fundada de necrosis infectada |
| PA-07 | CPRE solo por gravedad de la colangitis | Pancreatitis biliar con colangitis: CPRE en 24 h; IAP admite 24-72 h |

Casos de prueba: de 7 a 11. Nuevos: tres de calcio (14,6; 12,4 con alteración del sensorio; 14,0 exacto) y uno de hipertrigliceridemia.

## Fuentes

Las tres guías de pancreatitis son las del [cotejo](PANCREATITIS_COTEJO_20261222.md). Se añade la lectura del diagrama de colangitis de [TG18](https://doi.org/10.1002/jhbp.509) (J Hepatobiliary Pancreat Sci 2018;25(1):31-40; SHA-256 del texto obtenido `9fc9855ee85d2421b2e725cbec0680df8af48be4e26602d3b576ae090e877413`).

## Discrepancias y límites

- **Plazos de drenaje por grado TG18 (12-24 h en Grado III; 24-48 h en Grado II).** v3 los atribuye a «ACG 2024 / TG18». Ninguna de las dos los contiene: TG18 dice «lo antes posible» tras estabilizar en Grado III y drenaje «temprano» en Grado II. El propietario aprobó retirarlos: v4 usa la redacción de TG18 y mantiene las 24 h en pancreatitis biliar con colangitis.
- **Reevaluación en colangitis:** v3 acelera la CPRE si no hay respuesta en 12-24 h; TG18 (tabla 5) usa 24 h. No formaba parte de la pregunta y se conserva sin cambio.
- **Umbral de calcio:** IAP no aclara si es calcio total o corregido, ni da volumen o velocidad de salino. La recomendación se formula para hiperparatiroidismo primario. No se añade ninguna cifra.
- **Inferencia:** sustituir el Ringer lactato ya en curso es consecuencia de la excepción; la fuente no lo redacta así.
- El perfil no tiene estrato de tratamiento para necrosis pancreática infectada. No se añade antibiótico ni dosis.
- No se incorporan los objetivos de perfusión de PA-03 ni PA-08, PA-09 y PA-10: no contradicen el perfil y siguen en el canon.

## Preguntas

1. ¿Aprueba el perfil v4 de pancreatitis y colangitis como referencia de adulto, en sustitución de v3, sin activarlo? **SÍ / NO**
   - **SÍ:** se registra la aceptación; la PR sigue en borrador hasta que autorice fusionarla.
   - **NO:** el lote vuelve a apuntar a v3, que mantiene los defectos descritos.
2. ¿Aprueba sustituir los plazos en horas por grado TG18 por la redacción literal de TG18, manteniendo las 24 h en pancreatitis biliar con colangitis? **SÍ / NO** (recomendación: SÍ)
   - **SÍ:** se retiran las cifras sin fuente.
   - **NO:** permanecen rotuladas como No verificado.

## Decisión del propietario

Fecha: 22/12/2026. Respuesta literal: «Sí a las dos decisiones».

- Pregunta 1: perfil v4 aceptado como referencia de adulto, en sustitución de v3, sin activarlo.
- Pregunta 2: plazos en horas por grado sustituidos por la redacción de TG18, aplicado en esta misma PR.
- No autoriza la activación, la liberación clínica, el uso pediátrico, dosis no incluidas ni la fusión de la PR.
