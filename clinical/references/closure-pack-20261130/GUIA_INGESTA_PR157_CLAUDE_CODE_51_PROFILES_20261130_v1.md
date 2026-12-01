# Guía de Ingesta PR157 para Claude Code / Codex / Antigravity — EMERGENCY (51 perfiles)

Fecha: `2026-11-30` · Versión: `v1` · Estado: `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed: false`

> Esta guía permite ingerir de forma determinista, verificable y sin efectos colaterales en runtime los **51 perfiles clínicos completos** (`11` P0 limpios + `40` P1 en 10 lotes), el **Índice Maestro**, el **Catálogo Unificado de Alertas no duplicadas** (`144` reglas/alertas únicas), el **Registro Maestro de Adaptadores Nacionales** (`44` contratos moleculares P1 + cierre residual P0) y la adenda permanente de `GEMINI.md` desde la carpeta común de Google Drive `03_GEMINI`.

## 1. Reglas duras de ejecución (NO negociables)

1. **Ramas protegidas intactas:** operar exclusivamente en la rama de trabajo de `PR157` (nunca commit directo a `main` ni merge sin puertas humanas y CI verde).
2. **Cero activación en runtime:** mantener `runtime_allowed: false`, `runtime_enabled: false`, `runtime_allowed_in_pr152: false`, `automatic_discharge_allowed: false`, `iv_to_home_promotion_allowed: false` y `last_checked` sin modificar en todos los perfiles y registros.
3. **Cero extrapolación regulatoria entre países:** mantener `cross_country_smpc_extrapolation_allowed: false`, separación estricta entre país e idioma UI (`249` países/territorios) y conservar marcados como `not_evaluable` / `UNVERIFIED_LOCAL_RCM_PENDING_INFOMED_PDF` todos los productos comerciales PT sin PDF RCM directo leído en Infomed (`31` perfiles con guarda explícita).
4. **Copia espejo local Windows:** sincronizar todos los artefactos descargados de `03_GEMINI` en `D:\ChatGPT_Trabajo` respetando nombres y versiones sin sobrescribir históricos (`v1`–`v7`).

## 2. Inventario de paquetes ZIP a verificar antes de descomprimir

Verificar SHA-256 y tamaño en bytes de los 11 paquetes ZIP base desde `03_GEMINI`:

| Lote | Archivo ZIP en `03_GEMINI` | Bytes | SHA-256 esperado |
| --- | --- | ---: | --- |
| `P0` | `EMERGENCY_GEMINI_P0_CLOSURE_AND_P1_BATCH1_FOR_PR157.zip` | `206600` | `8b3e6385982e9d1e6bad2d25b23072a9d8266fd80614383c9fb46d0d661076fe` |
| `P1_BATCH_1` | `EMERGENCY_GEMINI_P1_BATCH1_4_PROFILES_PR157_20261130.zip` | `44586` | `b958eef97a89759addba85c8daa5b7dec51baa02998058294dc9795399a50664` |
| `P1_BATCH_2` | `EMERGENCY_GEMINI_P1_BATCH2_4_PROFILES_PR157_20261130.zip` | `40009` | `647123969472c7a5aaffebb66ee8c5f08b78dfa4a3bbcd861df913ab82374afe` |
| `P1_BATCH_3` | `EMERGENCY_GEMINI_P1_BATCH3_4_PROFILES_PR157_20261130.zip` | `38608` | `f0dd4632a49d82c9d85eed02a4afc6112932700607b4fd7865b8986677e6acaf` |
| `P1_BATCH_4` | `EMERGENCY_GEMINI_P1_BATCH4_4_PROFILES_PR157_20261130.zip` | `36894` | `535bd9f6b5cef902dd5d64090952b9d1ef3423ac448359cb35657db1ad69f57a` |
| `P1_BATCH_5` | `EMERGENCY_GEMINI_P1_BATCH5_4_PROFILES_PR157_20261130.zip` | `37954` | `247d6f4eecdf01831c8b9bf76d13cdc7e2442dc125d6f4112bb34e861c2c8d3e` |
| `P1_BATCH_6` | `EMERGENCY_GEMINI_P1_BATCH6_4_PROFILES_PR157_20261130.zip` | `38881` | `0d406f3f837db9bb06b4d1740d8da9dce6cb9435fb05f39cb12db5663a983fc1` |
| `P1_BATCH_7` | `EMERGENCY_GEMINI_P1_BATCH7_4_PROFILES_PR157_20261130.zip` | `39227` | `38c7a8edca9681302ff4e5433b8ffc4b2f3c319a4cc76aa8715e6c8a6768edd2` |
| `P1_BATCH_8` | `EMERGENCY_GEMINI_P1_BATCH8_4_PROFILES_PR157_20261130.zip` | `39729` | `08528af7d07d489b0f01236e910fcd49c4c39c51bd292b90d47a87c22e129548` |
| `P1_BATCH_9` | `EMERGENCY_GEMINI_P1_BATCH9_4_PROFILES_PR157_20261130.zip` | `39840` | `03c5aaecdce22affc9823854d2cbaf0e1ceb8357a4e0969f3ad02f92b1b0ed48` |
| `P1_BATCH_10` | `EMERGENCY_GEMINI_P1_BATCH10_4_PROFILES_PR157_20261130.zip` | `38508` | `6b60d8c555e78b6dc9f742777b3e3ea033126f2ebe6d9c92151ec6b603afad31` |

Además, verificar los 3 catálogos maestros consolidados depositados en esta entrega:

| Artefacto maestro consolidado | Bytes | SHA-256 esperado |
| --- | ---: | --- |
| `MASTER_INDEX_51_PROFILES_PR157_20261130_v1.json` | `81275` | `e1b7a5fa2c538aec7ce6fa27f3c2638e99a7306a81c73654616ba0fb481ef647` |
| `UNIFIED_NON_DUPLICATED_ALERTS_CATALOG_51_PROFILES_20261130_v1.json` | `95317` | `f9c71a0ffd600a101e709d5a0896551b7e433f76671718f08be8bee3725dd992` |
| `MASTER_NATIONAL_ADAPTERS_REGISTRY_51_PROFILES_20261130_v1.json` | `82537` | `2457d022484f9d112c01df5d9c9d1702fef6be0b1421ed5fd9f781d3658d3306` |

## 3. Árbol canónico de destino en `JuanCopado/Emergency` (`PR157`)

Al descomprimir los 11 paquetes ZIP + el paquete maestro consolidado sobre la raíz del repositorio en la rama de `PR157`, la estructura resultante es aditiva y libre de colisiones:

```text
clinical/references/
├── profile-adjudication-prep-20261130-v6.json
├── profile-adjudication-prep-p1-batch1-20261130.json ... profile-adjudication-prep-p1-batch10-20261130.json
├── profile-candidates-v5/                       # 11 perfiles P0 limpios
├── profile-candidates-p1-batch1/                # Perfiles 12–15
├── ...
├── profile-candidates-p1-batch10/               # Perfiles 48–51
└── closure-pack-20261130/
    ├── individual_admission_dossiers_11_profiles_e1cd4d8a.json
    ├── individualized_discharge_matrix_11_profiles_v1.json
    ├── individualized_discharge_matrix_p1_batch1_4_profiles_v1.json ... batch10
    ├── intl06_6_residual_adapters_closure_e1cd4d8a.json
    ├── p1_batch1_new_clinical_alerts_v1.json ... p1_batch10_new_clinical_alerts_v1.json
    ├── reusable_national_adapters_p1_batch1_v1.json ... p1_batch10
    ├── MASTER_INDEX_51_PROFILES_PR157_20261130_v1.json
    ├── UNIFIED_NON_DUPLICATED_ALERTS_CATALOG_51_PROFILES_20261130_v1.json
    └── MASTER_NATIONAL_ADAPTERS_REGISTRY_51_PROFILES_20261130_v1.json
```

## 4. Secuencia de ejecución recomendada en Claude Code

1. **Verificación de integridad previa a ingesta:**
   ```bash
   python -c "
   import hashlib, json
   from pathlib import Path
   idx = json.loads(Path('clinical/references/closure-pack-20261130/MASTER_INDEX_51_PROFILES_PR157_20261130_v1.json').read_text('utf-8'))
   assert idx['audit_summary']['total_profiles'] == 51
   for p in idx['profiles']:
       fp = Path(p['repo_target_path'])
       assert fp.exists(), f'Missing {fp}'
       assert hashlib.sha256(fp.read_bytes()).hexdigest() == p['sha256'], f'SHA mismatch {fp}'
   print('51/51 profiles verified by SHA-256!')
   "
   ```
2. **Validación de invariantes de seguridad, calculadoras canónicas y `0` referencias fijas al `112`:**
   ```bash
   python -c "
   import json, re
   from pathlib import Path
   idx = json.loads(Path('clinical/references/closure-pack-20261130/MASTER_INDEX_51_PROFILES_PR157_20261130_v1.json').read_text('utf-8'))
   for p in idx['profiles']:
       raw = Path(p['repo_target_path']).read_text('utf-8')
       data = json.loads(raw)
       assert data['runtime_allowed_in_pr152'] is False
       assert data['automatic_discharge_allowed'] is False
       assert data['iv_to_home_promotion_allowed'] is False
       assert data['cross_country_smpc_extrapolation_allowed'] is False
       assert data['clinical_status'] == 'CLINICALLY_PENDING'
       assert data['release_status'] == 'NO_GO_CLINICAL_RELEASE'
       assert data['last_checked_modified'] is False
       assert not re.search(r'(?<!\d)112(?!\d)', raw), f'112 found in {p["profile_id"]}'
   print('ALL 51 PROFILES PASS INVARIANT & 112 CHECKS!')
   "
   ```
3. **Suite de QA y auditoría propia del repositorio:** ejecutar `detect_defects`, pruebas unitarias de calculadoras canónicas (`scripts/clinical_calculator.py`, `core_scores_*`, `specialist_scores_*`) y puertas estáticas (Sonar / Trivy / Semgrep) sobre la rama `PR157`.
4. **Incorporación de `GEMINI.md`:** anexar el contenido de `GEMINI_MD_INSTRUCCION_PERMANENTE_ALMACENAMIENTO_20261130_v1.md` (ya depositado en `03_GEMINI`) al archivo `GEMINI.md` del repositorio en un commit dedicado dentro de la rama de trabajo.
5. **Espejo local Windows:** copiar los ZIPs, los 3 JSON maestros, esta guía y `REGISTRO_ENTREGAS_GEMINI_PR157_20261130_v8.md` en `D:\ChatGPT_Trabajo`.

## 5. Puertas externas pendientes antes de pasar cualquier perfil a `runtime_allowed: true`

- **Validación clínica independiente humana (obligatoria):** los 51 perfiles constituyen autorrevisión estructurada con fuentes primarias por Gemini; ninguno está autorizado para liberación clínica sin revisión médica independiente y firma humana del Clinical Approver (`Juan`).
- **Verificación directa de PDFs RCM en INFARMED Infomed (Portugal):** `31` perfiles conservan especialidades comerciales PT marcadas explícitamente como `not_evaluable` / pendientes de lectura directa del PDF RCM en Infomed; no vincular códigos comerciales PT hasta completar esa verificación.
- **Trazabilidad de `last_checked`:** mantener inalterado hasta adjudicación clínica oficial.

## 6. Resumen cuantitativo consolidado (51 perfiles)

- **Perfiles totales:** `51` (`11` P0 + `40` P1 en 10 lotes de 4)
- **Perfiles con plantilla de alta domiciliaria controlada (`disch-*`):** `19` (`automatic_discharge_allowed: false` en el 100 %)
- **Perfiles exclusivos de ingreso / UCI / quirófano (`NOT_APPLICABLE_*`):** `32`
- **Casos de prueba estructurados:** `413`
- **Calculadoras y escalas canónicas reutilizadas (verificadas contra scripts del repo):** `51` (`0` desconocidas)
- **Alertas, conflictos y contraindicaciones unificadas sin duplicidad:** `144` (`57` base P0 + `87` nuevas P1; `0` colisiones de ID)
- **Contratos reutilizables de adaptadores nacionales por molécula (P1):** `44` + `6` cierres residuales `INTL-06` (P0)
- **Hallazgos `112` fijos / brechas `INTL-06` / productos no verificados reclasificados:** `0 / 0 / 0`
