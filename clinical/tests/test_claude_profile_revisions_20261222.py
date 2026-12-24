"""Claude Code revisions of the pancreatitis profile (2026-12-22 to 2026-12-24, v4 to v10): review-only, derived from the Gemini v3 file, which stays byte for byte."""
import hashlib
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402

PID = "tx-acute-pancreatitis-and-cholangitis-adult"
ALERT = "ALR-PANCREATITIS-HYPERCALCEMIA-NO-LACTATED-RINGER"
STEP_UP = "ALR-INFECTED-NECROSIS-STEP-UP-NO-EARLY-NECROSECTOMY"
VALPROATE = "ALR-VALPROATE-PREGNANCY-POLG-LIVER-CARBAPENEM"
NECROSIS = "infected-pancreatic-necrosis"
TIZANIDINE = "CONTRA-CIPROFLOXACIN-TIZANIDINE-DAIRY"
MYASTHENIA = "ALR-MG-DRUG-EXACERBATION-AND-NO-SUCCINYLCHOLINE-GBS"
ALLERGY = "ALR-ALLERGY-BETALACTAM-R1"
VANCOMYCIN = "ALR-VANCOMYCIN-INFUSION-RATE-10MGMIN"
LINEZOLID = "ALR-SEROTONIN-LINEZOLID-AND-DANTROLENE-CCB"
MANIFEST = json.loads((ROOT / "references/claude-profile-revisions-20261222.json").read_text(encoding="utf-8"))
V4, V5, V6, V7, V8, V9, REVISION = MANIFEST["revisions"]
DIRECTORY = ROOT / "references" / REVISION["dir"]
SRG = {r["supersedes_file"]: r["file"] for r in json.loads((ROOT / "references/claude-profile-revisions-20261224-sarm.json").read_text(encoding="utf-8"))["revisions"]}  # later revision, SRG-01 to SRG-05
ROW = next(r for r in closure.p1_batches_report(batches=(5,))["profiles"] if r["profile_id"] == PID)


def _load(name):
    return json.loads((DIRECTORY / name).read_text(encoding="utf-8"))


BASE, FIFTH, SIXTH, SEVENTH, EIGHTH, NINTH, CURRENT = (_load(name) for name in (REVISION["base_file"], V5["file"], V6["file"], V7["file"], V8["file"], V9["file"], REVISION["file"]))


def _cases(profile):
    return {case["case_id"]: case for case in profile["test_cases"]}


def _strata(profile):
    return {s["stratum_id"]: s for s in profile["treatment_and_pharmacological_preparation"]["regimen_strata_mutually_exclusive"]}


class PancreatitisProfile(unittest.TestCase):
    def test_revision_is_hash_pinned_review_only_and_keeps_its_base(self):
        self.assertIs(MANIFEST["runtime_allowed"], False)
        self.assertIn("NOT Gemini deliveries", MANIFEST["provenance"])
        self.assertEqual(ROW["file"], SRG[REVISION["superseded_by_file"]])
        self.assertEqual(ROW["structural_problems"], [])
        self.assertEqual(ROW["material_blockers"], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"])
        for name, digest in [(r["file"], r["sha256"]) for r in MANIFEST["revisions"]] + [(REVISION["base_file"], REVISION["base_sha256"])]:
            self.assertEqual(hashlib.sha256((DIRECTORY / name).read_bytes()).hexdigest(), digest, name)
        for older, newer in ((V4, V5), (V5, V6), (V6, V7), (V7, V8), (V8, V9), (V9, REVISION)):
            self.assertEqual((older["superseded_by_file"], newer["supersedes_file"], newer["supersedes_sha256"]), (newer["file"], older["file"], older["sha256"]))
        note = CURRENT["claude_code_revision"]
        self.assertIn("NOT a Gemini delivery", note["authored_by"])
        self.assertEqual(note["owner_clinical_acceptance"], REVISION["owner_clinical_acceptance"])
        for flag in ("runtime_allowed", "runtime_allowed_in_pr152", "automatic_discharge_allowed", "iv_to_home_promotion_allowed"):
            self.assertIs(CURRENT[flag], False, flag)

    def test_the_current_profile_blocks_lactated_ringers_in_severe_hypercalcemia(self):
        measures = CURRENT["treatment_and_pharmacological_preparation"]["initial_measures"]
        exception = next(m for m in measures if "HIPERCALCEMIA" in m)
        for needle in ("`> 14 mg/dL`", "`3,5 mmol/L`, convertido", "alteración del sensorio", "salino isotónico", "NO con Ringer Lactato",
                       "evitar suplementos de calcio y vitamina D", "IAP 2025 Q63"):
            self.assertIn(needle, exception)
        self.assertAlmostEqual(14 * 0.2495, 3.5, places=1)
        alerts = {a["id"] for a in CURRENT["contraindications_and_resolved_dependencies"]["resolved_additional_alerts"]}
        self.assertIn(ALERT, alerts)
        self.assertIn(ALERT, _strata(CURRENT)["acute-pancreatitis-no-cholangitis"]["medications"][0]["regimen"])
        cases = _cases(CURRENT)
        for case_id in ("PANC-NEG-04", "PANC-NEG-05"):
            self.assertIn(ALERT, cases[case_id]["expected"])
        self.assertIn("sin bloqueo automático", cases["PANC-BND-02"]["expected"])

    def test_each_grade_is_attributed_to_its_own_guideline(self):
        text = json.dumps({k: v for k, v in CURRENT.items() if k != "claude_code_revision"}, ensure_ascii=False)
        self.assertNotIn("ACG 2024 Fuerte", text)
        self.assertIn("ACG 2024 R8, condicional/muy baja", text)
        self.assertIn("ACG 2024 R5, condicional/baja", text)
        self.assertIn("IAP 2025 Q19, fuerte/alta", text)
        fluids = [p["treatment_and_pharmacological_preparation"]["initial_measures"][0] for p in (BASE, CURRENT)]
        self.assertIn("cada `12 h`", fluids[0])
        self.assertNotIn("cada `12 h`", fluids[1])
        self.assertNotIn(">= 3×", text)

    def test_biliary_drainage_follows_tg18_wording_without_unsourced_hour_windows(self):
        drainage = _strata(CURRENT)["acute-cholangitis-or-infected-biliary-pancreatitis-tg18"]["medications"][1]["regimen"]
        for window in ("12–24 h", "24–48 h"):
            self.assertNotIn(window, drainage)
            self.assertNotIn(window, _cases(CURRENT)["PANC-POS-02"]["expected"])
        for needle in ("**pancreatitis biliar con colangitis**, CPRE en **`<= 24 h`**", "**lo antes posible**", "**temprano**", "**Grado I**, la mayoría no lo precisa"):
            self.assertIn(needle, drainage)
        self.assertIn("ACCEPTED", V5["owner_clinical_acceptance"])

    def test_v5_changes_only_the_cholangitis_reassessment_window(self):
        old, new = _load(V4["file"]), _load(V5["file"])
        for profile in (old, new):
            for key in ("profile_version", "claude_code_revision"):
                profile.pop(key)
        lines = [p["monitoring_reassessment_and_disposition"]["reassessment"] for p in (old, new)]
        before, after = "en colangitis sin respuesta en 12–24 h -> acelerar CPRE urgente.", (
            "en colangitis Grado I sin respuesta en 24 h -> acelerar CPRE urgente; en Grado II y III no se espera ese plazo: aplicar el drenaje biliar según grado; "
            "en pancreatitis biliar con colangitis rige la CPRE en 24 h, también en Grado I.")
        self.assertEqual(lines[0][0].replace(before, after), lines[1][0])
        self.assertIn(after, lines[1][0])
        self.assertNotIn("12–24 h", json.dumps(new, ensure_ascii=False))
        lines[0][0] = lines[1][0]
        self.assertEqual(old, new)

    def test_v6_keeps_the_previous_doses_products_and_alerts(self):
        adapters = "national_pharmacological_and_regulatory_adapters"
        self.assertEqual(FIFTH[adapters], BASE[adapters])
        for country, before in BASE[adapters].items():
            after = dict(SIXTH[adapters][country])
            if country in ("ES", "US"):
                products = after["verified_products"]
                self.assertEqual(len(products), len(before["verified_products"]) + 1)
                self.assertIn("Meropenem", products[-1])
                after["verified_products"] = products[:-1]
            self.assertEqual(after, before, country)
        biliary = "acute-cholangitis-or-infected-biliary-pancreatitis-tg18"
        self.assertEqual(_strata(SIXTH)[biliary]["medications"][0], _strata(BASE)[biliary]["medications"][0])
        for stratum in ("acute-pancreatitis-no-cholangitis", biliary):
            self.assertEqual(_strata(SIXTH)[stratum]["medications"], _strata(FIFTH)[stratum]["medications"])
        self.assertEqual(SIXTH["treatment_and_pharmacological_preparation"]["initial_measures"], FIFTH["treatment_and_pharmacological_preparation"]["initial_measures"])
        dependencies = "contraindications_and_resolved_dependencies"
        references = SIXTH[dependencies]["resolved_normalized_references"]
        self.assertEqual(references[:-1], BASE[dependencies]["resolved_normalized_references"])
        self.assertEqual(references[-1]["id"], VALPROATE)
        self.assertEqual(SIXTH[dependencies]["resolved_additional_alerts"][:-1], FIFTH[dependencies]["resolved_additional_alerts"])
        before = {a["id"] for a in BASE[dependencies]["resolved_additional_alerts"]}
        after = {a["id"] for a in SIXTH[dependencies]["resolved_additional_alerts"]}
        self.assertEqual(after - before, {ALERT, STEP_UP})
        self.assertEqual(before - after, set())
        self.assertEqual(set(_cases(BASE)) - set(_cases(SIXTH)), set())
        self.assertEqual(SIXTH["test_cases"][:len(FIFTH["test_cases"])], FIFTH["test_cases"])
        fluids = SIXTH["treatment_and_pharmacological_preparation"]["initial_measures"][0]
        for dose in ("`10 mL/kg`", "`1,5 mL/kg/h`", "`20 mL/kg` + `3 mL/kg/h`"):
            self.assertIn(dose, fluids)

    def test_v6_records_the_owner_answer_and_its_sources(self):
        self.assertEqual(SIXTH["pending_owner_medical_decisions"], [])
        self.assertNotIn("decisions_pending", V6)
        self.assertTrue(V6["owner_clinical_acceptance"].startswith("NEC-01_TO_NEC-08_ACCEPTED"))
        self.assertEqual((V6["owner_response_literal"], SIXTH["claude_code_revision"]["owner_response_literal_v6"]), ("SÍ a NEC-01 a NEC-08",) * 2)
        self.assertNotIn("pendiente del propietario", json.dumps(SIXTH, ensure_ascii=False))
        record = (ROOT.parent / V6["record"]).read_text(encoding="utf-8")
        for number in range(1, 9):
            self.assertIn(f"NEC-0{number}", record)
        sources = {s["id"] for s in SIXTH["primary_sources"]}
        self.assertLessEqual({"HELSEDIREKTORATET-NO-PANCREATITIS-INFECTED-NECROSIS", "WSES-2019-SEVERE-ACUTE-PANCREATITIS", "AGA-2020-PANCREATIC-NECROSIS", "CIMA-76308-72611-MEROPENEM"}, sources)

    def test_infected_necrosis_stratum_doses_blocks_and_exclusions(self):
        strata = _strata(CURRENT)
        self.assertEqual(len(strata), 3)
        stratum = strata[NECROSIS]
        self.assertIn("por sí solos NO bastan", stratum["eligibility"])
        self.assertIn("ni sospecha fundada de necrosis infectada", strata["acute-pancreatitis-no-cholangitis"]["eligibility"])
        self.assertIn(NECROSIS, strata["acute-cholangitis-or-infected-biliary-pancreatitis-tg18"]["eligibility"])
        regimen = {m["drug"]: m["regimen"] for m in stratum["medications"]}
        antibiotic = regimen["empiric_iv_antibiotics_infected_necrosis"]
        for needle in ("Piperacilina/tazobactam `4 g/0,5 g` IV cada `6 h`**", "Meropenem `1 g` IV cada `8 h`**", "Ciprofloxacino `400 mg` IV cada `12 h`**", "Metronidazol `500 mg` IV cada `8 h`**",
                       "Elegir UNA opción", "BLOQUEADO con valproato", "`CONF-06`"):
            self.assertIn(needle, antibiotic)
        drainage = regimen["step_up_drainage_infected_necrosis"]
        for needle in ("`4 semanas`", "encapsulación al menos parcial", "intervención inmediata"):
            self.assertIn(needle, drainage)
        self.assertIn("SIN antifúngico profiláctico ni empírico sistemático", regimen["antifungals_not_routine"])
        cases = _cases(CURRENT)
        for case_id, needle in (("PANC-POS-03", "`4 g/0,5 g` IV cada `6 h`"), ("PANC-POS-04", "Meropenem `1 g`"), ("PANC-NEG-07", "NO iniciar antibiótico"), ("PANC-NEG-08", VALPROATE),
                                ("PANC-NEG-09", "ALR-ALLERGY-BETALACTAM-R1"), ("PANC-NEG-10", STEP_UP), ("PANC-NEG-11", "NO administrar antifúngico"), ("PANC-BND-03", "no sumar dos pautas")):
            self.assertIn(needle, cases[case_id]["expected"])

    def test_v7_changes_only_what_the_ciprofloxacin_label_supports(self):
        old, new = json.loads(json.dumps(SIXTH)), json.loads(json.dumps(SEVENTH))
        for profile in (old, new):
            for key in ("profile_version", "claude_code_revision", "self_review_disclosure", "pending_owner_medical_decisions"):
                profile.pop(key)
        added = [s for s in new["primary_sources"] if s not in old["primary_sources"]]
        self.assertEqual({s["id"] for s in added}, {"CIMA-68095-67554-62646-CIPROFLOXACINO-IV", "PT-INFOMED-CIPROFLOXACINA-QUINOX-29430", "US-DAILYMED-CIPROFLOXACIN-INJECTION-ANDA078252"})
        new["primary_sources"] = [s for s in new["primary_sources"] if s not in added]
        new["required_inputs"] = [q for q in new["required_inputs"] if TIZANIDINE not in q]
        references = "resolved_normalized_references"
        self.assertEqual([r["id"] for r in new["contraindications_and_resolved_dependencies"][references][-2:]], [TIZANIDINE, MYASTHENIA])
        del new["contraindications_and_resolved_dependencies"][references][-2:]
        adapters = "national_pharmacological_and_regulatory_adapters"
        for country, needles in (("ES", ("68095", "67554", "62646")), ("PT", ("29430", "35373", "707224")), ("US", ("ANDA078252",))):
            product = new[adapters][country]["verified_products"].pop()
            for needle in needles + ("400 mg", "60 min", "tizanidin"):
                self.assertIn(needle, product)
        new[adapters]["ES"]["extrapolation_guard"] = new[adapters]["ES"]["extrapolation_guard"].replace(" Tramos renales de ciprofloxacino distintos en US.", "")
        self.assertEqual([c["case_id"] for c in new["test_cases"][-3:]], ["PANC-NEG-12", "PANC-BND-04", "PANC-BND-05"])
        del new["test_cases"][-3:]
        self.assertIn("en `60 min`, tras descartar tizanidina", _cases(new)["PANC-NEG-09"]["expected"])
        _cases(new)["PANC-NEG-09"]["expected"] = _cases(old)["PANC-NEG-09"]["expected"]
        texts = [_strata(p)[NECROSIS]["medications"][0]["regimen"] for p in (old, new)]
        head, tail = texts[0].split("Ciprofloxacino IV: producto nacional **No verificado** en este perfil; no usar la opción C hasta comprobar la ficha técnica. ")
        self.assertTrue(texts[1].startswith(head) and texts[1].endswith(tail))
        _strata(new)[NECROSIS]["medications"][0]["regimen"] = texts[0]
        self.assertEqual(old, new)

    def test_v7_option_c_carries_the_label_limits_and_the_owner_answer(self):
        regimen = _strata(SEVENTH)[NECROSIS]["medications"][0]["regimen"]
        self.assertEqual(400 / 2, 200)
        for needle in ("`400 mg` = `200 mL` en **`60 min`** (`200 mL/h`)", "**BLOQUEADO con tizanidina o hipersensibilidad a quinolonas**", "ClCr `30–60 mL/min` `200–400 mg` cada `12 h`",
                       "`< 30` o diálisis, `200–400 mg` cada `24 h`", "US: ClCr `5–29 mL/min`, `200–400 mg` cada `18–24 h`", "**No cubre bien grampositivos:**", "NEC-09 y NEC-10, aceptadas por el propietario"):
            self.assertIn(needle, regimen)
        cases = _cases(SEVENTH)
        self.assertIn(TIZANIDINE, cases["PANC-NEG-12"]["expected"])
        self.assertIn("cada `24 h`", cases["PANC-BND-04"]["expected"])
        self.assertIn("grampositivos", cases["PANC-BND-05"]["expected"])
        self.assertEqual(SEVENTH["pending_owner_medical_decisions"], [])
        self.assertNotIn("decisions_pending", V7)
        self.assertNotIn("pendiente del propietario", json.dumps(SEVENTH, ensure_ascii=False))
        self.assertEqual((V7["owner_response_literal"], SEVENTH["claude_code_revision"]["owner_response_literal_v7"]), ("Si",) * 2)
        self.assertTrue(V7["owner_clinical_acceptance"].startswith("NEC-01_TO_NEC-10_ACCEPTED"))
        record = (ROOT.parent / V7["record"]).read_text(encoding="utf-8")
        for needle in ("NEC-09", "NEC-10", V7["owner_request_literal"], "«Si»"):
            self.assertIn(needle, record)


    def test_v8_changes_only_the_gram_positive_cover_in_severe_allergy(self):
        old, new = json.loads(json.dumps(SEVENTH)), json.loads(json.dumps(EIGHTH))
        for profile in (old, new):
            for key in ("profile_version", "claude_code_revision", "self_review_disclosure"):
                profile.pop(key)
        for key, count in (("primary_sources", 18), ("required_inputs", 3)):
            added = [item for item in new[key] if item not in old[key]]
            self.assertEqual(len(added), count, key)
            new[key] = [item for item in new[key] if item not in added]
        core = "international_clinical_core"
        matrix = new[core]["guideline_discrepancy_resolution_matrix"]
        added = [item for item in matrix if item not in old[core]["guideline_discrepancy_resolution_matrix"]]
        self.assertEqual([item["topic"][:29] for item in added], ["Alergia grave a betalactámicos"[:29]])
        matrix.remove(added[0])
        references = [p["contraindications_and_resolved_dependencies"]["resolved_normalized_references"] for p in (old, new)]
        self.assertEqual([r["id"] for r in references[1][-2:]], [VANCOMYCIN, LINEZOLID])
        del references[1][-2:]
        allergy = [next(r for r in rows if r["id"] == ALLERGY) for rows in references]
        self.assertTrue(allergy[1]["resolution"].startswith(allergy[0]["resolution"]))
        self.assertIn("BLOQUEO de meropenem en cualquier estrato", allergy[1]["resolution"])
        allergy[1]["resolution"] = allergy[0]["resolution"]
        self.assertIn("niveles séricos y función renal", new["monitoring_reassessment_and_disposition"]["monitoring"].pop())
        adapters = "national_pharmacological_and_regulatory_adapters"
        for country, count in (("ES", 3), ("PT", 2), ("US", 3)):
            products = new[adapters][country]["verified_products"]
            for needle in ("ancom", "600 mg", "ztreonam" if country != "ES" else "Azactam"):
                self.assertIn(needle, " ".join(products[-count:]), country)
            del products[-count:]
        guard = " Vancomicina: la carga de ES y PT no figura en la etiqueta US."
        self.assertTrue(new[adapters]["ES"]["extrapolation_guard"].endswith(guard))
        new[adapters]["ES"]["extrapolation_guard"] = new[adapters]["ES"]["extrapolation_guard"].removesuffix(guard)
        self.assertEqual([c["case_id"] for c in new["test_cases"][-7:]], ["PANC-POS-05", "PANC-NEG-13", "PANC-NEG-14", "PANC-NEG-15", "PANC-BND-06", "PANC-BND-07", "PANC-BND-08"])
        del new["test_cases"][-7:]
        _cases(new)["PANC-BND-05"]["expected"] = _cases(old)["PANC-BND-05"]["expected"]
        texts = [_strata(p)[NECROSIS]["medications"][0]["regimen"] for p in (old, new)]
        head, tail = texts[0].split("En shock séptico o con sospecha o cultivo de grampositivos, decidir de inmediato con Enfermedades Infecciosas qué cobertura añadir (fármaco y dosis: **No verificado** en este perfil). ")
        block = "; **BLOQUEADO tras reacción grave a cualquier betalactámico**, `ALR-ALLERGY-BETALACTAM-R1`, NEC-13"
        self.assertEqual(texts[1].count(block), 1)
        without_block = texts[1].replace(block, "")
        self.assertTrue(without_block.startswith(head) and without_block.endswith(tail))
        _strata(new)[NECROSIS]["medications"][0]["regimen"] = texts[0]
        self.assertEqual(old, new)

    def test_v8_doses_blocks_and_arithmetic_of_the_gram_positive_cover(self):
        regimen = _strata(EIGHTH)[NECROSIS]["medications"][0]["regimen"]
        for needle in ("**no de rutina en la primera presentación estable**", "Carga `25–30 mg/kg` y después `15–20 mg/kg` cada `8–12 h`, máximo `2 g` por dosis, con niveles",
                       "`<= 10 mg/min` y en `>= 60 min`, lo que sea más largo (`1 g` = `100 min`; `2 g` = `200 min`)", "**no reducir la carga**", "**Linezolid `600 mg` IV cada `12 h`** en `30–120 min`, **en lugar de vancomicina**",
                       "**BLOQUEADO con IMAO o en las 2 semanas siguientes**", "ciprofloxacino + metronidazol no tiene respaldo de guía", "**Aztreonam `2 g` IV cada `6–8 h`** (máximo `8 g/día`)",
                       "siempre con metronidazol y vancomicina", "tras reacción cutánea grave por otro betalactámico, seguridad **No verificada**", "nunca a la vez por la misma vía", "**ES: suministro restringido**", "**PT: sin aztreonam IV en Infomed**", "uso fuera de ficha en ES y PT"):
            self.assertIn(needle, regimen)
        self.assertNotIn("qué cobertura añadir", regimen)
        self.assertEqual((1000 / 10, 2000 / 10), (100, 200))
        self.assertLessEqual(2000 * 4, 8000)
        cases = _cases(EIGHTH)
        weight = cases["PANC-POS-05"]["input"]["weight_kg"]
        load, following = [min(weight * dose, 2000) for dose in (25, 30)], [min(weight * dose, 2000) for dose in (15, 20)]
        self.assertIn(f"carga `{load[0]}–{load[1]} mg`", cases["PANC-POS-05"]["expected"])
        self.assertIn(f"`{load[0] // 10}–{load[1] // 10} min` a `10 mg/min`", cases["PANC-POS-05"]["expected"])
        self.assertIn(f"`{following[0]}–{following[1]} mg` cada `8–12 h`", cases["PANC-POS-05"]["expected"])
        for case_id, needle in (("PANC-NEG-13", "sin vancomicina de rutina"), ("PANC-NEG-14", f"BLOQUEO `{LINEZOLID}`"), ("PANC-NEG-15", f"BLOQUEO `{ALLERGY}`"), ("PANC-BND-05", "añadir vancomicina"),
                                ("PANC-BND-06", "control estrecho de la tensión arterial"), ("PANC-BND-07", "sin reducir"), ("PANC-BND-08", "nunca a la vez que metronidazol")):
            self.assertIn(needle, cases[case_id]["expected"])

    def test_v8_records_the_owner_answer_the_discrepancies_and_the_limits(self):
        note = EIGHTH["claude_code_revision"]
        self.assertEqual((EIGHTH["pending_owner_medical_decisions"], ROW["pending_owner_decisions"]), ([], []))
        self.assertNotIn("decisions_pending", V8)
        self.assertNotIn("pendiente del propietario", json.dumps(EIGHTH, ensure_ascii=False))
        self.assertEqual((V8["owner_response_literal"], note["owner_response_literal_v8"]), ("SÍ a NEC-11 a NEC-14",) * 2)
        self.assertTrue(V8["owner_clinical_acceptance"].startswith("NEC-01_TO_NEC-14_ACCEPTED"))
        matrix = EIGHTH["international_clinical_core"]["guideline_discrepancy_resolution_matrix"]
        entry = next(item for item in matrix if item["topic"].startswith("Alergia grave a betalactámicos"))
        self.assertLessEqual({"US_SIS_2017", "US_SIS_2024", "NATIONAL_NO_HELSEDIREKTORATET_2022", "NATIONAL_LABELS_ES_PT_US", "ES_AEMPS_PROA_2024"}, set(entry["positions"]))
        self.assertIn("no añade opciones", entry["evidence_based_resolution"])
        record = (ROOT.parent / V8["record"]).read_text(encoding="utf-8")
        for needle in ("NEC-11", "NEC-12", "NEC-13", "NEC-14", "«SÍ a NEC-11 a NEC-14»", "No autoriza la activación", "AEMPS"):
            self.assertIn(needle, record)

    def test_v9_changes_only_the_vancomycin_loading_cap_and_the_single_load(self):
        old, new = json.loads(json.dumps(EIGHTH)), json.loads(json.dumps(NINTH))
        for profile in (old, new):
            for key in ("profile_version", "claude_code_revision", "self_review_disclosure"):
                profile.pop(key)
        for key, count in (("primary_sources", 4), ("required_inputs", 1)):
            added = [item for item in new[key] if item not in old[key]]
            self.assertEqual(len(added), count, key)
            new[key] = [item for item in new[key] if item not in added]
        matrix = new["international_clinical_core"]["guideline_discrepancy_resolution_matrix"]
        added = [item for item in matrix if item not in old["international_clinical_core"]["guideline_discrepancy_resolution_matrix"]]
        self.assertEqual([item["topic"].split(":")[0] for item in added], ["Vancomicina"])
        matrix.remove(added[0])
        self.assertEqual([c["case_id"] for c in new["test_cases"][-3:]], ["PANC-BND-09", "PANC-BND-10", "PANC-NEG-16"])
        del new["test_cases"][-3:]
        for case_id in ("PANC-BND-05", "PANC-BND-07"):
            self.assertIn("`3 g` si alto riesgo de SARM", _cases(new)[case_id]["expected"])
            _cases(new)[case_id]["expected"] = _cases(old)[case_id]["expected"]
        medications = [_strata(p)[NECROSIS]["medications"][0] for p in (old, new)]
        head, tail = medications[0]["regimen"].split("Carga `25–30 mg/kg` y después `15–20 mg/kg` cada `8–12 h`, máximo `2 g` por dosis, con niveles; ")
        self.assertTrue(medications[1]["regimen"].startswith(head))
        self.assertTrue(medications[1]["regimen"].endswith(tail.replace("`2 g` = `200 min`)", "`2 g` = `200 min`; `3 g` = `300 min`)")))
        medications[1]["regimen"] = medications[0]["regimen"]
        self.assertEqual(old, new)

    def test_v9_loading_cap_depends_on_mrsa_risk_and_is_given_once(self):
        regimen = _strata(NINTH)[NECROSIS]["medications"][0]["regimen"]
        for needle in ("Carga `25–30 mg/kg` de peso real, **máximo `2 g`**; con sepsis o shock y **alto riesgo de SARM**", "**máximo `3 g`** (NSV-01", "**Una sola carga:**", "ni repetirla o completarla si ya se administró (NSV-02",
                       "Después `15–20 mg/kg` cada `8–12 h`, máximo `2 g` por dosis", "`<= 10 mg/min` y en `>= 60 min`", "`3 g` = `300 min`", "**no reducir la carga**"):
            self.assertIn(needle, regimen)
        cases = _cases(NINTH)
        for case_id, cap in (("PANC-BND-09", 3000), ("PANC-BND-10", 2000)):
            self.assertIs(cases[case_id]["input"]["high_mrsa_risk"], cap == 3000)
            raw = [cases[case_id]["input"]["weight_kg"] * dose for dose in (25, 30)]
            doses = sorted({min(value, cap) for value in raw})
            for needle in (f"`{raw[0]}–{raw[1]} mg`", f"`{'–'.join(map(str, doses))} mg`", f"`{'–'.join(str(d // 10) for d in doses)} min`", f"máximo `{cap // 1000} g`"):
                self.assertIn(needle, cases[case_id]["expected"])
        self.assertIn("NO administrar una segunda carga ni completar", cases["PANC-NEG-16"]["expected"])

    def test_v9_records_the_owner_answer_and_the_limits(self):
        note = NINTH["claude_code_revision"]
        self.assertEqual((NINTH["pending_owner_medical_decisions"], V9["owner_response_literal"], note["owner_response_literal_v9"]), ([], *("SÍ a NSV-01 y NSV-02",) * 2))
        self.assertTrue(V9["owner_clinical_acceptance"].startswith("NSV-01_AND_NSV-02_ACCEPTED_2026-12-23; NEC-01_TO_NEC-14_ACCEPTED"))
        self.assertTrue(any("inferencia de seguridad" in item for item in note["inferences"]))
        record = (ROOT.parent / V9["record"]).read_text(encoding="utf-8")
        for needle in ("NSV-01", "NSV-02", "«SÍ a NSV-01 y NSV-02»", "No autoriza la activación", "Inferencia de seguridad", "2 g con 3 g"):
            self.assertIn(needle, record)

    def test_v10_changes_only_the_serotonergic_contraindication_of_linezolid(self):
        old, new = json.loads(json.dumps(NINTH)), json.loads(json.dumps(CURRENT))
        for profile in (old, new):
            for key in ("profile_version", "claude_code_revision", "self_review_disclosure"):
                profile.pop(key)
        self.assertEqual([c["case_id"] for c in new["test_cases"][-3:]], ["PANC-NEG-17", "PANC-NEG-18", "PANC-BND-11"])
        del new["test_cases"][-3:]
        changed = []

        def compare(a, b, path):
            if isinstance(a, dict) and isinstance(b, dict):
                self.assertEqual(list(a), list(b), path)
                for key in a:
                    compare(a[key], b[key], f"{path}/{key}")
            elif isinstance(a, list) and isinstance(b, list):
                self.assertEqual(len(a), len(b), path)
                for index, pair in enumerate(zip(a, b)):
                    compare(*pair, f"{path}/{index}")
            elif a != b:
                changed.append((path.split("/")[1], a, b))

        compare(old, new, "")
        self.assertEqual([area for area, _, _ in changed], ["required_inputs", "treatment_and_pharmacological_preparation", "treatment_and_pharmacological_preparation",
                                                            "contraindications_and_resolved_dependencies", "monitoring_reassessment_and_disposition"] + ["national_pharmacological_and_regulatory_adapters"] * 3)
        for _, before, after in changed:
            self.assertEqual(*(re.findall(r"\d[\d,.–]*\s?(?:mg|g|mL|mEq|min|h|mmol)\b", text) for text in (before, after)))

    def test_v10_linezolid_is_contraindicated_with_serotonergics_and_opioids_unless_necessary(self):
        rule = "salvo que sea absolutamente necesario"
        regimen = _strata(CURRENT)[NECROSIS]["medications"][0]["regimen"]
        reference = next(r for r in CURRENT["contraindications_and_resolved_dependencies"]["resolved_normalized_references"] if r["id"] == LINEZOLID)["resolution"]
        for text in (regimen, reference, CURRENT["required_inputs"][11]):
            self.assertIn("incluidos ISRS y opioides", text)
            self.assertIn(rule, text)
        for text in (regimen, reference):
            self.assertIn("IMAO o en las 2 semanas siguientes", text)
            self.assertIn("solo con control estrecho de la tensión arterial", text)
            self.assertNotIn("con serotoninérgicos o vasopresores, solo", text)
        analgesia = next(m for m in CURRENT["treatment_and_pharmacological_preparation"]["initial_measures"] if "ANALGESIA" in m)
        self.assertIn("los opioides están contraindicados salvo que sean absolutamente necesarios", analgesia)
        self.assertIn("síndrome serotoninérgico", CURRENT["monitoring_reassessment_and_disposition"]["monitoring"][2])
        adapters = CURRENT["national_pharmacological_and_regulatory_adapters"]
        products = {c: next(p for p in adapters[c]["verified_products"] if "inezolid" in p or "Zyvoxid" in p) for c in ("ES", "PT", "US")}
        self.assertIn(rule, products["ES"])
        self.assertIn("salvo cuando sea esencial", products["PT"])
        self.assertIn("not a labelled contraindication", products["US"])
        cases = _cases(CURRENT)
        for case_id, key in (("PANC-NEG-17", "active_opioid_analgesia"), ("PANC-NEG-18", "active_ssri_therapy")):
            self.assertIs(cases[case_id]["input"][key], True)
            self.assertIs(cases[case_id]["input"]["coadministration_absolutely_necessary"], False)
            self.assertTrue(cases[case_id]["expected"].startswith(f"CONTRAINDICADO `{LINEZOLID}`: no administrar linezolid"))
        self.assertIs(cases["PANC-BND-11"]["input"]["coadministration_absolutely_necessary"], True)
        self.assertIn("vigilancia de disfunción cognitiva, hiperpirexia, hiperreflexia y descoordinación", cases["PANC-BND-11"]["expected"])

    def test_v10_records_the_owner_answer_and_the_limits(self):
        note = CURRENT["claude_code_revision"]
        self.assertEqual((CURRENT["pending_owner_medical_decisions"], REVISION["owner_response_literal"], note["owner_response_literal_v10"]), ([], "Si", "Si"))
        self.assertEqual(REVISION["owner_question_literal"], note["owner_question_literal_v10"])
        self.assertTrue(REVISION["owner_clinical_acceptance"].startswith("LZD-01_ACCEPTED_2026-12-24; NSV-01_AND_NSV-02_ACCEPTED"))
        record = (ROOT.parent / REVISION["record"]).read_text(encoding="utf-8")
        for needle in ("LZD-01", REVISION["owner_question_literal"], "«Si»", "No autoriza la activación", "Inferencia", "No verificado"):
            self.assertIn(needle, record)


if __name__ == "__main__":
    unittest.main()
