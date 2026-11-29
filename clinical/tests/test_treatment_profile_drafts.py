"""Review-only drafts of the 11 treatment/discharge profiles and the contrast of five coexistence rules."""
import copy
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import treatment_profile_drafts as drafts

COEXISTENCE = {r["conflict_id"][:7]: r for r in json.loads((ROOT / "references/coexistence-rules.json").read_text(encoding="utf-8"))["rules"]}
DECISIONS = {d["decision_id"]: d for d in json.loads((ROOT / "references/owner-decisions-2026-11-29.json").read_text(encoding="utf-8"))["decisions"]}


class Drafts(unittest.TestCase):
    def test_committed_drafts_are_valid_and_review_only(self):
        self.assertEqual(drafts.validate(drafts.load()), [])

    def test_activation_is_rejected(self):
        document = copy.deepcopy(drafts.load())
        document["profiles"][0]["runtime_allowed_in_pr152"] = True
        self.assertTrue(any("activated" in e for e in drafts.validate(document)))

    def test_losing_a_discharge_guard_is_rejected(self):
        document = copy.deepcopy(drafts.load())
        document["global_discharge_invariants"] = [x for x in document["global_discharge_invariants"] if "A14" not in x]
        self.assertTrue(any("A14" in e for e in drafts.validate(document)))

    def test_confirmed_decisions_are_consistent_with_the_drafts(self):
        by_id = {p["profile_id"]: p for p in drafts.load()["profiles"]}
        self.assertIn("1 mg/kg SC c/24 h", by_id["tx-stemi-acute-phase-adult"]["owner_decision_incorporated"].replace("SC q24h", "SC c/24 h"))
        self.assertIn("3-5 d", by_id["tx-cap-adult"]["owner_decision_incorporated"])
        self.assertIn("0,6 mg/kg máx 12 mg", by_id["tx-pediatric-croup"]["owner_decision_incorporated"])
        for key in ("DEC-ENOX-STEMI-75-RENAL-01", "DEC-CAP-DURATION-ATS2025-01", "DEC-PED-CROUP-DEXA-01"):
            self.assertIs(DECISIONS[key]["runtime_enabled"], False)

    def test_unresolved_links_are_declared_not_invented(self):
        document = drafts.load()
        known = (ROOT / "references/safety-alert-rules-v4.json").read_text(encoding="utf-8") + (ROOT / "references/coexistence-rules.json").read_text(encoding="utf-8")
        counted = 0
        for profile in document["profiles"]:
            for link in profile["linked_alerts_and_coexistence"]:
                self.assertEqual(link in known, link not in profile["unresolved_links"], link)
            counted += len(profile["unresolved_links"])
        self.assertEqual(counted, document["unresolved_link_count"])


class CoexistenceContrast(unittest.TestCase):
    def test_isolated_rules_stay_isolated_without_canon(self):
        for key in ("CONF-04", "CONF-06", "CONF-08"):
            self.assertEqual(COEXISTENCE[key]["activation"], "isolated", key)
            self.assertEqual(COEXISTENCE[key]["evidence"], [], key)

    def test_active_rules_still_find_their_canon_text(self):
        for key in ("CONF-05", "CONF-07"):
            self.assertTrue(COEXISTENCE[key]["evidence"], key)
            for item in COEXISTENCE[key]["evidence"]:
                text = (ROOT.parent / item["path"]).read_text(encoding="utf-8")
                for needle in item["contains"]:
                    self.assertIn(needle, text, key + ": " + needle)

    def test_guia_maestra_anchor_is_absent_from_the_repository(self):
        # CONF-08 cites GUIA_MAESTRA_V1_PROPUESTA.md; the file is not in the repository, so the rule cannot leave isolation.
        found = [p for base in ("clinical", "docs") for p in (ROOT.parent / base).rglob("GUIA_MAESTRA*")]
        self.assertEqual(found, [])


if __name__ == "__main__":
    unittest.main()
