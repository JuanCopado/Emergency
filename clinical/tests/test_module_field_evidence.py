import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import module_field_evidence as audit  # noqa: E402

STORED = json.loads(audit.STORED.read_text(encoding="utf-8"))


class FieldEvidence(unittest.TestCase):
    def test_stored_report_equals_the_regenerated_one(self):
        self.assertEqual(STORED, audit.build())

    def test_every_module_is_audited_once_and_totals_add_up(self):
        ids = [r["module_id"] for r in STORED["modules"]]
        self.assertEqual(len(ids), 132)
        self.assertEqual(len(set(ids)), 132)
        self.assertEqual(STORED["totals"]["dose_statements"], sum(r["dose_statements"] for r in STORED["modules"]))
        self.assertEqual(sum(STORED["totals"]["by_support"].values()), 132)

    def test_a_pending_field_never_blocks_the_whole_module_and_is_listed_by_text(self):
        for r in STORED["modules"]:
            self.assertEqual(len(r["pending_evidence_fields"]), r["dose_statements"] - r["cited"], r["module_id"])
            self.assertNotIn("blocked", r)  # the report carries no module-level block flag

    def test_detector_separates_cited_from_uncited_dose_statements(self):
        dose = audit.DOSE.search
        self.assertTrue(dose("Hydrocortisone 200 mg IV per 24 h"))
        self.assertFalse(dose("Reassess airway and breathing"))
        self.assertTrue(audit.CITATION.search("see [SSC](https://sccm.org/x) 50 mg"))
        self.assertTrue(audit.CITATION.search("per ATS 2025 give 5 days"))
        self.assertFalse(audit.CITATION.search("give 50 mg now"))

    def test_nothing_is_activated_or_promoted(self):
        self.assertEqual(STORED["clinical_status"], "CLINICALLY_PENDING")
        self.assertEqual(STORED["release_status"], "NO_GO_CLINICAL_RELEASE")


if __name__ == "__main__":
    unittest.main()
