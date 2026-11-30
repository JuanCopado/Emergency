# OpenCode continuidad PR152 — entrega pública saneada (20261130)

## Alcance / seguridad
- Rama pública nueva: `opencode/continuidad-pr152-publica`, creada desde ancestro público verificado `f3d754ca` (sin historial privado incorporado).
- Rama original preservada intacta: `opencode/continuidad-pr152` @ `56fad199` (no publicada por esta vía).
- Sin tocar: PR152 (`claude/consolidated-candidate-20261129`, `a33e5897`), `main`, `v1.42-rc1`, línea v1.43 cerrada, pautas clínicas.
- Estado clínico: **CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE**.

## Exclusiones de privacidad/licencia
- Excluidas 2 imágenes dermatológicas de custodia privada, sus derivados y cualquier material/información identificativa asociada.
- Manifiesto de imágenes saneado: solo entradas autorizadas redistribuibles; sin referencias a custodia privada.
- No se publica el commit original ni historial privado; no se usa `push --all`.

## Contenido integrado (autorizado)
- `app/scripts/check-functional-v144.mjs`: fix de export binario clínico (espera endpoint backend, assert 200+cuerpo antes de evento download, catch de rechazo, timeout 10s).
- `clinical/qa/V1.44_BROWSER_RESULTS.json`: evidencia 16/16 PASS de checks funcionales navegador (incluye `acs-st-elevation.binary_downloads` pdf+docx).
- `docs/coordination/pt-rcm-resgate-20261129/`: RCM PT rescatados (colchicine, furadantina MC, actilyse) con manifiesto SHA-256 y handoff farmacológico; estado comercial nitroglicerina IV documentado (Infomed, verificado 2026-11-29, Comercializado).
- `docs/coordination/imagenes_clinicas_autorizadas_20261129/`: 13 figuras clínicas autorizadas (CC-BY-4.0, validadas por magic bytes, SHA-256 en manifiesto saneado), excluida custodia privada.

## Evidencia técnica reproducible (registrada)
- QA navegador funcional: 16/16 PASS (`node scripts/check-functional-v144.mjs` desde `app`).
- Harnesses A: A03/A04 PASS (`isoprenaline:browser-check`); A06–A14 PASS (`journeys:browser-check`).
- Gaps no evaluables por falta de definición local: A01, A02, A05, A15–A18.
- OCR/gasometría: 81 tests OK con dependencias QA instaladas y modelo OCR local hash-verificado (modelo no publicado; gitignored).
- Instalador Windows evaluación (local, no publicado aquí): paquete/manifest/zip SHA-256 registrados en entrega interna; ciclo install/activate/serve/`/__local_release__`/uninstall verificado; `CLINICALLY_PENDING`/`NO_GO_CLINICAL_RELEASE`, sin API clínica/remota.

## Inventario integrable para Claude Code
- Código: `app/scripts/check-functional-v144.mjs`.
- Evidencia QA: `clinical/qa/V1.44_BROWSER_RESULTS.json`.
- Coordinación RCM PT: `docs/coordination/pt-rcm-resgate-20261129/{MANIFESTO_RCM_PT.json,README_GEMINI.md,sources/*.pdf}`.
- Imágenes clínicas autorizadas saneadas: `docs/coordination/imagenes_clinicas_autorizadas_20261129/{MANIFESTO_IMAGENES.json,*.jpg,*.webp}` (13 figuras; sin custodia privada).
- Esta nota: `docs/coordination/OPENCODE_CONTINUIDAD_PR152_PUBLICA_20261130.md`.

## Límites
- No modifica regímenes clínicos ni promueve estado clínico. QA técnico ≠ validación clínica.
- Falta definición local para A01/A02/A05/A15–A18.
- Atestación de build instalador no independiente; artefacto instalador no incluido en repo público.
