"""Gemini master consolidation (registry v8): review-only index; it must match the files in the repository and never enable runtime."""
import hashlib
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / "clinical/references/closure-pack-20261130"
PINNED = {
    "MASTER_INDEX_51_PROFILES_PR157_20261130_v1.json": "e1b7a5fa2c538aec7ce6fa27f3c2638e99a7306a81c73654616ba0fb481ef647",
    "MANIFEST_REEMITTED_PROFILES_V9_20261130.json": "cb547820451a82416764ded789ad3af4bb5ed4923d7e15e43dfb529f0c872ea6",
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
        # Registry v9 reissued 31 profiles: for those, the master index (v8) still carries the old hash, which the v9 manifest
        # maps to the new file; every other profile must still match the index byte for byte.
        manifest = json.loads((PACK / "MANIFEST_REEMITTED_PROFILES_V9_20261130.json").read_text("utf-8"))
        reissued = {r["old_repo_rel_path"]: r for r in manifest["reemitted_profiles"]}
        self.assertEqual(len(reissued), 31)
        seen = 0
        for p in idx["profiles"]:
            path = p["repo_target_path"]
            if path in reissued:
                seen += 1
                self.assertEqual(p["sha256"], reissued[path]["old_sha256"], path)
                new = (ROOT / reissued[path]["new_repo_rel_path"]).read_bytes()
                self.assertEqual(hashlib.sha256(new).hexdigest(), reissued[path]["new_sha256"], path)
            else:
                data = (ROOT / path).read_bytes()
                self.assertEqual(hashlib.sha256(data).hexdigest(), p["sha256"], path)
        self.assertEqual(seen, 31)
        for key in ("runtime_allowed", "automatic_discharge_allowed", "iv_to_home_promotion_allowed", "cross_country_smpc_extrapolation_allowed"):
            self.assertIs(idx[key], False, key)
        self.assertEqual(idx["clinical_status"], "CLINICALLY_PENDING")
        self.assertEqual(idx["release_status"], "NO_GO_CLINICAL_RELEASE")

    def test_one_canonical_file_per_profile_and_older_versions_kept_only_as_history(self):
        # Single integration reference: each P1 batch prep file names exactly one current file per profile id (it exists and keeps its hash);
        # superseded versions, Gemini's included, stay in the directories only as history. P0: the readiness module points to the current file.
        import hashlib
        import sys
        sys.path.insert(0, str(ROOT / "clinical/scripts"))
        import profile_integration_readiness as readiness
        seen = []
        for batch in range(1, 11):
            prep = json.loads((ROOT / f"clinical/references/profile-adjudication-prep-p1-batch{batch}-20261130.json").read_text("utf-8"))
            for entry in prep["profiles"]:
                raw = (ROOT / f"clinical/references/profile-candidates-p1-batch{batch}" / entry["file"]).read_bytes()
                self.assertEqual(hashlib.sha256(raw).hexdigest(), entry["sha256"], entry["file"])
                seen.append(entry["profile_id"])
        self.assertEqual(len(seen), 40)
        self.assertEqual(len(set(seen)), 40)
        for profile_id, filename in readiness.CANDIDATE_FILES_V6:  # the 11 P0: the current file exists and declares its own id
            data = json.loads((readiness.CANDIDATES_V5 / filename).read_text("utf-8"))
            self.assertEqual(data["profile_id"], profile_id)

    def test_catalogs_activate_no_rule(self):
        al = json.loads((PACK / "UNIFIED_NON_DUPLICATED_ALERTS_CATALOG_51_PROFILES_20261130_v1.json").read_text("utf-8"))
        self.assertIs(al["new_rule_activations_authorized"], False)
        self.assertIs(al["runtime_allowed"], False)
        self.assertEqual(len(al["alerts"]), 144)


if __name__ == "__main__":
    unittest.main()
