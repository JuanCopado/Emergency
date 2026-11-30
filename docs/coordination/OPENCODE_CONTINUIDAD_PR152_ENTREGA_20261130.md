# OpenCode continuidad PR152 — entrega técnica (20261130)

## Alcance / seguridad
- Rama aislada: `opencode/continuidad-pr152` (HEAD `56fad1996da36ec9fdfb33505596589d4b324ea7`), publicada en `origin/opencode/continuidad-pr152`.
- Sin tocar: PR152 (`claude/consolidated-candidate-20261129`, `a33e5897`), `main`, `v1.42-rc1`, línea v1.43 cerrada, pautas clínicas.
- Estado clínico: **CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE**.

## Commit entregado
- `56fad199` — `feat(release-prep): QA browser checks, PT RCM rescue, clinical-image retrieval, OCR local provisioning`
- Incluye: `app/scripts/check-functional-v144.mjs`, `clinical/qa/V1.44_BROWSER_RESULTS.json`, `docs/coordination/pt-rcm-resgate-20261129/*`, `docs/coordination/imagenes_clinicas_autorizadas_20261129/*`.
- Excluidos deliberadamente: `app/src/data/generated{ClinicalGuides,GuideGroups,PediatricOutpatient,ProcedureSheets,Procedures}.json` (modificaciones ajenas preexistentes) y `tools/blood-gas-ocr/models/eng.traineddata` (gitignored, local).

## QA navegador / harnesses
- `node scripts/check-functional-v144.mjs` (desde `app`, `CHROMIUM_PATH=C:\Users\HISTTON\AppData\Local\ms-playwright\chromium-1243\chrome-win64\chrome.exe`): **16/16 PASS**. Evidencia: `clinical/qa/V1.44_BROWSER_RESULTS.json`.
- Fix aplicado: espera `/api/clinical-note/export`, assert 200 + cuerpo backend antes de evento `download`, `downloadPromise.catch(() => {})`, timeout 10s; `acs-st-elevation.binary_downloads` pdf+docx verificado.
- `npm run isoprenaline:browser-check`: **A03/A04 PASS**.
- `npm run journeys:browser-check`: **A06–A14 PASS**.
- **A01, A02, A05, A15–A18: no definidos localmente** (sin listado/casos originales en repo ni Downloads). No evaluados; gap registrado.

## OCR / gasometría / dependencias
- Python QA: `C:\Python314\python.exe` 3.14.7. Instalado: `reportlab==5.0.1`, `pypdf==6.21.4`, `Pillow==13.0.0`, `PyYAML==6.0.3`, `jsonschema==4.25.1`, `coverage==7.17.3`, `pypdfium2==5.13.0`; `pip check` limpio.
- Modelo OCR local: `tools/blood-gas-ocr/models/eng.traineddata` (4,113,088 bytes, sha256 `7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2`, Apache-2.0, coincide con `tools/blood-gas-ocr/MODEL.json`), gitignored por `tools/blood-gas-ocr/.gitignore`.
- Node OCR: `npm ci --ignore-scripts --prefix tools/blood-gas-ocr` (tesseract.js 7.0.0).
- Pruebas: `python -m unittest discover -s clinical/tests -p 'test_blood_gas_*'` con `BG_OCR_MODEL`, `BG_TEST_FONT=D:\Emergency\clinical\assets\fonts\DejaVuSans.ttf`, `NODE_PATH=D:\Emergency\tools\blood-gas-ocr\node_modules` → **81 tests, OK**.

## RCM portugueses / nitroglicerina IV
- Carpeta: `docs/coordination/pt-rcm-resgate-20261129/` (MANIFESTO_RCM_PT.json, README_GEMINI.md, sources/).
- Colchicine 1 mg Jaba Recordati, med_id 2073, APROVADO 30-09-2022, 8p, sha256 `f2d95246775fe25bb66b5651415d930ff7330093ded9e2edb46b456ca9613e9c`.
- Furadantina MC 100 mg, med_guid `00d795806d6111e2a2caa7df44712624`, 9p, sha256 `1ce7539c4ef6fa1aaf54c592e5c0ead32e0c4e98dabf53e935cb0a27e30dd5e5`.
- Actilyse 10/20/50 mg alteplase (Boehringer Ingelheim Portugal), búsqueda avanzada+popup fila, 24p, sha256 `44423f4b1ff928566eb9346d480636f4206c0034bde3b068cbaf43a9a6e096ec`.
- Gtn 5 mg/ml nitroglicerina IV, Pfizer, registo AIM 2585081, Autorizado 28/10/1997, ampola 5x5ml, **Comercializado** (Infomed, verificado 2026-11-29). Sin RCM descargado en este lote; estado comercial registrado.
- Handoff farmacológico: `README_GEMINI.md` (sin modificar regímenes).

## Imágenes clínicas autorizadas
- Carpeta: `docs/coordination/imagenes_clinicas_autorizadas_20261129/` (MANIFESTO_IMAGENES.json + 15 figuras).
- 15 figuras recuperadas / 12 grupos autorizados del manifiesto v2 (`C:\Users\HISTTON\Downloads\opencode_image_intake_manifest_v2_3ef8538.json`), CC-BY-4.0, magic bytes validados, SHA-256 en manifiesto.
- DERMA_PALAV (2 figuras): `PRIVATE_CUSTODY_ONLY_NEVER_PRODUCT`, HIGH_IDENTIFIABILITY_WARNING; custodia privada, NUNCA producto.
- Exclusiones auditoría PMC11539937/PMC12881923 respetadas; `product_admission:false`.

## Instalador Windows (evaluación local)
- Paquete: `python tools/local-installation/local_installation.py package --dist app/dist --source-root D:\Emergency --output D:\Temp\opencode\emergency-eval-20261129.zip`
- Version: `56fad1996da36ec9fdfb33505596589d4b324ea7-5d7bb6830c410e77`
- Manifest SHA256: `5d7bb6830c410e7755593ac48c672cde280fa7a15eb6217a02d7d0e70960bb04`
- ZIP SHA256: `9e93248e7072a1f83a6361d8d0b6bee9e72f7535adf10c2c19981bd41fc0eb13`
- Files: 41; source SHA: `56fad1996da36ec9fdfb33505596589d4b324ea7`; attestation `NOT_INDEPENDENTLY_ATTESTED; clean checkout and embedded revision verified; retain actual build log`.
- Ciclo probado (root temporal `D:\Temp\opencode\install-root`): install OK; activate OK (`active_for_next_launch:true`, `open_episodes_changed:false`); serve identity JSON + `/__local_release__` HTTP 200 con manifest/version/source/capabilities coincidentes y `CLINICALLY_PENDING`/`NO_GO_CLINICAL_RELEASE`; uninstall OK (`files_removed:45`, `clinical_data_touched:false`).
- Nota build: `npm run build:security` completó Vite/PWA pero `build-dependency-guard.mjs` falló por `dist/sw.js.map` ausente (post-build). El dist resultante se empaquetó; la atestación no es independiente.

## Incidencias / límites
- `git stash push`/`pop` de los 5 `generated*.json` ajenos dejó stash vacío/dangling (commit `8a70adfb`, sin diff útil) y working tree limpio; no se restauraron modificaciones ajenas. No se recrearon.
- A01/A02/A05/A15–A18 sin definición local: requieren listado/casos originales.
- No se modificaron regímenes clínicos ni se promovió estado clínico. QA técnico ≠ validación clínica.
