import hashlib
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402
import profile_integration_readiness as readiness  # noqa: E402

PACK = ROOT / "references/closure-pack-20261130"
PT = ROOT / "references/pt-infomed-v13"
CLAUDE_REVISIONS = ROOT / "references/claude-profile-revisions-20261223.json"
URAPIDIL_REVISIONS = ROOT / "references/claude-profile-revisions-20261226-urapidil.json"


class GeminiV13(unittest.TestCase):
    def test_the_eight_reissued_profiles_match_the_manifest_and_apply_the_current_candidate(self):
        manifest = json.loads((PACK / "MANIFEST_REEMITTED_PROFILES_V13_20261201.json").read_text(encoding="utf-8"))
        self.assertIs(manifest["runtime_allowed"], False)
        self.assertEqual(len(manifest["reemitted_profiles"]), 8)
        rows = {r["profile_id"]: r for r in closure.p1_batches_report()["profiles"]}
        # A registered Claude Code revision may replace a Gemini file as current candidate only if it derives from that exact file.
        revised = {r["base_sha256"]: r["file"] for path in (CLAUDE_REVISIONS, URAPIDIL_REVISIONS) for r in json.loads(path.read_text(encoding="utf-8"))["revisions"]}
        # Number-format revisions (OP-06) derive from the file that was current, Gemini or Claude Code.
        cifras = {r["base_file"]: r["file"] for r in json.loads((ROOT / "references/claude-profile-revisions-20261223-cifras.json").read_text(encoding="utf-8"))["revisions"]}
        # Revisions with new accepted content over a number-format file (SRG-01 to SRG-05).
        srg = {r["supersedes_file"]: r["file"] for r in json.loads((ROOT / "references/claude-profile-revisions-20261224-sarm.json").read_text(encoding="utf-8"))["revisions"]}
        # R-26: a later content revision (diazepam excipients) derives from the file that was current.
        content = {r["base_file"]: r["file"] for r in json.loads((ROOT / "references/claude-profile-revisions-20261224-diazepam.json").read_text(encoding="utf-8"))["revisions"]}
        for item in manifest["reemitted_profiles"]:
            raw = (ROOT.parent / item["new_repo_rel_path"]).read_bytes()
            self.assertEqual(hashlib.sha256(raw).hexdigest(), item["new_sha256"], item["new_repo_rel_path"])
            self.assertEqual(len(raw), item["new_bytes"])
            self.assertTrue((ROOT.parent / item["old_repo_rel_path"]).is_file(), "previous version kept as history")
            expected = cifras.get(current := revised.get(item["new_sha256"], item["new_repo_rel_path"].rsplit("/", 1)[1]), current)
            self.assertEqual(rows[item["profile_id"]]["file"], {**srg, **content}.get(expected, expected))
            self.assertEqual(rows[item["profile_id"]]["material_blockers"], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"])
            self.assertEqual(rows[item["profile_id"]]["structural_problems"], [])

    def test_portugal_status_is_recorded_without_promoting_any_profile(self):
        data = json.loads((PT / "GEMINI_INFOMED_PERFILES_RECONCILIADOS.json").read_text(encoding="utf-8"))
        summary = data["summary_31_pt_profiles"]
        self.assertEqual(summary["total_pt_profiles_tracked"], 31)
        self.assertEqual(summary["closed_direct_infomed_rcm_and_or_ema"] + summary["partially_verified_direct_infomed_rcm_with_residual_not_evaluable"]
                         + summary["still_pending_no_core_molecule_in_32_batch"] + summary["retained_prior_rcm_not_in_32_batch"], 31)
        self.assertEqual(summary["still_requiring_independent_human_clinical_validation"], 51)
        self.assertIs(data["runtime_allowed"], False)
        revision = json.loads((PT / "GEMINI_INFOMED_32_RCM_REVISION.json").read_text(encoding="utf-8"))
        self.assertIs(revision["runtime_allowed"], False) if "runtime_allowed" in revision else None
        self.assertEqual(hashlib.sha256((PT / "GEMINI_INFOMED_32_RCM_REVISION.json").read_bytes()).hexdigest(),
                         "0210ec93c45261e358b7b485fd662560a2c2a72464cf54b33681dd3749e79fba")

    def test_monuril_contradiction_is_resolved_and_the_matrix_follows_the_new_pointer(self):
        files = dict(readiness.CANDIDATE_FILES_V6)
        renal = json.loads((readiness.CANDIDATES_V5 / files["tx-renal-colic-and-uti-adult"]).read_text(encoding="utf-8"))
        self.assertEqual(files["tx-renal-colic-and-uti-adult"], "profile_admission_ready_tx_renal_colic_uti_adult_v7_claude.json")
        self.assertEqual(readiness.detect_defects(renal), [])
        old = json.loads((readiness.CANDIDATES_V5 / "profile_admission_ready_tx_renal_colic_uti_adult_v6.json").read_text(encoding="utf-8"))
        self.assertIn("MONURIL_PT_SULFITE_CONTRADICTION", readiness.detect_defects(old))
        self.assertIn("NOT a Gemini delivery", renal["claude_code_revision"]["authored_by"])
        self.assertIs(renal["runtime_allowed_in_pr152"], False)
        report = closure.discharge_matrix_report()
        self.assertEqual(report["problems"], [])
        self.assertEqual(closure.unexpected_matrix_problems(report), [])


if __name__ == "__main__":
    unittest.main()
