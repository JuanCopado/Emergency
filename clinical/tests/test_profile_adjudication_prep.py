"""Eleven latest candidate profiles, corrections overlay and the seven international rules. Nothing is activated."""
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import intl_profile_case_resolvers as r
import profile_integration_readiness as readiness

REPORT = {item["profile_id"]: item for item in readiness.assess_v4()}
GOVERNANCE = json.loads((ROOT / "references/international_scientific_scope_governance_v1.json").read_text(encoding="utf-8"))
PREP = json.loads((ROOT / "references/profile-adjudication-prep-20261130.json").read_text(encoding="utf-8"))
CORR = json.loads((ROOT / "references/profile-corrections-20261130.json").read_text(encoding="utf-8"))
OWNER = json.loads((ROOT / "references/owner-decisions-2026-11-29.json").read_text(encoding="utf-8"))


def profile(name):
    return json.loads((readiness.CANDIDATES_V4 / name).read_text(encoding="utf-8"))


class Eleven(unittest.TestCase):
    def test_eleven_profiles_structurally_consistent_and_none_ready(self):
        self.assertEqual(len(REPORT), 11)
        for item in REPORT.values():
            self.assertEqual(item["structural_problems"], [], item["profile_id"])
            self.assertIs(item["ready_for_activation"], False)
            self.assertIn("INDEPENDENT_HUMAN_CLINICAL_VALIDATION", item["material_blockers"])

    def test_latest_versions_were_selected(self):
        names = {name for _, name in readiness.CANDIDATE_FILES_V4}
        for expected in ("tx_pulmonary_embolism_dvt_adult_v3", "tx_syncope_ed_adult_v2", "tx_ssti_cellulitis_abscess_adult_v2",
                         "tx_stemi_adult_v3", "tx_eap_adult_v2", "tx_renal_colic_uti_adult_v3", "tx_cap_adult_v2"):
            self.assertTrue(any(expected in n for n in names), expected)

    def test_v3_directory_is_untouched(self):
        self.assertEqual(len(list(readiness.CANDIDATES.glob("*.json"))), 6)

    def test_only_three_profiles_have_the_intl03_layers_and_the_gap_is_reported(self):
        with_layers = {pid for pid, item in REPORT.items() if item["intl03_layers_present"]}
        self.assertEqual(with_layers, {"tx-pulmonary-embolism-dvt-adult", "tx-syncope-ed-adult", "tx-ssti-cellulitis-abscess-adult"})
        for pid in set(REPORT) - with_layers:
            self.assertTrue(any(b.startswith("INTL-03_CORE_PENDING") for b in REPORT[pid]["material_blockers"]), pid)

    def test_derived_national_adapters_are_reported_with_the_pending_core(self):
        for pid, item in REPORT.items():
            self.assertEqual(item["intl03_national_adapters_derived"]["US"], "not_evaluable", pid)
            self.assertEqual(item["intl03_core_pending"] == [], item["intl03_layers_present"], pid)

    def test_discharge_gap_is_reported_per_profile_not_filled_with_candidate_text(self):
        missing = {pid for pid, item in REPORT.items() if item["discharge_templates_missing_in_repo"]}
        self.assertEqual(len(missing), 9)  # EAP and STEMI have no outpatient discharge template by design
        self.assertTrue(REPORT["tx-eap-acute-pulmonary-edema-adult"]["discharge_not_applicable"])
        self.assertTrue(REPORT["tx-stemi-acute-phase-adult"]["discharge_not_applicable"])
        self.assertEqual(set(REPORT["tx-renal-colic-and-uti-adult"]["discharge_templates_missing_in_repo"]),
                         {"disch-renal-colic-uncomplicated", "disch-uncomplicated-cystitis-adult"})

    def test_existing_repository_corrections_still_gate_cap_and_stemi(self):
        self.assertTrue(any(b.startswith("CAP_STABILITY") for b in REPORT["tx-cap-adult"]["material_blockers"]))
        self.assertTrue(any(b.startswith("WELLENS") for b in REPORT["tx-stemi-acute-phase-adult"]["material_blockers"]))
        rule = profile("profile_admission_ready_tx_cap_adult_v2.json")["treatment_and_pharmacological_preparation"]["duration_and_clinical_stability_rule"]
        thresholds = rule["verified_stability_thresholds"]
        # The candidate is kept byte for byte and still carries the values the repository corrected (ATS 2025 Table 6).
        self.assertEqual((thresholds["heart_rate_bpm"], thresholds["respiratory_rate_min"], thresholds["oral_intake"]), ("<= 100", "<= 24", "maintained"))

    def test_hash_mismatch_is_detected(self):
        prep = json.loads(json.dumps(PREP))
        prep["profiles"][0]["sha256"] = "0" * 64
        self.assertIn("HASH_MISMATCH", readiness.assess_v4(prep=prep)[0]["structural_problems"])

    def test_path_traversal_in_the_prep_file_name_is_ignored(self):
        prep = json.loads(json.dumps(PREP))
        prep["profiles"][0]["file"] = "../../../etc/passwd"
        self.assertEqual(readiness.assess_v4(prep=prep)[0]["structural_problems"], [])


class Rules(unittest.TestCase):
    def test_the_seven_international_rules_and_seven_decisions_are_present(self):
        self.assertEqual([x["rule_id"] for x in GOVERNANCE["mandatory_principles"]], [f"INTL-0{i}" for i in range(1, 8)])
        locked = set(GOVERNANCE["preserved_7_owner_decisions_locked"])
        self.assertEqual(locked, {d["decision_id"] for d in OWNER["decisions"]})
        self.assertEqual(locked, set(OWNER["do_not_ask_again"]))
        self.assertEqual(len(GOVERNANCE["preserved_7_owner_decisions_locked"]), 7)

    def test_smpc_extrapolation_stays_disabled_everywhere(self):
        self.assertIs(GOVERNANCE["runtime_allowed_in_pr152"], False)
        for _, name in readiness.CANDIDATE_FILES_V4:
            self.assertIs(profile(name).get("cross_country_smpc_extrapolation_allowed", False), False, name)

    def test_external_recommendations_are_labelled_in_the_three_new_profiles(self):
        for name in ("profile_admission_ready_tx_pulmonary_embolism_dvt_adult_v3.json", "profile_admission_ready_tx_syncope_ed_adult_v2.json",
                     "profile_admission_ready_tx_ssti_cellulitis_abscess_adult_v2.json"):
            self.assertIs(profile(name)["international_clinical_core"]["cross_jurisdiction_consultation"]["enabled"], True)


class Corrections(unittest.TestCase):
    def test_four_corrections_are_recorded(self):
        self.assertEqual({c["id"] for c in CORR["corrections"]}, {"COR-PE-AHA-ACC-TAXONOMY", "COR-PE-RIVAROXABAN-MISSED-DOSE",
                                                                  "COR-SSTI-ABSCESS-ANTIBIOTIC", "COR-EMERGENCY-NUMBER"})

    def test_aha_acc_categories_use_only_verified_wording(self):
        self.assertNotEqual(r.aha_acc_pe_category("C")["definition_es"], r.aha_acc_pe_category("D")["definition_es"])
        self.assertIn("hipotensión persistente", r.aha_acc_pe_category("E")["definition_es"])
        for category in ("C", "D", "E"):
            self.assertIsNone(r.aha_acc_pe_category(category)["esc_equivalent"])
        for category in ("A", "B", "C1", "D2", "E1", "E2"):
            self.assertEqual(r.aha_acc_pe_category(category)["status"], "not_verified")
        self.assertEqual(r.aha_acc_pe_category("F")["status"], "unknown_category")

    def test_rivaroxaban_missed_dose_by_phase(self):
        first = r.rivaroxaban_missed_dose("15mg_bid_day1_21")
        self.assertIn("30 mg", first["text_es"])
        self.assertIn("dos comprimidos de 15 mg", first["text_es"])
        second = r.rivaroxaban_missed_dose("20mg_od_from_day22")
        self.assertIn("No duplique", second["text_es"])
        self.assertEqual(r.rivaroxaban_missed_dose(None)["status"], "not_evaluable")
        self.assertIn("two 15 mg tablets may be taken at once", first["source_en"])

    def test_emergency_number_follows_the_declared_country_only(self):
        text = "Llamar al 112 o acudir DE INMEDIATO a Urgencias."
        self.assertIn("911", r.localize_emergency_text(text, "US"))
        self.assertIn("999", r.localize_emergency_text(text, "GB"))
        self.assertEqual(r.localize_emergency_text(text, "PT"), text)
        for undeclared in (None, "INTERNATIONAL", "FR"):
            self.assertNotRegex(r.localize_emergency_text(text, undeclared), r"\b(112|911|999)\b")

    def test_every_profile_discharge_that_cites_112_is_localized_for_the_us(self):
        found = 0
        for _, name in readiness.CANDIDATE_FILES_V4:
            blob = json.dumps(profile(name)["discharge_patient_instructions"], ensure_ascii=False)
            if re.search(r"(?<!\d)112(?!\d)", blob):
                found += 1
                self.assertNotRegex(r.localize_emergency_text(blob, "US"), r"(?<!\d)112(?!\d)", name)
        self.assertEqual(found, 7)
        self.assertEqual(set(CORR["corrections"][3]["profile_ids"]).__len__(), 7)

    def test_abscess_antibiotic_stays_an_open_owner_question(self):
        ids = {q["id"] for q in PREP["owner_questions_proposed"]}
        self.assertIn("DEC-SSTI-ABSCESS-ABX-01", ids)
        self.assertEqual(next(c for c in CORR["corrections"] if c["id"] == "COR-SSTI-ABSCESS-ANTIBIOTIC")["status"], "decision_required")


if __name__ == "__main__":
    unittest.main()
