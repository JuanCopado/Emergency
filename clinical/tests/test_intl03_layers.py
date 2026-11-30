import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import intl03_layers as layers
import profile_integration_readiness as readiness


def profile(name):
    return json.loads((readiness.CANDIDATES_V4 / name).read_text(encoding="utf-8"))


ALL = {pid: layers.derive(profile(name)) for pid, name in readiness.CANDIDATE_FILES_V4}


class Layers(unittest.TestCase):
    def test_classification_by_source_identifier(self):
        c = layers.classify_source
        self.assertEqual(c("CIMA-59494"), ("national_product", ("ES",)))
        self.assertEqual(c("INFARMED-LASIX-PT"), ("national_product", ("PT",)))
        self.assertEqual(c("CIMA-34388-PT-FURADANTINA"), ("national_product", ("ES", "PT")))
        self.assertEqual(c("CIMA-80066-INFARMED-AMOXCLAV"), ("national_product", ("ES", "PT")))
        self.assertEqual(c("EMA-ELIQUIS"), ("national_product", ("ES", "PT")))
        self.assertEqual(c("DGT-ES-PRA-375-2018"), ("regulatory_driving", ("ES",)))
        self.assertEqual(c("IMT-PT-DL-151-2017"), ("regulatory_driving", ("PT",)))
        self.assertEqual(c("ESC-2018-SYNCOPE"), ("scientific", ()))
        self.assertEqual(c("DGS-PT-045-2011"), ("scientific", ("PT",)))

    def test_every_profile_separates_evidence_from_national_products(self):
        self.assertEqual(len(ALL), 11)
        for pid, item in ALL.items():
            self.assertTrue(item["scientific_evidence"], pid)
            self.assertTrue(item["national_adapters"]["ES"]["product_contract_sources"] or item["national_adapters"]["PT"]["product_contract_sources"]
                            or item["national_adapters"]["ES"]["regulatory_sources"], pid)
            self.assertIs(item["extrapolation_between_countries"], False)
            self.assertIs(item["language_selects_country"], False)

    def test_countries_without_a_verified_source_are_not_evaluable_never_borrowed(self):
        for pid, item in ALL.items():
            for country in ("US", "GB"):
                self.assertEqual(item["national_adapters"][country]["status"], "not_evaluable", pid)
                self.assertEqual(item["national_adapters"][country]["product_contract_sources"], [])

    def test_a_cima_product_is_never_listed_as_portuguese_by_itself(self):
        syncope = ALL["tx-syncope-ed-adult"]["national_adapters"]
        self.assertEqual(syncope["ES"]["regulatory_sources"], ["DGT-ES-PRA-375-2018"])
        self.assertEqual(syncope["PT"]["regulatory_sources"], ["IMT-PT-DL-151-2017"])
        pe = ALL["tx-pulmonary-embolism-dvt-adult"]["national_adapters"]
        self.assertIn("CIMA-59494", pe["ES"]["product_contract_sources"])
        self.assertNotIn("CIMA-59494", pe["PT"]["product_contract_sources"])

    def test_authored_core_is_only_credited_where_the_profile_has_it(self):
        authored = {pid for pid, item in ALL.items() if item["has_authored_layers"]}
        self.assertEqual(authored, {"tx-pulmonary-embolism-dvt-adult", "tx-syncope-ed-adult", "tx-ssti-cellulitis-abscess-adult"})
        for pid in set(ALL) - authored:
            self.assertEqual(ALL[pid]["core_pending"], list(layers.CORE_REQUIRED), pid)
        for pid in authored:
            self.assertEqual(ALL[pid]["core_pending"], [], pid)


if __name__ == "__main__":
    unittest.main()
