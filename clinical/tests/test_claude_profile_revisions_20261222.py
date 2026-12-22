"""Claude Code revisions of the pancreatitis profile (2026-12-22, v4 and v5): review-only, derived from the Gemini v3 file, which stays byte for byte."""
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
MANIFEST = json.loads((ROOT / "references/claude-profile-revisions-20261222.json").read_text(encoding="utf-8"))
PREVIOUS, REVISION = MANIFEST["revisions"]
DIRECTORY = ROOT / "references" / REVISION["dir"]
ROW = next(r for r in closure.p1_batches_report(batches=(5,))["profiles"] if r["profile_id"] == PID)


def _load(name):
    return json.loads((DIRECTORY / name).read_text(encoding="utf-8"))


BASE, CURRENT = _load(REVISION["base_file"]), _load(ROW["file"])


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
        for name, digest in ((REVISION["file"], REVISION["sha256"]), (PREVIOUS["file"], PREVIOUS["sha256"]), (REVISION["base_file"], REVISION["base_sha256"])):
            self.assertEqual(hashlib.sha256((DIRECTORY / name).read_bytes()).hexdigest(), digest, name)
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
        self.assertNotIn("cada `12 h`", text)
        self.assertNotIn(">= 3×", text)

    def test_biliary_drainage_follows_tg18_wording_without_unsourced_hour_windows(self):
        drainage = _strata(CURRENT)["acute-cholangitis-or-infected-biliary-pancreatitis-tg18"]["medications"][1]["regimen"]
        for window in ("12–24 h", "24–48 h"):
            self.assertNotIn(window, drainage)
            self.assertNotIn(window, _cases(CURRENT)["PANC-POS-02"]["expected"])
        for needle in ("**pancreatitis biliar con colangitis**, CPRE en **`<= 24 h`**", "**lo antes posible**", "**temprano**", "**Grado I**, la mayoría no lo precisa"):
            self.assertIn(needle, drainage)
        self.assertIn("ACCEPTED", REVISION["owner_clinical_acceptance"])

    def test_v5_changes_only_the_cholangitis_reassessment_window(self):
        self.assertEqual((PREVIOUS["superseded_by_file"], REVISION["supersedes_file"], REVISION["supersedes_sha256"]),
                         (REVISION["file"], PREVIOUS["file"], PREVIOUS["sha256"]))
        old, new = (json.loads(json.dumps(p)) for p in (_load(PREVIOUS["file"]), CURRENT))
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
        self.assertEqual(CURRENT["national_pharmacological_and_regulatory_adapters"], BASE["national_pharmacological_and_regulatory_adapters"])
        biliary = "acute-cholangitis-or-infected-biliary-pancreatitis-tg18"
        self.assertEqual(_strata(CURRENT)[biliary]["medications"][0], _strata(BASE)[biliary]["medications"][0])
        dependencies = "contraindications_and_resolved_dependencies"
        self.assertEqual(CURRENT[dependencies]["resolved_normalized_references"], BASE[dependencies]["resolved_normalized_references"])
        before = {a["id"] for a in BASE[dependencies]["resolved_additional_alerts"]}
        after = {a["id"] for a in CURRENT[dependencies]["resolved_additional_alerts"]}
        self.assertEqual(after - before, {ALERT})
        self.assertEqual(before - after, set())
        self.assertEqual(set(_cases(BASE)) - set(_cases(CURRENT)), set())
        fluids = CURRENT["treatment_and_pharmacological_preparation"]["initial_measures"][0]
        for dose in ("`10 mL/kg`", "`1,5 mL/kg/h`", "`20 mL/kg` + `3 mL/kg/h`"):
            self.assertIn(dose, fluids)


if __name__ == "__main__":
    unittest.main()
