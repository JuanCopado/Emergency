"""Claude Code revision of 2026-12-26: ICH/SAH profile v3 (HSA-03 to HSA-11). Accepted as reference, not activated."""
import hashlib
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402
import profile_integration_readiness as readiness  # noqa: E402

MANIFEST = json.loads((ROOT / "references/claude-profile-revisions-20261226-hsa.json").read_text(encoding="utf-8"))
REVISION = MANIFEST["revisions"][0]
DIRECTORY = ROOT / "references" / REVISION["dir"]
BASE, CURRENT = (json.loads((DIRECTORY / REVISION[key]).read_text(encoding="utf-8")) for key in ("base_file", "file"))
ADAPTERS = "national_pharmacological_and_regulatory_adapters"


def _strata(profile):
    return profile["treatment_and_pharmacological_preparation"]["regimen_strata_mutually_exclusive"]


def _cases(profile):
    return {case["case_id"]: case for case in profile["test_cases"]}


NIMODIPINE, PRESSURE = _strata(CURRENT)[1]["medications"]


class SahProfileV3(unittest.TestCase):
    def test_v3_is_hash_pinned_review_only_and_the_current_candidate(self):
        self.assertEqual(len(MANIFEST["revisions"]), 1)
        self.assertIs(MANIFEST["runtime_allowed"], False)
        for name, digest in ((REVISION["file"], REVISION["sha256"]), (REVISION["base_file"], REVISION["base_sha256"])):
            self.assertEqual(hashlib.sha256((DIRECTORY / name).read_bytes()).hexdigest(), digest, name)
        self.assertEqual((DIRECTORY / REVISION["file"]).stat().st_size, REVISION["bytes"])
        note = CURRENT["claude_code_revision"]
        self.assertIn("NOT a Gemini delivery", note["authored_by"])
        self.assertEqual((note["owner_clinical_acceptance"], REVISION["owner_clinical_acceptance"]), ("HSA-11_V3_ACCEPTED_AS_REFERENCE_2026-12-26",) * 2)
        self.assertIs(note["runtime_allowed"], False)
        self.assertEqual(CURRENT["clinical_status"], "CLINICALLY_PENDING")
        for flag in ("runtime_allowed_in_pr152", "automatic_discharge_allowed", "iv_to_home_promotion_allowed", "cross_country_smpc_extrapolation_allowed"):
            self.assertIs(CURRENT[flag], False, flag)
        self.assertEqual(readiness.detect_defects(CURRENT), [])
        row = next(r for r in closure.p1_batches_report(batches=(3,))["profiles"] if r["profile_id"] == REVISION["profile_id"])
        self.assertEqual((row["file"], row["structural_problems"], row["material_blockers"]), (REVISION["file"], [], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"]))

    def test_the_ich_part_and_the_nimodipine_dose_are_unchanged(self):
        self.assertEqual(_strata(CURRENT)[0], _strata(BASE)[0])
        measures = [p["treatment_and_pharmacological_preparation"]["initial_measures"] for p in (BASE, CURRENT)]
        self.assertEqual(measures[1][:-1], measures[0])
        self.assertEqual(CURRENT[ADAPTERS]["UK_REFERENCE"], BASE[ADAPTERS]["UK_REFERENCE"])
        self.assertTrue(NIMODIPINE["regimen"].startswith("**Nimodipino ENTERAL: `60 mg` cada `4 horas`**"))

    def test_the_two_blood_pressure_positions_stay_apart_and_none_is_selected(self):
        us, europe = PRESSURE["regimen"].split("**Europa (ESO/EANS/ESMINT 2026")
        self.assertIn("sin elegir una", us)
        self.assertIn("sin objetivo numérico", us)
        self.assertNotIn("`160 mmHg`", us)
        for text in ("sin recomendación basada en evidencia", "consenso de expertos (11/13)", "`160–180 mmHg`", "más del `10 %` en las primeras `2 h`"):
            self.assertIn(text.lower(), europe.lower())
        clinical = json.dumps({k: v for k, v in CURRENT.items() if k != "claude_code_revision"}, ensure_ascii=False)
        for stale in ("< 160 mmHg", "PA < 160", "PAS > 160 mmHg", "supervivencia", "Nimotop CIMA 58074"):
            self.assertNotIn(stale, clinical, stale)

    def test_two_hourly_split_is_not_proposed_and_the_spanish_minimum_interval_is_kept(self):
        self.assertNotIn("dividir a", NIMODIPINE["regimen"])
        self.assertIn("El fraccionamiento de `30 mg` cada `2 h` no se propone", NIMODIPINE["regimen"])
        self.assertIn("nunca inferior a `4 h`", NIMODIPINE["regimen"])
        self.assertIn("No proponer", _cases(CURRENT)["SAH-BND-01"]["expected"])

    def test_the_annulled_spanish_product_is_replaced_and_labels_do_not_cross_countries(self):
        sources = {source["id"] for source in CURRENT["primary_sources"]}
        self.assertNotIn("CIMA-58074-NIMOTOP", sources)
        self.assertLessEqual({"CIMA-84780-58780-NIMODIPINO-ORAL", "CIMA-67042-NIMODIPINO-IV", "ESO-EANS-ESMINT-2026-ASAH"}, sources)
        spain, usa = CURRENT[ADAPTERS]["ES"], CURRENT[ADAPTERS]["US"]
        self.assertNotIn("Nimotop", " ".join(spain["verified_products"]))
        self.assertEqual(spain["localized_unavailability_restrictions"]["nimotop_es"]["status"], "MEDICAMENTO_ANULADO_2026-12-03")
        self.assertNotIn("cirrosis", " ".join(spain["verified_products"]))
        self.assertNotIn("CIMA", " ".join(usa["verified_products"]))
        self.assertEqual(CURRENT[ADAPTERS]["PT"]["verified_products"], [])

    def test_oral_alert_does_not_catch_the_authorised_infusion_and_no_rate_is_given(self):
        self.assertIn("presentaciones orales", NIMODIPINE["critical_black_box_route_guard"])
        self.assertIn("JAMÁS debe administrarse por vía intravenosa", NIMODIPINE["critical_black_box_route_guard"])
        self.assertIn("aquí no se fija velocidad", NIMODIPINE["regimen"])
        for unit in ("mL/h", "mg/h", "mcg/kg"):
            self.assertNotIn(unit, json.dumps(NIMODIPINE, ensure_ascii=False), unit)

    def test_contraindications_are_listed_by_product_and_discrepancies_stay_visible(self):
        table = NIMODIPINE["contraindications_and_interactions_by_product"]
        spain = " ".join(table["ES_CIMA_84780_58780_tablets"]["contraindications_4_3"])
        for text in ("rifampicina", "fenobarbital", "fenitoína", "carbamazepina", "insuficiencia hepática grave", "edema cerebral generalizado", "hipertensión intracraneal severa"):
            self.assertIn(text, spain)
        self.assertEqual(len(table["visible_discrepancies"]), 2)
        self.assertIn("no un bloqueo automático", table["visible_discrepancies"][0])
        self.assertEqual([len(p["test_cases"]) for p in (BASE, CURRENT)], [10, 16])


class LumbarCsfNote(unittest.TestCase):
    def test_module_note_names_its_source_and_includes_edema(self):
        text = (ROOT / "modules/neurologic.md").read_text(encoding="utf-8").split("## headache-sah")[1].split("\n## ")[0]
        self.assertIn("obstructive hydrocephalus, significant cerebral edema or a space-occupying hematoma", text)
        self.assertIn("ESO/EANS/ESMINT 2026 PICO 7 supporting text states the contraindication", text)


if __name__ == "__main__":
    unittest.main()
