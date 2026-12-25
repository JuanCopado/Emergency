"""Claude Code revision of 2026-12-25: ICH/SAH profile v2 (HIC-10) and the AHA/ASA 2026 source (HIC-03). Accepted as reference, not activated."""
import hashlib
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402
import profile_integration_readiness as readiness  # noqa: E402

MANIFEST = json.loads((ROOT / "references/claude-profile-revisions-20261225-hic.json").read_text(encoding="utf-8"))
REVISION = MANIFEST["revisions"][0]
DIRECTORY = ROOT / "references" / REVISION["dir"]
BASE, CURRENT = (json.loads((DIRECTORY / REVISION[key]).read_text(encoding="utf-8")) for key in ("base_file", "file"))


def _strata(profile):
    return profile["treatment_and_pharmacological_preparation"]["regimen_strata_mutually_exclusive"]


class IchProfileV2(unittest.TestCase):
    def test_v2_is_hash_pinned_review_only_and_the_current_candidate(self):
        self.assertEqual(len(MANIFEST["revisions"]), 1)
        self.assertIs(MANIFEST["runtime_allowed"], False)
        for name, digest in ((REVISION["file"], REVISION["sha256"]), (REVISION["base_file"], REVISION["base_sha256"])):
            self.assertEqual(hashlib.sha256((DIRECTORY / name).read_bytes()).hexdigest(), digest, name)
        self.assertEqual((DIRECTORY / REVISION["file"]).stat().st_size, REVISION["bytes"])
        note = CURRENT["claude_code_revision"]
        self.assertIn("NOT a Gemini delivery", note["authored_by"])
        self.assertEqual((note["owner_clinical_acceptance"], REVISION["owner_clinical_acceptance"]), ("HIC-10_V2_ACCEPTED_AS_REFERENCE_2026-12-25",) * 2)
        self.assertIs(note["runtime_allowed"], False)
        self.assertEqual(CURRENT["clinical_status"], "CLINICALLY_PENDING")
        for flag in ("runtime_allowed_in_pr152", "automatic_discharge_allowed", "iv_to_home_promotion_allowed", "cross_country_smpc_extrapolation_allowed"):
            self.assertIs(CURRENT[flag], False, flag)
        self.assertEqual(readiness.detect_defects(CURRENT), [])
        row = next(r for r in closure.p1_batches_report(batches=(3,))["profiles"] if r["profile_id"] == REVISION["profile_id"])
        self.assertEqual((row["file"], row["structural_problems"], row["material_blockers"]), (REVISION["file"], [], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"]))

    def test_sah_drugs_products_and_spanish_portuguese_adapters_are_unchanged(self):
        self.assertEqual(_strata(CURRENT)[1], _strata(BASE)[1])
        old, new = (_strata(p)[0]["medications"] for p in (BASE, CURRENT))
        self.assertEqual(new[1], old[1])
        drugs = old[0]["regimen"][old[0]["regimen"].index("**Labetalol IV**"):]
        self.assertTrue(new[0]["regimen"].endswith(drugs))
        adapters = "national_pharmacological_and_regulatory_adapters"
        for country in ("ES", "PT", "UK_REFERENCE"):
            self.assertEqual(CURRENT[adapters][country], BASE[adapters][country])

    def test_the_two_blood_pressure_positions_stay_apart_and_none_is_selected(self):
        regimen = _strata(CURRENT)[0]["medications"][0]["regimen"]
        us, europe = regimen.split("**Europa (ESO/EANS 2025")
        for text in ("sin elegir una", "en `30–60 min` desde el inicio del tratamiento (1/A)", "**Tardar más de `1 h`** si PAS `> 220`"):
            self.assertIn(text, us)
        self.assertNotIn("70 mmHg", us)
        for text in ("**PAS `< 140 mmHg`**", "evitar un descenso `> 70 mmHg`", "no bajar activamente de `110 mmHg`"):
            self.assertIn(text, europe)

    def test_the_2022_guideline_and_us_andexanet_are_gone(self):
        clinical = json.dumps({k: v for k, v in CURRENT.items() if k != "claude_code_revision"}, ensure_ascii=False)
        for stale in ("AHA/ASA 2022", "STR.0000000000000407", "AHA-ASA 2022", "> 3 cm", "Clase I)", "Andexxa"):
            self.assertNotIn(stale, clinical, stale)
        self.assertIn("andexanet_us", CURRENT["national_pharmacological_and_regulatory_adapters"]["US"]["localized_unavailability_restrictions"])
        self.assertEqual([len(p["test_cases"]) for p in (BASE, CURRENT)], [7, 10])


class IchSource(unittest.TestCase):
    def test_both_hypertension_modules_point_to_the_2026_guideline(self):
        catalog = json.loads((ROOT / "references/evidence-sources.json").read_text(encoding="utf-8"))
        self.assertNotIn("src-aha-ich-2022", {s["source_id"] for s in catalog["sources"]})
        for module in ("hypertensive-emergencies", "iv-antihypertensive-selection", "spontaneous-intracerebral-hemorrhage"):
            self.assertIn("src-aha-ich-2026", {s["source_id"] for s in catalog["module_sources"][module]}, module)


if __name__ == "__main__":
    unittest.main()
