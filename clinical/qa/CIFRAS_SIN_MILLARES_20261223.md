# Cifras clínicas sin separador de millares · 23/12/2026

**CLINICALLY_PENDING · runtime_allowed=false.** Decisión del propietario OP-06 (#209, comentario 8018631813): los millares no llevan punto ni coma y el original usa punto decimal. **Solo formato: ningún valor ni palabra cambia.** Base del inventario: `5902f40` (tronco integrado).

## Qué se ha cambiado
- **Perfiles:** 28 perfiles vigentes (de 51) tienen versión nueva `*_claude` con 126 cifras reescritas. Las versiones anteriores quedan byte a byte. Registro: `clinical/references/claude-profile-revisions-20261223-cifras.json`. Cada versión nueva cambia además `profile_version` y añade `claude_code_format_revision`.
- **Meningitis:** el tronco (`5902f40`, PR #357) trajo antes una `v3_claude` con contenido clínico nuevo (SARM); queda byte a byte y el formato es la `v4_claude`, derivada de ella.
- **Sepsis y pancreatitis (integración del tronco `64b00624`, 24/12/2026):** el tronco trajo una `v7_claude` de sepsis (PR #366) y una `v10_claude` de pancreatitis (PR #364) con contenido clínico nuevo, derivadas de versiones con separador. Quedan byte a byte y el formato pasa a ser la `v8_claude` y la `v11_claude`, derivadas de ellas: las mismas 6 y 3 cifras.
- **Fournier (integración del tronco `17d3cbf3`, 24/12/2026):** el tronco trajo una `v5_claude` del perfil de fascitis necrosante y Fournier (PR #370) con dos cifras con separador (`3.000 mg` y `1.000 mg`). Queda byte a byte y se añade su revisión de formato, la `v6_claude`. El total pasa de 27 perfiles y 124 cifras a 28 y 126.
- **Cetoacidosis y trauma grave (integración del tronco `8aaf3759`, 24/12/2026):** el tronco trajo una `v4_claude` de cetoacidosis y una `v2_claude` de trauma grave (PR #368) con contenido clínico nuevo y con el mismo nombre que dos revisiones de formato de esta rama. Quedan byte a byte y el formato se rehace encima: `v5_claude` y `v3_claude`, con las mismas 2 y 3 cifras. El total sigue en 28 perfiles y 126 cifras. `4,565 mmol` (calcio en 10 mL de cloruro cálcico; también en la `v2_claude` de hiperpotasemia) es un decimal con coma: no se toca y la prueba lo reconoce.
- **Punteros:** preparaciones de adjudicación (P1 por lotes y v6), `CANDIDATE_FILES_V6`, matriz de alta `v5_claude` (la v4 queda intacta; solo mueve tres punteros).
- **App:** `adultPlanSources.json`, 9 cifras; en TEP/TVP, sepsis e ictus cambian también `profileVersion` y `source` (ruta, huella y commit).

| Perfil (versión anterior → nueva) | Cifras |
|---|---:|
| `tx-anaphylaxis-adult-pediatric` (v2 → v3) | 1 |
| `tx-dka-hhs-adult` (v4 → v5) | 2 |
| `tx-sepsis-septic-shock-adult` (v7 → v8) | 6 |
| `tx-acute-ischemic-stroke-adult` (v2 → v3) | 5 |
| `tx-status-epilepticus-adult-pediatric` (v4 → v5) | 29 |
| `tx-acute-bacterial-meningitis-adult` (v3 → v4) | 2 |
| `tx-nste-acs-adult` (v2 → v3) | 3 |
| `tx-acute-adrenal-crisis-adult` (v2 → v3) | 1 |
| `tx-acetaminophen-and-opioid-overdose-adult` (v1 → v2) | 1 |
| `tx-major-trauma-hemorrhagic-shock-adult` (v2 → v3) | 3 |
| `tx-acute-pancreatitis-and-cholangitis-adult` (v10 → v11) | 3 |
| `tx-thyroid-storm-and-myxedema-coma-adult` (v4 → v5) | 2 |
| `tx-pediatric-bronchiolitis-and-febrile-infant-sepsis` (v2 → v3) | 1 |
| `tx-obstetric-emergencies-preeclampsia-eclampsia-pph` (v2 → v3) | 3 |
| `tx-high-risk-acute-headache-gca-and-cvt-adult` (v2 → v3) | 3 |
| `tx-ophthalmic-and-ent-emergencies-aacg-and-severe-epistaxis-adult` (v3 → v4) | 1 |
| `tx-major-burns-and-smoke-inhalation-adult` (v2 → v3) | 2 |
| `tx-rhabdomyolysis-and-hypercalcemia-of-malignancy-adult` (v1 → v2) | 1 |
| `tx-testicular-torsion-and-acute-urinary-retention-adult-pediatric` (v2 → v3) | 1 |
| `tx-acute-limb-ischemia-and-acute-mesenteric-ischemia-adult` (v3 → v4) | 20 |
| `tx-alcohol-withdrawal-delirium-tremens-and-wernicke-adult` (v3 → v4) | 1 |
| `tx-infective-endocarditis-and-septic-arthritis-adult` (v3 → v4) | 1 |
| `tx-cardiac-tamponade-tension-pneumothorax-and-fulminant-myocarditis-adult` (v2 → v3) | 1 |
| `tx-pediatric-critical-status-epilepticus-dka-and-intussusception` (v4 → v5) | 5 |
| `tx-stemi-acute-phase-adult` (v5 → v6) | 17 |
| `tx-atrial-fibrillation-rvr-adult` (v3 → v4) | 1 |
| `tx-pulmonary-embolism-dvt-adult` (v4 → v5) | 8 |
| `tx-sjs-ten-and-necrotizing-soft-tissue-infection-fournier-adult` (v5 → v6) | 2 |

Las cifras se escriben juntas (`3.000 mg` → `3000 mg`, `1,000 / 5,000 USP units/mL` → `1000 / 5000 USP units/mL`). Incluye tres cantidades en texto inglés o literal de fuente (tiroides, heparina de EE. UU., nombres de producto `25.000 U.I./5 mL`) y los recuentos sin unidad `ANC > 4.000` y `plaquetas < 100.000`.

## Qué queda y por qué
- **Canon (`clinical/modules/*.md`):** solo inventario; sus líneas están auditadas en imagen y reescribirlas exige relectura.
- **`drugs.json` e `infusionReferences.json`:** solo inventario; se cambian en otra rama, sobre la PR #326. **Hecho el 24/12/2026:** `clinical/qa/PERFUSIONES_SIN_MILLARES_20261224.md` (la milrinona, antes, en `05d4cf2`).
- **Versiones superadas de perfiles:** histórico.
- **Fuera del encargo, sin inventariar línea a línea:** otros archivos de la app (p. ej. `guideProductData.ts`, «Normon 2.000 mg», que es nombre de producto) y paquetes históricos de `closure-pack-20261130`.

## DUDOSOS
Ninguna cifra queda sin clasificar en cuanto a formato. Dos preguntas para el propietario:

1. **Diazepam, excipientes (perfil de abstinencia alcohólica).** El perfil dice que cada ampolla de 2 mL contiene `1656 mg` de propilenglicol (antes `1.656 mg`) y `62,8 mg` de alcohol bencílico. La ficha CIMA 39943 (Valium 5 mg/mL), leída el 23/12/2026 en su versión HTML, da **828 mg** y **31,4 mg** por ampolla de 2 mL: la mitad. El formato se ha cambiado; el valor **no**. ¿Se corrige en una decisión aparte? **Resuelta en la rama `claude/diazepam-excipientes-20261224`** (R-26, 24/12/2026): `828 mg` y `31,4 mg` por ampolla en `v5_claude` ([acta](DIAZEPAM_EXCIPIENTES_20261224.md)).
2. **Decimales con coma.** Quedan cifras como `0,088 mg`, `106,045 mg` o `2,213 g` (decimales correctos escritos con coma). OP-06 pide punto decimal en el original; este encargo solo trata los millares. ¿Se unifican aparte?

## Recuentos del inventario (base `5902f40`)
Cifras con un grupo de tres dígitos tras punto o coma.

| Archivo | Millar seguro | Decimal legítimo | Páginas |
|---|---:|---:|---:|
| `app/src/data/drugs.json` | 24 | 19 | 0 |
| `app/src/i18n/infusionReferences.json` | 24 | 30 | 0 |
| `app/src/treatment-plans/adultPlanSources.json` | 9 | 0 | 0 |
| `clinical/modules/cardiovascular.md` | 27 | 17 | 3 |
| `clinical/modules/disposition-crosscutting.md` | 0 | 1 | 0 |
| `clinical/modules/infection-respiratory.md` | 0 | 2 | 0 |
| `clinical/modules/neurologic.md` | 5 | 0 | 0 |
| `clinical/modules/procedures-pharmacology.md` | 5 | 3 | 0 |
| `clinical/modules/renal-metabolic.md` | 8 | 2 | 0 |
| `clinical/modules/special-populations.md` | 4 | 1 | 0 |
| `clinical/modules/trauma-surgical.md` | 4 | 0 | 0 |
| `profile-candidates-p1-batch1/anaphylaxis_adult_pediatric_v1.json` | 1 | 0 | 0 |
| `profile-candidates-p1-batch1/anaphylaxis_adult_pediatric_v2.json` | 1 | 0 | 0 |
| `profile-candidates-p1-batch1/dka_hhs_adult_v2.json` | 2 | 0 | 0 |
| `profile-candidates-p1-batch1/dka_hhs_adult_v3.json` | 2 | 0 | 0 |
| `profile-candidates-p1-batch1/dka_hhs_adult_v3_claude.json` | 2 | 0 | 0 |
| `profile-candidates-p1-batch10/cardiac_tamponade_tension_pneumothorax_and_fulminant_myocarditis_adult_v2.json` | 1 | 0 | 0 |
| `profile-candidates-p1-batch10/pediatric_critical_status_epilepticus_dka_and_intussusception_v2.json` | 2 | 0 | 0 |
| `profile-candidates-p1-batch10/pediatric_critical_status_epilepticus_dka_and_intussusception_v3.json` | 5 | 0 | 0 |
| `profile-candidates-p1-batch10/pediatric_critical_status_epilepticus_dka_and_intussusception_v4.json` | 5 | 0 | 0 |
| `profile-candidates-p1-batch2/acute_bacterial_meningitis_adult_v2_claude.json` | 2 | 0 | 0 |
| `profile-candidates-p1-batch2/acute_bacterial_meningitis_adult_v3_claude.json` | 2 | 0 | 0 |
| `profile-candidates-p1-batch2/acute_ischemic_stroke_adult_v2.json` | 5 | 0 | 0 |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v5_claude.json` | 5 | 0 | 0 |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v6_claude.json` | 6 | 0 | 0 |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v2.json` | 10 | 0 | 0 |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 29 | 0 | 0 |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3_claude.json` | 13 | 0 | 0 |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 29 | 0 | 0 |
| `profile-candidates-p1-batch3/acute_adrenal_crisis_adult_v2.json` | 1 | 0 | 0 |
| `profile-candidates-p1-batch3/nste_acs_adult_v2.json` | 3 | 0 | 0 |
| `profile-candidates-p1-batch4/acetaminophen_and_opioid_overdose_adult_v1.json` | 1 | 0 | 0 |
| `profile-candidates-p1-batch4/major_trauma_hemorrhagic_shock_adult_v1.json` | 3 | 0 | 0 |
| `profile-candidates-p1-batch5/acute_pancreatitis_and_cholangitis_adult_v9_claude.json` | 3 | 0 | 0 |
| `profile-candidates-p1-batch5/pediatric_bronchiolitis_and_febrile_infant_sepsis_v1.json` | 1 | 0 | 0 |
| `profile-candidates-p1-batch5/pediatric_bronchiolitis_and_febrile_infant_sepsis_v2.json` | 1 | 0 | 0 |
| `profile-candidates-p1-batch5/thyroid_storm_and_myxedema_coma_adult_v2.json` | 1 | 0 | 0 |
| `profile-candidates-p1-batch5/thyroid_storm_and_myxedema_coma_adult_v3.json` | 1 | 0 | 0 |
| `profile-candidates-p1-batch5/thyroid_storm_and_myxedema_coma_adult_v3_claude.json` | 1 | 0 | 0 |
| `profile-candidates-p1-batch5/thyroid_storm_and_myxedema_coma_adult_v4.json` | 2 | 0 | 0 |
| `profile-candidates-p1-batch6/high_risk_acute_headache_gca_and_cvt_adult_v2.json` | 3 | 0 | 0 |
| `profile-candidates-p1-batch6/obstetric_emergencies_preeclampsia_eclampsia_pph_v1.json` | 3 | 0 | 0 |
| `profile-candidates-p1-batch6/obstetric_emergencies_preeclampsia_eclampsia_pph_v2.json` | 3 | 0 | 0 |
| `profile-candidates-p1-batch6/ophthalmic_and_ent_emergencies_aacg_and_severe_epistaxis_adult_v2.json` | 1 | 0 | 0 |
| `profile-candidates-p1-batch6/ophthalmic_and_ent_emergencies_aacg_and_severe_epistaxis_adult_v3.json` | 1 | 0 | 0 |
| `profile-candidates-p1-batch7/major_burns_and_smoke_inhalation_adult_v2.json` | 2 | 0 | 0 |
| `profile-candidates-p1-batch7/rhabdomyolysis_and_hypercalcemia_of_malignancy_adult_v1.json` | 1 | 0 | 0 |
| `profile-candidates-p1-batch7/testicular_torsion_and_acute_urinary_retention_adult_pediatric_v2.json` | 1 | 0 | 0 |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 20 | 0 | 0 |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 20 | 0 | 0 |
| `profile-candidates-p1-batch9/alcohol_withdrawal_delirium_tremens_and_wernicke_adult_v2.json` | 1 | 1 | 0 |
| `profile-candidates-p1-batch9/alcohol_withdrawal_delirium_tremens_and_wernicke_adult_v3.json` | 1 | 1 | 0 |
| `profile-candidates-p1-batch9/guillain_barre_syndrome_and_myasthenic_crisis_adult_v3.json` | 0 | 1 | 0 |
| `profile-candidates-p1-batch9/infective_endocarditis_and_septic_arthritis_adult_v2.json` | 1 | 0 | 0 |
| `profile-candidates-p1-batch9/infective_endocarditis_and_septic_arthritis_adult_v3.json` | 1 | 0 | 0 |
| `profile-candidates-v3/stemi_adult_v1.json` | 11 | 0 | 0 |
| `profile-candidates-v4/atrial_fibrillation_rvr_adult_v1.json` | 1 | 0 | 0 |
| `profile-candidates-v4/pulmonary_embolism_dvt_adult_v3.json` | 6 | 0 | 0 |
| `profile-candidates-v4/renal_colic_uti_adult_v3.json` | 0 | 1 | 0 |
| `profile-candidates-v4/stemi_adult_v3.json` | 11 | 0 | 0 |
| `profile-candidates-v4/syncope_ed_adult_v2.json` | 0 | 4 | 0 |
| `profile-candidates-v5/acute_asthma_adult_v3.json` | 0 | 1 | 0 |
| `profile-candidates-v5/acute_asthma_adult_v4.json` | 0 | 1 | 0 |
| `profile-candidates-v5/atrial_fibrillation_rvr_adult_v3.json` | 1 | 0 | 0 |
| `profile-candidates-v5/cap_adult_v4.json` | 0 | 1 | 0 |
| `profile-candidates-v5/cap_adult_v5.json` | 0 | 1 | 0 |
| `profile-candidates-v5/cap_adult_v6.json` | 0 | 1 | 0 |
| `profile-candidates-v5/cap_adult_v6_claude.json` | 0 | 1 | 0 |
| `profile-candidates-v5/copd_exacerbation_adult_v2.json` | 0 | 1 | 0 |
| `profile-candidates-v5/copd_exacerbation_adult_v3.json` | 0 | 1 | 0 |
| `profile-candidates-v5/copd_exacerbation_adult_v4.json` | 0 | 1 | 0 |
| `profile-candidates-v5/pulmonary_embolism_dvt_adult_v4.json` | 8 | 0 | 0 |
| `profile-candidates-v5/renal_colic_uti_adult_v4.json` | 0 | 1 | 0 |
| `profile-candidates-v5/renal_colic_uti_adult_v5.json` | 0 | 1 | 0 |
| `profile-candidates-v5/renal_colic_uti_adult_v6.json` | 0 | 6 | 0 |
| `profile-candidates-v5/renal_colic_uti_adult_v7_claude.json` | 0 | 10 | 0 |
| `profile-candidates-v5/stemi_adult_v4.json` | 17 | 0 | 0 |
| `profile-candidates-v5/stemi_adult_v5.json` | 17 | 0 | 0 |
| `profile-candidates-v5/syncope_ed_adult_v3.json` | 0 | 4 | 0 |
| `profile-candidates-v5/syncope_ed_adult_v4.json` | 0 | 4 | 0 |
| **Total** | **381** | **118** | **3** |

## Inventario completo

| Archivo | Línea | Cifra | Contexto (60 caracteres) | Clase | Estado |
|---|---:|---|---|---|---|
| `profile-candidates-p1-batch1/anaphylaxis_adult_pediatric_v1.json` | 113 | 1.000 | `equilibrado): adultos '500–1.000 mL' (repetible según respue` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch1/anaphylaxis_adult_pediatric_v2.json` | 119 | 1.000 | `equilibrado): adultos '500–1.000 mL' (repetible según respue` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch1/dka_hhs_adult_v2.json` | 104 | 1.000 | `oide equilibrado) a **'500–1.000 mL/h'** durante las primera` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch1/dka_hhs_adult_v2.json` | 134 | 1.000 | `ristaloide isotónico ('500–1.000 mL/h' inicial ajustado a he` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch1/dka_hhs_adult_v3.json` | 109 | 1.000 | `oide equilibrado) a **'500–1.000 mL/h'** durante las primera` | MILLAR SEGURO | histórico: superada por la `v4` clínica del tronco |
| `profile-candidates-p1-batch1/dka_hhs_adult_v3.json` | 139 | 1.000 | `ristaloide isotónico ('500–1.000 mL/h' inicial ajustado a he` | MILLAR SEGURO | histórico: superada por la `v4` clínica del tronco |
| `profile-candidates-p1-batch1/dka_hhs_adult_v3_claude.json` | 104 | 1.000 | `oide equilibrado) a **'500–1.000 mL/h'** durante las primera` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch1/dka_hhs_adult_v3_claude.json` | 134 | 1.000 | `ristaloide isotónico ('500–1.000 mL/h' inicial ajustado a he` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch10/cardiac_tamponade_tension_pneumothorax_and_fulminant_myocarditis_adult_v2.json` | 89 | 1.000 | `r **metilprednisolona '500–1.000 mg/d' IV** precoz en sospec` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch10/pediatric_critical_status_epilepticus_dka_and_intussusception_v2.json` | 89 | 4.500 | `etam '60 mg/kg' IV** (máx '4.500 mg' en '10–15 min' — prefer` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch10/pediatric_critical_status_epilepticus_dka_and_intussusception_v2.json` | 89 | 3.000 | `oato '40 mg/kg' IV** (máx '3.000 mg'; **PROHIBIDO en sospech` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch10/pediatric_critical_status_epilepticus_dka_and_intussusception_v3.json` | 99 | 3.000 | `' IV** (máximo **'3 g'** ['3.000 mg']), diluido a **'50 mg/m` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch10/pediatric_critical_status_epilepticus_dka_and_intussusception_v3.json` | 99 | 2.000 | `' IV** (máximo **'2 g'** ['2.000 mg']) por vena de buen cali` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch10/pediatric_critical_status_epilepticus_dka_and_intussusception_v3.json` | 99 | 3.000 | `' IV** (máximo **'3 g'** ['3.000 mg'], **contraindicado en '` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch10/pediatric_critical_status_epilepticus_dka_and_intussusception_v3.json` | 268 | 4.500 | `tiracetam '60 mg/kg' (máx '4.500 mg'), valproato '40 mg/kg' ` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch10/pediatric_critical_status_epilepticus_dka_and_intussusception_v3.json` | 268 | 3.000 | `valproato '40 mg/kg' (máx '3.000 mg'), fosfenitoína '20 mg P` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch10/pediatric_critical_status_epilepticus_dka_and_intussusception_v4.json` | 111 | 3.000 | `' IV** (máximo **'3 g'** ['3.000 mg']), diluido a **'50 mg/m` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch10/pediatric_critical_status_epilepticus_dka_and_intussusception_v4.json` | 111 | 2.000 | `' IV** (máximo **'2 g'** ['2.000 mg']) por vena de buen cali` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch10/pediatric_critical_status_epilepticus_dka_and_intussusception_v4.json` | 111 | 3.000 | `' IV** (máximo **'3 g'** ['3.000 mg'], **contraindicado en '` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch10/pediatric_critical_status_epilepticus_dka_and_intussusception_v4.json` | 281 | 4.500 | `tiracetam '60 mg/kg' (máx '4.500 mg'), valproato '40 mg/kg' ` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch10/pediatric_critical_status_epilepticus_dka_and_intussusception_v4.json` | 281 | 3.000 | `valproato '40 mg/kg' (máx '3.000 mg'), fosfenitoína '20 mg P` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/acute_bacterial_meningitis_adult_v2_claude.json` | 358 | 4.500 | ` empírica no suele superar 4.500 mg/día (B-II); vigilar pron` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/acute_bacterial_meningitis_adult_v2_claude.json` | 358 | 4.000 | `, sobre todo por encima de 4.000 mg/día (A-II). SARM grave (` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/acute_bacterial_meningitis_adult_v3_claude.json` | 509 | 4.500 | ` empírica no suele superar 4.500 mg/día (B-II); vigilar pron` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch2/acute_bacterial_meningitis_adult_v3_claude.json` | 509 | 4.000 | `, sobre todo por encima de 4.000 mg/día (A-II). SARM grave (` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch2/acute_ischemic_stroke_adult_v2.json` | 57 | 5.000 | `product": "Metalyse 25 mg (5.000 U) polvo para solución inye` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch2/acute_ischemic_stroke_adult_v2.json` | 76 | 100.000 | `nsayo normal, plaquetas < 100.000/µL)",` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch2/acute_ischemic_stroke_adult_v2.json` | 94 | 5.000 | `amente el vial **'25 mg' ('5.000 U', reconstituido en '5 mL'` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch2/acute_ischemic_stroke_adult_v2.json` | 268 | 5.000 | `        "Metalyse '25 mg (5.000 U)' ('EMA EU/1/00/169': ictu` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch2/acute_ischemic_stroke_adult_v2.json` | 277 | 5.000 | `        "Metalyse '25 mg (5.000 U)' ('EMA EU/1/00/169', cent` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v5_claude.json` | 99 | 3.000 | `dad, por peso real, máximo 3.000 mg; B-II) y texto de admini` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v5_claude.json` | 99 | 1.000 | `o 10–15 mg/min, >= 1 h por 1.000 mg; <= 10 mg/min, menos rea` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v5_claude.json` | 362 | 1.000 | `o 10–15 mg/min (>= 1 h por 1.000 mg); <= 10 mg/min se asocia` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v5_claude.json` | 362 | 3.000 | `icos por peso real, máximo 3.000 mg (B-II); en obesidad, 20–` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v5_claude.json` | 362 | 3.000 | `sidad, 20–25 mg/kg, máximo 3.000 mg (B-II) (doi:10.1093/ajhp` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v6_claude.json` | 99 | 3.000 | `dad, por peso real, máximo 3.000 mg; B-II) y texto de admini` | MILLAR SEGURO | histórico: superada por la `v7` clínica del tronco |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v6_claude.json` | 99 | 1.000 | `o 10–15 mg/min, >= 1 h por 1.000 mg; <= 10 mg/min, menos rea` | MILLAR SEGURO | histórico: superada por la `v7` clínica del tronco |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v6_claude.json` | 390 | 1.000 | `o 10–15 mg/min (>= 1 h por 1.000 mg); <= 10 mg/min se asocia` | MILLAR SEGURO | histórico: superada por la `v7` clínica del tronco |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v6_claude.json` | 390 | 3.000 | `icos por peso real, máximo 3.000 mg (B-II); en obesidad, 20–` | MILLAR SEGURO | histórico: superada por la `v7` clínica del tronco |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v6_claude.json` | 390 | 3.000 | `sidad, 20–25 mg/kg, máximo 3.000 mg (B-II) (doi:10.1093/ajhp` | MILLAR SEGURO | histórico: superada por la `v7` clínica del tronco |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v6_claude.json` | 397 | 3.000 | `icos por peso real, máximo 3.000 mg (B-II), en infección gra` | MILLAR SEGURO | histórico: superada por la `v7` clínica del tronco |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v2.json` | 123 | 4.500 | `/kg' IV** (techo máximo **'4.500 mg'**) diluido en '>= 100 m` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v2.json` | 127 | 3.000 | `/kg' IV** (techo máximo **'3.000 mg'**) en perfusión durante` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v2.json` | 132 | 1.500 | `0 mg PE/kg' IV** (techo **'1.500 mg PE'**; máx '150 mg PE/mi` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v2.json` | 132 | 1.500 | `dica '20 mg/kg' IV** (máx '1.500 mg', velocidad **'<= 50 mg/` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v2.json` | 208 | 4.500 | ` Levetiracetam '60 mg/kg = 4.500 mg' IV en 10–15 min."` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v2.json` | 259 | 5.700 | `   "expected": "'60 × 95 = 5.700 mg' -> truncar al techo máx` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v2.json` | 259 | 4.500 | `r al techo máximo ESETT **'4.500 mg'** en 10–15 min."` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v2.json` | 327 | 4,500 | `reference: '60 mg/kg' max '4,500 mg')",` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v2.json` | 328 | 3,000 | `reference: '40 mg/kg' max '3,000 mg'; boxed warnings hepatot` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v2.json` | 329 | 1,500 | `PE/mL': '20 mg PE/kg' max '1,500 mg PE' at '<= 150 mg PE/min` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 19 | 2.000 | `ulta (20 mg/kg, techo 2 g [2.000 mg], 16/11/2026) y alineand` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 26 | 4.500 | ` mg/kg' levetiracetam máx '4.500 mg'; '40 mg/kg' valproato m` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 26 | 3.000 | ` '40 mg/kg' valproato máx '3.000 mg'; fosfenitoína US '20 mg` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 26 | 1.500 | `oína US '20 mg PE/kg' máx '1.500 mg PE'; fenitoína sódica ad` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 26 | 2.000 | `a '20 mg/kg' máx **'2 g' ['2.000 mg']**); pediatría HSE 2025` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 128 | 4.500 | `/kg' IV** (techo máximo **'4.500 mg'**) diluido en '>= 100 m` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 132 | 3.000 | `/kg' IV** (techo máximo **'3.000 mg'**) en perfusión durante` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 137 | 2.000 | `máximo adulto de **'2 g' ('2.000 mg')** (NO reducir al techo` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 137 | 1.500 | `')** (NO reducir al techo '1.500 mg PE' que corresponde excl` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 137 | 1.500 | `0 mg PE/kg' IV** (techo **'1.500 mg PE'**; máx '150 mg PE/mi` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 183 | 2.000 | `ta: techo máximo **'2 g' ('2.000 mg')** (decisión aprobada d` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 183 | 1.500 | `ente en 'mg PE' con techo '1.500 mg PE'."` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 223 | 4.500 | ` Levetiracetam '60 mg/kg = 4.500 mg' IV en 10–15 min."` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 274 | 5.700 | `   "expected": "'60 × 95 = 5.700 mg' -> truncar al techo máx` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 274 | 4.500 | `r al techo máximo ESETT **'4.500 mg'** en 10–15 min."` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 294 | 2.200 | `ed": "'20 mg/kg × 110 kg = 2.200 mg' -> truncar al techo apr` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 294 | 2.000 | `na sódica adulta **'2 g' ('2.000 mg')** (diferenciado del te` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 313 | 1.500 | `sódica 2 g vs fosfenitoína 1.500 mg PE) y protocolo pediátri` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 316 | 4.500 | `etiracetam '60 mg/kg' máx '4.500 mg', valproato '40 mg/kg' m` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 316 | 3.000 | ` valproato '40 mg/kg' máx '3.000 mg', fosfenitoína '20 mg PE` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 316 | 1.500 | `nitoína '20 mg PE/kg' máx '1.500 mg PE'; para fenitoína sódi` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 316 | 2.000 | `echo aprobado de **'2 g' ('2.000 mg')** (16/11/2026)."` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 318 | 1.500 | `echo '2 g' / fosfenitoína '1.500 mg PE') y pediatría (protoc` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 361 | 4,500 | `reference: '60 mg/kg' max '4,500 mg')",` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 362 | 3,000 | `reference: '40 mg/kg' max '3,000 mg'; boxed warnings hepatot` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 363 | 1,500 | `PE/mL': '20 mg PE/kg' max '1,500 mg PE' at '<= 150 mg PE/min` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 374 | 2.000 | `toin IV 20 mg/kg, max 2 g [2.000 mg])",` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 384 | 2.000 | ` IV adulta alineado a 2 g (2.000 mg), diferenciado explícita` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3.json` | 384 | 1.500 | `citamente de fosfenitoína (1.500 mg PE).",` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3_claude.json` | 123 | 4.500 | `/kg' IV** (techo máximo **'4.500 mg'**) diluido en '>= 100 m` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3_claude.json` | 127 | 3.000 | `/kg' IV** (techo máximo **'3.000 mg'**) en perfusión durante` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3_claude.json` | 132 | 1.500 | `0 mg PE/kg' IV** (techo **'1.500 mg PE'**; máx '150 mg PE/mi` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3_claude.json` | 132 | 2.000 | ` mg/kg' IV** (máx '2 g' = '2.000 mg' en adulto, aceptación d` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3_claude.json` | 132 | 1.500 | `l 16/11/2026; el techo de '1.500 mg PE' pertenece solo a la ` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3_claude.json` | 208 | 4.500 | ` Levetiracetam '60 mg/kg = 4.500 mg' IV en 10–15 min."` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3_claude.json` | 259 | 5.700 | `   "expected": "'60 × 95 = 5.700 mg' -> truncar al techo máx` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3_claude.json` | 259 | 4.500 | `r al techo máximo ESETT **'4.500 mg'** en 10–15 min."` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3_claude.json` | 327 | 4,500 | `reference: '60 mg/kg' max '4,500 mg')",` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3_claude.json` | 328 | 3,000 | `reference: '40 mg/kg' max '3,000 mg'; boxed warnings hepatot` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3_claude.json` | 329 | 1,500 | `PE/mL': '20 mg PE/kg' max '1,500 mg PE' at '<= 150 mg PE/min` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3_claude.json` | 352 | 1.500 | `de fenitoína sódica adulta 1.500 mg → 2 g; el techo de fosfe` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v3_claude.json` | 352 | 1.500 | ` el techo de fosfenitoína (1.500 mg PE) queda separado y sin` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 19 | 2.000 | `ulta (20 mg/kg, techo 2 g [2.000 mg], 16/11/2026) y alineand` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 26 | 4.500 | ` mg/kg' levetiracetam máx '4.500 mg'; '40 mg/kg' valproato m` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 26 | 3.000 | ` '40 mg/kg' valproato máx '3.000 mg'; fosfenitoína US '20 mg` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 26 | 1.500 | `oína US '20 mg PE/kg' máx '1.500 mg PE'; fenitoína sódica ad` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 26 | 2.000 | `a '20 mg/kg' máx **'2 g' ['2.000 mg']**); pediatría HSE 2025` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 140 | 4.500 | `/kg' IV** (techo máximo **'4.500 mg'**) diluido en '>= 100 m` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 144 | 3.000 | `/kg' IV** (techo máximo **'3.000 mg'**) en perfusión durante` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 149 | 2.000 | `máximo adulto de **'2 g' ('2.000 mg')** (NO reducir al techo` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 149 | 1.500 | `')** (NO reducir al techo '1.500 mg PE' que corresponde excl` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 149 | 1.500 | `0 mg PE/kg' IV** (techo **'1.500 mg PE'**; máx '150 mg PE/mi` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 195 | 2.000 | `ta: techo máximo **'2 g' ('2.000 mg')** (decisión aprobada d` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 195 | 1.500 | `ente en 'mg PE' con techo '1.500 mg PE'."` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 235 | 4.500 | ` Levetiracetam '60 mg/kg = 4.500 mg' IV en 10–15 min."` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 286 | 5.700 | `   "expected": "'60 × 95 = 5.700 mg' -> truncar al techo máx` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 286 | 4.500 | `r al techo máximo ESETT **'4.500 mg'** en 10–15 min."` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 306 | 2.200 | `ed": "'20 mg/kg × 110 kg = 2.200 mg' -> truncar al techo apr` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 306 | 2.000 | `na sódica adulta **'2 g' ('2.000 mg')** (diferenciado del te` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 325 | 1.500 | `sódica 2 g vs fosfenitoína 1.500 mg PE) y protocolo pediátri` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 328 | 4.500 | `etiracetam '60 mg/kg' máx '4.500 mg', valproato '40 mg/kg' m` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 328 | 3.000 | ` valproato '40 mg/kg' máx '3.000 mg', fosfenitoína '20 mg PE` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 328 | 1.500 | `nitoína '20 mg PE/kg' máx '1.500 mg PE'; para fenitoína sódi` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 328 | 2.000 | `echo aprobado de **'2 g' ('2.000 mg')** (16/11/2026)."` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 330 | 1.500 | `echo '2 g' / fosfenitoína '1.500 mg PE') y pediatría (protoc` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 380 | 4,500 | `reference: '60 mg/kg' max '4,500 mg')",` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 381 | 3,000 | `reference: '40 mg/kg' max '3,000 mg'; boxed warnings hepatot` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 382 | 1,500 | `PE/mL': '20 mg PE/kg' max '1,500 mg PE' at '<= 150 mg PE/min` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 393 | 2.000 | `toin IV 20 mg/kg, max 2 g [2.000 mg])",` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 403 | 2.000 | ` IV adulta alineado a 2 g (2.000 mg), diferenciado explícita` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch2/status_epilepticus_adult_pediatric_v4.json` | 403 | 1.500 | `citamente de fosfenitoína (1.500 mg PE).",` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch3/acute_adrenal_crisis_adult_v2.json` | 71 | 1.000 | `EN Y GLUCOSA:** iniciar **'1.000 mL' de NaCl 0,9 % IV en la ` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch3/nste_acs_adult_v2.json` | 113 | 5.000 | `G (bolo '60–70 UI/kg' máx '5.000 UI' + perfusión '12–15 UI/k` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch3/nste_acs_adult_v2.json` | 113 | 1.000 | `usión '12–15 UI/kg/h' máx '1.000 UI/h'; guarda '5×' vial '1 ` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch3/nste_acs_adult_v2.json` | 281 | 25.000 | `AAS IV) & Heparina Sódica '25.000 U.I./5 mL (5 %)' INFARMED ` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch4/acetaminophen_and_opioid_overdose_adult_v1.json` | 89 | 1.000 | `'4 h', (3) '100 mg/kg' en '1.000 mL' en '16 h'. **Alternativ` | MILLAR SEGURO | reescrito en `v2` |
| `profile-candidates-p1-batch4/major_trauma_hemorrhagic_shock_adult_v1.json` | 95 | 50.000 | `–2,0 g/L'**, plaquetas '>= 50.000/µL' o **'>= 100.000/µL' si` | MILLAR SEGURO | histórico: superada por la `v2` clínica del tronco |
| `profile-candidates-p1-batch4/major_trauma_hemorrhagic_shock_adult_v1.json` | 95 | 100.000 | `as '>= 50.000/µL' o **'>= 100.000/µL' si TCE**). Restringir ` | MILLAR SEGURO | histórico: superada por la `v2` clínica del tronco |
| `profile-candidates-p1-batch4/major_trauma_hemorrhagic_shock_adult_v1.json` | 175 | 100.000 | `10 mmHg') + plaquetas '>= 100.000/µL'."` | MILLAR SEGURO | histórico: superada por la `v2` clínica del tronco |
| `profile-candidates-p1-batch5/acute_pancreatitis_and_cholangitis_adult_v9_claude.json` | 111 | 3.000 | `dad, por peso real, máximo 3.000 mg; B-II) y texto de admini` | MILLAR SEGURO | histórico: superada por la `v10` clínica del tronco |
| `profile-candidates-p1-batch5/acute_pancreatitis_and_cholangitis_adult_v9_claude.json` | 111 | 1.000 | `o 10–15 mg/min, >= 1 h por 1.000 mg; <= 10 mg/min, menos rea` | MILLAR SEGURO | histórico: superada por la `v10` clínica del tronco |
| `profile-candidates-p1-batch5/acute_pancreatitis_and_cholangitis_adult_v9_claude.json` | 863 | 3.000 | `icos por peso real, máximo 3.000 mg (B-II), en infección gra` | MILLAR SEGURO | histórico: superada por la `v10` clínica del tronco |
| `profile-candidates-p1-batch5/pediatric_bronchiolitis_and_febrile_infant_sepsis_v1.json` | 95 | 4.000 | `0,5' / PCR '> 20' / ANC '> 4.000' -> si alterados: PL + ingr` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch5/pediatric_bronchiolitis_and_febrile_infant_sepsis_v2.json` | 106 | 4.000 | `0,5' / PCR '> 20' / ANC '> 4.000' -> si alterados: PL + ingr` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch5/thyroid_storm_and_myxedema_coma_adult_v2.json` | 85 | 1.000 | `piltiouracilo (PTU)** '500–1.000 mg' VO/SNG carga -> '250 mg` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch5/thyroid_storm_and_myxedema_coma_adult_v3.json` | 102 | 1.000 | `piltiouracilo (PTU)** '500–1.000 mg' VO/SNG/PR carga -> '250` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch5/thyroid_storm_and_myxedema_coma_adult_v3_claude.json` | 92 | 1.000 | `piltiouracilo (PTU)** '500–1.000 mg' VO/SNG carga -> '250 mg` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch5/thyroid_storm_and_myxedema_coma_adult_v4.json` | 95 | 1,000 | `iver enzymes)' OR 'PTU 500–1,000 mg loading dose oral/NG/PR ` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch5/thyroid_storm_and_myxedema_coma_adult_v4.json` | 118 | 1.000 | `piltiouracilo (PTU)** '500–1.000 mg' VO/SNG/PR carga -> '250` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch6/high_risk_acute_headache_gca_and_cvt_adult_v2.json` | 66 | 1.000 | ` pulsos IV inmediatos '500–1.000 mg' metilprednisolona para ` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch6/high_risk_acute_headache_gca_and_cvt_adult_v2.json` | 83 | 1.000 | `en pulsos inmediatos: '500–1.000 mg/día' IV durante '3 días'` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch6/high_risk_acute_headache_gca_and_cvt_adult_v2.json` | 168 | 1.000 | `"Metilprednisolona IV '500–1.000 mg/d × 3 d' ('Solu-Moderín ` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch6/obstetric_emergencies_preeclampsia_eclampsia_pph_v1.json` | 92 | 100.000 | `ico/HD, EAP, plaquetas '< 100.000', Cr '> 1,1', AST/ALT '>= ` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch6/obstetric_emergencies_preeclampsia_eclampsia_pph_v1.json` | 108 | 1.000 | `00 mL' parto vaginal / '>= 1.000 mL' cesárea o cualquier san` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch6/obstetric_emergencies_preeclampsia_eclampsia_pph_v1.json` | 112 | 1.000 | `'):** **'10–40 UI' en '500–1.000 mL' de cristaloide en perfu` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch6/obstetric_emergencies_preeclampsia_eclampsia_pph_v2.json` | 104 | 100.000 | `ico/HD, EAP, plaquetas '< 100.000', Cr '> 1,1', AST/ALT '>= ` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch6/obstetric_emergencies_preeclampsia_eclampsia_pph_v2.json` | 120 | 1.000 | `00 mL' parto vaginal / '>= 1.000 mL' cesárea o cualquier san` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch6/obstetric_emergencies_preeclampsia_eclampsia_pph_v2.json` | 124 | 1.000 | `'):** **'10–40 UI' en '500–1.000 mL' de cristaloide en perfu` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch6/ophthalmic_and_ent_emergencies_aacg_and_severe_epistaxis_adult_v2.json` | 90 | 1.000 | ` '250 mg' VO c/4–6 h (máx '1.000 mg/día'). **CONTRAINDICADA ` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch6/ophthalmic_and_ent_emergencies_aacg_and_severe_epistaxis_adult_v3.json` | 102 | 1.000 | ` '250 mg' VO c/4–6 h (máx '1.000 mg/día'). **CONTRAINDICADA ` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch7/major_burns_and_smoke_inhalation_adult_v2.json` | 141 | 4.800 | `.er grado): '2 × 80 × 30 = 4.800 mL' RL en 24 h -> 1.ª mitad` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch7/major_burns_and_smoke_inhalation_adult_v2.json` | 141 | 2.400 | `' RL en 24 h -> 1.ª mitad '2.400 mL' en las '6 h' restantes ` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch7/rhabdomyolysis_and_hypercalcemia_of_malignancy_adult_v1.json` | 89 | 5.000 | `isis significativa ('CK >= 5.000 U/L', mioglobinuria, lesión` | MILLAR SEGURO | reescrito en `v2` |
| `profile-candidates-p1-batch7/testicular_torsion_and_acute_urinary_retention_adult_pediatric_v2.json` | 131 | 1.000 | `tención crónica/volumen '> 1.000 mL', PA y creatinina/'kdigo` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 62 | 1.000 | `ina Sódica IV ES ('1 %' = '1.000 UI/mL' vs '5 %' = '5.000 UI` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 62 | 5.000 | ` '1.000 UI/mL' vs '5 %' = '5.000 UI/mL') & INFARMED PT ('25.` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 62 | 25.000 | `00 UI/mL') & INFARMED PT ('25.000 U.I./5 mL = 5 %', '10 mg/m` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 85 | 5.000 | `bolo IV **'80 UI/kg'** (o '5.000 UI' estándar) + perfusión *` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 85 | 1.000 | `ligatorio del vial '1 %' ('1.000 UI/mL') vs '5 %' ('5.000 UI` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 85 | 5.000 | `('1.000 UI/mL') vs '5 %' ('5.000 UI/mL')."` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 109 | 1.000 | `de Heparina sódica '1 %' ('1.000 UI/mL') vs '5 %' ('5.000 UI` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 109 | 5.000 | `('1.000 UI/mL') vs '5 %' ('5.000 UI/mL') antes de cargar bol` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 168 | 6.000 | `cted": "HNF IV inmediata ('6.000 UI' bolo + '1.350 UI/h', do` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 168 | 1.350 | `ediata ('6.000 UI' bolo + '1.350 UI/h', doble chequeo '1 %' ` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 222 | 5.000 | `pected": "Con vial '5 %' ('5.000 UI/mL', INFARMED PT): '5.00` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 222 | 5.000 | `000 UI/mL', INFARMED PT): '5.000 UI' = **'1,0 mL'** (NO '5 m` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 232 | 1,000 | `: "En US alerta de viales '1,000 / 5,000 / 10,000 USP units/` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 232 | 5,000 | ` alerta de viales '1,000 / 5,000 / 10,000 USP units/mL'; en ` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 232 | 10,000 | `de viales '1,000 / 5,000 / 10,000 USP units/mL'; en ES/PT al` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 268 | 25.000 | `        "Heparina Sódica '25.000 U.I./5 mL (5 %, 5.000 U.I./` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 268 | 5.000 | `ca '25.000 U.I./5 mL (5 %, 5.000 U.I./mL)' INFARMED (rev. '1` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 278 | 1,000 | `Heparin Sodium Injection ('1,000 / 5,000 / 10,000 USP units/` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 278 | 5,000 | `Sodium Injection ('1,000 / 5,000 / 10,000 USP units/mL'), Zo` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v2.json` | 278 | 10,000 | `njection ('1,000 / 5,000 / 10,000 USP units/mL'), Zosyn '4.5` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 62 | 1.000 | `ina Sódica IV ES ('1 %' = '1.000 UI/mL' vs '5 %' = '5.000 UI` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 62 | 5.000 | ` '1.000 UI/mL' vs '5 %' = '5.000 UI/mL') & INFARMED PT ('25.` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 62 | 25.000 | `00 UI/mL') & INFARMED PT ('25.000 U.I./5 mL = 5 %', '10 mg/m` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 93 | 5.000 | `bolo IV **'80 UI/kg'** (o '5.000 UI' estándar) + perfusión *` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 93 | 1.000 | `ligatorio del vial '1 %' ('1.000 UI/mL') vs '5 %' ('5.000 UI` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 93 | 5.000 | `('1.000 UI/mL') vs '5 %' ('5.000 UI/mL')."` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 117 | 1.000 | `de Heparina sódica '1 %' ('1.000 UI/mL') vs '5 %' ('5.000 UI` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 117 | 5.000 | `('1.000 UI/mL') vs '5 %' ('5.000 UI/mL') antes de cargar bol` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 176 | 6.000 | `cted": "HNF IV inmediata ('6.000 UI' bolo + '1.350 UI/h', do` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 176 | 1.350 | `ediata ('6.000 UI' bolo + '1.350 UI/h', doble chequeo '1 %' ` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 230 | 5.000 | `pected": "Con vial '5 %' ('5.000 UI/mL', INFARMED PT): '5.00` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 230 | 5.000 | `000 UI/mL', INFARMED PT): '5.000 UI' = **'1,0 mL'** (NO '5 m` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 240 | 1,000 | `: "En US alerta de viales '1,000 / 5,000 / 10,000 USP units/` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 240 | 5,000 | ` alerta de viales '1,000 / 5,000 / 10,000 USP units/mL'; en ` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 240 | 10,000 | `de viales '1,000 / 5,000 / 10,000 USP units/mL'; en ES/PT al` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 277 | 25.000 | `        "Heparina Sódica 25.000 U.I./5 mL (5 %, 5.000 U.I./m` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 277 | 5.000 | `ica 25.000 U.I./5 mL (5 %, 5.000 U.I./mL) INFARMED (rev. 14-` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 291 | 1,000 | `Heparin Sodium Injection ('1,000 / 5,000 / 10,000 USP units/` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 291 | 5,000 | `Sodium Injection ('1,000 / 5,000 / 10,000 USP units/mL'), Zo` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch8/acute_limb_ischemia_and_acute_mesenteric_ischemia_adult_v3.json` | 291 | 10,000 | `njection ('1,000 / 5,000 / 10,000 USP units/mL'), Zosyn '4.5` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch9/alcohol_withdrawal_delirium_tremens_and_wernicke_adult_v2.json` | 50 | 0,088 | `s productos parenterales; '0,088 mg Na+/mL' esencialmente ex` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-p1-batch9/alcohol_withdrawal_delirium_tremens_and_wernicke_adult_v2.json` | 83 | 1.656 | `olla de '2 mL' contiene **'1.656 mg' de propilenglicol** y '` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch9/alcohol_withdrawal_delirium_tremens_and_wernicke_adult_v3.json` | 50 | 0,088 | `s productos parenterales; '0,088 mg Na+/mL' esencialmente ex` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-p1-batch9/alcohol_withdrawal_delirium_tremens_and_wernicke_adult_v3.json` | 101 | 1.656 | `olla de '2 mL' contiene **'1.656 mg' de propilenglicol** y '` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-p1-batch9/guillain_barre_syndrome_and_myasthenic_crisis_adult_v3.json` | 252 | 161,569 | ` comprimido revestido con 161,569 mg de sacarosa NO divisibl` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-p1-batch9/infective_endocarditis_and_septic_arthritis_adult_v2.json` | 93 | 1.200 | `añadir **Rifampicina ('900–1.200 mg/d') ÚNICAMENTE tras '3–5` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-p1-batch9/infective_endocarditis_and_septic_arthritis_adult_v3.json` | 109 | 1.200 | `añadir **Rifampicina ('900–1.200 mg/d') ÚNICAMENTE tras '3–5` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-v3/stemi_adult_v1.json` | 86 | 10.000 | `      "product": "Clexane 10.000 UI (100 mg)/1 mL ES (rev. F` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v3/stemi_adult_v1.json` | 155 | 4.000 | `: bolo IV '60 UI/kg' (máx '4.000 UI') + perfusión '12 UI/kg/` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v3/stemi_adult_v1.json` | 155 | 1.000 | `rfusión '12 UI/kg/h' (máx '1.000 UI/h') guiada por TTPa 50–7` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v3/stemi_adult_v1.json` | 156 | 1.000 | ` **Heparina sódica '1 %' ('1.000 UI/mL')** frente a **Hepari` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v3/stemi_adult_v1.json` | 156 | 5.000 | ` **Heparina sódica '5 %' ('5.000 UI/mL')** antes de cargar v` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v3/stemi_adult_v1.json` | 167 | 3.000 | `5_and_crcl_ge_30": "30 mg (3.000 UI) bolo IV + a los 15 min ` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v3/stemi_adult_v1.json` | 183 | 6.000 | `026): '< 60 kg': '30 mg' ('6.000 UI'); '60–69 kg': '35 mg' (` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v3/stemi_adult_v1.json` | 183 | 7.000 | `I'); '60–69 kg': '35 mg' ('7.000 UI'); '70–79 kg': '40 mg' (` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v3/stemi_adult_v1.json` | 183 | 8.000 | `I'); '70–79 kg': '40 mg' ('8.000 UI'); '80–89 kg': '45 mg' (` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v3/stemi_adult_v1.json` | 183 | 9.000 | `I'); '80–89 kg': '45 mg' ('9.000 UI'); '>= 90 kg': '50 mg' (` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v3/stemi_adult_v1.json` | 183 | 10.000 | `I'); '>= 90 kg': '50 mg' ('10.000 UI'). **En '>= 75 años': c` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/atrial_fibrillation_rvr_adult_v1.json` | 137 | 1.200 | `ón '600–900 mg/24 h' (máx '1.200 mg/24 h').",` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/pulmonary_embolism_dvt_adult_v3.json` | 180 | 1.000 | ` estrictamente vial **1 % '1.000 UI/mL'** vs **5 % '5.000 UI` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/pulmonary_embolism_dvt_adult_v3.json` | 180 | 5.000 | ` '1.000 UI/mL'** vs **5 % '5.000 UI/mL'** — peligro 5×)."` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/pulmonary_embolism_dvt_adult_v3.json` | 224 | 1.000 | `de heparina sódica '1 %' ('1.000 UI/mL') vs '5 %' ('5.000 UI` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/pulmonary_embolism_dvt_adult_v3.json` | 224 | 5.000 | `('1.000 UI/mL') vs '5 %' ('5.000 UI/mL')."` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/pulmonary_embolism_dvt_adult_v3.json` | 463 | 1.000 | `arda 5× entre vial '1 %' ('1.000 UI/mL') y '5 %' ('5.000 UI/` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/pulmonary_embolism_dvt_adult_v3.json` | 463 | 5.000 | ` ('1.000 UI/mL') y '5 %' ('5.000 UI/mL')"` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/renal_colic_uti_adult_v3.json` | 121 | 2,213 | `NO declara sulfitos en §2 (2,213 g sacarosa y 1,4 mg sodio).` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v4/stemi_adult_v3.json` | 91 | 10.000 | `      "product": "Clexane 10.000 UI (100 mg)/1 mL ES (rev. F` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/stemi_adult_v3.json` | 160 | 4.000 | `: bolo IV '60 UI/kg' (máx '4.000 UI') + perfusión '12 UI/kg/` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/stemi_adult_v3.json` | 160 | 1.000 | `rfusión '12 UI/kg/h' (máx '1.000 UI/h') guiada por TTPa 50–7` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/stemi_adult_v3.json` | 161 | 1.000 | ` **Heparina sódica '1 %' ('1.000 UI/mL')** frente a **Hepari` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/stemi_adult_v3.json` | 161 | 5.000 | ` **Heparina sódica '5 %' ('5.000 UI/mL')** antes de cargar v` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/stemi_adult_v3.json` | 172 | 3.000 | `5_and_crcl_ge_30": "30 mg (3.000 UI) bolo IV + a los 15 min ` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/stemi_adult_v3.json` | 188 | 3.000 | ` B): '< 60 kg' **15 mg** ('3.000 UI'); '60–69 kg' **17,5 mg*` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/stemi_adult_v3.json` | 188 | 3.500 | `; '60–69 kg' **17,5 mg** ('3.500 UI'); '70–79 kg' **20 mg** ` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/stemi_adult_v3.json` | 188 | 4.000 | `'); '70–79 kg' **20 mg** ('4.000 UI'); '80–89 kg' **22,5 mg*` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/stemi_adult_v3.json` | 188 | 4.500 | `; '80–89 kg' **22,5 mg** ('4.500 UI'); '>= 90 kg' **25 mg** ` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/stemi_adult_v3.json` | 188 | 5.000 | `'); '>= 90 kg' **25 mg** ('5.000 UI').",` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v4/syncope_ed_adult_v2.json` | 113 | 0,470 | `rolongado ('> 470 ms' / '> 0,470 s'), bradicardia '< 40–50 l` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v4/syncope_ed_adult_v2.json` | 125 | 0,470 | `ution": "Síncope con QTc > 0,470 s, FC < 50 lpm o FA -> bloq` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v4/syncope_ed_adult_v2.json` | 213 | 0.505 | `        "qtc_s": 0.505,` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v4/syncope_ed_adult_v2.json` | 275 | 0,460 | `tc-fridericia' (resultado '0,460 s', no '460 s')."` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/acute_asthma_adult_v3.json` | 486 | 0.083 | `erol Sulfate '2.5 mg/3 mL (0.083%)' inhalation solution ('AN` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/acute_asthma_adult_v4.json` | 496 | 0.083 | `erol Sulfate '2.5 mg/3 mL (0.083%)' inhalation solution ('AN` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/atrial_fibrillation_rvr_adult_v3.json` | 147 | 1.200 | `ón '600–900 mg/24 h' (máx '1.200 mg/24 h').",` | MILLAR SEGURO | reescrito en `v4` |
| `profile-candidates-v5/cap_adult_v4.json` | 607 | 106,045 | `dispersíveis (Pfizer PT: '106,045 mg' monohidrato = '100 mg'` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/cap_adult_v5.json` | 615 | 106,045 | `dispersíveis (Pfizer PT: '106,045 mg' monohidrato = '100 mg'` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/cap_adult_v6.json` | 617 | 106,045 | `dispersíveis (Pfizer PT: '106,045 mg' monohidrato = '100 mg'` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/cap_adult_v6_claude.json` | 620 | 106,045 | `dispersíveis (Pfizer PT: '106,045 mg' monohidrato = '100 mg'` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/copd_exacerbation_adult_v2.json` | 395 | 0.083 | `erol Sulfate '2.5 mg/3 mL (0.083%)' / '90 mcg' HFA ('NDA 020` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/copd_exacerbation_adult_v3.json` | 406 | 0.083 | `erol Sulfate '2.5 mg/3 mL (0.083%)' / '90 mcg' HFA ('NDA 020` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/copd_exacerbation_adult_v4.json` | 415 | 0.083 | `erol Sulfate '2.5 mg/3 mL (0.083%)' / '90 mcg' HFA ('NDA 020` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/pulmonary_embolism_dvt_adult_v4.json` | 180 | 1.000 | ` estrictamente vial **1 % '1.000 UI/mL'** vs **5 % '5.000 UI` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-v5/pulmonary_embolism_dvt_adult_v4.json` | 180 | 5.000 | ` '1.000 UI/mL'** vs **5 % '5.000 UI/mL'** — peligro 5×)."` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-v5/pulmonary_embolism_dvt_adult_v4.json` | 224 | 1.000 | `de heparina sódica '1 %' ('1.000 UI/mL') vs '5 %' ('5.000 UI` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-v5/pulmonary_embolism_dvt_adult_v4.json` | 224 | 5.000 | `('1.000 UI/mL') vs '5 %' ('5.000 UI/mL')."` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-v5/pulmonary_embolism_dvt_adult_v4.json` | 450 | 1.000 | `l de heparina sódica (1 % [1.000 UI/mL] vs. 5 % [5.000 UI/mL` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-v5/pulmonary_embolism_dvt_adult_v4.json` | 450 | 5.000 | `1 % [1.000 UI/mL] vs. 5 % [5.000 UI/mL]) en stock hospitalar` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-v5/pulmonary_embolism_dvt_adult_v4.json` | 469 | 1,000 | `Heparin Sodium Injection ('1,000' vs '5,000 USP units/mL': '` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-v5/pulmonary_embolism_dvt_adult_v4.json` | 469 | 5,000 | `ium Injection ('1,000' vs '5,000 USP units/mL': '80 units/kg` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-v5/renal_colic_uti_adult_v4.json` | 136 | 2,213 | `NO declara sulfitos en §2 (2,213 g sacarosa y 1,4 mg sodio).` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v5.json` | 136 | 2,213 | `NO declara sulfitos en §2 (2,213 g sacarosa y 1,4 mg sodio).` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v6.json` | 93 | 0,002 | ` oral — CONTIENE SULFITOS (0,002 mg/saqueta) y sacarosa (2,2` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v6.json` | 93 | 2,213 | `02 mg/saqueta) y sacarosa (2,213 g/saqueta) en §2 de copia R` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v6.json` | 180 | 0,002 | `2) declara explícitamente '0,002 mg' de sulfitos y '2,213 g'` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v6.json` | 180 | 2,213 | ` '0,002 mg' de sulfitos y '2,213 g' de sacarosa por saqueta,` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v6.json` | 248 | 0,002 | `ontienen sulfitos (en PT: '0,002 mg/saqueta' y '2,213 g' sac` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v6.json` | 248 | 2,213 | ` PT: '0,002 mg/saqueta' y '2,213 g' sacarosa en RCM Zambon/I` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v7_claude.json` | 93 | 0,002 | ` oral — CONTIENE SULFITOS (0,002 mg/saqueta) y sacarosa (2,2` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v7_claude.json` | 93 | 2,213 | `02 mg/saqueta) y sacarosa (2,213 g/saqueta) en §2 del RCM di` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v7_claude.json` | 180 | 0,002 | ` 1/12/2026) declara en §2 '0,002 mg' de sulfitos y '2,213 g'` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v7_claude.json` | 180 | 2,213 | ` '0,002 mg' de sulfitos y '2,213 g' de sacarosa por saqueta ` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v7_claude.json` | 248 | 0,002 | `ontienen sulfitos (en PT: '0,002 mg/saqueta' y '2,213 g' sac` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v7_claude.json` | 248 | 2,213 | ` PT: '0,002 mg/saqueta' y '2,213 g' sacarosa en el RCM direc` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v7_claude.json` | 543 | 0,002 | ` el 1/12/2026: §2 DECLARA '0,002 mg' de sulfitos y '2,213 g'` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v7_claude.json` | 543 | 2,213 | ` '0,002 mg' de sulfitos y '2,213 g' de sacarosa por saqueta;` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v7_claude.json` | 585 | 0,002 | ` 3 g, Zambon): §2 sulfitos 0,002 mg y sacarosa 2,213 g; §4.4` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/renal_colic_uti_adult_v7_claude.json` | 585 | 2,213 | `lfitos 0,002 mg y sacarosa 2,213 g; §4.4 sulfitos",` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/stemi_adult_v4.json` | 91 | 10.000 | `      "product": "Clexane 10.000 UI (100 mg)/1 mL ES (rev. F` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v4.json` | 161 | 4.000 | `: bolo IV '60 UI/kg' (máx '4.000 UI') + perfusión '12 UI/kg/` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v4.json` | 161 | 1.000 | `rfusión '12 UI/kg/h' (máx '1.000 UI/h') guiada por TTPa 50–7` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v4.json` | 162 | 1.000 | ` **Heparina sódica '1 %' ('1.000 UI/mL')** frente a **Hepari` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v4.json` | 162 | 5.000 | ` **Heparina sódica '5 %' ('5.000 UI/mL')** antes de cargar v` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v4.json` | 173 | 3.000 | `5_and_crcl_ge_30": "30 mg (3.000 UI) bolo IV + a los 15 min ` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v4.json` | 189 | 3.000 | ` B): '< 60 kg' **15 mg** ('3.000 UI'); '60–69 kg' **17,5 mg*` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v4.json` | 189 | 3.500 | `; '60–69 kg' **17,5 mg** ('3.500 UI'); '70–79 kg' **20 mg** ` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v4.json` | 189 | 4.000 | `'); '70–79 kg' **20 mg** ('4.000 UI'); '80–89 kg' **22,5 mg*` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v4.json` | 189 | 4.500 | `; '80–89 kg' **22,5 mg** ('4.500 UI'); '>= 90 kg' **25 mg** ` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v4.json` | 189 | 5.000 | `'); '>= 90 kg' **25 mg** ('5.000 UI').",` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v4.json` | 518 | 25.000 | `        "Heparina Sódica '25.000 U.I./5 mL (5.000 U.I./mL, 5` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v4.json` | 518 | 5.000 | ` Sódica '25.000 U.I./5 mL (5.000 U.I./mL, 5 %)' solução inje` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v4.json` | 518 | 1.000 | `r estrictamente de viales '1.000 U.I./mL (1 %)' — peligro '5` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v4.json` | 531 | 1,000 | ` Heparin Sodium Injection '1,000 / 5,000 / 10,000 USP units/` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v4.json` | 531 | 5,000 | ` Sodium Injection '1,000 / 5,000 / 10,000 USP units/mL'",` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v4.json` | 531 | 10,000 | `Injection '1,000 / 5,000 / 10,000 USP units/mL'",` | MILLAR SEGURO | histórico: versión superada |
| `profile-candidates-v5/stemi_adult_v5.json` | 91 | 10.000 | `      "product": "Clexane 10.000 UI (100 mg)/1 mL ES (rev. F` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/stemi_adult_v5.json` | 161 | 4.000 | `: bolo IV '60 UI/kg' (máx '4.000 UI') + perfusión '12 UI/kg/` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/stemi_adult_v5.json` | 161 | 1.000 | `rfusión '12 UI/kg/h' (máx '1.000 UI/h') guiada por TTPa 50–7` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/stemi_adult_v5.json` | 162 | 1.000 | ` **Heparina sódica '1 %' ('1.000 UI/mL')** frente a **Hepari` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/stemi_adult_v5.json` | 162 | 5.000 | ` **Heparina sódica '5 %' ('5.000 UI/mL')** antes de cargar v` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/stemi_adult_v5.json` | 173 | 3.000 | `5_and_crcl_ge_30": "30 mg (3.000 UI) bolo IV + a los 15 min ` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/stemi_adult_v5.json` | 189 | 3.000 | ` B): '< 60 kg' **15 mg** ('3.000 UI'); '60–69 kg' **17,5 mg*` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/stemi_adult_v5.json` | 189 | 3.500 | `; '60–69 kg' **17,5 mg** ('3.500 UI'); '70–79 kg' **20 mg** ` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/stemi_adult_v5.json` | 189 | 4.000 | `'); '70–79 kg' **20 mg** ('4.000 UI'); '80–89 kg' **22,5 mg*` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/stemi_adult_v5.json` | 189 | 4.500 | `; '80–89 kg' **22,5 mg** ('4.500 UI'); '>= 90 kg' **25 mg** ` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/stemi_adult_v5.json` | 189 | 5.000 | `'); '>= 90 kg' **25 mg** ('5.000 UI').",` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/stemi_adult_v5.json` | 518 | 25.000 | `        "Heparina Sódica '25.000 U.I./5 mL (5.000 U.I./mL, 5` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/stemi_adult_v5.json` | 518 | 5.000 | ` Sódica '25.000 U.I./5 mL (5.000 U.I./mL, 5 %)' solução inje` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/stemi_adult_v5.json` | 518 | 1.000 | `r estrictamente de viales '1.000 U.I./mL (1 %)' — peligro '5` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/stemi_adult_v5.json` | 531 | 1,000 | ` Heparin Sodium Injection '1,000 / 5,000 / 10,000 USP units/` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/stemi_adult_v5.json` | 531 | 5,000 | ` Sodium Injection '1,000 / 5,000 / 10,000 USP units/mL'",` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/stemi_adult_v5.json` | 531 | 10,000 | `Injection '1,000 / 5,000 / 10,000 USP units/mL'",` | MILLAR SEGURO | reescrito en `` |
| `profile-candidates-v5/syncope_ed_adult_v3.json` | 107 | 0,470 | `rolongado ('> 470 ms' / '> 0,470 s'), bradicardia '< 40–50 l` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/syncope_ed_adult_v3.json` | 119 | 0,470 | `ution": "Síncope con QTc > 0,470 s, FC < 50 lpm o FA -> bloq` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/syncope_ed_adult_v3.json` | 207 | 0.505 | `        "qtc_s": 0.505,` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/syncope_ed_adult_v3.json` | 269 | 0,460 | `tc-fridericia' (resultado '0,460 s', no '460 s')."` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/syncope_ed_adult_v4.json` | 107 | 0,470 | `rolongado ('> 470 ms' / '> 0,470 s'), bradicardia '< 40–50 l` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/syncope_ed_adult_v4.json` | 119 | 0,470 | `OLD-01' (Opción A): 'QTc > 0,470 s', 'FC < 40 lpm' (pausas '` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/syncope_ed_adult_v4.json` | 207 | 0.505 | `        "qtc_s": 0.505,` | DECIMAL LEGÍTIMO | no se toca |
| `profile-candidates-v5/syncope_ed_adult_v4.json` | 269 | 0,460 | `tc-fridericia' (resultado '0,460 s', no '460 s')."` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/treatment-plans/adultPlanSources.json` | 248 | 1.000 | ` estrictamente vial **1 % '1.000 UI/mL'** vs **5 % '5.000 UI` | MILLAR SEGURO | reescrito |
| `app/src/treatment-plans/adultPlanSources.json` | 248 | 5.000 | ` '1.000 UI/mL'** vs **5 % '5.000 UI/mL'** — peligro 5×)."` | MILLAR SEGURO | reescrito |
| `app/src/treatment-plans/adultPlanSources.json` | 292 | 1.000 | `de heparina sódica '1 %' ('1.000 UI/mL') vs '5 %' ('5.000 UI` | MILLAR SEGURO | reescrito |
| `app/src/treatment-plans/adultPlanSources.json` | 292 | 5.000 | `('1.000 UI/mL') vs '5 %' ('5.000 UI/mL')."` | MILLAR SEGURO | reescrito |
| `app/src/treatment-plans/adultPlanSources.json` | 858 | 3.000 | `dad, por peso real, máximo 3.000 mg; B-II) y texto de admini` | MILLAR SEGURO | reescrito |
| `app/src/treatment-plans/adultPlanSources.json` | 858 | 1.000 | `o 10–15 mg/min, >= 1 h por 1.000 mg; <= 10 mg/min, menos rea` | MILLAR SEGURO | reescrito |
| `app/src/treatment-plans/adultPlanSources.json` | 1074 | 100.000 | `nsayo normal, plaquetas < 100.000/µL)",` | MILLAR SEGURO | reescrito |
| `app/src/treatment-plans/adultPlanSources.json` | 1092 | 5.000 | `amente el vial **'25 mg' ('5.000 U', reconstituido en '5 mL'` | MILLAR SEGURO | reescrito |
| `app/src/treatment-plans/adultPlanSources.json` | 1161 | 5.000 | `product": "Metalyse 25 mg (5.000 U) polvo para solución inye` | MILLAR SEGURO | reescrito |
| `app/src/data/drugs.json` | 153 | 0.005 | ` "titration": { "stepMin": 0.005, "stepMax": 0.005, "text": ` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 153 | 0.005 | `tepMin": 0.005, "stepMax": 0.005, "text": "Titrates by 0.005` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 153 | 0.005 | `.005, "text": "Titrates by 0.005 units/min every 10-15 minut` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 156 | 0.005 | `out catecholamines: reduce 0.005 units/min every hour as tol` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 189 | 0.005 | ` "weightKg": null, "dose": 0.005, "doseUnit": "units/min", "` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 189 | 0.005 | `edMlH": 0.3, "text": "each 0.005 units/min step = 0.3 mL/h" ` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 277 | 1,600 | ` "Premixed 400 mg/250 mL = 1,600 micrograms/mL (labelled pre` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 286 | 21,000 | `.1, "text": "5 x 70 x 60 = 21,000 micrograms/h; 21,000 / 1,6` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 286 | 21,000 | ` 60 = 21,000 micrograms/h; 21,000 / 1,600 = 13.1 mL/h" }` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 286 | 1,600 | `000 micrograms/h; 21,000 / 1,600 = 13.1 mL/h" }` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 318 | 2,500 | `a final volume of 100 mL = 2,500 micrograms/mL."` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 328 | 1,250 | `note": "Or 250 mg/200 mL = 1,250 micrograms/mL."` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 336 | 10,500 | `, "text": "2.5 x 70 x 60 = 10,500 micrograms/h; 10,500 / 2,5` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 336 | 10,500 | ` 60 = 10,500 micrograms/h; 10,500 / 2,500 = 4.2 mL/h" },` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 336 | 2,500 | `500 micrograms/h; 10,500 / 2,500 = 4.2 mL/h" },` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 337 | 1,250 | ` 8.4, "text": "8.4 mL/h at 1,250 micrograms/mL" }` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 352 | 0.375 | `        "range": { "min": 0.375, "max": 0.75, "text": "Label` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 352 | 0.375 | `text": "Label: maintenance 0.375-0.75 micrograms/kg/min." },` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 373 | 0.125 | ` consensus (Table 2) gives 0.125-0.5 micrograms/kg/min; the ` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 373 | 0.375 | `he label and ESC 2026 give 0.375-0.75 micrograms/kg/min. Bot` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 378 | 0.375 | ` { "weightKg": 70, "dose": 0.375, "doseUnit": "mcg/kg/min", ` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 378 | 0.375 | `xpectedMlH": 7.9, "text": "0.375 x 70 x 60 = 1,575 microgram` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 378 | 1,575 | `"text": "0.375 x 70 x 60 = 1,575 micrograms/h; 1,575 / 200 =` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 378 | 1,575 | `x 60 = 1,575 micrograms/h; 1,575 / 200 = 7.9 mL/h" }` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 381 | 3,500 | `"text": "loading 50 x 70 = 3,500 micrograms = 17.5 mL over 1` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 486 | 1,200 | ` "20 micrograms/min x 60 = 1,200 micrograms/h; 1,200 / 20 = ` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 486 | 1,200 | `x 60 = 1,200 micrograms/h; 1,200 / 20 = 60 mL/h" }` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 518 | 10,000 | ` mL sodium chloride 0.9% = 10,000 ng/mL."` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 528 | 5,000 | `note": "Or 2.5 mg/500 mL = 5,000 ng/mL."` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 537 | 84,000 | `4, "text": "20 x 70 x 60 = 84,000 ng/h; 84,000 / 10,000 = 8.` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 537 | 84,000 | `0 x 70 x 60 = 84,000 ng/h; 84,000 / 10,000 = 8.4 mL/h" }` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 537 | 10,000 | `60 = 84,000 ng/h; 84,000 / 10,000 = 8.4 mL/h" }` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 571 | 1,000 | `          "note": "1,000 micrograms (20 mL of 50 micrograms/` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 595 | 0.006 | `        "range": { "min": 0.006, "max": 0.74, "text": "SmPC ` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 595 | 0.006 | ` 0.74, "text": "SmPC range 0.006-0.74 micrograms/kg/min; if ` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 597 | 0.025 | ` "titration": { "stepMin": 0.025, "stepMax": 0.025, "text": ` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 597 | 0.025 | `tepMin": 0.025, "stepMax": 0.025, "text": "Adjust by 0.025 m` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 597 | 0.025 | ` 0.025, "text": "Adjust by 0.025 micrograms/kg/min at interv` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 622 | 0.025 | ` { "weightKg": 70, "dose": 0.025, "doseUnit": "mcg/kg/min", ` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 622 | 0.025 | `edMlH": 2.1, "text": "each 0.025 step = 2.1 mL/h" }` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/data/drugs.json` | 737 | 1,000 | `: "Undiluted 10 mg/mL (1%; 1,000 mg in a 100 mL vial)."` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 759 | 21,000 | `.1, "text": "5 x 70 x 60 = 21,000 micrograms/h = 21 mg/h; 21` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/data/drugs.json` | 901 | 4,200 | `.2, "text": "1 x 70 x 60 = 4,200 micrograms/h = 4.2 mg/h = 4` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 18 | 0.005 | `  "Titrates by 0.005 units/min every 10-15 minutes (US Vasos` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 19 | 0,005 | `    "Ajustar en pasos de 0,005 unidades/min cada 10–15 minut` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 20 | 0,005 | `"Ajustar em incrementos de 0,005 unidades/min a cada 10–15 m` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 42 | 1,600 | ` "Premixed 400 mg/250 mL = 1,600 micrograms/mL (labelled pre` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 50 | 2,500 | `a final volume of 100 mL = 2,500 micrograms/mL.": [` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 54 | 1,250 | `  "Or 250 mg/200 mL = 1,250 micrograms/mL.": [` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 106 | 10,000 | ` mL sodium chloride 0.9% = 10,000 ng/mL.": [` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 110 | 5,000 | `  "Or 2.5 mg/500 mL = 5,000 ng/mL.": [` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 118 | 1,000 | `  "1,000 micrograms (20 mL of 50 micrograms/mL) to a final v` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 122 | 0.025 | `  "Adjust by 0.025 micrograms/kg/min at intervals of at leas` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 123 | 0,025 | `    "Ajustar en pasos de 0,025 microgramos/kg/min con interv` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 124 | 0,025 | `"Ajustar em incrementos de 0,025 microgramas/kg/min com inte` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 146 | 1,000 | `  "Undiluted 10 mg/mL (1%; 1,000 mg in a 100 mL vial).": [` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 302 | 0.005 | `out catecholamines: reduce 0.005 units/min every hour as tol` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 303 | 0,005 | `s, la ficha indica reducir 0,005 UI/min cada hora según tole` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 304 | 0,005 | `as, a ficha indica reduzir 0,005 UI/min por hora conforme to` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 370 | 0.375 | `  "Label: maintenance 0.375-0.75 micrograms/kg/min.": [` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 371 | 0,375 | `Mantenimiento según ficha, 0,375–0,75 µg/kg/min.",` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 372 | 0,375 | `anutenção segundo a ficha, 0,375–0,75 µg/kg/min."` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 470 | 0.006 | `  "SmPC range 0.006-0.74 micrograms/kg/min; if analgesia is ` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 471 | 0,006 | `    "Rango de ficha de 0,006–0,74 µg/kg/min. Si la analgesia` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 472 | 0,006 | `    "Intervalo do RCM de 0,006–0,74 µg/kg/min. Se a analgesi` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 634 | 0.005 | `  "each 0.005 units/min step = 0.3 mL/h": [` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 635 | 0,005 | `    "cada incremento de 0,005 UI/min = 0,3 mL/h",` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 636 | 0,005 | `    "cada incremento de 0,005 UI/min = 0,3 mL/h"` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 650 | 21,000 | `  "5 x 70 x 60 = 21,000 micrograms/h; 21,000 / 1,600 = 13.1 ` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 650 | 21,000 | ` 60 = 21,000 micrograms/h; 21,000 / 1,600 = 13.1 mL/h": [` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 650 | 1,600 | `000 micrograms/h; 21,000 / 1,600 = 13.1 mL/h": [` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 654 | 10,500 | `  "2.5 x 70 x 60 = 10,500 micrograms/h; 10,500 / 2,500 = 4.2` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 654 | 10,500 | ` 60 = 10,500 micrograms/h; 10,500 / 2,500 = 4.2 mL/h": [` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 654 | 2,500 | `500 micrograms/h; 10,500 / 2,500 = 4.2 mL/h": [` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 658 | 1,250 | `  "8.4 mL/h at 1,250 micrograms/mL": [` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 662 | 0.375 | `  "0.375 x 70 x 60 = 1,575 micrograms/h; 1,575 / 200 = 7.9 m` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 662 | 1,575 | `  "0.375 x 70 x 60 = 1,575 micrograms/h; 1,575 / 200 = 7.9 m` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 662 | 1,575 | `x 60 = 1,575 micrograms/h; 1,575 / 200 = 7.9 mL/h": [` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 663 | 0,375 | `    "0,375 × 70 × 60 = 1 575 µg/h; 1 575 / 200 = 7,9 mL/h",` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 664 | 0,375 | `    "0,375 × 70 × 60 = 1 575 µg/h; 1 575 / 200 = 7,9 mL/h"` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 666 | 3,500 | `  "loading 50 x 70 = 3,500 micrograms = 17.5 mL over 10 minu` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 678 | 1,200 | ` "20 micrograms/min x 60 = 1,200 micrograms/h; 1,200 / 20 = ` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 678 | 1,200 | `x 60 = 1,200 micrograms/h; 1,200 / 20 = 60 mL/h": [` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 682 | 84,000 | `  "20 x 70 x 60 = 84,000 ng/h; 84,000 / 10,000 = 8.4 mL/h": ` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 682 | 84,000 | `0 x 70 x 60 = 84,000 ng/h; 84,000 / 10,000 = 8.4 mL/h": [` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 682 | 10,000 | `60 = 84,000 ng/h; 84,000 / 10,000 = 8.4 mL/h": [` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 698 | 0.025 | `  "each 0.025 step = 2.1 mL/h": [` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 699 | 0,025 | `    "cada incremento de 0,025 = 2,1 mL/h",` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 700 | 0,025 | `    "cada incremento de 0,025 = 2,1 mL/h"` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 710 | 21,000 | `  "5 x 70 x 60 = 21,000 micrograms/h = 21 mg/h; 21 / 10 = 2.` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 750 | 4,200 | `  "1 x 70 x 60 = 4,200 micrograms/h = 4.2 mg/h = 4.2 mL/h": ` | MILLAR SEGURO | pendiente: otra rama, sobre PR #326 |
| `app/src/i18n/infusionReferences.json` | 798 | 0.125 | ` consensus (Table 2) gives 0.125-0.5 micrograms/kg/min; the ` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 798 | 0.375 | `he label and ESC 2026 give 0.375-0.75 micrograms/kg/min. Bot` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 799 | 0,125 | `rtos ACC 2025 (tabla 2) da 0,125–0,5 microgramos/kg/min; la ` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 799 | 0,375 | `n; la ficha y ESC 2026 dan 0,375–0,75 microgramos/kg/min. Se` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 800 | 0,125 | `ACC 2025 (tabela 2) indica 0,125–0,5 microgramas/kg/min; o R` | DECIMAL LEGÍTIMO | no se toca |
| `app/src/i18n/infusionReferences.json` | 800 | 0,375 | `o RCM e a ESC 2026 indicam 0,375–0,75 microgramas/kg/min. Ap` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 41 | 0.075 | `' i.v. over '5 min', then '0.075 mcg/kg/min' up to '18 h'; c` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 108 | 0.075 | `QRS tachycardia, verapamil 0.075–0.15 mg/kg IV (average 5–10` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 110 | 0.075 | `usion 5–10 mg/h; verapamil 0.075–0.15 mg/kg IV over 2 min, a` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 110 | 0.005 | `n if no response, infusion 0.005 mg/kg per min. Both rows sa` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 191 | 10,000 | `Give adrenaline 1 mg IV (1:10,000) once core temperature rea` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 272 | 1,000 | `f lipid load (no more than 1,000 mL or an average 21 mg/h). ` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 273 | 1,000 | `fferent type of limit; the 1,000 mL per 24 hours figure has ` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 274 | 1,000 | ` Spain label: no more than 1,000 mL per 24 hours because of ` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 274 | 1,000 | ` that volume is reached in 1,000 / 64 = 15.6 h.` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 292 | 0.625 | `al hypertensive emergency: 0.625-1.25 mg IV bolus; history o` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 321 | 103,104 | `wering. [ESH 2023 §16.2, p103,104; ungraded narrative.]` | PÁGINAS | no se toca |
| `clinical/modules/cardiovascular.md` | 440 | 117,118 | `roke recommendation box, p117,118; II, B as printed; figure/` | PÁGINAS | no se toca |
| `clinical/modules/cardiovascular.md` | 441 | 117,118 | `roke recommendation box, p117,118; II, B as printed.]` | PÁGINAS | no se toca |
| `clinical/modules/cardiovascular.md` | 567 | 0.005 | ` units/min and titrates by 0.005 units/min every 10--15 minu` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 567 | 0.005 | `units/min = 0.6 mL/h; each 0.005 units/min step = 0.3 mL/h; ` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 567 | 0.005 | `out catecholamines: reduce 0.005 units/min every hour as tol` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 579 | 1,600 | `premixed **400 mg/250 mL = 1,600 micrograms/mL** (labelled p` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 579 | 21,000 | `rams/kg/min: 5 x 70 x 60 = 21,000 micrograms/h; 21,000 / 1,6` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 579 | 21,000 | ` 60 = 21,000 micrograms/h; 21,000 / 1,600 = 13.1 mL/h. Stop ` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 579 | 1,600 | `000 micrograms/h; 21,000 / 1,600 = 13.1 mL/h. Stop for tachy` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 581 | 2,500 | `a final volume of 100 mL = 2,500 micrograms/mL** (or 250 mg/` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 581 | 1,250 | `s/mL** (or 250 mg/200 mL = 1,250 micrograms/mL). 70 kg at 2.` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 581 | 10,500 | `ms/kg/min: 2.5 x 70 x 60 = 10,500 micrograms/h; 10,500 / 2,5` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 581 | 10,500 | ` 60 = 10,500 micrograms/h; 10,500 / 2,500 = 4.2 mL/h (8.4 mL` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 581 | 2,500 | `500 micrograms/h; 10,500 / 2,500 = 4.2 mL/h (8.4 mL/h at 1,2` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 581 | 1,250 | `00 = 4.2 mL/h (8.4 mL/h at 1,250 micrograms/mL). Reduce or s` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 583 | 0.375 | ` minutes, then maintenance 0.375--0.75 micrograms/kg/min (Co` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 583 | 0.375 | `ntary Table S15, print the 0.375--0.75 micrograms/kg/min inf` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 583 | 0.125 | `025.02.018, Table 2) lists 0.125--0.5 micrograms/kg/min for ` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 583 | 0.375 | `9% or glucose 5%. 70 kg at 0.375 micrograms/kg/min: 0.375 x ` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 583 | 0.375 | `t 0.375 micrograms/kg/min: 0.375 x 70 x 60 = 1,575 microgram` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 583 | 1,575 | `/kg/min: 0.375 x 70 x 60 = 1,575 micrograms/h; 1,575 / 200 =` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 583 | 1,575 | `x 60 = 1,575 micrograms/h; 1,575 / 200 = 7.9 mL/h; loading 5` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 583 | 3,500 | `.9 mL/h; loading 50 x 70 = 3,500 micrograms over 10 minutes ` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 583 | 3,500 | `ure of 17.5 mL would equal 3,500 micrograms only at 200 micr` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 584 | 0.375 | `the HF pharmacology table: 0.375-0.75 μg/kg/min is printed i` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 587 | 1,200 | `. 20 micrograms/min x 60 = 1,200 micrograms/h; 1,200 / 20 = ` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 587 | 1,200 | `x 60 = 1,200 micrograms/h; 1,200 / 20 = 60 mL/h. This dilute` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 590 | 10,000 | ` mL sodium chloride 0.9% = 10,000 ng/mL** (or 2.5 mg/500 mL ` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 590 | 5,000 | `g/mL** (or 2.5 mg/500 mL = 5,000 ng/mL). 70 kg at 20 ng/kg/m` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 590 | 84,000 | ` ng/kg/min: 20 x 70 x 60 = 84,000 ng/h; 84,000 / 10,000 = 8.` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 590 | 84,000 | `0 x 70 x 60 = 84,000 ng/h; 84,000 / 10,000 = 8.4 mL/h.` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 590 | 10,000 | `60 = 84,000 ng/h; 84,000 / 10,000 = 8.4 mL/h.` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/cardiovascular.md` | 634 | 0.125 | `** Milrinone, CS IV range: 0.125-0.5 mcg/kg/min; inodilator;` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 649 | 0.375 | `lrinone, decompensated HF: 0.375-0.75 μg/kg/min; bolus cell ` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 657 | 0.125 | `** Milrinone, IV HF table: 0.125-0.75 under the printed head` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/cardiovascular.md` | 672 | 20,000 | `ms/kg/min) x weight x 60 / 20,000. At 80 kg: 50 micrograms/k` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/disposition-crosscutting.md` | 122 | 0.155 | `oritize active cooling at ≥0.155 °C/min with the goal of rea` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/infection-respiratory.md` | 29 | 0.083 | ` x 0.5--1 mL/kg/h / 60 = **0.083--0.167 micrograms/kg/min**.` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/infection-respiratory.md` | 29 | 0.167 | `-1 mL/kg/h / 60 = **0.083--0.167 micrograms/kg/min**. Contin` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/neurologic.md` | 56 | 100,000 | `ocytopenia**: 'platelets <100,000/mm³', 'INR >1.7', 'aPTT >4` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/neurologic.md` | 150 | 4,500 | `racetam **60 mg/kg IV, max 4,500 mg**;` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/neurologic.md` | 151 | 1,500 | `toin **20 mg PE/kg IV, max 1,500 mg PE**;` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/neurologic.md` | 153 | 3,000 | `lproate **40 mg/kg IV, max 3,000 mg**.` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/neurologic.md` | 203 | 1,600 | ` table 7, Topiramate: '300–1,600 mg/day orally (divided 2–4 ` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/procedures-pharmacology.md` | 103 | 1,000 | `rting dose. Preparation: **1,000 micrograms (20 mL of 50 mic` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/procedures-pharmacology.md` | 104 | 0.025 | `crograms/kg/min, adjust by 0.025 micrograms/kg/min at interv` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/procedures-pharmacology.md` | 104 | 0.006 | `add a sedative; SmPC range 0.006--0.74 micrograms/kg/min; bo` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/procedures-pharmacology.md` | 104 | 0.025 | ` 420 / 50 = 8.4 mL/h; each 0.025 step = 2.1 mL/h.` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/procedures-pharmacology.md` | 106 | 1,000 | ` **undiluted 10 mg/mL (1%; 1,000 mg in a 100 mL vial)**; 20 ` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/procedures-pharmacology.md` | 106 | 21,000 | `rams/kg/min: 5 x 70 x 60 = 21,000 micrograms/h = 21 mg/h; 21` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/procedures-pharmacology.md` | 109 | 4,200 | `gram/kg/min: 1 x 70 x 60 = 4,200 micrograms/h = 4.2 mg/h = 4` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/procedures-pharmacology.md` | 303 | 2,000 | `aceptado (frecuentemente **2,000 IU**). La evidencia no esta` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/renal-metabolic.md` | 28 | 3.001 | ` mL + 55 mL. Each yields **3.001% w/v (approximately 3%)**. ` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/renal-metabolic.md` | 105 | 4.565 | `Eq per 10 mL: 9.13 / 2 = **4.565 mmol**, not 6.8. The retrie` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/renal-metabolic.md` | 793 | 10,000 | `a rapid increase exceeding 10,000 IU/L; non-exertional, a ra` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/renal-metabolic.md` | 793 | 10,000 | ` 5000 IU/L (Fig. 2 prints >10,000U/L and >5000U/L). Fig. 2 r` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/renal-metabolic.md` | 794 | 10,000 | ` <50 times the ULN (e.g., <10,000 IU/L for white females) ca` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/renal-metabolic.md` | 798 | 15,000 | `ve treatment with CK below 15,000 IU/L and no comorbidities ` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/renal-metabolic.md` | 799 | 20,000 | `tarting treatment: CK over 20,000 IU/L, myoglobinuria, or an` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/renal-metabolic.md` | 803 | 10,000 | ` CK>50 × ULN (Box 1 adds “>10,000 ULN”, Fig. 2 “>10,000 U/L”` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/renal-metabolic.md` | 803 | 10,000 | `ds “>10,000 ULN”, Fig. 2 “>10,000 U/L”; as printed; internal` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/renal-metabolic.md` | 803 | 10,000 | `repancy; not executable; “>10,000 ULN” as printed; anomalous` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/special-populations.md` | 86 | 1,600 | `25 kg full maintenance = **1,600 mL/day = 66.7 mL/h**; 2/3 m` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/special-populations.md` | 86 | 1,400 | `g estimated 7% deficit = **1,400 mL total deficit**; generic` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/special-populations.md` | 86 | 1,000 | `ement would give the first 1,000 mL (5%) across the first 24` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/special-populations.md` | 148 | 1,600 | `Holliday-Segar maintenance 1,600 mL/day = 66.7 mL/h. A 20 kg` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/special-populations.md` | 321 | 0.025 | `mg daily; licensed IM dose 0.025–0.03 mg/kg every 6 hours, p` | DECIMAL LEGÍTIMO | no se toca |
| `clinical/modules/trauma-surgical.md` | 13 | 4,800 | `fter injury: 2 x 80 x 30 = 4,800 mL/24 h; 2,400/8 = 300 mL/h` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/trauma-surgical.md` | 13 | 2,400 | `x 80 x 30 = 4,800 mL/24 h; 2,400/8 = 300 mL/h initially and ` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/trauma-surgical.md` | 13 | 2,400 | `8 = 300 mL/h initially and 2,400/16 = 150 mL/h subsequently,` | MILLAR SEGURO | pendiente: canon (exige relectura) |
| `clinical/modules/trauma-surgical.md` | 61 | 1,310 | `fication 2026-12-19):** in 1,310 adults (>=18 years) with su` | MILLAR SEGURO | pendiente: canon (exige relectura) |

## Integración del tronco `64b00624` · 24/12/2026

Cifras de las dos versiones clínicas que trajo el tronco; no entran en los recuentos de arriba, que son de la base `5902f40`.

| Archivo | Línea | Cifra | Contexto (60 caracteres) | Clase | Estado |
|---|---:|---|---|---|---|
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v7_claude.json` | 99 | 3.000 | `dad, por peso real, máximo 3.000 mg; B-II) y texto de admini` | MILLAR SEGURO | reescrito en `v8` |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v7_claude.json` | 99 | 1.000 | `o 10–15 mg/min, >= 1 h por 1.000 mg; <= 10 mg/min, menos rea` | MILLAR SEGURO | reescrito en `v8` |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v7_claude.json` | 390 | 1.000 | `o 10–15 mg/min (>= 1 h por 1.000 mg); <= 10 mg/min se asocia` | MILLAR SEGURO | reescrito en `v8` |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v7_claude.json` | 390 | 3.000 | `icos por peso real, máximo 3.000 mg (B-II); en obesidad, 20–` | MILLAR SEGURO | reescrito en `v8` |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v7_claude.json` | 390 | 3.000 | `sidad, 20–25 mg/kg, máximo 3.000 mg (B-II) (doi:10.1093/ajhp` | MILLAR SEGURO | reescrito en `v8` |
| `profile-candidates-p1-batch2/sepsis_septic_shock_adult_v7_claude.json` | 397 | 3.000 | `icos por peso real, máximo 3.000 mg (B-II), en infección gra` | MILLAR SEGURO | reescrito en `v8` |
| `profile-candidates-p1-batch5/acute_pancreatitis_and_cholangitis_adult_v10_claude.json` | 111 | 3.000 | `dad, por peso real, máximo 3.000 mg; B-II) y texto de admini` | MILLAR SEGURO | reescrito en `v11` |
| `profile-candidates-p1-batch5/acute_pancreatitis_and_cholangitis_adult_v10_claude.json` | 111 | 1.000 | `o 10–15 mg/min, >= 1 h por 1.000 mg; <= 10 mg/min, menos rea` | MILLAR SEGURO | reescrito en `v11` |
| `profile-candidates-p1-batch5/acute_pancreatitis_and_cholangitis_adult_v10_claude.json` | 908 | 3.000 | `icos por peso real, máximo 3.000 mg (B-II), en infección gra` | MILLAR SEGURO | reescrito en `v11` |

## Integración del tronco `17d3cbf3` · 24/12/2026

| Archivo | Línea | Cifra | Contexto (60 caracteres) | Clase | Estado |
|---|---:|---|---|---|---|
| `profile-candidates-p1-batch8/sjs_ten_and_necrotizing_soft_tissue_infection_fournier_adult_v5_claude.json` | 98 | 3.000 | `dad, por peso real, máximo 3.000 mg; B-II) y texto de admini` | MILLAR SEGURO | reescrito en `v6` |
| `profile-candidates-p1-batch8/sjs_ten_and_necrotizing_soft_tissue_infection_fournier_adult_v5_claude.json` | 98 | 1.000 | `o 10–15 mg/min, >= 1 h por 1.000 mg; <= 10 mg/min, menos rea` | MILLAR SEGURO | reescrito en `v6` |

## Integración del tronco `8aaf3759` · 24/12/2026

| Archivo | Línea | Cifra | Contexto (60 caracteres) | Clase | Estado |
|---|---:|---|---|---|---|
| `profile-candidates-p1-batch1/dka_hhs_adult_v4_claude.json` | 114 | 1.000 | `oide equilibrado) a **'500–1.000 mL/h'** durante las primera` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch1/dka_hhs_adult_v4_claude.json` | 144 | 1.000 | `ristaloide isotónico ('500–1.000 mL/h' inicial ajustado a he` | MILLAR SEGURO | reescrito en `v5` |
| `profile-candidates-p1-batch4/major_trauma_hemorrhagic_shock_adult_v2_claude.json` | 95 | 50.000 | `–2,0 g/L'**, plaquetas '>= 50.000/µL' o **'>= 100.000/µL' si` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch4/major_trauma_hemorrhagic_shock_adult_v2_claude.json` | 95 | 100.000 | `as '>= 50.000/µL' o **'>= 100.000/µL' si TCE**). Restringir ` | MILLAR SEGURO | reescrito en `v3` |
| `profile-candidates-p1-batch4/major_trauma_hemorrhagic_shock_adult_v2_claude.json` | 175 | 100.000 | `10 mmHg') + plaquetas '>= 100.000/µL'."` | MILLAR SEGURO | reescrito en `v3` |
