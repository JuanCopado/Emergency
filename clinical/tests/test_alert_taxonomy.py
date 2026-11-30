import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import alert_taxonomy as tax
import safety_alert_rules as rules


class Taxonomy(unittest.TestCase):
    def test_every_registry_rule_has_one_or_two_known_kinds(self):
        items = tax.classification()
        self.assertEqual(len(items), len(rules.registry()["rules"]))
        for item in items:
            self.assertTrue(item["kinds"] and set(item["kinds"]) <= set(tax.KINDS) - {"insufficient_data", "precaution"}, item)
            self.assertEqual(item["primary_kind"], item["kinds"][0])

    def test_distinct_regimens_keep_distinct_kinds(self):
        by_id = {c["rule_id"]: c["kinds"] for c in tax.classification()}
        self.assertEqual(by_id["ALR-ALLERGY-BETALACTAM-R1"], ["contraindication"])
        self.assertEqual(by_id["INTER-COLCHICINE-CYP3A4-PGP"], ["interaction"])
        self.assertEqual(by_id["DUP-03-THERAPEUTIC-ANTICOAG-OVERLAP"], ["duplication"])
        self.assertEqual(by_id["DUP-02-DUAL-NSAID-KETOROLAC-SCOPED"], ["duplication", "contraindication"])
        self.assertEqual(by_id["DUP-05-VERAPAMIL-BB-AND-MIDAZOLAM-OPIOID-SPLIT"], ["contraindication", "interaction"])

    def test_unknown_category_fails_closed(self):
        with self.assertRaises(ValueError):
            tax.kinds_for_category("made-up")

    def test_missing_facts_are_insufficient_data_never_clear(self):
        state = tax.check_state("DUP-03-THERAPEUTIC-ANTICOAG-OVERLAP", {})
        self.assertEqual((state["state"], state["kind"], state["clear"]), ("insufficient_data", "insufficient_data", False))
        self.assertEqual(state["missing_facts"], rules_required("DUP-03-THERAPEUTIC-ANTICOAG-OVERLAP"))
        partial = tax.check_state("DUP-03-THERAPEUTIC-ANTICOAG-OVERLAP", {rules_required("DUP-03-THERAPEUTIC-ANTICOAG-OVERLAP")[0]: "apixaban"})
        self.assertNotIn(rules_required("DUP-03-THERAPEUTIC-ANTICOAG-OVERLAP")[0], partial["missing_facts"])
        self.assertEqual(tax.check_state("DUP-03-THERAPEUTIC-ANTICOAG-OVERLAP", {k: "unknown" for k in rules_required("DUP-03-THERAPEUTIC-ANTICOAG-OVERLAP")})["state"], "insufficient_data")

    def test_complete_facts_are_not_a_clearance_while_no_rule_is_admitted(self):
        facts = {k: "x" for k in rules_required("DUP-03-THERAPEUTIC-ANTICOAG-OVERLAP")}
        state = tax.check_state("DUP-03-THERAPEUTIC-ANTICOAG-OVERLAP", facts)
        self.assertEqual(state["state"], "rule_not_admitted")
        self.assertIs(state["clear"], False)

    def test_zero_and_false_are_values_not_missing(self):
        names = rules_required("ALR-ALLERGY-BETALACTAM-R1")
        state = tax.check_state("ALR-ALLERGY-BETALACTAM-R1", {names[0]: 0, **{n: False for n in names[1:]}})
        self.assertEqual(state["missing_facts"], [])

    def test_unknown_rule_is_refused(self):
        with self.assertRaises(ValueError):
            tax.check_state("NOPE", {})

    def test_status_exposes_kinds_and_stays_review_only(self):
        status = rules.status()
        self.assertEqual(status["active_rules"], 0)
        self.assertIs(status["alerts_emitted"], False)
        for item in status["review_only_rules"]:
            self.assertTrue(item["alert_kinds"])
            self.assertIs(item["runtime_allowed"], False)


def rules_required(rule_id):
    return list(next(r for r in rules.registry()["rules"] if r["rule_id"] == rule_id)["required_facts"])


if __name__ == "__main__":
    unittest.main()
