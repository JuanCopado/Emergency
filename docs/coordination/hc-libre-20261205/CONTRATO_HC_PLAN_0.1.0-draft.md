# Contrato historia → planes · `emergency.hc-libre.plan-input` 0.1.0-draft

Estado: **PROPUESTO y PRESENTADO a Work** (SÍ del propietario, 05/12/2026, para presentarlo; no equivale a acuerdo). Ningún componente común lo consume hasta el acuerdo de Work; el código conserva `PROPOSED_PENDING_WORK_AGREEMENT`. Implementación: `app/src/clinical-note/history/contract.ts` (`toPlanInput`). `runtime_allowed=false`.

- Dirección única: el motor de planes (#207, Codex) **puede leer**; la historia nunca depende de un plan, una enfermedad seleccionada ni un resultado de plan.
- Contenido: solo hechos documentados con procedencia (`batch`, `start`, `end`), sección, negación, temporalidad, certeza e indicador de inferencia; demografía explícita; analítica sin valores sustituidos; informes como `origin: report_text`; discordancias abiertas.
- Nunca incluye propuestas, recomendaciones, dosis calculadas ni órdenes.
- `clinician_reviewed` es `true` solo si la revisión registrada corresponde a la versión exacta (`history_version`).
- Versionado semántico; un cambio incompatible exige nueva versión mayor y conservar la anterior.

Preguntas para Work: (1) ¿nombre y ubicación definitivos del contrato?; (2) ¿el consumidor de planes exige `clinician_reviewed=true` o admite borrador?; (3) ¿qué campos adicionales necesita #207 sin crear dependencia inversa?
