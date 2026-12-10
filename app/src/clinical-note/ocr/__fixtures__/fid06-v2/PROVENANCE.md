# FID06-v2 · lecturas reales de los dos motores (sintético)

- `readings_f5d7404b_codex.json` = `final/readings.json` de `CODEX_PARA_CLAUDE_FID06_f5d7404b.zip`
  (Drive 1Iv3E3lSKZcBiw45FRI9O1H-qKvtNnGK8, 10 478 B, SHA-256 d5e83a96b0366f40a6356440183ce173cba429596193a917235f0c9c99215d6e).
- Entrada: corpus de Work `EMERGENCY_FID06-v2_CORPUS.zip` (3 688 814 B, SHA-256
  1ed041826cb0c8b9bed53b2100f9873ec1e9f2d69492bdf8e1418bf6428e78df), dos páginas raster sin capa textual.
- Motores: Tesseract 5.5.4 y RapidOCR 1.2.3 (worker local de Windows, sin oráculo). El oráculo no es entrada del OCR ni de estas pruebas.

- `readings_control_5cf3ac03_codex.json` = `final/control/readings.json` de `CODEX_C47_FID06_v2_PR239_5cf3ac03_EVIDENCIAS.zip`
  (Drive 11Zpan09j7WoGWf9_m9ojoBCMgvM-47fQ, 7 115 011 B, SHA-256 8647ac196d3d223725865b9f4ecfd469caecc3708f2a9d874070dbc2970734d6;
  archivo 2 306 B, SHA-256 71a1d87e30d1062f2e89a69e2dee57da829051b92181ea0084e441fd3e7e8b1a).
- Entrada: control independiente de Codex `CODEX_C47_FID06_v2_CORPUS_PREOCR.zip` (Drive 1eYxTikFMpAHZPU7uDucZSexgkQ3mGVVi), dos páginas
  aceptadas por ambos motores (Alpha, Beta y Epsilon propuestos; Beta continúa en la página 2; Gamma con mancha sin cifra). No es un tercer corpus.

Datos ficticios. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
