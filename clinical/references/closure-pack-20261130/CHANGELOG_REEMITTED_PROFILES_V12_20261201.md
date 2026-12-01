# Changelog de Perfiles Reemitidos — EMERGENCY · PR157 · Reemisión V12

- **Fecha UTC real:** `2026-12-01T00:55:00Z` · **Encargo consumido:** `CLAUDE_DECISIONES_PROPIETARIO_20261201_Y_ENCARGO_DE_REEMISION_A_GEMINI_v1.md` (`HEAD b517320`)
- **Estado clínico:** `CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed: false`
- **Alcance exacto:** **`12` perfiles reemitidos con nueva versión** (`5` de decisiones del propietario + ajuste estructural CAP + `7` de ediciones de guías de V11) + **`individualized_discharge_matrix_11_profiles_v3.json`** (`3` punteros P0 sincronizados: `tx-cap-adult v6`, `tx-acute-asthma-exacerbation-adult v4`, `tx-copd-exacerbation-adult v4`). `39` perfiles restantes intactos.
- **Invariantes verificados:** `0` defectos `INTL-01`/`INTL-02`, `0` menciones fijas al `112`, `0` estratos duplicados, `0` perfiles nuevos creados, `0` decisiones aprobadas reabiertas, `last_checked_modified: false`, `cross_country_smpc_extrapolation_allowed: false`.

---

### `tx-pediatric-critical-status-epilepticus-dka-and-intussusception` (`v2` → `v3`)
- **Archivo nuevo:** `clinical/references/profile-candidates-p1-batch10/profile_admission_ready_tx_pediatric_critical_status_epilepticus_dka_and_intussusception_v3.json` (`26934` B, SHA-256 `d87d9722ee2a2bd8fb4e9356a60e78db72887f3457947576babcaf4fb757ff51`)
- **Base anterior verificada:** `clinical/references/profile-candidates-p1-batch10/profile_admission_ready_tx_pediatric_critical_status_epilepticus_dka_and_intussusception_v2.json` (SHA-256 `f51425f38059cedbc82d2cd52a81bfe155b6eaebaba00357dd1abfbf4795ec83`)
- [DEC-PED-SE-PROTOCOL-01] Alineado íntegramente el estrato de estatus epiléptico pediátrico con HSE 2025 (levetiracetam 40 mg/kg máx 3 g en 5 min a 50 mg/mL; fenitoína 20 mg/kg máx 2 g; valproato 20 mg/kg máx 3 g; glucosa 10 % 3 mL/kg si < 2,6 mmol/L); ESETT 2020 relegado solo a comparador citado.
- [DEC-PED-DKA-PROTOCOL-01] Alineado íntegramente el estrato de CAD pediátrica con RCH 2025 (KCl 40 mmol/L [= 40 mEq/L] hasta 60 mmol/L [= 60 mEq/L], insulina diferida si K+ < 3,0 mmol/L [= 3,0 mEq/L], solapamiento SC rápida 30–60 min, manitol 20 % 0,5 g/kg en 20 min o NaCl 3 % 3 mL/kg en 15 min); ISPAD 2022 relegado solo a comparador citado.
- [INSTR-K-MEQ-EQUIVALENCE-01] Añadidas equivalencias explícitas mmol = mEq en todas las expresiones de potasio monovalente sin extender a calcio ni magnesio.
### `tx-status-epilepticus-adult-pediatric` (`v2` → `v3`)
- **Archivo nuevo:** `clinical/references/profile-candidates-p1-batch2/profile_admission_ready_tx_status_epilepticus_adult_pediatric_v3.json` (`26356` B, SHA-256 `766bcc84ae30d4fc48f03c98ee61487d24c5b21e43261a6c9d03fcc6decef286`)
- **Base anterior verificada:** `clinical/references/profile-candidates-p1-batch2/profile_admission_ready_tx_status_epilepticus_adult_pediatric_v2.json` (SHA-256 `04ecbbdc10acf498d4080f63c280abaad027235426aacb0d1264d5580dced2d4`)
- [Owner 2026-11-16 / PHENYTOIN_ADULT_CEILING_BELOW_OWNER_APPROVED_2G] Techo de carga de fenitoína sódica IV adulta alineado a 2 g (2.000 mg), diferenciado explícitamente de fosfenitoína (1.500 mg PE).
- [DEC-PED-SE-PROTOCOL-01] Añadido estrato pediátrico separado alineado con HSE 2025 (levetiracetam 40 mg/kg máx 3 g en 5 min a 50 mg/mL, fenitoína 20 mg/kg máx 2 g, valproato 20 mg/kg máx 3 g, glucosa 10 % 3 mL/kg si < 2,6 mmol/L) y caso límite SE-BND-PHENYTOIN-2G-01.
### `tx-thyroid-storm-and-myxedema-coma-adult` (`v2` → `v3`)
- **Archivo nuevo:** `clinical/references/profile-candidates-p1-batch5/profile_admission_ready_tx_thyroid_storm_and_myxedema_coma_adult_v3.json` (`23298` B, SHA-256 `9f0270094aff5813f57dd95a30ec39736356841efcfce1c4b65affe48eb1f36e`)
- **Base anterior verificada:** `clinical/references/profile-candidates-p1-batch5/profile_admission_ready_tx_thyroid_storm_and_myxedema_coma_adult_v2.json` (SHA-256 `d667e41e460ec45ea27deaf050791eb9870932f348ee7ad062783d05e444729c`)
- [DEC-V11-THYROID-STEROID-01] Adoptada pauta única del Consenso conjunto 2026 ETA/BTA/SfE/WEDS (`doi:10.1530/ETJ-26-0043`, `PMID 42554462`, `PMCID PMC13506520`, §Treatment → Corticosteroids): hidrocortisona IV `100 mg` carga + `50 mg` IV c/6 h, con nota transparente sobre `200 mg/24 h` continua del módulo canónico no confirmada textualmente en el fragmento leído de PMC13506520; ATA 2016 relegada exclusivamente a comparador citado.
- [PMC13506520] Incorporado criterio hepático literal (`> 3× LSN` bilirrubina/transaminasas favorece MMI/CBZ sobre PTU) y vigilancia de potasio sérico (`mmol/L = mEq/L`, `INSTR-K-MEQ-EQUIVALENCE-01`) por riesgo de parálisis periódica tirotóxica.
### `tx-dka-hhs-adult` (`v2` → `v3`)
- **Archivo nuevo:** `clinical/references/profile-candidates-p1-batch1/profile_admission_ready_tx_dka_hhs_adult_v3.json` (`26186` B, SHA-256 `45678a127ba9d864fb10ae969b4ab41c2e452225fc87438dc757782428d09fc5`)
- **Base anterior verificada:** `clinical/references/profile-candidates-p1-batch1/profile_admission_ready_tx_dka_hhs_adult_v2.json` (SHA-256 `143dcb9e4a201b462ad39809e304ce8e47ec2af369c2a3c86205b2350ecde143`)
- [DEC-ADULT-DKA-K-ESCALATION-01] Retirado el escalón numérico superior de reposición de potasio en UCI; mantenida 10 mmol/h (= 10 mEq/h) como única tasa numérica de inicio con escalada UCI a criterio médico sin cifra.
- [INSTR-K-MEQ-EQUIVALENCE-01] Expresadas equivalencias explícitas mmol = mEq en todas las cifras de potasio monovalente del perfil.
- [DELTA-397-380-01 / ADA 2026 §16] Actualizado solapamiento obligatorio de insulina basal SC a 2–4 horas antes de retirar perfusión IV.
### `tx-cap-adult` (`v5` → `v6`)
- **Archivo nuevo:** `clinical/references/profile-candidates-v5/profile_admission_ready_tx_cap_adult_v6.json` (`38830` B, SHA-256 `db7b67c0cfc57320427afe0d4e6647abac9d4a8b803ae8950d0f21f1a0191dc4`)
- **Base anterior verificada:** `clinical/references/profile-candidates-v5/profile_admission_ready_tx_cap_adult_v5.json` (SHA-256 `6be52372aee3ab439a0bd6a614d9b398e160c1025920068f62c9f0be6b3fd904`)
- [CAP_ORAL_INTAKE_CRITERION_UNVERIFIED] Bloque duration_and_clinical_stability_rule depurado a las 6 filas fisiológicas literales de ATS 2025 Tabla 6; evaluación práctica de tolerancia para paso a vía oral/alta reubicada en practical_oral_switch_and_discharge_safety_check.
### `tx-sepsis-septic-shock-adult` (`v2` → `v3`)
- **Archivo nuevo:** `clinical/references/profile-candidates-p1-batch2/profile_admission_ready_tx_sepsis_septic_shock_adult_v3.json` (`23247` B, SHA-256 `101c39eb4e3e8bf9f21a17e4fb06bb9dcc9195af1d690e83c106fa6a152d0a0b`)
- **Base anterior verificada:** `clinical/references/profile-candidates-p1-batch2/profile_admission_ready_tx_sepsis_septic_shock_adult_v2.json` (SHA-256 `5b8a809388d26cce6b1b9ee9261682af77a4ff33b9921c22998b07d9d33af7e2`)
- [DELTA-397-380-05 / SSC 2026] Incorporada cita primaria Surviving Sepsis Campaign 2026 (Prescott et al., Crit Care Med 2026): control de foco `<= 6 h`, PAM `60–65 mmHg` en `>= 65 años` (condicional, certeza baja) y corticoides IV Rec. 79 (condicional, certeza baja).
### `tx-upper-gi-bleeding-adult` (`v1` → `v2`)
- **Archivo nuevo:** `clinical/references/profile-candidates-p1-batch1/profile_admission_ready_tx_upper_gi_bleeding_adult_v2.json` (`25319` B, SHA-256 `888cea41d13779dd59dd15fff0381795790d99d339b38c398eac212a03db716e`)
- **Base anterior verificada:** `clinical/references/profile-candidates-p1-batch1/profile_admission_ready_tx_upper_gi_bleeding_adult_v1.json` (SHA-256 `e57eaf7001fe450fb5389bf273fb00c111e45fb78c5de0693b197a3671e2800e`)
- [DELTA-397-380-06 / ESGE 2026 + Baveno VIII 2026] Actualizadas citas y umbrales con ESGE Guideline Update 2026 (`Hb <= 8` objetivo `>= 10 g/dL` en ECV; Rec. 4 no rutina `<= 6–12 h` si estable) y Baveno VIII 2026 (vasoactivos `2–5 días` o hasta TIPS).
### `tx-anaphylaxis-adult-pediatric` (`v1` → `v2`)
- **Archivo nuevo:** `clinical/references/profile-candidates-p1-batch1/profile_admission_ready_tx_anaphylaxis_adult_pediatric_v2.json` (`22281` B, SHA-256 `c4321dd42df0cc3eb278bd29a693dec805a3cbdbf2cbf697c618a5676bfa41d7`)
- **Base anterior verificada:** `clinical/references/profile-candidates-p1-batch1/profile_admission_ready_tx_anaphylaxis_adult_pediatric_v1.json` (SHA-256 `41162c1aadfdef11ea720872f9936cbcfe7fbb7d09cd9a5bfce99e85e9bd97e8`)
- [DELTA-397-380-08 / Owner 2026-11-13 & 2026-11-16] Incorporadas las dos aceptaciones aprobadas del propietario (`< 6 m` IM `0,01 mL/kg` sin diluir; perfusión IV refractaria `1 mg/100 mL` a `0,5–1 mL/kg/h`) y criterio de observación `2 h` de NICE NG258 (2026).
### `tx-acute-asthma-exacerbation-adult` (`v3` → `v4`)
- **Archivo nuevo:** `clinical/references/profile-candidates-v5/profile_admission_ready_tx_acute_asthma_adult_v4.json` (`34723` B, SHA-256 `248434ed1cec9586e2024a98eab89d1cf9cb28e737b95f73fe4c9ca9558579e5`)
- **Base anterior verificada:** `clinical/references/profile-candidates-v5/profile_admission_ready_tx_acute_asthma_adult_v3.json` (SHA-256 `8f5f2b73a89e445c224eda8aa2594d4218d3b4fb9a3867bea2758fdc820b3d51`)
- [DELTA-397-380-09 / GINA 2026 Box 9-6] Separada explícitamente la pauta científica internacional GINA 2026 Box 9-6 (`ipratropio 0,25 mg` neb; `salbutamol 6–10` puls grave) de la monodosis comercial española `CIMA 61184` (`250/500 mcg`), sin atribuir `500 mcg` a GINA Box 9-6.
### `tx-copd-exacerbation-adult` (`v3` → `v4`)
- **Archivo nuevo:** `clinical/references/profile-candidates-v5/profile_admission_ready_tx_copd_exacerbation_adult_v4.json` (`25506` B, SHA-256 `ab274c4ca1224cb5df35eb73eeba624446c68bda85b26283fce021da9f0e6031`)
- **Base anterior verificada:** `clinical/references/profile-candidates-v5/profile_admission_ready_tx_copd_exacerbation_adult_v3.json` (SHA-256 `62fd7fcdf4c7ea451c91113bedc3e1c45dcbdca6769b545d9e5c10fb2de18fc3`)
- [DELTA-397-380-09 / GOLD 2026] Incorporada explícitamente la recomendación GOLD 2026 contra dosis altas rutinarias de SABA (`1–2` puls o `1` neb/h × `2–3` dosis, luego c/2–4 h) y duración antibiótica `5–7 d` (máx. `5 d` si buena respuesta).
### `tx-hypertensive-emergency-and-aortic-dissection-adult` (`v2` → `v3`)
- **Archivo nuevo:** `clinical/references/profile-candidates-p1-batch5/profile_admission_ready_tx_hypertensive_emergency_and_aortic_dissection_adult_v3.json` (`19751` B, SHA-256 `2a8e7ca63147941658c7d7eb38a0261264cb1a5dd9b432e474028d32a028068e`)
- **Base anterior verificada:** `clinical/references/profile-candidates-p1-batch5/profile_admission_ready_tx_hypertensive_emergency_and_aortic_dissection_adult_v2.json` (SHA-256 `9e87fd3866cc0f5a2ce663fbcc5a9ef266b3dc091fa3bc9591de0bbc16d78fbd`)
- [DELTA-397-380-10 / AHA-ACC 2025 vs ESC 2024] Incorporada cita primaria AHA/ACC 2025 (reducción de PAS `<= 25 %` en 1.ª h) separada explícitamente de ESC 2024 (PAM `<= 20–25 %`), con guarda anti-confusión PAS vs PAM sin elegir entre protocolos excluyentes.
### `tx-pediatric-bronchiolitis-and-febrile-infant-sepsis` (`v1` → `v2`)
- **Archivo nuevo:** `clinical/references/profile-candidates-p1-batch5/profile_admission_ready_tx_pediatric_bronchiolitis_and_febrile_infant_sepsis_v2.json` (`21881` B, SHA-256 `209072c9c7895bc3607d26efdc8e13e1be3559f7ddfd236d54155828c4951d14`)
- **Base anterior verificada:** `clinical/references/profile-candidates-p1-batch5/profile_admission_ready_tx_pediatric_bronchiolitis_and_febrile_infant_sepsis_v1.json` (SHA-256 `33f8c3fb44db3d8aa6bdcccd9e91e6aebcb5a74e10c1d4d31036b154d84551ef`)
- [DELTA-397-380-05 & DELTA-397-380-10 / SSC 2026 + CPS 2026] Incorporadas actualizaciones de SSC 2026 pediátrico (frontera con/sin UCIP `40–60` vs `<= 40 mL/kg`) y CPS 2026 lactante febril (`0–28`, `29–60`, `61–90 d`) junto a AAP 2021 y NICE NG254.

---

### `individualized_discharge_matrix_11_profiles_v3.json` (`v2` → `v3`)
- **Archivo nuevo:** `clinical/references/closure-pack-20261130/individualized_discharge_matrix_11_profiles_v3.json` (`29642` B, SHA-256 `a78ff0e8760f1c3cdce77cf7ba4cc7d0ae503a78325b0b59d2002e7e10dbf166`)
- Actualiza los 3 punteros P0 modificados en V12 (`tx-cap-adult v5→v6`, `tx-acute-asthma-exacerbation-adult v3→v4`, `tx-copd-exacerbation-adult v3→v4`) manteniendo `EXACT_MATCH_VERIFIED` de todos los payloads y los 8 restantes intactos.
