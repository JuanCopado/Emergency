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

    def test_every_reference_is_located_in_the_real_registries_or_declared_absent(self):
        document = drafts.load()
        coexistence = {rule["conflict_id"] for rule in json.loads((ROOT / "references/coexistence-rules.json").read_text(encoding="utf-8"))["rules"]}
        alerts = {rule["rule_id"] for rule in json.loads((ROOT / "references/safety-alert-rules-v4.json").read_text(encoding="utf-8"))["rules"]}
        unique = {}
        for profile in document["profiles"]:
            self.assertEqual([r["id"] for r in profile["linked_references"]], profile["linked_alerts_and_coexistence"])
            for ref in profile["linked_references"]:
                located = ref["id"] in coexistence or ref["id"] in alerts
                self.assertEqual(ref["repo_location"] is not None, located, ref["id"])
                unique[ref["id"]] = located
        summary = document["reference_reconciliation"]
        self.assertEqual(len(unique), summary["unique_references"])
        self.assertEqual(sum(unique.values()), summary["in_repo_registries"])
        self.assertEqual(len(unique) - sum(unique.values()), summary["absent_from_repo"])

    def test_v2_claims_that_the_repository_contradicts_are_recorded_not_adopted(self):
        ids = {c["id"] for c in drafts.load()["reference_reconciliation"]["v2_claims_not_confirmed"]}
        self.assertEqual(ids, {"CONF-01-EAP-PLUS-STEMI-HEMODYNAMIC", "CONF-02-EAP-GTN-PLUS-STEMI-UFH", "CONF-03-STEMI-PLUS-CHRONIC-OAC",
                               "CONF-06-INFECTION-SEPSIS-PLUS-RENAL-IMPAIRMENT", "INTER-QT-PROLONGING-STACK",
                               "DUP-01-PARACETAMOL-IV-STRATIFIED-AND-FLUCLOX-HAGMA"})

    def test_no_duplicate_rule_was_created_and_nothing_was_activated(self):
        coexistence = json.loads((ROOT / "references/coexistence-rules.json").read_text(encoding="utf-8"))["rules"]
        ids = [rule["conflict_id"] for rule in coexistence]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(len(ids), 8)
        self.assertEqual(drafts.load()["reference_reconciliation"]["activated_by_this_reconciliation"], 0)

    def test_colchicine_stays_pending_and_the_three_decisions_stay_locked(self):
        boundary = drafts.load()["owner_decisions_boundary"]
        self.assertEqual(boundary["pending_owner_explicit_approval"], ["DEC-COLCHICINE-EU-US-01"])
        self.assertEqual(set(boundary["confirmed_locked_not_activated_in_runtime"]),
                         {"DEC-ENOX-STEMI-75-RENAL-01", "DEC-CAP-DURATION-ATS2025-01", "DEC-PED-CROUP-DEXA-01"})

    def test_duplicated_reference_is_rejected(self):
        document = copy.deepcopy(drafts.load())
        first = document["profiles"][0]
        first["linked_references"].append(dict(first["linked_references"][0]))
        self.assertTrue(any("duplicated" in e for e in drafts.validate(document)))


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
