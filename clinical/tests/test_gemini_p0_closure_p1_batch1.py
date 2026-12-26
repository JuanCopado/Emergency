"""Ingestion of the Gemini P0 closure and P1 batch 1 (PR157). Review-only; contradictions are reported, not adopted."""
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402
import intl_profile_case_resolvers as resolvers  # noqa: E402
import profile_integration_readiness as readiness  # noqa: E402

PACK = ROOT / "references/closure-pack-20261130"
REPORT = {row["profile_id"]: row for row in readiness.assess_v6()}


class P0Closure(unittest.TestCase):
    def test_eleven_current_profiles_have_no_structural_problem_and_none_is_ready(self):
        self.assertEqual(len(REPORT), 11)
        for pid, row in REPORT.items():
            self.assertEqual(row["structural_problems"], [], pid)
            self.assertIs(row["ready_for_activation"], False, pid)

    def test_no_fixed_emergency_number_in_profiles_matrix_or_dossiers(self):
        pattern = re.compile(r"(?<!\d)(112|911|999)(?!\d)|llamar al \d{3}")
        files = list((ROOT / "references/profile-candidates-v5").glob("*.json")) + list(PACK.glob("individual*.json"))
        for path in files:
            if path.name.startswith("profile_admission_ready") and path.name not in {n for _, n in readiness.CANDIDATE_FILES_V6}:
                continue  # superseded versions are history, not current
            self.assertIsNone(pattern.search(path.read_text(encoding="utf-8")), path.name)
        self.assertFalse(hasattr(resolvers, "EMERGENCY_NUMBERS"))

    def test_discharge_matrix_follows_the_current_versions_with_no_stale_pointer(self):
        report = closure.discharge_matrix_report()
        self.assertEqual(report["problems"], [])
        # Registry v12 reissued the matrix (v3) with the cap v6, asthma v4 and COPD v4 pointers: no stale pointer is tolerated any more.
        self.assertEqual({item["profile_id"]: item["problems"] for item in report["profiles"] if item["problems"]}, {})
        self.assertEqual(closure.STALE_MATRIX_POINTERS_V9, frozenset())
        self.assertEqual(closure.unexpected_matrix_problems(report), [])
        import hashlib
        raw = (closure.PACK / "individualized_discharge_matrix_11_profiles_v5_claude.json").read_bytes()
        self.assertEqual(hashlib.sha256(raw).hexdigest(), "cbdf3df49f5eacb99e2f854640a96adf984d5c150fb960a57b017b96b858e59d")
        v4 = (closure.PACK / "individualized_discharge_matrix_11_profiles_v4_claude.json").read_bytes()
        self.assertEqual(hashlib.sha256(v4).hexdigest(), "ee65c83d63fc35af7eeccb64f74cb836962a4659a846b35a5ac440ddedfc4733")
        # Gemini matrix v3 (registry v12) and v4_claude stay as history; v4 moved the renal-colic pointer, v5 the three number-format revisions
        v3 = (closure.PACK / "individualized_discharge_matrix_11_profiles_v3.json").read_bytes()
        self.assertEqual(hashlib.sha256(v3).hexdigest(), "a78ff0e8760f1c3cdce77cf7ba4cc7d0ae503a78325b0b59d2002e7e10dbf166")

    def test_rivaroxaban_missed_dose_is_phase_specific_in_the_pe_discharge(self):
        pe = json.loads((readiness.CANDIDATES_V5 / dict(readiness.CANDIDATE_FILES_V6)["tx-pulmonary-embolism-dvt-adult"]).read_text(encoding="utf-8"))
        text = json.dumps(pe["discharge_patient_instructions"], ensure_ascii=False)
        self.assertRegex(text, r"olvida una dosis")
        self.assertIn("15 mg cada 12 horas", text)
        self.assertRegex(text, r"20 mg una vez al día")
        self.assertNotRegex(json.dumps(pe, ensure_ascii=False), r"C1\s*[–-]\s*E1")

    def test_cap_oral_intake_is_structurally_separated_from_the_ats_2025_stability_rows(self):
        # Gemini v12 reissue (v6; the Claude Code revision v6_claude is kept as history): the oral-intake field leaves the ATS 2025 Table 6 stability thresholds.
        self.assertFalse(any("CAP_ORAL_INTAKE" in b for b in REPORT["tx-cap-adult"]["material_blockers"]))
        cap = json.loads((readiness.CANDIDATES_V5 / dict(readiness.CANDIDATE_FILES_V6)["tx-cap-adult"]).read_text(encoding="utf-8"))
        rule = cap["treatment_and_pharmacological_preparation"]["duration_and_clinical_stability_rule"]
        self.assertNotIn("oral_intake_maintained", rule["verified_stability_thresholds"])
        practical = cap["treatment_and_pharmacological_preparation"]["practical_oral_switch_and_discharge_safety_check"]  # sibling of the whole treatment block in v12
        self.assertIs(practical["oral_tolerance_required_for_oral_switch_or_outpatient_discharge"], True)
        self.assertIn("NO forma parte de las filas de estabilidad fisiológica de ATS 2025 Tabla 6", practical["scope"])
        # Wellens: the urgent-angiography claim was reconciled with ESC 2023 in the NSTE profile.
        stemi = " ".join(REPORT["tx-stemi-acute-phase-adult"]["material_blockers"])
        self.assertNotIn("WELLENS_URGENT_ANGIOGRAPHY", stemi)
        self.assertNotIn("WELLENS_GROUPED_WITH_REPERFUSION_EQUIVALENTS", stemi)


class P1Batch1(unittest.TestCase):
    REPORT = closure.p1_batch1_report()

    def test_four_pathologies_and_four_alerts_stay_review_only(self):
        self.assertEqual(self.REPORT["findings"], [])
        self.assertEqual([p["profile_id"] for p in self.REPORT["profiles"]],
                         ["tx-acute-gout-flare-adult", "tx-upper-gi-bleeding-adult", "tx-anaphylaxis-adult-pediatric", "tx-dka-hhs-adult"])
        self.assertEqual((self.REPORT["alerts"], self.REPORT["alerts_runtime_enabled"]), (4, []))
        self.assertIs(self.REPORT["runtime_enabled"], False)

    def test_existing_calculators_are_reused_through_registry_names(self):
        dka = next(p for p in self.REPORT["profiles"] if p["profile_id"] == "tx-dka-hhs-adult")
        self.assertEqual(dka["calculator_aliases"], {"corrected-sodium": "corrected-sodium-glucose", "serum-osmolality": "calculated-osmolality"})
        self.assertFalse([p for p in dka["problems"] if p.startswith("UNKNOWN_CALCULATOR")])

    def test_portuguese_colchicine_regimen_contradicting_the_approved_block_is_reported_not_adopted(self):
        gout = next(p for p in self.REPORT["profiles"] if p["profile_id"] == "tx-acute-gout-flare-adult")
        self.assertTrue(any(p.startswith("PT_COLCHICINE_REGIMEN_CONTRADICTS_APPROVED_BLOCK") for p in gout["problems"]))
        import colchicine_gout_resolver as colchicine
        text = json.dumps(colchicine.__dict__.get("PT_REGIMEN", "no-pt-regimen"))
        self.assertIn("no-pt-regimen", text)

    def test_dka_potassium_rate_that_differs_from_ada_2024_is_reported(self):
        dka = next(p for p in self.REPORT["profiles"] if p["profile_id"] == "tx-dka-hhs-adult")
        self.assertTrue(any(p.startswith("DKA_POTASSIUM_REPLACEMENT_RATE") for p in dka["problems"]))

    def test_nothing_in_the_runtime_imports_the_review_module_or_references_the_new_profiles(self):
        for path in (ROOT / "scripts").glob("*.py"):
            if path.name in {"closure_review.py", "protocol_coverage_catalog.py", "care_pathway_review.py"}:  # review tooling, not runtime
                continue
            text = path.read_text(encoding="utf-8")
            for pid in ("tx-acute-gout-flare-adult", "tx-upper-gi-bleeding-adult", "tx-anaphylaxis-adult-pediatric", "tx-dka-hhs-adult"):
                self.assertNotIn(pid, text, f"{path.name}:{pid}")


if __name__ == "__main__":
    unittest.main()
