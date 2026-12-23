"""Claude Code revision v5 of the sepsis profile (2026-12-23): review-only, vancomycin infusion time and loading-dose cap; the Gemini v4 file stays byte for byte."""
import hashlib
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402

PID = "tx-sepsis-septic-shock-adult"
RATE = "ALR-VANCOMYCIN-INFUSION-RATE-10MGMIN"
MANIFEST = json.loads((ROOT / "references/claude-profile-revisions-20261223.json").read_text(encoding="utf-8"))
(REVISION,) = MANIFEST["revisions"]
DIRECTORY = ROOT / "references" / REVISION["dir"]
ROW = next(r for r in closure.p1_batches_report(batches=(2,))["profiles"] if r["profile_id"] == PID)
BASE, CURRENT = (json.loads((DIRECTORY / name).read_text(encoding="utf-8")) for name in (REVISION["base_file"], ROW["file"]))
MAX_RATE_MG_MIN, MIN_MINUTES, LOADING_CAP_MG, MAINTENANCE_CAP_MG = 10, 60, 3000, 2000


def _medications(profile):
    return profile["treatment_and_pharmacological_preparation"]["regimen_strata_mutually_exclusive"][0]["medications"]


def _minutes(dose_mg):
    return max(MIN_MINUTES, dose_mg // MAX_RATE_MG_MIN)


class SepsisProfile(unittest.TestCase):
    def test_revision_is_hash_pinned_review_only_and_keeps_its_base(self):
        self.assertIs(MANIFEST["runtime_allowed"], False)
        self.assertIn("NOT Gemini deliveries", MANIFEST["provenance"])
        self.assertEqual((ROW["file"], ROW["structural_problems"], ROW["material_blockers"]), (REVISION["file"], [], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"]))
        for name, digest in ((REVISION["file"], REVISION["sha256"]), (REVISION["base_file"], REVISION["base_sha256"])):
            self.assertEqual(hashlib.sha256((DIRECTORY / name).read_bytes()).hexdigest(), digest, name)
        note = CURRENT["claude_code_revision"]
        self.assertIn("NOT a Gemini delivery", note["authored_by"])
        self.assertEqual((note["owner_clinical_acceptance"], note["owner_response_literal"]), (REVISION["owner_clinical_acceptance"], "Si"))
        for flag in ("runtime_allowed", "runtime_allowed_in_pr152", "automatic_discharge_allowed", "iv_to_home_promotion_allowed"):
            self.assertIs(CURRENT[flag], False, flag)

    def test_infusion_time_is_the_longer_of_sixty_minutes_and_ten_mg_per_minute(self):
        self.assertEqual([_minutes(dose) for dose in (500, 1000, 2000, 3000)], [60, 100, 200, 300])
        regimen = _medications(CURRENT)[1]["regimen"]
        for needle in ("**`<= 10 mg/min`** y **`>= 60 min`**, lo que dure más", "`100 min` para `1 g`", "`200 min` para `2 g`", "`300 min` para `3 g`"):
            self.assertIn(needle, regimen)
        alert = next(a for a in CURRENT["contraindications_and_resolved_dependencies"]["resolved_additional_alerts"] if a["id"] == RATE)
        self.assertIn("lo que dure más (`100 min` por gramo a `10 mg/min`)", alert["resolution"])
        clinical = json.dumps({k: v for k, v in CURRENT.items() if k != "claude_code_revision"}, ensure_ascii=False)
        for stale in ("120–200 min", "`>= 60 min` para `1 g`", "`>= 60 min` por gramo"):
            self.assertIn(stale, json.dumps(BASE, ensure_ascii=False))
            self.assertNotIn(stale, clinical)

    def test_loading_and_maintenance_caps_are_separate(self):
        regimen = _medications(CURRENT)[1]["regimen"]
        self.assertIn("máx **`3 g`** para la carga, ASHP/IDSA 2020", regimen)
        self.assertIn("máx `2 g` por dosis de mantenimiento según FT CIMA", regimen)
        source = next(s for s in CURRENT["primary_sources"] if s["id"] == "ASHP-IDSA-PIDS-SIDP-2020-VANCOMYCIN")
        self.assertEqual(source["doi"], "10.1093/ajhp/zxaa036")
        self.assertIn("máximo 3.000 mg; B-II", source["verified_locator"])

    def test_boundary_cases_follow_the_accepted_arithmetic(self):
        cases = {case["case_id"]: case for case in CURRENT["test_cases"]}
        for case_id in ("SEP-BND-01", "SEP-BND-03"):
            given, expected = cases[case_id]["input"], cases[case_id]["expected"]
            self.assertLess(given["proposed_infusion_min"], _minutes(given["vancomycin_dose_mg"]))
            self.assertIn(f"BLOQUEO `{RATE}`: `{given['vancomycin_dose_mg']} mg` requiere `>= {_minutes(given['vancomycin_dose_mg'])} min`", expected)
        for case_id, per_kg, cap in (("SEP-BND-04", (25, 30), LOADING_CAP_MG), ("SEP-BND-05", (15, 20), MAINTENANCE_CAP_MG)):
            low, high = (cases[case_id]["input"]["weight_kg"] * dose for dose in per_kg)
            self.assertGreater(high, cap)
            self.assertIn(f"`{low}–{high} mg`", cases[case_id]["expected"])
            self.assertIn(f"`{cap} mg`", cases[case_id]["expected"])
            self.assertIn(f"`>= {_minutes(cap)} min`", cases[case_id]["expected"])

    def test_nothing_else_changes_from_v4(self):
        changed = {"profile_version", "self_review_disclosure", "primary_sources", "treatment_and_pharmacological_preparation", "contraindications_and_resolved_dependencies",
                   "test_cases", "international_clinical_core", "claude_code_revision"}
        self.assertEqual({k for k in CURRENT if CURRENT[k] != BASE.get(k)}, changed)
        current, base = json.loads(json.dumps(CURRENT)), json.loads(json.dumps(BASE))
        for profile in (current, base):
            _medications(profile)[1]["regimen"] = ""
            alerts = profile["contraindications_and_resolved_dependencies"]["resolved_additional_alerts"]
            next(a for a in alerts if a["id"] == RATE)["resolution"] = ""
        for key in ("treatment_and_pharmacological_preparation", "contraindications_and_resolved_dependencies"):
            self.assertEqual(current[key], base[key], key)
        kept = {case["case_id"]: case for case in CURRENT["test_cases"]}
        self.assertEqual([kept[case["case_id"]] for case in BASE["test_cases"]], BASE["test_cases"])
        sources = {s["id"]: s for s in CURRENT["primary_sources"]}
        self.assertEqual([s["id"] for s in BASE["primary_sources"] if sources[s["id"]] != s], ["CIMA-73785-85651"])
        matrix = CURRENT["international_clinical_core"]["guideline_discrepancy_resolution_matrix"]
        self.assertEqual(matrix[:-1], BASE["international_clinical_core"]["guideline_discrepancy_resolution_matrix"])
        self.assertIn("queda registrado y no se aplica", matrix[-1]["evidence_based_resolution"])

    def test_the_app_copy_follows_the_current_profile(self):
        entry = next(e for e in json.loads((ROOT.parent / "app/src/treatment-plans/adultPlanSources.json").read_text(encoding="utf-8")) if e["profileId"] == PID)
        self.assertEqual((entry["profileVersion"], entry["runtimeAllowed"]), ("v5", False))
        self.assertEqual(entry["source"]["path"], f"clinical/references/{REVISION['dir']}/{REVISION['file']}")
        self.assertEqual(entry["source"]["sha256"], REVISION["sha256"])
        for copy, original in (("requiredInputs", "required_inputs"), ("treatment", "treatment_and_pharmacological_preparation"),
                               ("contraindications", "contraindications_and_resolved_dependencies"), ("followUp", "monitoring_reassessment_and_disposition"),
                               ("sources", "primary_sources"), ("externalGates", "remaining_external_gates")):
            self.assertEqual(entry[copy], CURRENT[original], copy)

    def test_record_states_the_answer_and_the_limits(self):
        record = (ROOT.parent / REVISION["record"]).read_text(encoding="utf-8")
        for needle in ("SEP-VAN-01", "SEP-VAN-02", "«Si»", "No autoriza la activación", "10–15 mg/min", "600 mL"):
            self.assertIn(needle, record)


if __name__ == "__main__":
    unittest.main()
