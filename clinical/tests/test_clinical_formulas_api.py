"""Direct formula answers: the contract is the TESTS contract and the arithmetic is the canonical engine."""
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import clinical_formulas_api as api
from clinical_calculator import calculate as canonical
from therapeutic_test_calculations import SPECS


def ask(name, values, revision=None):
    return api.calculate_request({"revision": revision or api.catalog()["revision"], "score_id": name, "values": values})


class Contract(unittest.TestCase):
    def test_catalog_reuses_the_tests_inputs_and_units(self):
        catalog = api.catalog()
        self.assertEqual([s["id"] for s in catalog["scores"]], list(api.FORMULA_IDS))
        for entry in catalog["scores"]:
            spec = SPECS[entry["id"]]
            self.assertEqual([f["key"] for f in entry["fields"]], list(spec["keys"]))
            for field in entry["fields"]:
                row = spec["by_key"][field["key"]]
                self.assertEqual(field["type"], row["kind"])
                if row["kind"] == "number":
                    self.assertEqual(field["unit"], row["unit"])
            self.assertTrue(entry["source_url"].startswith("https://"))
        self.assertEqual(catalog["clinical_status"], "CLINICALLY_PENDING")
        self.assertNotIn("meld-na-formula", api.FORMULA_IDS)

    def test_results_equal_the_canonical_engine(self):
        self.assertEqual(ask("anion-gap", {"Na": 140, "Cl": 100, "HCO3": 20})["result"]["value"], canonical("anion-gap", {"Na": 140, "Cl": 100, "HCO3": 20})[0])
        out = ask("cockcroft-gault", {"Scr": 1.2, "age": 70, "weight_kg": 80, "sex": "male"})
        self.assertEqual(out["result"]["value"], canonical("cockcroft-gault", {"age": 70, "weight_kg": 80, "Scr_mg_dL": 1.2, "sex": "male"})[0])
        self.assertEqual(out["result"]["unit"], "mL/min")
        qt = ask("qtc-bazett", {"QT": 400, "HR": 75})
        self.assertEqual(qt["result"]["unit"], "s")
        self.assertIn("QT 400 ms = 0.4 s", qt["result"]["intermediate"])
        self.assertEqual(ask("winter-pco2", {"HCO3": 10, "sample_type": "arterial"})["result"]["value"], canonical("winter-pco2", {"HCO3": 10})[0])


class Boundaries(unittest.TestCase):
    def test_strict_inputs(self):
        base = {"Na": 140, "Cl": 100, "HCO3": 20}
        for bad in ({**base, "Na": True}, {**base, "Na": "140"}, {**base, "Na": float("nan")}, {**base, "Na": float("inf")},
                    {"Na": 140, "Cl": 100}, {**base, "extra": 1}):
            with self.assertRaises(ValueError, msg=str(bad)):
                ask("anion-gap", bad)

    def test_literal_zero_choice_and_unit_rules_of_tests_are_kept(self):
        with self.assertRaisesRegex(ValueError, "zero"):
            ask("corrected-calcium", {"Ca": 0, "albumin": 3})
        with self.assertRaisesRegex(ValueError, "one of"):
            ask("cockcroft-gault", {"Scr": 1, "age": 70, "weight_kg": 80, "sex": "unknown"})
        with self.assertRaisesRegex(ValueError, "FiO2 must be a fraction"):
            ask("pao2-fio2", {"PaO2": 80, "FiO2": 40, "sample_type": "arterial"})
        self.assertEqual(ask("pao2-fio2", {"PaO2": 80, "FiO2": 0.4, "sample_type": "arterial"})["result"]["value"], 200)
        for age, ok in ((0.9, False), (1, True), (16, True), (16.1, False)):
            values = {"Scr": 0.6, "height_cm": 120, "age": age}
            if ok:
                self.assertEqual(ask("bedside-schwartz", values)["result"]["unit"], "mL/min/1.73m2")
            else:
                with self.assertRaises(ValueError):
                    ask("bedside-schwartz", values)

    def test_stale_revision_and_unsupported_formula(self):
        with self.assertRaisesRegex(ValueError, "reload"):
            ask("anion-gap", {"Na": 1, "Cl": 1, "HCO3": 1}, revision="stale")
        with self.assertRaisesRegex(ValueError, "Unsupported"):
            ask("meld-na-formula", {})
        with self.assertRaisesRegex(ValueError, "Unsupported"):
            api.calculate_request({"revision": api.catalog()["revision"], "score_id": ["x"], "values": {}})


class Routes(unittest.TestCase):
    def test_the_dispatcher_serves_both_routes(self):
        import clinical_note_api as server
        status, catalog = server.dispatch("/api/clinical-scores/formulas/catalog", {})
        self.assertEqual(int(status), 200)
        status, body = server.dispatch("/api/clinical-scores/formulas/calculate",
                                       {"revision": catalog["revision"], "score_id": "anion-gap", "values": {"Na": 140, "Cl": 100, "HCO3": 20}})
        self.assertEqual(body["result"]["value"], 20.0)


if __name__ == "__main__":
    unittest.main()
