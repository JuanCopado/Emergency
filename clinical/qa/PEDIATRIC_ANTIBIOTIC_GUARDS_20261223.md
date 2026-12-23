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

La aceptación se limita a estos bloqueos. No aprueba otras pautas, no autoriza la fusión y no cambia el estado clínico.

## Evidencia y límites conocidos al decidir

- **Leído en CIMA, 23/12/2026:** fichas AEMPS 64538 y 83903, sección 4.3 (prematuridad, bilirrubina y calcio IV requerido o previsto).
- **Solo extractos de buscador, página original no abierta:** NICE NG254 (sepsis neonatal), NICE NG111 (pielonefritis) y guía de vancomicina del RCH. Cotejo con el original pendiente.
- **Posible discrepancia en RCH:** según el extracto, su página general de antimicrobianos lista 15 mg/kg cada 6 h también en menores de 2 meses. Se aplica la guía de vancomicina, más restrictiva.
- **Control de coherencia propio, no de guía:** se rechaza una edad posmenstrual que implique nacer después de 44 semanas.

## Fuera de alcance

- Función renal, alergias, diluyente, cobertura de Listeria y monitorización no se evalúan en estas pautas.
- `febrile-neutropenia-vancomycin-severe-allergy` sigue calculándose solo con el peso.
