"""Claude Code revision of 2026-12-26: ICH/SAH profile v4 (HSA-12 to HSA-15). Accepted as reference, not activated."""
import hashlib
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402
import profile_integration_readiness as readiness  # noqa: E402

MANIFEST = json.loads((ROOT / "references/claude-profile-revisions-20261226-hsa-v4.json").read_text(encoding="utf-8"))
REVISION = MANIFEST["revisions"][0]
DIRECTORY = ROOT / "references" / REVISION["dir"]
BASE, CURRENT = (json.loads((DIRECTORY / REVISION[key]).read_text(encoding="utf-8")) for key in ("base_file", "file"))
ADAPTERS = "national_pharmacological_and_regulatory_adapters"


def _strata(profile):
    return profile["treatment_and_pharmacological_preparation"]["regimen_strata_mutually_exclusive"]


NIMODIPINE, PRESSURE = _strata(CURRENT)[1]["medications"]


class SahProfileV4(unittest.TestCase):
    def test_v4_is_hash_pinned_review_only_and_the_current_candidate(self):
        self.assertIs(MANIFEST["runtime_allowed"], False)
        for name, digest in ((REVISION["file"], REVISION["sha256"]), (REVISION["base_file"], REVISION["base_sha256"])):
            self.assertEqual(hashlib.sha256((DIRECTORY / name).read_bytes()).hexdigest(), digest, name)
        self.assertEqual((DIRECTORY / REVISION["file"]).stat().st_size, REVISION["bytes"])
        note = CURRENT["claude_code_revision"]
        self.assertIn("NOT a Gemini delivery", note["authored_by"])
        self.assertEqual((note["owner_clinical_acceptance"], REVISION["owner_clinical_acceptance"]), ("HSA-12_TO_HSA-15_V4_ACCEPTED_AS_REFERENCE_2026-12-26",) * 2)
        self.assertEqual(REVISION["owner_response_literal"], "SÍ a HSA-12 a HSA-15")
        self.assertIs(note["runtime_allowed"], False)
        self.assertEqual(CURRENT["clinical_status"], "CLINICALLY_PENDING")
        for flag in ("runtime_allowed_in_pr152", "automatic_discharge_allowed", "iv_to_home_promotion_allowed", "cross_country_smpc_extrapolation_allowed"):
            self.assertIs(CURRENT[flag], False, flag)
        self.assertEqual(readiness.detect_defects(CURRENT), [])
        row = next(r for r in closure.p1_batches_report(batches=(3,))["profiles"] if r["profile_id"] == REVISION["profile_id"])
        self.assertEqual((row["file"], row["structural_problems"], row["material_blockers"]), (REVISION["file"], [], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"]))

    def test_regimens_only_gain_the_accepted_text_and_lose_elgadil(self):
        old_ich, new_ich = (_strata(p)[0]["medications"] for p in (BASE, CURRENT))
        self.assertEqual(new_ich[0]["regimen"], old_ich[0]["regimen"].replace("`Elgadil CIMA 60241` / ", ""))
        self.assertEqual(new_ich[1:], old_ich[1:])
        old_nimodipine, old_pressure = _strata(BASE)[1]["medications"]
        self.assertEqual(NIMODIPINE["regimen"], old_nimodipine["regimen"])
        self.assertEqual(NIMODIPINE["critical_black_box_route_guard"], old_nimodipine["critical_black_box_route_guard"])
        added = re.search(r"\*\*Si el paciente recibe nimodipino:\*\*.*?intentar mantener el nimodipino\. ", PRESSURE["regimen"]).group()
        self.assertEqual(PRESSURE["regimen"].replace(added, ""), old_pressure["regimen"])
        self.assertNotRegex(added, r"\d+(?:[.,]\d+)?\s*(?:mg|mcg|mL|mmHg)")

    def test_interactions_stay_with_their_product_and_country(self):
        table = NIMODIPINE["contraindications_and_interactions_by_product"]
        tablets = " ".join(table["ES_CIMA_84780_58780_tablets"]["interactions_4_5"])
        for text in ("evitar la asociación con betabloqueantes (incluye labetalol)", "nicardipino y clevidipino", "si es imprescindible, vigilancia estrecha", "alfabloqueantes (incluye urapidil)"):
            self.assertIn(text, tablets)
        infusion = " ".join(table["ES_CIMA_67042_iv_solution"]["interactions_4_5"])
        self.assertIn("descompensar una insuficiencia cardiaca", infusion)
        self.assertNotIn("evitar", infusion)
        self.assertNotIn("evitar la asociación", " ".join(table["US_labels"]))
        self.assertIn("ajustar el antihipertensivo", table["US_labels"][-1])

    def test_labetalol_is_a_warning_and_the_antihypertensive_is_reduced_first(self):
        self.assertIn("no un bloqueo automático", NIMODIPINE["contraindications_and_interactions_by_product"]["visible_discrepancies"][-1])
        cases = {case["case_id"]: case["expected"] for case in CURRENT["test_cases"]}
        self.assertEqual(CURRENT["test_cases"][:-3], BASE["test_cases"])
        self.assertTrue(cases["SAH-BND-05"].startswith("AVISO, no bloqueo automático"))
        self.assertTrue(cases["SAH-BND-06"].startswith("Reducir o suspender primero el antihipertensivo e intentar mantener el nimodipino"))
        self.assertIn("insuficiencia cardiaca", cases["SAH-BND-07"])
        self.assertIn("ninguna fuente lo escribe", " ".join(CURRENT["claude_code_revision"]["inferences"]))

    def test_elgadil_is_only_named_as_revoked(self):
        profile = json.loads(json.dumps({k: v for k, v in CURRENT.items() if k not in ("claude_code_revision", "self_review_disclosure")}))
        notice = profile[ADAPTERS]["ES"]["localized_unavailability_restrictions"].pop("elgadil_es")
        self.assertEqual(notice["status"], "MEDICAMENTO_REVOCADO_2025-01-14")
        text = json.dumps(profile, ensure_ascii=False)
        self.assertNotIn("Elgadil", text)
        self.assertNotIn("60241", text)
        self.assertIn("CIMA 76741", text)


class NimodipineInteractionInModule(unittest.TestCase):
    def test_module_carries_the_accepted_warning(self):
        text = (ROOT / "modules/neurologic.md").read_text(encoding="utf-8").split("## headache-sah")[1].split("\n## ")[0]
        self.assertIn("ask to avoid beta-blockers (such as labetalol) and other calcium antagonists (such as nicardipine), unless they are essential and with close monitoring", text)
        self.assertIn("If hypotension appears, review the antihypertensive first.", text)


if __name__ == "__main__":
    unittest.main()
