"""Claude Code revisions of the pancreatitis profile (2026-12-22, v4 to v6): review-only, derived from the Gemini v3 file, which stays byte for byte."""
import hashlib
import json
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
MANIFEST = json.loads((ROOT / "references/claude-profile-revisions-20261222.json").read_text(encoding="utf-8"))
V4, V5, REVISION = MANIFEST["revisions"]
DIRECTORY = ROOT / "references" / REVISION["dir"]
ROW = next(r for r in closure.p1_batches_report(batches=(5,))["profiles"] if r["profile_id"] == PID)


def _load(name):
    return json.loads((DIRECTORY / name).read_text(encoding="utf-8"))


BASE, FIFTH, CURRENT = _load(REVISION["base_file"]), _load(V5["file"]), _load(ROW["file"])


def _cases(profile):
    return {case["case_id"]: case for case in profile["test_cases"]}


def _strata(profile):
    return {s["stratum_id"]: s for s in profile["treatment_and_pharmacological_preparation"]["regimen_strata_mutually_exclusive"]}


class PancreatitisProfile(unittest.TestCase):
    def test_revision_is_hash_pinned_review_only_and_keeps_its_base(self):
        self.assertIs(MANIFEST["runtime_allowed"], False)
        self.assertIn("NOT Gemini deliveries", MANIFEST["provenance"])
        self.assertEqual(ROW["file"], REVISION["file"])
        self.assertEqual(ROW["structural_problems"], [])
        self.assertEqual(ROW["material_blockers"], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"])
        for name, digest in [(r["file"], r["sha256"]) for r in MANIFEST["revisions"]] + [(REVISION["base_file"], REVISION["base_sha256"])]:
            self.assertEqual(hashlib.sha256((DIRECTORY / name).read_bytes()).hexdigest(), digest, name)
        for older, newer in ((V4, V5), (V5, REVISION)):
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

    def test_doses_products_and_previous_alerts_are_unchanged(self):
        adapters = "national_pharmacological_and_regulatory_adapters"
        self.assertEqual(FIFTH[adapters], BASE[adapters])
        for country, before in BASE[adapters].items():
            after = dict(CURRENT[adapters][country])
            if country in ("ES", "US"):
                products = after["verified_products"]
                self.assertEqual(len(products), len(before["verified_products"]) + 1)
                self.assertIn("Meropenem", products[-1])
                after["verified_products"] = products[:-1]
            self.assertEqual(after, before, country)
        biliary = "acute-cholangitis-or-infected-biliary-pancreatitis-tg18"
        self.assertEqual(_strata(CURRENT)[biliary]["medications"][0], _strata(BASE)[biliary]["medications"][0])
        for stratum in ("acute-pancreatitis-no-cholangitis", biliary):
            self.assertEqual(_strata(CURRENT)[stratum]["medications"], _strata(FIFTH)[stratum]["medications"])
        self.assertEqual(CURRENT["treatment_and_pharmacological_preparation"]["initial_measures"], FIFTH["treatment_and_pharmacological_preparation"]["initial_measures"])
        dependencies = "contraindications_and_resolved_dependencies"
        references = CURRENT[dependencies]["resolved_normalized_references"]
        self.assertEqual(references[:-1], BASE[dependencies]["resolved_normalized_references"])
        self.assertEqual(references[-1]["id"], VALPROATE)
        self.assertEqual(CURRENT[dependencies]["resolved_additional_alerts"][:-1], FIFTH[dependencies]["resolved_additional_alerts"])
        before = {a["id"] for a in BASE[dependencies]["resolved_additional_alerts"]}
        after = {a["id"] for a in CURRENT[dependencies]["resolved_additional_alerts"]}
        self.assertEqual(after - before, {ALERT, STEP_UP})
        self.assertEqual(before - after, set())
        self.assertEqual(set(_cases(BASE)) - set(_cases(CURRENT)), set())
        self.assertEqual(CURRENT["test_cases"][:len(FIFTH["test_cases"])], FIFTH["test_cases"])
        fluids = CURRENT["treatment_and_pharmacological_preparation"]["initial_measures"][0]
        for dose in ("`10 mL/kg`", "`1,5 mL/kg/h`", "`20 mL/kg` + `3 mL/kg/h`"):
            self.assertIn(dose, fluids)

    def test_infected_necrosis_stratum_records_the_owner_answer_and_its_sources(self):
        self.assertEqual((CURRENT["pending_owner_medical_decisions"], ROW["pending_owner_decisions"]), ([], []))
        self.assertNotIn("decisions_pending", REVISION)
        self.assertTrue(REVISION["owner_clinical_acceptance"].startswith("NEC-01_TO_NEC-08_ACCEPTED"))
        self.assertEqual((REVISION["owner_response_literal"], CURRENT["claude_code_revision"]["owner_response_literal_v6"]), ("SÍ a NEC-01 a NEC-08",) * 2)
        self.assertNotIn("pendiente del propietario", json.dumps(CURRENT, ensure_ascii=False))
        record = (ROOT.parent / REVISION["record"]).read_text(encoding="utf-8")
        for number in range(1, 9):
            self.assertIn(f"NEC-0{number}", record)
        sources = {s["id"] for s in CURRENT["primary_sources"]}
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
                       "Elegir UNA opción", "BLOQUEADO con valproato", "no usar la opción C hasta comprobar la ficha técnica", "`CONF-06`"):
            self.assertIn(needle, antibiotic)
        drainage = regimen["step_up_drainage_infected_necrosis"]
        for needle in ("`4 semanas`", "encapsulación al menos parcial", "intervención inmediata"):
            self.assertIn(needle, drainage)
        self.assertIn("SIN antifúngico profiláctico ni empírico sistemático", regimen["antifungals_not_routine"])
        cases = _cases(CURRENT)
        for case_id, needle in (("PANC-POS-03", "`4 g/0,5 g` IV cada `6 h`"), ("PANC-POS-04", "Meropenem `1 g`"), ("PANC-NEG-07", "NO iniciar antibiótico"), ("PANC-NEG-08", VALPROATE),
                                ("PANC-NEG-09", "ALR-ALLERGY-BETALACTAM-R1"), ("PANC-NEG-10", STEP_UP), ("PANC-NEG-11", "NO administrar antifúngico"), ("PANC-BND-03", "no sumar dos pautas")):
            self.assertIn(needle, cases[case_id]["expected"])


if __name__ == "__main__":
    unittest.main()
