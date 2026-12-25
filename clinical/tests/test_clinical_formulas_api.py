"""Direct formula answers: the contract is the TESTS contract and the arithmetic is the canonical engine."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import clinical_formulas_api as api
from clinical_calculator import calculate as canonical
from clinical_numeric_input import unambiguous_entry
from patient_weight_request import parse_medication_request
from therapeutic_test_calculations import SPECS as TESTS_SPECS


def ask(name, values, revision=None):
    return api.calculate_request({"revision": revision or api.catalog()["revision"], "score_id": name, "values": values})


def entry(raw):
    return unambiguous_entry(raw, "kg")


class Contract(unittest.TestCase):
    def test_cockcroft_gault_accepts_a_weight_from_1_to_180_kg_only(self):
        values = {"Scr": 1.2, "age": 56, "sex": "male"}
        for weight in (1, 180):
            self.assertEqual(ask("cockcroft-gault", {**values, "weight_kg": weight})["result"]["value"],
                             canonical("cockcroft-gault", {"age": 56, "weight_kg": weight, "Scr_mg_dL": 1.2, "sex": "male"})[0])
        self.assertAlmostEqual(ask("cockcroft-gault", {**values, "weight_kg": 180})["result"]["value"], 175)
        for weight in (0.99, 180.1, 181, 187, 400):
            with self.assertRaisesRegex(ValueError, "between 1 and 180 kg"):
                ask("cockcroft-gault", {**values, "weight_kg": weight})
        # The digits written decide, before any rounding to the engine number.
        for raw in ("0.99999999999999999", "180.0000000000000001", "181"):
            with self.assertRaisesRegex(ValueError, "between 1 and 180 kg"):
                ask("cockcroft-gault", {**values, "weight_kg": entry(raw)})
        self.assertEqual(ask("cockcroft-gault", {**values, "weight_kg": entry("180")})["inputs"]["weight_kg"], 180)
        field = next(f for s in api.catalog()["scores"] if s["id"] == "cockcroft-gault" for f in s["fields"] if f["key"] == "weight_kg")
        self.assertEqual((field["minimum"], field["maximum"]), (1, 180))
        self.assertAlmostEqual(ask("bmi", {"weight_kg": 200, "height_m": 2})["result"]["value"], 50)

    def test_the_http_body_is_compared_before_json_rounds_the_weight(self):
        formula, tests = "/api/clinical-scores/formulas/calculate", "/api/clinical-note/therapy/tests/calculate"
        body = {formula: '{"score_id":"%s","values":{"weight_kg":%s}}',
                tests: '{"candidate":{"calculator":"%s"},"review":{"values":{"weight_kg":{"value":%s,"unit":"kg"}}}}'}
        for path, text in body.items():
            for literal in ("0.99999999999999999", "180.0000000000000001"):
                with self.subTest(path=path, literal=literal):
                    with self.assertRaisesRegex(ValueError, "between 1 and 180 kg"):
                        parse_medication_request(text % ("cockcroft-gault", literal), path)
                    parse_medication_request(text % ("bmi", literal), path)
            for literal in ("1", "1.0", "72.5", "180", "180.0"):
                self.assertEqual(parse_medication_request(text % ("cockcroft-gault", literal), path), json.loads(text % ("cockcroft-gault", literal)))

    def test_catalog_reuses_the_tests_inputs_and_units(self):
        catalog = api.catalog()
        self.assertEqual([s["id"] for s in catalog["scores"]], list(api.FORMULA_IDS))
        for entry in catalog["scores"]:
            spec = api.SPECS[entry["id"]]
            self.assertEqual([f["key"] for f in entry["fields"]], list(spec["keys"]))
            for field in entry["fields"]:
                row = spec["by_key"][field["key"]]
                self.assertEqual(field["type"], row["kind"])
                if row["kind"] == "number":
                    self.assertEqual(field["unit"], row["unit"])
            self.assertTrue(entry["source_url"].startswith("https://"))
        self.assertEqual(catalog["clinical_status"], "CLINICALLY_PENDING")
        self.assertNotIn("meld-na-formula", api.FORMULA_IDS)
        # A TESTS formula is served with exactly the TESTS contract object; only report-less bedside formulas are declared here.
        for name in api.FORMULA_IDS:
            if name in TESTS_SPECS:
                self.assertIs(api.SPECS[name], TESTS_SPECS[name])
            else:
                self.assertIn(name, api.BEDSIDE_SPECS)

    def test_results_equal_the_canonical_engine(self):
        self.assertEqual(ask("anion-gap", {"Na": 140, "Cl": 100, "HCO3": 20})["result"]["value"], canonical("anion-gap", {"Na": 140, "Cl": 100, "HCO3": 20})[0])
        out = ask("cockcroft-gault", {"Scr": 1.2, "age": 70, "weight_kg": 80, "sex": "male"})
        self.assertEqual(out["result"]["value"], canonical("cockcroft-gault", {"age": 70, "weight_kg": 80, "Scr_mg_dL": 1.2, "sex": "male"})[0])
        self.assertEqual(out["result"]["unit"], "mL/min")
        qt = ask("qtc-bazett", {"QT": 400, "HR": 75})
        self.assertEqual(qt["result"]["unit"], "s")
        self.assertIn("QT 400 ms = 0.4 s", qt["result"]["intermediate"])
        self.assertEqual(ask("winter-pco2", {"HCO3": 10, "sample_type": "arterial"})["result"]["value"], canonical("winter-pco2", {"HCO3": 10})[0])


class Bedside(unittest.TestCase):
    def test_oracles_written_from_the_published_equations(self):
        self.assertAlmostEqual(ask("map", {"SBP": 120, "DBP": 80})["result"]["value"], (120 + 2 * 80) / 3)
        self.assertAlmostEqual(ask("shock-index-formula", {"HR": 110, "SBP": 90})["result"]["value"], 110 / 90)
        self.assertAlmostEqual(ask("spo2-fio2", {"SpO2": 94, "FiO2": 0.4})["result"]["value"], 94 / 0.4)
        self.assertAlmostEqual(ask("bmi", {"weight_kg": 80, "height_m": 1.75})["result"]["value"], 80 / 1.75 ** 2)
        self.assertAlmostEqual(ask("ibw-devine", {"height_cm": 175, "sex": "male"})["result"]["value"], 50 + 2.3 * (175 / 2.54 - 60))
        self.assertAlmostEqual(ask("ibw-devine", {"height_cm": 160, "sex": "female"})["result"]["value"], 45.5 + 2.3 * (160 / 2.54 - 60))
        self.assertAlmostEqual(ask("bsa-mosteller", {"height_cm": 175, "weight_kg": 80})["result"]["value"], (175 * 80 / 3600) ** 0.5)
        cao2 = ask("cao2", {"Hb": 14, "SaO2": 98, "PaO2": 95, "sample_type": "arterial"})["result"]
        self.assertAlmostEqual(cao2["value"], 1.34 * 14 * 0.98 + 0.0031 * 95)
        self.assertIn("SaO2 98 % = 0.98", cao2["intermediate"])

    def test_units_are_never_converted_silently(self):
        with self.assertRaisesRegex(ValueError, "metres"):
            ask("bmi", {"weight_kg": 80, "height_m": 175})
        with self.assertRaisesRegex(ValueError, "fraction"):
            ask("spo2-fio2", {"SpO2": 94, "FiO2": 40})
        with self.assertRaisesRegex(ValueError, "SpO2"):
            ask("spo2-fio2", {"SpO2": 101, "FiO2": 0.4})
        with self.assertRaisesRegex(ValueError, "DBP"):
            ask("map", {"SBP": 70, "DBP": 90})
        with self.assertRaisesRegex(ValueError, "SaO2"):
            ask("cao2", {"Hb": 14, "SaO2": 0, "PaO2": 95, "sample_type": "arterial"})
        with self.assertRaisesRegex(ValueError, "zero"):
            ask("shock-index-formula", {"HR": 100, "SBP": 0})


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
    def test_only_audited_messages_reach_the_client(self):
        import clinical_note_api as server
        weight, formula = "patient weight must be between 1 and 180 kg inclusive", "/api/clinical-scores/formulas/calculate"
        self.assertEqual(server._public_error(formula, ValueError(weight)), weight)
        for path, error in ((formula, ValueError("synthetic free text")), (formula, ValueError(weight, "x")), (formula, ValueError()),
                            ("/api/clinical-note/new", ValueError(weight)), (formula, ValueError(["unhashable"]))):
            self.assertEqual(server._public_error(path, error), "invalid clinical request")

    def test_the_dispatcher_serves_both_routes(self):
        import clinical_note_api as server
        status, catalog = server.dispatch("/api/clinical-scores/formulas/catalog", {})
        self.assertEqual(int(status), 200)
        status, body = server.dispatch("/api/clinical-scores/formulas/calculate",
                                       {"revision": catalog["revision"], "score_id": "anion-gap", "values": {"Na": 140, "Cl": 100, "HCO3": 20}})
        self.assertEqual(body["result"]["value"], 20.0)



class RespiratoryAndHaemodynamic(unittest.TestCase):
    """Nine bedside formulas added to the direct contract; each equals the canonical engine and keeps its unit guard."""
    CASES = {
        "modified-shock-index-formula": ({"HR": 110, "MAP": 65}, {"HR": 110, "MAP": 65}),
        "rox": ({"SpO2": 94, "FiO2": 0.4, "RR": 22}, {"SpO2_percent": 94, "FiO2_fraction": 0.4, "RR": 22}),
        "alveolar-o2": ({"FiO2": 0.21, "PaCO2": 40}, {"FiO2_fraction": 0.21, "PaCO2_mmHg": 40}),
        "static-compliance": ({"VT_mL": 450, "Pplat": 22, "PEEP": 8}, {"VT_mL": 450, "Pplat": 22, "PEEP": 8}),
        "driving-pressure": ({"Pplat": 22, "PEEP": 8}, {"Pplat": 22, "PEEP": 8}),
        "minute-ventilation": ({"VT_L": 0.5, "RR": 14}, {"VT_L": 0.5, "RR": 14}),
        "do2": ({"CO_L_min": 5, "CaO2_mL_dL": 20}, {"CO_L_min": 5, "CaO2_mL_dL": 20}),
        "cardiac-index": ({"CO_L_min": 5, "BSA_m2": 1.9}, {"CO_L_min": 5, "BSA_m2": 1.9}),
        "svr": ({"MAP": 70, "CVP": 5, "CO_L_min": 5}, {"MAP": 70, "CVP": 5, "CO_L_min": 5}),
    }

    def test_each_equals_the_canonical_engine(self):
        for name, (values, engine_inputs) in self.CASES.items():
            result = ask(name, values)["result"]
            value, unit = canonical(name, engine_inputs)
            self.assertEqual((result["value"], result["unit"]), (value, unit), name)
        self.assertEqual(ask("svr", {"MAP": 70, "CVP": 5, "CO_L_min": 5})["result"]["value"], 1040)
        self.assertAlmostEqual(ask("rox", {"SpO2": 94, "FiO2": 0.4, "RR": 22})["result"]["value"], 10.6818, places=3)
        self.assertEqual(len(api.FORMULA_IDS), 32)

    def test_unit_guards_reject_instead_of_converting(self):
        for name, values in (("minute-ventilation", {"VT_L": 500, "RR": 14}), ("rox", {"SpO2": 94, "FiO2": 40, "RR": 22}),
                             ("alveolar-o2", {"FiO2": 21, "PaCO2": 40}), ("static-compliance", {"VT_mL": 450, "Pplat": 8, "PEEP": 8}),
                             ("driving-pressure", {"Pplat": 5, "PEEP": 8}), ("cardiac-index", {"CO_L_min": 5, "BSA_m2": 19}),
                             ("svr", {"MAP": 70, "CVP": 5, "CO_L_min": 0})):
            with self.assertRaises(ValueError, msg=name):
                ask(name, values)

    def test_zero_is_a_value_where_it_is_physiological(self):
        self.assertEqual(ask("driving-pressure", {"Pplat": 20, "PEEP": 0})["result"]["value"], 20)
        self.assertEqual(ask("svr", {"MAP": 70, "CVP": 0, "CO_L_min": 5})["result"]["value"], 1120)

if __name__ == "__main__":
    unittest.main()
