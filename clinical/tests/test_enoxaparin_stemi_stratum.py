"""Boundary tests for the confirmed enoxaparin stratum and the owner-decision record."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import enoxaparin_stemi_stratum as enox
from pediatric_numbers import MAX_PATIENT_WEIGHT_KG, MIN_PATIENT_WEIGHT_KG

CG, FIB = "cockcroft-gault", "fibrinolysis"
RECORD = json.loads((ROOT / "references/owner-decisions-2026-11-29.json").read_text(encoding="utf-8"))
BY_ID = {d["decision_id"]: d for d in RECORD["decisions"]}


class StratumBoundaries(unittest.TestCase):
    def status(self, age, crcl, weight=70, method=CG, context=FIB):
        return enox.resolve(age, crcl, weight, method, context)["status"]

    def test_age_boundary(self):
        self.assertEqual(self.status(74, 25), "OUT_OF_CONFIRMED_STRATUM")
        self.assertEqual(self.status(74.99, 25), "OUT_OF_CONFIRMED_STRATUM")
        self.assertEqual(self.status(75, 25), "OWNER_CONFIRMED_STRATUM")
        self.assertEqual(self.status(76, 25), "OWNER_CONFIRMED_STRATUM")

    def test_renal_boundary_is_at_least_15_and_below_30(self):
        self.assertEqual(self.status(80, 14.9), "NOT_RECOMMENDED_CRCL_BELOW_15")
        self.assertEqual(self.status(80, 15), "OWNER_CONFIRMED_STRATUM")
        self.assertEqual(self.status(80, 29.9), "OWNER_CONFIRMED_STRATUM")
        self.assertEqual(self.status(80, 30), "OUT_OF_CONFIRMED_STRATUM")
        self.assertEqual(self.status(80, 30.1), "OUT_OF_CONFIRMED_STRATUM")

    def test_context_must_be_fibrinolysis(self):
        for context in (None, "primary-pci", "", "FIBRINOLYSIS"):
            self.assertEqual(self.status(80, 20, context=context), "CONTEXT_NOT_COVERED")

    def test_weight_range_is_the_existing_approved_range(self):
        self.assertEqual(self.status(80, 20, MIN_PATIENT_WEIGHT_KG), "OWNER_CONFIRMED_STRATUM")
        self.assertEqual(self.status(80, 20, MAX_PATIENT_WEIGHT_KG), "OWNER_CONFIRMED_STRATUM")
        self.assertEqual(self.status(80, 20, MIN_PATIENT_WEIGHT_KG - 0.1), "WEIGHT_OUT_OF_APPROVED_RANGE")
        self.assertEqual(self.status(80, 20, MAX_PATIENT_WEIGHT_KG + 0.1), "WEIGHT_OUT_OF_APPROVED_RANGE")
        window = BY_ID["DEC-ENOX-STEMI-75-RENAL-01"]["weight_range_kg"]
        self.assertEqual((window["min_inclusive"], window["max_inclusive"]),
                         (MIN_PATIENT_WEIGHT_KG, MAX_PATIENT_WEIGHT_KG))

    def test_regimen_is_one_mg_per_kg_daily_without_bolus(self):
        out = enox.resolve(75, 20, 82, CG, FIB)
        self.assertEqual(out["dose_mg"], 82.0)
        self.assertEqual(out["regimen"], {"dose_mg_per_kg": 1.0, "route": "SC", "interval_h": 24, "iv_bolus": False})
        self.assertEqual(out["rounding"], "UNDEFINED_PENDING_OWNER")
        self.assertNotIn(0.75, out["regimen"].values())

    def test_blocks_without_cockcroft_gault_or_with_bad_input(self):
        for method in (None, "egfr", "CKD-EPI"):
            self.assertEqual(self.status(80, 20, method=method), "BLOCKED_CRCL_METHOD")
        for args in ((None, 20, 70), (80, None, 70), (80, 20, None), (80, 20, 0), (80, 20, -5),
                     (True, 20, 70), (80, float("nan"), 70), ("80", 20, 70), (0, 20, 70)):
            self.assertEqual(enox.resolve(*args, crcl_method=CG, context=FIB)["status"], "MISSING_OR_INVALID_INPUT")

    def test_dose_only_inside_stratum(self):
        for age, crcl in ((70, 20), (80, 45), (80, 10), (80, 30)):
            self.assertIsNone(enox.resolve(age, crcl, 70, CG, FIB)["dose_mg"])


class DecisionRecord(unittest.TestCase):
    def test_statuses_and_not_runtime(self):
        self.assertEqual(RECORD["clinical_status"], "CLINICALLY_PENDING")
        self.assertEqual(RECORD["release_status"], "NO_GO_CLINICAL_RELEASE")
        for decision in RECORD["decisions"]:
            self.assertIs(decision["runtime_enabled"], False)

    def test_explicit_answers(self):
        self.assertEqual(BY_ID["DEC-CAP-DURATION-ATS2025-01"]["response"], "SÍ (explícito)")
        self.assertEqual(BY_ID["DEC-PED-CROUP-DEXA-01"]["response"], "SÍ (explícito)")
        self.assertEqual(BY_ID["DEC-ENOX-STEMI-75-RENAL-01"]["response"], "EXPLICIT_OWNER_INSTRUCTION_CORRECTED")

    def test_colchicine_is_confirmed_not_pending_and_not_asked_again(self):
        colchicine = BY_ID["DEC-COLCHICINE-EU-US-01"]
        self.assertEqual(colchicine["response"], "S\u00cd (expl\u00edcito)")
        self.assertEqual(colchicine["approval_status"], "CONFIRMED_BY_OWNER")
        self.assertIs(colchicine["runtime_enabled"], False)
        self.assertEqual(RECORD["not_decided"], [])
        self.assertIn("DEC-COLCHICINE-EU-US-01", RECORD["do_not_ask_again"])
        self.assertIn("NOT_EVALUABLE", colchicine["jurisdiction_gates"]["PT"])

    def test_enoxaparin_record_matches_resolver(self):
        record = BY_ID["DEC-ENOX-STEMI-75-RENAL-01"]
        self.assertEqual(record["confirmed_regimen"], enox.REGIMEN)
        self.assertEqual(record["context_required"], enox.CONTEXT)
        self.assertEqual(record["crcl_range_ml_min"], {"min_inclusive": enox.CRCL_MIN, "max_exclusive": enox.CRCL_MAX})
        self.assertIn("ACC/AHA", record["primary_reference"])
        self.assertIn("fibrinólisis", record["scope"])

    def test_no_decision_asked_again_is_unanswered(self):
        for decision_id in RECORD["do_not_ask_again"]:
            self.assertNotEqual(BY_ID[decision_id]["response"], "PENDIENTE")


if __name__ == "__main__":
    unittest.main()
