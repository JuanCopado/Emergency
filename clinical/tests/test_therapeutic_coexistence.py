"""Coexistence reconciliation: only rules backed by the approved canon are active; the rest stay isolated."""
from copy import deepcopy
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import therapeutic_coexistence as coexistence
from therapeutic_flow import generate
from test_therapeutic_flow import request


class CoexistenceTests(unittest.TestCase):
    def test_eight_rules_with_the_expected_activation(self):
        status={row["conflict_id"].split("-")[1]:row["activation"] for row in coexistence.rule_status()}
        self.assertEqual(status,{"01":"isolated_draft_not_admitted","02":"isolated_draft_not_admitted","03":"isolated_draft_not_admitted",
            "04":"isolated","05":"active_in_acute_calculator","06":"isolated","07":"active_as_reference_guard","08":"isolated"})

    def test_active_rules_carry_canon_evidence_and_isolated_ones_a_reason(self):
        for row in coexistence.rule_status():
            if row["activation"] in coexistence.ACTIVE:
                self.assertTrue(row["evidence_paths"],row["conflict_id"])
            else:
                self.assertTrue(row["reason"].strip())

    def test_a_rule_whose_canon_text_disappears_is_isolated(self):
        registry=coexistence.registry()
        for rule in registry["rules"]:
            if rule["conflict_id"].startswith("CONF-05"):
                rule["evidence"][0]["contains"]=["TEXT_THAT_IS_NOT_IN_THE_CANON"]
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/"rules.json";path.write_text(json.dumps(registry))
            with patch.object(coexistence,"REGISTRY",path):
                status={row["conflict_id"].split("-")[1]:row["activation"] for row in coexistence.rule_status()}
        self.assertEqual(status["05"],"isolated");self.assertEqual(status["07"],"active_as_reference_guard")

    def test_flow_reports_reconciliation_only_when_coexisting_diagnoses_are_declared(self):
        plain=generate(request())
        self.assertNotIn("reconciliation",plain["flow"])
        declared=request();declared["facts"]={"coexisting_diagnoses":["Chronic kidney disease"]}
        flow=generate(declared)["flow"]
        block=flow["reconciliation"]
        self.assertEqual(block["confirmed_coexisting"],["Chronic kidney disease"])
        self.assertFalse(block["differential_hypotheses_merged"]);self.assertEqual(block["evaluation_state"],"not_evaluable_missing_data")
        self.assertEqual(len(block["rules"]),8)
        self.assertTrue(any(a["code"]=="COEXISTING_RECONCILIATION_REQUIRED" for a in flow["alerts"]))

    def test_the_flow_revision_changes_with_the_registry(self):
        from therapeutic_flow import revision
        before=revision()
        real=Path(coexistence.__file__).resolve().parents[1]/"references/coexistence-rules.json"
        read=Path.read_bytes;original=read(real)
        registry=json.loads(original);registry["rules"][0]["reason"]+=" changed"
        # Only the read is replaced: writing the versioned registry breaks parallel runs and leaves it altered if interrupted.
        with patch.object(Path,"read_bytes",lambda path:json.dumps(registry).encode() if path.resolve()==real else read(path)):
            changed=revision()
        with patch.object(Path,"read_bytes",lambda path:original if path.resolve()==real else read(path)):
            self.assertEqual(before,revision())
        self.assertNotEqual(before,changed);self.assertEqual(before,revision());self.assertEqual(original,read(real))


if __name__=="__main__":
    unittest.main()
