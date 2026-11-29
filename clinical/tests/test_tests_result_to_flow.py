"""A reviewed TESTS result reaches the treatment flow as a confirmed, sourced parameter; the flow stays unchanged."""
import sys
import unittest
from copy import deepcopy
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from test_therapeutic_flow import request
import therapeutic_flow as flow


def with_tests_result(payload):
    payload = deepcopy(payload)
    payload["facts"] = {"parameters": {"tests_cockcroft_gault": {
        "state": "confirmed", "value": 22.4, "unit": "mL/min",
        "source": "TESTS cockcroft-gault (calculator revision synthetic; reviewed 2026-11-29T10:00:00Z)"}}}
    return payload


class TestsResultToFlow(unittest.TestCase):
    def test_flow_accepts_the_reviewed_result_and_does_not_change_the_plan(self):
        base = flow.generate(request())
        with_result = flow.generate(with_tests_result(request()))
        self.assertFalse(with_result["blocked"], with_result.get("issues"))
        self.assertEqual(base["plan"]["sections"], with_result["plan"]["sections"])
        self.assertEqual([a["code"] for a in base["flow"]["alerts"]], [a["code"] for a in with_result["flow"]["alerts"]])

    def test_an_unconfirmed_value_is_still_rejected(self):
        payload = with_tests_result(request())
        payload["facts"]["parameters"]["tests_cockcroft_gault"]["state"] = "unknown"
        with self.assertRaises(ValueError):
            flow.generate(payload)


if __name__ == "__main__":
    unittest.main()
