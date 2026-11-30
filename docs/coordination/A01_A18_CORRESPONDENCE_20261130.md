# Correspondencia A01–A18 con la especificación original — 2026-11-30

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Sin cambios clínicos.

## Resultado
La especificación funcional original de A01–A18 **no está en el repositorio** (búsqueda en `docs/`, `clinical/`, `app/`, `tools/`). Solo hay fragmentos en informes Gemini subidos por el propietario y en el runner `review_independent_runner_v2_pdf.py` (no versionado). Por tanto la correspondencia completa **no es verificable**.

| Etiqueta | Fuente original localizada | Cobertura en CI | Correspondencia |
|---|---|---|---|
| A03, A04, A06–A10, A13 | runner Gemini v2 | no reproducidas en CI | No verificado en este candidato |
| A15 (original) | exportación multiformato JSON/DOCX/PDF | `check-a-gaps-v144` A15 comprueba solo bloqueo de exportación sin revisión | **No equivale**; la exportación multiformato sigue sin prueba propia |
| A01, A02, A05 | solo agrupación en informe ("alertas, conservación de ediciones…") | reconstrucción OpenCode (nota nueva, analyze, fármaco conocido) | **Inferencia**, no coincide con evidencia original |
| A16 | informe: invalidación tras cambios | invalidación de revisión obsoleta antes de exportar | Compatible por tema; definición textual No verificada |
| A17, A18 | sin definición localizada | cálculo con cuerpo inválido; ciclo de vida sin monitor | **Reconstrucción**; no equivalen a A12/A13 de Gemini |
| A11, A12, A14 | sin definición localizada | ninguna | Desconocido |

## Acción
- `check-a-gaps-v144.mjs` entra en CI como prueba de **regresión de contrato**, no como cierre de A01–A18.
- Se necesita del propietario/Gemini el documento original de A01–A18 para cerrar la correspondencia.
