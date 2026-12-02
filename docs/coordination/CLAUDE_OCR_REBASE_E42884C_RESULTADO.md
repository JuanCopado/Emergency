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

## Corrección PR181 (2026-12-02) — carga directa de PDF/imagen, servicio local y 14 idiomas

### CI
- `agreement.test.ts:75` `prefer-const` y `SOURCE_CHANGED` ya estaban corregidos en `80c0b1e`. La fuente cuyo hash difería era `STATE.md` (modificado en `8c23d77`, sha256 `d61b…`; el pin de `tools/emergency-mcp/source-pins.json` es `d59d96…`). Se restituyó a la base `e42884c`, no se tocó el pin ni se desactivó control alguno. El estado del incremento va en este informe y en `clinical/CHANGELOG.md`.

### Flujo directo (sin manipular JSON)
1. El médico elige el idioma del documento y un PDF/PNG/JPEG/TIFF/WebP en el panel «Documentos escaneados».
2. `ocr/service.ts` lo envía a `http://127.0.0.1:8768` (CORS solo para un Origin loopback; sin cambios en `vite.config.ts`, ruta protegida por la puerta de gobernanza) al servicio local `ocr/sidecar/ocr_service.py` (solo loopback; comprueba Host y Origin loopback, tipo por bytes mágicos, 25 MB y 20 páginas, una lectura a la vez, archivo temporal borrado, sin registro de nombres ni contenido).
3. El servicio devuelve las lecturas de Tesseract y RapidOCR y las imágenes de página; el navegador recalcula el SHA-256 de cada imagen y rechaza cualquier discrepancia.
4. La revisión (identidad sobre la imagen original, campo a campo) ocurre en la misma pantalla. El JSON y las imágenes manuales quedan en «Avanzado», opcionales.
- Salvaguardas de identidad intactas: sin confirmación sobre la imagen verificada por SHA-256 y sin confirmar o rechazar cada campo no se aplica nada; el documento OCR sigue en cuarentena en la integración y no hay botón genérico «mismo paciente»; ar/hi no llegan al servicio.

### Idiomas
- La copia del panel de integración (incluido OCR) existe en los 14 idiomas de interfaz. es/en/pt/zh mantenidos; los otros diez son borradores automáticos sin revisión (`machine_draft_unreviewed`).
- Traducción de interfaz ≠ OCR validado: el panel declara por idioma la evidencia OCR (medido 20 documentos sintéticos: es, pt; indicativa: resto; ar/hi sin OCR) y que la traducción no implica validación.

### Pruebas y demostración
- `ocr/service.test.ts`, `OcrDirectUpload.test.tsx`, `integrationCopy.test.ts` y `sidecar/test_ocr_service.py`.
- Demostración real (Chromium, Tesseract 5.3.4 + RapidOCR 1.2.3, servicio local): PDF sintético de laboratorio → 5 campos propuestos con lectura idéntica → botón de aplicar desactivado hasta confirmar identidad y campos → documento OCR incorporado a la integración; 0 peticiones a hosts externos.

### Límites (No verificado salvo indicación)
- Idiomas con OCR en el servicio solo si el paquete Tesseract está instalado en ese equipo (`/health` informa de los disponibles; aquí es, pt, en).
- Un documento por carga (un PDF puede tener varias páginas). Sin ejecución en navegador (WASM): no implementado. Windows nativo no probado.
- Textos de los diez idiomas sin revisión humana; plausibilidad clínica sin revisar. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
