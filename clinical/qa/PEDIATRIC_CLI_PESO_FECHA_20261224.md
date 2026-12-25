# Calculadoras pediátricas de bolos y antibióticos: peso y fecha de valoración · 24/12/2026

**CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.** Una regla superada no equivale a aprobación clínica.

Afecta a `pediatric_bolus_calculator.py`, `pediatric_antibiotic_calculator.py` y a su línea de órdenes común (`pediatric_dose_cli.py`). **No cambia ninguna dosis, máximo, vía, límite de edad ni registro JSON.** La app no usa estos guiones.

## Origen

- **OP-07, decisión del propietario** (23/12/2026, 22:07, Bogotá; «6 si»; #209, comentario 8018631813): «Fecha de valoración pediátrica: solo de hoy o de ayer; se rechazan la futura y las anteriores».
- **R-06 y R-17**, técnicos, de la revisión del 23/12/2026: las dos calculadoras aceptaban cualquier peso positivo y la línea de órdenes leía `1_0` y `1e1` como 10 kg.

## Qué cambia

| Regla | Antes | Ahora |
|---|---|---|
| Peso | Cualquier número positivo. `croup-dexamethasone-severe` con 500 kg devolvía 12 mg; con 0,02 kg, 0,012 mg | De 1 a 180 kg, ambos incluidos: el dominio de peso del paciente que ya usa el resto del proyecto (`patient_weight`). Fuera de él, STOP sin dosis |
| Texto del peso en la línea de órdenes | Lo que aceptara `float()`: `1_0`, `1e1`, `nan`, `inf`, espacios, signo, dígitos no ASCII | Solo dígitos ASCII con un punto decimal opcional (`12.5`). Lo demás se rechaza antes de calcular. La coma ya se rechazaba |
| Fecha de valoración | Solo se comprobaba que no fuera anterior al nacimiento | Tiene que ser la de hoy o la de ayer. Futura: `ASSESSMENT_DATE_IN_FUTURE`. Anterior a ayer: `ASSESSMENT_DATE_NOT_CURRENT`. Sin dosis en los dos casos |

La regla de fecha se aplica a todos los identificadores con guarda de edad: 29 de antibióticos, entre los dos registros, y 11 de bolos. También por la vía de concentración elegida (`calculate_with_selected_concentration`). Las entradas de bolos sin guarda de edad no usan fechas.

## Ejemplo que motivó OP-07

Nacido 22 días antes de hoy, ibuprofeno oral (exige más de 3 meses):

- Con la valoración de hoy: `OUTSIDE_VERIFIED_AGE_SCOPE`. Igual que antes.
- Con la valoración escrita un año después: antes calculaba como si tuviera 387 días. Ahora, `ASSESSMENT_DATE_IN_FUTURE`.

## Supuestos tomados sin consultar (revisables)

1. **«Hoy» es la fecha local del reloj de la máquina que calcula.** La línea de órdenes no permite cambiarla. Quien llame a las funciones desde otra zona horaria tiene que pasar su fecha (`today`).
2. **El peso mínimo es 1 kg también en las dos pautas de sepsis neonatal** (`sepsis-newborn-community-ceftriaxone`, `sepsis-newborn-community-cefotaxime`). No hay ninguna decisión sobre pautas para menos de 1 kg.
3. **La edad se sigue calculando con las dos fechas escritas**, no con el reloj: si la valoración es de ayer, la edad es la de ayer.

## Cambio de motivo en un caso existente

`sepsis-community-ceftriaxone` con más de 180 kg: antes paraba con `ADULT_INDICATION_REGIMEN_REQUIRED`; ahora, con `INVALID_WEIGHT`. De 50 a 180 kg sigue igual. Sin dosis en ningún caso.

## Fuera de alcance

Siguen aceptando cualquier peso positivo: `pediatric_emergency_calculator.py`, `pediatric_fluid_calculator.py`, `pediatric_dka_calculator.py`, `pediatric_burn_calculator.py`, `pediatric_blood_product_calculator.py`, `pediatric_hypertension_calculator.py`, `pediatric_respiratory_support.py` y `pediatric_pump_table.py`. Extender el dominio a esos guiones es una decisión aparte.

## Pruebas

- Nuevas: `clinical/tests/test_pediatric_assessment_date_and_weight_text.py`, 15 pruebas.
- Adaptadas: las pruebas sintéticas con fechas fijas declaran su propio «hoy»; las de línea de órdenes usan el reloj real y comprueban además el rechazo de una fecha de hace tres días.
- 544 pruebas de los archivos afectados, sin fallos.
- Once mutaciones del código (quitar la regla de fecha en cada vía, admitir anteayer, admitir mañana, volver al peso solo positivo, volver a `float()`, aceptar dígitos no ASCII, no pasar el «hoy» a la guarda): las pruebas detectan las once.
- **Añadido tras la primera pasada de la auditoría independiente (24/12/2026):** el auditor señaló que ninguna prueba garantizaba, cualquiera que fuese la fecha del reloj, que el «hoy» indicado llega a la regla. Dos pruebas más: una usa un «hoy» a 1000 días del reloj por las cuatro vías (guarda de antibióticos, ceftriaxona en sepsis, guarda de bolos y concentración elegida); otra comprueba que el peso se rechaza antes de mirar el contexto y por la vía de concentración elegida. Cinco mutaciones más (dejar de pasar `today` en cada punto): detectadas.

Es prueba técnica. No es validación clínica.
