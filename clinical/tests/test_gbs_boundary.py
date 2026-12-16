"""R12 — exact GBS cutoffs through the engine and local HTTP boundary."""
import http.client
import json
from pathlib import Path
import sys
import threading
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from clinical_note_api import make_server
from clinical_scores_api import catalog
from core_scores_block4 import calculate_glasgow_blatchford


class GbsBoundary(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.revision = catalog()["revision"]
        cls.server = make_server(ui_port=5173)
        cls.addClassCleanup(cls.server.server_close)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.addClassCleanup(cls.server.shutdown)

    def check_case(self, fields, expected):
        data = dict(sex="male", hemoglobin_g_dL=14, systolic_bp_mmHg=120, pulse_bpm=90,
                    melena=True, syncope=False, hepatic_disease=False, heart_failure=False, **fields)
        with self.subTest(fields=fields, transport="engine"):
            if expected is None:
                with self.assertRaises(ValueError):
                    calculate_glasgow_blatchford(data)
            else:
                self.check_result(calculate_glasgow_blatchford(data), expected)
        with self.subTest(fields=fields, transport="http"):
            client = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=10)
            try:
                body = dict(revision=self.revision, score_id="glasgow-blatchford", values=data)
                client.request("POST", "/api/clinical-scores/calculate", json.dumps(body),
                               {"Content-Type": "application/json", "Origin": "http://127.0.0.1:5173",
                                "X-Emergency-Local-Token": self.server.clinical_session_token})
                response = client.getresponse()
                payload = json.load(response)
                if expected is None:
                    self.assertEqual(response.status, 422, payload)
                    self.assertNotIn("result", payload)
                else:
                    self.assertEqual(response.status, 200, payload)
                    self.assertEqual(payload["inputs"], data)
                    self.check_result(payload["result"], expected)
            finally:
                client.close()

    def check_result(self, result, expected):
        self.assertEqual(result["components"], dict(urea=expected, hemoglobin=0, systolic_bp=0,
                         pulse_ge_100=0, melena=1, syncope=0, hepatic_disease=0, heart_failure=0))
        self.assertEqual(result["total"], expected + 1)
        score = next(s for s in catalog()["scores"] if s["id"] == "glasgow-blatchford")
        self.assertEqual(result["source"]["bands"], score["bands"])
        self.assertIn("derived", result["source"]["derived_bun"])

    def test_boundaries(self):
        for key, values in (
            ("urea_mmol_L", [6.4, 6.5, 6.6, 7.9, 8, 8.1, 9.9, 10, 10.1, 24.9, 25, 25.1]),
            ("bun_mg_dL", [18.1, 18.2, 18.3, 22.3, 22.4, 22.5, 27.9, 28, 28.1, 69.9, 70, 70.3]),
        ):
            for value, expected in zip(values, [0, 2, 2, 2, 3, 3, 3, 4, 4, 4, 6, 6], strict=True):
                self.check_case({key: value}, expected)
            self.check_case({key: values[-2] - 0.001}, 4)

    def test_provenance_matches_help(self):
        score = next(s for s in catalog()["scores"] if s["id"] == "glasgow-blatchford")
        self.assertEqual(score["bands"], [
            "<6.5 ↔ <18.2 → 0", "≥6.5–<8.0 ↔ 18.2–22.3 → 2",
            "≥8.0–<10.0 ↔ 22.4–27.9 → 3", "≥10.0–<25.0 ↔ 28.0–69.9 → 4", "≥25.0 ↔ ≥70.0 → 6",
        ])

    def test_binary_neighbors(self):
        from math import nextafter, inf
        for key, cuts in (("urea_mmol_L", [6.5, 8, 10, 25]), ("bun_mg_dL", [18.2, 22.4, 28, 70])):
            for cut, low, high in zip(cuts, [0, 2, 3, 4], [2, 3, 4, 6], strict=True):
                for n in (cut - 0.01, nextafter(cut, 0), cut, nextafter(cut, inf), cut + 0.01):
                    self.check_case({key: n}, low if n < cut else high)

    def test_invalid(self):
        for fields in ({}, dict(urea_mmol_L=25, bun_mg_dL=70), dict(urea_mmol_L=-1),
                       dict(bun_mg_dL=-1), dict(urea_mmol_L=float("nan")), dict(bun_mg_dL=True)):
            self.check_case(fields, None)
