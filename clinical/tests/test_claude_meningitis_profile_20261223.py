"""Claude Code revision v2 of the adult meningitis profile (2026-12-23): review-only vancomycin maximum in 24 h; the Gemini v1 file stays byte for byte."""
import hashlib
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402

PID = "tx-acute-bacterial-meningitis-adult"
MANIFEST = json.loads((ROOT / "references/claude-profile-revisions-20261223.json").read_text(encoding="utf-8"))
(REVISION,) = (r for r in MANIFEST["revisions"] if r["profile_id"] == PID)
DIRECTORY = ROOT / "references" / REVISION["dir"]
ROW = next(r for r in closure.p1_batches_report(batches=(2,))["profiles"] if r["profile_id"] == PID)
BASE, CURRENT = (json.loads((DIRECTORY / name).read_text(encoding="utf-8")) for name in (REVISION["base_file"], REVISION["file"]))
MAX_24H_MG, MAX_24H_WITHOUT_LEVELS_MG = 4000, 3000


def _medications(profile):
    return [m for s in profile["treatment_and_pharmacological_preparation"]["regimen_strata_mutually_exclusive"] for m in s["medications"]]


class MeningitisProfile(unittest.TestCase):
    def test_revision_is_hash_pinned_review_only_and_keeps_its_base(self):
        self.assertEqual((ROW["file"], ROW["structural_problems"], ROW["material_blockers"]), (REVISION["superseded_by_file"], [], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"]))
        for name, digest in ((REVISION["file"], REVISION["sha256"]), (REVISION["base_file"], REVISION["base_sha256"])):
            self.assertEqual(hashlib.sha256((DIRECTORY / name).read_bytes()).hexdigest(), digest, name)
        note = CURRENT["claude_code_revision"]
        self.assertIn("NOT a Gemini delivery", note["authored_by"])
        self.assertIs(note["runtime_allowed"], False)
        self.assertEqual((note["owner_clinical_acceptance"], note["owner_response_literal"]), (REVISION["owner_clinical_acceptance"], "Si"))
        for flag in ("runtime_allowed_in_pr152", "automatic_discharge_allowed", "iv_to_home_promotion_allowed"):
            self.assertIs(CURRENT[flag], False, flag)

    def test_every_regimen_with_vancomycin_states_the_maximum(self):
        regimens = [m["regimen"] for m in _medications(CURRENT) if "**Vancomicina IV" in m["regimen"]]
        self.assertEqual(len(regimens), 3)
        for regimen in regimens:
            for needle in ("`4 g`", "`3 g`", "24 h", "si no se pueden medir niveles", "función renal normal"):
                self.assertIn(needle, regimen)
        for needle in ("(máx `2 g/dosis`, `<= 10 mg/min`)", "**La carga cuenta en el total de las primeras 24 h**", "este perfil no propone más dosis: decisión de Infecciosas o UCI"):
            self.assertIn(needle, regimens[0])

    def test_boundary_cases_follow_the_accepted_arithmetic(self):
        cases = {c["case_id"]: c for c in CURRENT["test_cases"]}
        every_8h = cases["MEN-BND-03"]
        total = every_8h["input"]["weight_kg"] * every_8h["input"]["proposed_mg_per_kg"] * 24 // every_8h["input"]["interval_h"]
        self.assertGreater(total, MAX_24H_MG)
        self.assertIn(f"`{total} mg`", every_8h["expected"])
        for case_id, cap, allowed in (("MEN-BND-04", MAX_24H_MG, True), ("MEN-NEG-03", MAX_24H_WITHOUT_LEVELS_MG, False)):
            given, expected = cases[case_id]["input"], cases[case_id]["expected"]
            total = given["loading_dose_mg"] + given["proposed_dose_mg"]
            self.assertIs(given["vancomycin_levels_available"], cap == MAX_24H_MG)
            self.assertIs(total <= cap, allowed, case_id)
            self.assertIn(f"`{total} mg`", expected)
        given, expected = cases["MEN-NEG-03"]["input"], cases["MEN-NEG-03"]["expected"]
        left = MAX_24H_WITHOUT_LEVELS_MG - given["loading_dose_mg"]
        self.assertIn(f"Quedan `{left} mg`", expected)
        self.assertIn(f"`{left / given['weight_kg']} mg/kg`".replace(".", ","), expected)
        self.assertIn("el perfil no propone más dosis", cases["MEN-BND-05"]["expected"])

    def test_v2_changes_nothing_else_from_v1(self):
        old, new = json.loads(json.dumps(BASE)), json.loads(json.dumps(CURRENT))
        for profile in (old, new):
            for key in ("profile_version", "self_review_disclosure", "claude_code_revision"):
                profile.pop(key, None)
        for before, after in zip(_medications(old), _medications(new), strict=True):
            if before["regimen"] != after["regimen"]:
                self.assertIn("**Vancomicina IV", before["regimen"])
                self.assertIn("MDV-0", after["regimen"])
                after["regimen"] = before["regimen"]
        matrix = new["international_clinical_core"]["guideline_discrepancy_resolution_matrix"]
        self.assertIn("la carga cuenta en las primeras 24 h (MDV-03, inferencia de seguridad)", matrix.pop()["evidence_based_resolution"])
        for old_list, new_list, added in ((old["primary_sources"], new["primary_sources"], 3), (old["required_inputs"], new["required_inputs"], 2), (old["test_cases"], new["test_cases"], 4),
                                          (old["monitoring_reassessment_and_disposition"]["monitoring"], new["monitoring_reassessment_and_disposition"]["monitoring"], 1)):
            self.assertEqual(len(new_list) - len(old_list), added)
            del new_list[len(old_list):]
        self.assertEqual(old, new)

    def test_record_and_app_text_state_the_accepted_limits(self):
        record = (ROOT.parent / REVISION["record"]).read_text(encoding="utf-8")
        for needle in ("MDV-01", "MDV-02", "MDV-03", "«Si»", "No autoriza la activación", "Inferencia de seguridad", "solo al adulto"):
            self.assertIn(needle, record)
        app = (ROOT.parent / "app/src/treatment-plans/sncB.ts").read_text(encoding="utf-8")
        self.assertIn("en meningitis del adulto con función renal normal 4 g, o 3 g si no se pueden medir niveles", app)


if __name__ == "__main__":
    unittest.main()
