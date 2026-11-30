"""Gemini master consolidation (registry v8): review-only index; it must match the files in the repository and never enable runtime."""
import hashlib
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / "clinical/references/closure-pack-20261130"
PINNED = {
    "MASTER_INDEX_51_PROFILES_PR157_20261130_v1.json": "e1b7a5fa2c538aec7ce6fa27f3c2638e99a7306a81c73654616ba0fb481ef647",
    "UNIFIED_NON_DUPLICATED_ALERTS_CATALOG_51_PROFILES_20261130_v1.json": "f9c71a0ffd600a101e709d5a0896551b7e433f76671718f08be8bee3725dd992",
    "MASTER_NATIONAL_ADAPTERS_REGISTRY_51_PROFILES_20261130_v1.json": "2457d022484f9d112c01df5d9c9d1702fef6be0b1421ed5fd9f781d3658d3306",
}


class MasterConsolidation(unittest.TestCase):
    def test_pinned_hashes(self):
        for name, digest in PINNED.items():
            self.assertEqual(hashlib.sha256((PACK / name).read_bytes()).hexdigest(), digest, name)

    def test_index_matches_repository_profiles_and_keeps_everything_review_only(self):
        idx = json.loads((PACK / "MASTER_INDEX_51_PROFILES_PR157_20261130_v1.json").read_text("utf-8"))
        self.assertEqual(len(idx["profiles"]), 51)
        for p in idx["profiles"]:
            data = (ROOT / p["repo_target_path"]).read_bytes()
            self.assertEqual(hashlib.sha256(data).hexdigest(), p["sha256"], p["repo_target_path"])
        for key in ("runtime_allowed", "automatic_discharge_allowed", "iv_to_home_promotion_allowed", "cross_country_smpc_extrapolation_allowed"):
            self.assertIs(idx[key], False, key)
        self.assertEqual(idx["clinical_status"], "CLINICALLY_PENDING")
        self.assertEqual(idx["release_status"], "NO_GO_CLINICAL_RELEASE")

    def test_catalogs_activate_no_rule(self):
        al = json.loads((PACK / "UNIFIED_NON_DUPLICATED_ALERTS_CATALOG_51_PROFILES_20261130_v1.json").read_text("utf-8"))
        self.assertIs(al["new_rule_activations_authorized"], False)
        self.assertIs(al["runtime_allowed"], False)
        self.assertEqual(len(al["alerts"]), 144)


if __name__ == "__main__":
    unittest.main()
