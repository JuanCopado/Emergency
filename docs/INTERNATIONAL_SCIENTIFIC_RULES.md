# Reglas científicas internacionales INTL-01 a INTL-07

Fuente: `clinical/references/international_scientific_scope_governance_v1.json` (entrega 2026-11-30, en revisión; regla de trabajo, no activa ningún perfil). Complementa `docs/INTERNATIONAL_SCOPE.md` y `clinical/references/international-guideline-policy.md`.

| Regla | Efecto en el proyecto |
|---|---|
| INTL-01 | Contrastar guías europeas, estadounidenses e internacionales vigentes, seleccionadas por calidad, vigencia y población; no universalizar NICE ni AHA. |
| INTL-02 | Documentar las discrepancias en `guideline_discrepancy_resolution_matrix`; no mezclar taxonomías (p. ej. categorías A–E de AHA/ACC con grupos ESC). La resolución del candidato es una propuesta: la adjudica el propietario clínico. |
| INTL-03 | Dos capas por perfil: `international_clinical_core` y `national_pharmacological_and_regulatory_adapters`. Un perfil sin ambas no se considera conforme. |
| INTL-04 | Presentaciones, posología autorizada, disponibilidad y normativa según el país declarado; el idioma nunca lo selecciona. |
| INTL-05 | Consulta de otra jurisdicción solo etiquetada con país/sociedad, estado de autorización local y aviso de no sustitución de la ficha técnica del país seleccionado. |
| INTL-06 | `cross_country_smpc_extrapolation_allowed: false`; sin ficha o presentación verificada en el país seleccionado, el contrato de producto es `not_evaluable`. |
| INTL-07 | Siete decisiones del propietario bloqueadas, `automatic_discharge_allowed: false`, `iv_to_home_promotion_allowed: false`, `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE`. |

Comprobación automática: `clinical/tests/test_profile_adjudication_prep.py`.
