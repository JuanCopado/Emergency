# Claude Code · OCR local e inteligencia documental · rebase sobre PR180 `e42884c`

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false. Resultado técnico sobre datos sintéticos; no es validación clínica.
Base: `e42884c61d5388c2e5ab04ed2cd2dc79a09ca38f` (APROBADO_TECNICO, Antigravity). Rama: `claude/ocr-rebase-e42884c`. No se modifica PR180, `main` ni PR163.

## Hechos
- Identidad OCR: confirmación explícita del médico sobre la imagen original, ligada al SHA-256 de esa imagen (`confirmedImageSha256`); el acuerdo de motores no la sustituye. Una confirmación para otra imagen no vale.
- Anclaje: `referenceDocId` lo fija el médico; el motor nunca lo elige por mayoría. Cambiar la referencia reinicia `confirmedDocIds` (la identidad OCR debe reconfirmarse).
- Cuarentena: un documento `ocr: true` solo sale por `confirmedDocIds` y solo si `ocr` es su única causa; identidad incompatible o no verificada sigue bloqueada. Una confirmación no incorpora documentos de otro paciente.
- Campos: confirmación individual (confirmar, rechazar o teclear desde la imagen); campo ilegible nunca lleva valor.
- `samePatientConfirmed` eliminado (tipo, estado inicial y lógica). Cierra la observación P3 de Antigravity.
- Una sola tabla de familias: `integration/drugClasses.ts` (penicilinas, ATC J01C, solo familia, `reviewStatus: draft-pending-clinical-review`); `drugFamilies.ts` no se incorpora. Clase → miembros, nunca al revés; cefalosporinas excluidas.
- S02 (cronología) y S10 (alergia a clase): duplicidades eliminadas; resuelto por `drugClasses` y clave `alergia a <alérgeno>` sin duplicar.
- Interfaz OCR (`OcrReviewPanel.tsx`, es/en/pt/zh): idioma obligatorio, ar/hi rechazados, JSON de motores validado, imagen verificada por SHA-256, identidad y fechas por página, campos uno a uno; sin botón genérico «mismo paciente» para documentos OCR.
- Pruebas: 8 del panel, reglas de identidad OCR (`ocrIdentity.test.ts`), tabla única; app completa 1753 OK, 1 fallo (`world-countries.test.ts`, también falla en la base), compilación OK.

## Métricas del banco (evaluador y adjudicador originales, sin modificar)
| Modo | Estricto | Adjudicado | S09 fidelidad numérica |
|---|---|---|---|
| Automático (identidad OCR sin confirmar; documento en cuarentena) | 13/20 | 19/20 | 0/7 (4 omisiones críticas) |
| Tras confirmación médica simulada (cota superior, simula al clínico) | 13/20 | 19/20 | 5/7 (2 errores críticos residuales: sodio ILEGIBLE, INR omitido) |

- Solo S09 (único escaneado) difiere. S09 no se acepta en ningún modo. No se ha forzado 18/20 ni relajado ningún control.
- La cifra «tras confirmación» no es un resultado sin supervisión.

## Límites (No verificado salvo indicación)
- OCR solo por sidecar Python local; backends WASM en navegador: No implementados. PDFs escaneados requieren imágenes de página (`--save-pages`).
- Miembros de combinaciones y grafías inglesas de J01C: No verificado.
- Revisión clínica de la tabla de familias: pendiente (Dr. Copado).

## Nota de proceso
- `STATE.md` no se modifica en este incremento: está fijado por hash en `tools/emergency-mcp/source-pins.json` y la prueba del MCP de solo lectura falla con `SOURCE_CHANGED` si cambia. Regenerar ese pin requiere decisión del propietario sobre el commit fuente; el estado queda en este informe y en `clinical/CHANGELOG.md`. Esto se aparta de la regla de CLAUDE.md «actualizar STATE.md».
