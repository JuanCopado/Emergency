# Correspondencia y Validación de Criterios A01–A18 (20261130)

Referencia de especificación original: [Google Drive - A01-A18 Spec](https://drive.google.com/file/d/1ZRHIlDkEtYWV_0cEqUrbNg6mLDDAv28O/view)
Candidato integrado (Claude Code): `8215618562b9a783b1cbd95021dd506f630aff68` (CI 20/20 PASS).
Rama de entrega aislada: `opencode/continuidad-pr152` (Commit actual: `56fad199`).
Estado clínico: **CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE**.

## Matriz Priorizada de Criterios A01–A18 (Especificación Original)

| Criterio | Descripción / Criterio de Aceptación Original | Prioridad | Estado | Evidencia / Comprobación |
| --- | --- | --- | --- | --- |
| **A01** | Creación de nota clínica con valores predeterminados de privacidad y revisión pendiente | **Alta** | PASS | `check-a-gaps-v144.mjs` / API `/api/clinical-note/new`: nota sintética con `clinician_validation.reviewed = false` y flags de privacidad. |
| **A02** | Análisis diagnóstico acepta nota sintética y devuelve estructura canónica sin bloqueo | **Alta** | PASS | `check-a-gaps-v144.mjs` / API `/api/clinical-note/analyze`: estructura canónica completa sin bloqueo. |
| **A03** | Edición de pauta terapéutica preservando texto y validando cambios por el clínico | Media | PASS | `check-isoprenaline-v144.mjs` / `check-functional-v144.mjs`: edición manual y validación con `physician_review_of_this_version`. |
| **A04** | Invalidación de revisión ante cambio de contexto o modificación posterior | Media | PASS | `check-isoprenaline-v144.mjs`: recálculo / cambio de contexto marca la revisión previa como obsoleta antes de exportar. |
| **A05** | Flujo terapéutico para fármaco con peso requiere contexto y no inventa fármacos desconocidos | **Alta** | PASS | `check-a-gaps-v144.mjs`: fármacos desconocidos bloqueados sin inventar pautas por defecto. |
| **A06** | Respuesta directa FAST para isopreservación/bloqueo AV sin sustitución silenciosa | **Alta** | PASS | `check-a-journeys-v144.mjs`: `/api/clinical-note/therapy/flow` reconoce isoprenalina sin requerir peso. |
| **A07** | Validación de flujos críticos de infusión y límites de seguridad | Media | PASS | `check-a-journeys-v144.mjs` y arneses de navegador integrados. |
| **A08** | Consulta fuera de alcance o fármaco inexistente rechazada sin pauta por defecto | Media | PASS | `check-a-journeys-v144.mjs`: pautas de quimioterapia intratecal o fármacos `XYZ` devuelven bloqueo y plan vacío. |
| **A09** | Cobertura de alergias e interacciones nunca genera falso positivo de seguridad ("false clear") | Media | PASS | `check-a-journeys-v144.mjs`: estado `not_evaluable` preservado incluso con listas documentadas. |
| **A10** | Alergias o medicación desconocidas nunca se interpretan como seguras | Media | PASS | `check-a-journeys-v144.mjs`: estado `REVIEW_REQUIRED`, `actionable: false`. |
| **A11** | Coexistencia de patologías reconciliada por regla, sin fusionar hipótesis diferenciales | Media | PASS | `check-a-journeys-v144.mjs`: `differential_hypotheses_merged = false`, reglas evaluadas. |
| **A12** | Ciclo de fuentes y estado de monitorización sin monitor automático activo | Media | PASS | `check-a-journeys-v144.mjs`: `automatic_monitor_active: false`, `last_checked_mutated: false`. |
| **A13** | Manejo estricto de entradas en pruebas y cálculos (cuerpo raw, rechazo de valores no numéricos) | Media | PASS | `check-a-journeys-v144.mjs`: `/api/clinical-note/therapy/tests/calculate` rechaza JSONs inválidos sin valor calculado. |
| **A14** | Plantillas de alta profesional limitadas estrictamente a líneas respaldadas por el canon | **Alta** | PASS | `check-a-journeys-v144.mjs`: 3 plantillas canónicas para anafilaxia. |
| **A15** | Compuerta de exportación: nota no revisada bloqueada para validación de exportación | **Alta** | PASS | `check-a-gaps-v144.mjs`: intento de exportación de nota no revisada devuelve error HTTP 400/403/409/422. |
| **A16** | Invalidación por revisión estancada: edición de contexto invalida revisión previa antes de exportar | **Alta** | PASS | `check-a-gaps-v144.mjs`: modificación de historia clínica tras validación bloquea exportación. |
| **A17** | Pruebas y cálculos terapéuticos rechazan cuerpo raw inválido sin valor de salida | **Alta** | PASS | `check-a-gaps-v144.mjs`: rechazo estricto con HTTP 4xx. |
| **A18** | Estado de ciclo de vida / fuentes informa ausencia de monitor automático sin mutar `last_checked` | **Alta** | PASS | `check-a-gaps-v144.mjs`: `last_checked_mutated: false`. |

## Resumen P1 (Recuperación Documental, RCM GTN, IFEM e Imágenes)
1. **RCM Nitroglicerina IV (GTN Pfizer, reg. 2585081, Labeling ID 6583):** Comprobación del PDF oficial del RCM (9 páginas, revisión 11/2022). Se verificaron las secciones 1-3, 4.1-4.4 (con discrepancia registrada en 4.2 vs 4.3 sobre uso pediátrico/ancianos y contraindicación sin resolución clínica automatizada), 6.2 y 7-10, confirmando tanto su estatus comercial ("Comercializado" en Infomed) como el contenido textual íntegro del SmPC oficial del titular.
2. **Símbolos IFEM (25 glifos Tabla I, p. 41):** Conservado el diagnóstico técnico (codificación CID0 / `.notdef` no legible). **No** se declaran resueltos los 25 símbolos; se mantiene la limitación documental explícita.
3. **15 Imágenes Clínicas Candidatas:** Conservadas las 15 figuras del manifiesto autorizado con PMCID, PMID, licencias CC-BY-4.0 verificadas, hashes SHA-256 e integridad, aplicando estrictamente la exclusión de material identificable de producto (`PRIVATE_CUSTODY_ONLY_NEVER_PRODUCT` para tatuajes en DERMA_PALAV).
4. **Dermatología de Urgencias:** Casos de urgencias incorporados desde PMC autorizado (Sharma et al., Palav et al.) bajo estricta política de custodia y privacidad.
