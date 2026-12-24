import hashlib
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402
import profile_integration_readiness as readiness  # noqa: E402

MANIFEST = ROOT / "references/closure-pack-20261130/MANIFEST_REEMITTED_PROFILES_V14_V15_FINAL_20261201.json"
CLAUDE_REVISIONS = [ROOT / f"references/claude-profile-revisions-{day}.json" for day in ("20261222", "20261223")]
MATRIX = ROOT / "references/pt-infomed-v15/GEMINI_V14_V15_CIERRE_DEFINITIVO_51_PERFILES.json"


class GeminiV15(unittest.TestCase):
    def test_eleven_reissued_profiles_match_manifest_and_stay_review_only(self):
        manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
        self.assertIs(manifest["runtime_allowed"], False)
        self.assertEqual(len(manifest["reemitted_profiles"]), 11)
        rows = {r["profile_id"]: r for r in closure.p1_batches_report()["profiles"]}
        # A registered Claude Code revision may replace a Gemini file as current candidate only if it derives from that exact file.
        revised = {r["base_sha256"]: r["file"] for path in CLAUDE_REVISIONS for r in json.loads(path.read_text(encoding="utf-8"))["revisions"]}
        # Number-format revisions (OP-06) derive from the file that was current, Gemini or Claude Code.
        cifras = {r["base_file"]: r["file"] for r in json.loads((ROOT / "references/claude-profile-revisions-20261223-cifras.json").read_text(encoding="utf-8"))["revisions"]}
        # Revisions with new accepted content over a number-format file (SRG-01 to SRG-05).
        srg = {r["supersedes_file"]: r["file"] for r in json.loads((ROOT / "references/claude-profile-revisions-20261224-sarm.json").read_text(encoding="utf-8"))["revisions"]}
        for item in manifest["reemitted_profiles"]:
            raw = (ROOT.parent / item["new_repo_rel_path"]).read_bytes()
            self.assertEqual(hashlib.sha256(raw).hexdigest(), item["new_sha256"], item["new_repo_rel_path"])
            self.assertEqual(len(raw), item["new_bytes"])
            self.assertTrue((ROOT.parent / item["old_repo_rel_path"]).is_file(), "previous version kept as history")
            profile = json.loads(raw)
            self.assertIs(profile["runtime_allowed"], False)
            self.assertEqual(profile["clinical_status"], "CLINICALLY_PENDING")
            self.assertEqual(readiness.detect_defects(profile), [])
            row = rows[item["profile_id"]]
            current = cifras.get(current := revised.get(item["new_sha256"], item["new_repo_rel_path"].rsplit("/", 1)[1]), current)
            self.assertEqual(row["file"], srg.get(current, current))
            self.assertEqual(row["material_blockers"], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"])
            self.assertEqual(row["structural_problems"], [])

    def test_matrix_separates_core_from_portugal_and_promotes_nothing(self):
        data = json.loads(MATRIX.read_text(encoding="utf-8"))
        self.assertIs(data["runtime_allowed"], False)
        self.assertIs(data["v16_planned_or_authorized"], False)
        self.assertEqual(len(data["profiles_51_catalog"]), 51)
        counts = data["summary_counts"]
        self.assertEqual(counts["profiles_still_requiring_independent_human_clinical_validation"], 51)
        self.assertIs(counts["colchicine_pt_locked_untouched"], True)
        for entry in data["profiles_51_catalog"]:
            self.assertIs(entry["runtime_allowed"], False, entry["profile_id"])
            self.assertIs(entry["portugal_national_regulatory_layer"]["cross_country_extrapolation_used"], False)

    def test_patch_specs_are_recorded_but_not_applied(self):
        data = json.loads(MATRIX.read_text(encoding="utf-8"))
        specs = data["targeted_patch_specs_for_4_non_locally_staged_batch2_4_p1_profiles"]
        self.assertEqual(len(specs), 4)
        by_hash = {
            hashlib.sha256(path.read_bytes()).hexdigest(): path
            for path in (ROOT / "references").glob("profile-candidates-*/*.json")
        }
        for spec in specs:
            self.assertIn(spec["current_repo_sha256"], by_hash, spec["profile_id"])


if __name__ == "__main__":
    unittest.main()
