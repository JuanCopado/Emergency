import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import national_adapter_registry as registry  # noqa: E402


class StoredContracts(unittest.TestCase):
    def test_stored_contracts_equal_the_ones_derived_from_the_profiles_and_are_valid(self):
        built = registry.build_contracts()
        for key in ("ES", "PT", "EEA"):
            stored = json.loads((registry.ADAPTER_DIR / f"{key}.json").read_text(encoding="utf-8"))
            self.assertEqual(stored, built[key], key)
        contracts, problems = registry.load()
        self.assertEqual(problems, {})
        self.assertEqual(sorted(contracts), ["EEA", "ES", "PT"])

    def test_no_source_is_shared_between_two_countries_and_ambiguous_ones_belong_to_none(self):
        es, pt = (json.loads((registry.ADAPTER_DIR / f"{c}.json").read_text(encoding="utf-8"))["sources"] for c in ("ES", "PT"))
        self.assertFalse(set(es) & set(pt))
        ambiguous = set(json.loads((ROOT / "references/national-adapters-unassigned-sources.json").read_text(encoding="utf-8"))["sources"])
        self.assertIn("CIMA-34388-PT-FURADANTINA", ambiguous)
        self.assertFalse(ambiguous & (set(es) | set(pt)))

    def test_coverage_with_the_data_already_available(self):
        cov = registry.coverage()
        self.assertEqual(cov["national_adapters"], ["ES", "PT"])
        self.assertEqual(cov["eea_central_members"], 30)
        self.assertEqual(cov["countries_with_any_product_support"], 30)


class Resolution(unittest.TestCase):
    ES_SOURCE = "CIMA-22974"

    def test_national_source_resolves_only_for_its_own_country(self):
        self.assertEqual(registry.resolve("ES", self.ES_SOURCE)["status"], "verified_national")
        for other in ("PT", "FR", "US", None, "ZZ"):
            self.assertEqual(registry.resolve(other, self.ES_SOURCE)["status"], "not_evaluable", other)

    def test_central_authorisation_resolves_for_eea_members_as_central_only(self):
        central = json.loads((registry.ADAPTER_DIR / "EEA.json").read_text(encoding="utf-8"))["sources"]
        self.assertTrue(central)
        result = registry.resolve("NL", central[0])
        self.assertEqual(result["status"], "eea_central_only")
        self.assertIs(result["national_product_information_verified"], False)
        self.assertEqual(registry.resolve("US", central[0])["status"], "not_evaluable")
        self.assertEqual(registry.resolve("JP", central[0])["status"], "not_evaluable")

    def test_language_never_selects_a_country(self):
        self.assertEqual(registry.resolve("pt", self.ES_SOURCE)["status"], "not_evaluable")
        self.assertEqual(registry.resolve("es", self.ES_SOURCE)["status"], "not_evaluable")


class NewCountryIsAFile(unittest.TestCase):
    def test_a_new_country_works_by_adding_one_contract_file_and_no_code(self):
        with tempfile.TemporaryDirectory() as d:
            for key in ("ES", "PT", "EEA"):
                Path(d, f"{key}.json").write_text((registry.ADAPTER_DIR / f"{key}.json").read_text(encoding="utf-8"), encoding="utf-8")
            self.assertEqual(registry.resolve("BR", "ANVISA-EXAMPLE-1", d)["status"], "not_evaluable")
            Path(d, "BR.json").write_text(json.dumps({"country": "BR", "authority": "ANVISA", "status": "verified_national_sources_listed",
                                                      "sources": ["ANVISA-EXAMPLE-1"], "extrapolation_to_other_countries": False}), encoding="utf-8")
            self.assertEqual(registry.resolve("BR", "ANVISA-EXAMPLE-1", d)["status"], "verified_national")
            self.assertEqual(registry.resolve("ES", "ANVISA-EXAMPLE-1", d)["status"], "not_evaluable")
            self.assertIn("BR", registry.coverage(d)["national_adapters"])

    def test_invalid_contracts_are_rejected_not_loaded(self):
        base = {"country": "BR", "authority": "A", "status": "verified_national_sources_listed", "sources": [], "extrapolation_to_other_countries": False}
        cases = {
            "EXTRAPOLATION_ENABLED": {**base, "extrapolation_to_other_countries": True},
            "UNKNOWN_STATUS": {**base, "status": "approved"},
            "FOREIGN_SOURCE:CIMA-22974": {**base, "sources": ["CIMA-22974"]},
            "COUNTRY_CODE_INVALID": {**base, "country": "br"},
            "MISSING:authority": {k: v for k, v in base.items() if k != "authority"},
        }
        for expected, contract in cases.items():
            self.assertIn(expected, registry.validate_contract(contract), expected)
        central = {"country": "EEA", "authority": "EMA", "status": "eea_central_authorisation", "sources": [], "extrapolation_to_other_countries": False,
                   "national_product_information_verified": True}
        self.assertIn("NATIONAL_VERIFICATION_CLAIMED", registry.validate_contract(central))

    def test_no_runtime_script_imports_the_registry(self):
        for path in (ROOT / "scripts").glob("*.py"):
            if path.name != "national_adapter_registry.py":
                self.assertNotIn("national_adapter_registry", path.read_text(encoding="utf-8"), path.name)


if __name__ == "__main__":
    unittest.main()
