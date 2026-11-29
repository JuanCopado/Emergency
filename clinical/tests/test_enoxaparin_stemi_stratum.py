"""Boundary tests for the confirmed enoxaparin stratum and the owner-decision record."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import enoxaparin_stemi_stratum as enox

CG = "cockcroft-gault"
RECORD = json.loads((ROOT / "references/owner-decisions-2026-11-29.json").read_text(encoding="utf-8"))


class StratumBoundaries(unittest.TestCase):
    def status(self, age, crcl, weight=70, method=CG):
        return enox.resolve(age, crcl, weight, method)["status"]

    def test_age_boundary(self):
        self.assertEqual(self.status(74, 25), "OUT_OF_CONFIRMED_STRATUM")
        self.assertEqual(self.status(74.99, 25), "OUT_OF_CONFIRMED_STRATUM")
        self.assertEqual(self.status(75, 25), "OWNER_CONFIRMED_STRATUM")
        self.assertEqual(self.status(76, 25), "OWNER_CONFIRMED_STRATUM")

    def test_renal_boundary(self):
        self.assertEqual(self.status(80, 14.9), "NOT_RECOMMENDED_CRCL_BELOW_15")
        self.assertEqual(self.status(80, 15), "OWNER_CONFIRMED_STRATUM")
        self.assertEqual(self.status(80, 30), "OWNER_CONFIRMED_STRATUM")
        self.assertEqual(self.status(80, 30.1), "OUT_OF_CONFIRMED_STRATUM")

    def test_regimen_is_one_mg_per_kg_daily_without_bolus(self):
        out = enox.resolve(75, 20, 82, CG)
        self.assertEqual(out["dose_mg"], 82.0)
        self.assertEqual(out["regimen"], {"dose_mg_per_kg": 1.0, "route": "SC", "interval_h": 24, "iv_bolus": False})
        self.assertEqual(out["rounding"], "UNDEFINED_PENDING_OWNER")
        self.assertNotIn(0.75, out["regimen"].values())

    def test_blocks_without_cockcroft_gault_or_with_bad_input(self):
        for method in (None, "egfr", "CKD-EPI"):
            self.assertEqual(self.status(80, 20, method=method), "BLOCKED_CRCL_METHOD")
        for args in ((None, 20, 70), (80, None, 70), (80, 20, None), (80, 20, 0), (80, 20, -5),
                     (True, 20, 70), (80, float("nan"), 70), ("80", 20, 70), (0, 20, 70)):
            self.assertEqual(enox.resolve(*args, crcl_method=CG)["status"], "MISSING_OR_INVALID_INPUT")

    def test_dose_only_inside_stratum(self):
        for age, crcl in ((70, 20), (80, 45), (80, 10)):
            self.assertIsNone(enox.resolve(age, crcl, 70, CG)["dose_mg"])


class DecisionRecord(unittest.TestCase):
    def test_statuses_and_not_runtime(self):
        self.assertEqual(RECORD["clinical_status"], "CLINICALLY_PENDING")
        self.assertEqual(RECORD["release_status"], "NO_GO_CLINICAL_RELEASE")
        for decision in RECORD["decisions"]:
            self.assertIs(decision["runtime_enabled"], False)
        self.assertEqual(len(RECORD["decisions"]), 3)

    def test_enoxaparin_record_matches_resolver(self):
        record = next(d for d in RECORD["decisions"] if d["decision_id"] == "DEC-ENOX-STEMI-75-RENAL-01")
        self.assertEqual(record["confirmed_regimen"], enox.REGIMEN)
        self.assertIn("ACC/AHA", record["primary_reference"])

    def test_unconfirmed_croup_is_not_recorded_as_decided(self):
        ids = {d["decision_id"] for d in RECORD["decisions"]}
        self.assertNotIn("DEC-PED-CROUP-DEXA-01", ids)
        self.assertEqual(RECORD["not_decided"][0]["decision_id"], "DEC-PED-CROUP-DEXA-01")


if __name__ == "__main__":
    unittest.main()
