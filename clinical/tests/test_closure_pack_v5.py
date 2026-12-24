"""Closure pack 2026-11-30: latest 11 candidates, blockers computed from content, discharge matrix and alerts closure. Nothing activates."""
import json
import hashlib
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import alert_taxonomy as tax
import closure_review as closure
import profile_integration_readiness as readiness

REPORT = {item["profile_id"]: item for item in readiness.assess_v5()}
PREP = json.loads(readiness.PREP_V5.read_text(encoding="utf-8"))
MANIFEST = json.loads((closure.PACK / "MANIFEST_CIERRE_CIENTIFICO_OPERATIVO_7bb4924a_20261130.json").read_text(encoding="utf-8"))


class LatestCandidates(unittest.TestCase):
    def test_eleven_profiles_consistent_none_ready_and_hashes_match_the_pack_manifest(self):
        self.assertEqual(len(REPORT), 11)
        manifest_hashes = {f["filename"]: f["sha256"] for f in MANIFEST["files"]}
        for item in REPORT.values():
            old_hash = next(p["sha256"] for p in PREP["profiles"] if p["profile_id"] == item["profile_id"])
            current_hash = hashlib.sha256((readiness.CANDIDATES_V5 / item["file"]).read_bytes()).hexdigest()
            expected = {"HASH_MISMATCH"} if old_hash != current_hash else set()
            self.assertEqual(set(item["structural_problems"]), expected, item["profile_id"])
            self.assertIs(item["ready_for_activation"], False)
            self.assertIn(readiness.UNIVERSAL_BLOCKER, item["material_blockers"])
            self.assertEqual(manifest_hashes[item["file"]], next(p["sha256"] for p in PREP["profiles"] if p["profile_id"] == item["profile_id"]))

    def test_every_profile_now_has_both_intl03_layers_with_core_matrix_and_consultation(self):
        for item in REPORT.values():
            self.assertEqual(item["intl03_core_pending"], [], item["profile_id"])

    def test_older_candidate_directories_are_untouched(self):
        self.assertEqual(len(list(readiness.CANDIDATES.glob("*.json"))), 6)
        self.assertEqual(len(list(readiness.CANDIDATES_V4.glob("profile_admission_ready_*.json"))), 11)

    def test_known_defects_stay_reported_until_the_text_stops_showing_them(self):
        blockers = {pid: " | ".join(item["material_blockers"]) for pid, item in REPORT.items()}
        for pid, text in blockers.items():
            self.assertNotIn("EMERGENCY_NUMBER_HARDCODED_112", text, pid)  # corrected: reconsultation wording, no phone number
        self.assertNotIn("PE_RIVAROXABAN_MISSED_DOSE_ABSENT_FROM_DISCHARGE", blockers["tx-pulmonary-embolism-dvt-adult"])
        self.assertNotIn("PE_AHA_ACC_SUBCATEGORY_CLAIM_UNVERIFIED", blockers["tx-pulmonary-embolism-dvt-adult"])  # removed in the Gemini closure
        self.assertNotIn("PE_AHA_ACC_C_AND_D_FUSED", blockers["tx-pulmonary-embolism-dvt-adult"])  # fixed in the new version
        self.assertNotIn("WELLENS_GROUPED_WITH_REPERFUSION_EQUIVALENTS", blockers["tx-stemi-acute-phase-adult"])
        self.assertNotIn("CAP_STABILITY", blockers["tx-cap-adult"])

    def test_detectors_fire_on_synthetic_text_and_stay_quiet_on_clean_text(self):
        pe = {"profile_id": "tx-pulmonary-embolism-dvt-adult", "discharge_patient_instructions": {"x": ["Llamar al 112. Si olvida una dosis tome la siguiente."]}}
        found = readiness.detect_defects(pe)
        self.assertIn("EMERGENCY_NUMBER_HARDCODED_112", found)
        self.assertNotIn("PE_RIVAROXABAN_MISSED_DOSE_ABSENT_FROM_DISCHARGE", found)
        clean = {"profile_id": "tx-pulmonary-embolism-dvt-adult", "discharge_patient_instructions": {"x": ["Llame al número de emergencias local. Si olvida una dosis, consulte."]}}
        self.assertEqual(readiness.detect_defects(clean), [])
        stemi = {"profile_id": "tx-stemi-acute-phase-adult", "required_inputs": ["equivalentes OMI (Wellens, de Winter)"]}
        self.assertEqual(readiness.detect_defects(stemi), ["WELLENS_GROUPED_WITH_REPERFUSION_EQUIVALENTS"])

    def test_pe_file_named_v4_but_declaring_v3_is_reported(self):
        self.assertEqual(REPORT["tx-pulmonary-embolism-dvt-adult"]["file_name_version_vs_declared"], ("v4", "v3"))

    def test_hash_mismatch_and_declared_version_change_are_detected(self):
        prep = json.loads(json.dumps(PREP))
        by_id = {p["profile_id"]: p for p in prep["profiles"]}
        by_id["tx-cap-adult"]["sha256"] = "0" * 64
        by_id["tx-pediatric-croup"]["profile_version_declared"] = "v99"
        report = {item["profile_id"]: item for item in readiness.assess_v5(prep=prep)}
        self.assertIn("HASH_MISMATCH", report["tx-cap-adult"]["structural_problems"])
        self.assertIn("DECLARED_VERSION_CHANGED", report["tx-pediatric-croup"]["structural_problems"])

    def test_path_traversal_in_the_prep_file_name_is_ignored(self):
        prep = json.loads(json.dumps(PREP))
        for entry in prep["profiles"]:
            entry["file"] = "../../../etc/passwd"
        self.assertTrue(all(set(item["structural_problems"]) <= {"HASH_MISMATCH"} for item in readiness.assess_v5(prep=prep)))


class OwnerQuestions(unittest.TestCase):
    def test_the_four_decisions_stay_pending_and_the_seven_locked_ones_are_not_reasked(self):
        ids = {q["id"] for q in PREP["owner_questions_proposed"]}
        self.assertEqual(ids, {"DEC-SSTI-ABSCESS-ABX-01", "DEC-ASTHMA-MGSO4-OFFLABEL-01", "DEC-RENAL-TAMSULOSIN-OFFLABEL-01", "DEC-SYNCOPE-BRADY-THRESHOLD-01"})
        for question in PREP["owner_questions_proposed"]:
            self.assertEqual(question["status"], "PENDING_OWNER_EXPLICIT_DECISION")
            self.assertTrue(question["question_es"].rstrip().endswith("SÍ/NO"))
        locked = set(MANIFEST["preserved_7_owner_decisions_locked"])
        self.assertTrue(locked.isdisjoint(ids))
        for item in REPORT.values():
            pending = [b for b in item["material_blockers"] if b.startswith("OWNER_DECISION_PENDING")]
            self.assertLessEqual(len(pending), 1)

    def test_no_owner_response_is_recorded_for_the_four(self):
        owner = (ROOT / "references/owner-decisions-2026-11-29.json").read_text(encoding="utf-8")
        for decision in ("DEC-SSTI-ABSCESS-ABX-01", "DEC-ASTHMA-MGSO4-OFFLABEL-01", "DEC-RENAL-TAMSULOSIN-OFFLABEL-01", "DEC-SYNCOPE-BRADY-THRESHOLD-01"):
            self.assertNotIn(decision, owner)


class DischargeMatrix(unittest.TestCase):
    def test_matrix_agrees_with_the_profiles_and_keeps_every_guard(self):
        report = closure.discharge_matrix_report()
        self.assertEqual(report["problems"], [])
        self.assertEqual((report["outpatient"], report["inpatient_only"]), (9, 2))
        self.assertEqual(closure.unexpected_matrix_problems(report), [])  # only the documented v9 pointer gap is tolerated

    def test_template_ids_still_missing_in_the_repository_registry_are_reported_not_filled(self):
        missing = {pid for pid, item in REPORT.items() if item["discharge_templates_missing_in_repo"]}
        self.assertEqual(len(missing), 9)
        self.assertTrue(REPORT["tx-stemi-acute-phase-adult"]["discharge_not_applicable"])


class AlertsClosure(unittest.TestCase):
    def test_closure_is_review_only_and_every_rule_carries_sources_and_a_missing_data_policy(self):
        report = closure.alerts_closure_report()
        self.assertEqual(report["problems"], [])
        self.assertEqual(report["references"], 29)

    def test_new_candidates_are_counted_not_merged_into_the_registry(self):
        report = closure.alerts_closure_report()
        self.assertEqual(len(report["new_candidates"]), 20)
        self.assertEqual(len(report["already_in_alert_registry"]), 9)
        self.assertEqual(len(tax.classification()), 14)  # the registry did not grow
        self.assertEqual(len(report["additional_alerts"]), 5)

    def test_coexistence_is_its_own_kind_and_administration_safety_is_a_precaution(self):
        report = closure.alerts_closure_report()
        self.assertEqual(report["kinds"]["CONF-01-EAP-PLUS-STEMI-HEMODYNAMIC"], ["coexistence"])
        precautions = [rid for rid, kinds in report["kinds"].items() if kinds == ["precaution"]]
        self.assertEqual(len(precautions), 1)
        self.assertEqual(tax.kinds_for_category("duplication_and_interaction"), ("duplication", "interaction"))

    def test_closed_coexistence_ids_all_exist_in_the_repository_registry(self):
        report = closure.alerts_closure_report()
        self.assertEqual(report["coexistence_closed_not_in_repo"], [])
        self.assertEqual(len(report["coexistence_closed_ids"]), 4)


if __name__ == "__main__":
    unittest.main()


import intl03_layers as layers  # noqa: E402


def _profile(name):
    return json.loads((readiness.CANDIDATES_V5 / name).read_text(encoding="utf-8"))


class InternationalConformance(unittest.TestCase):
    CONFORMANCE = {pid: layers.conformance(_profile(name)) for pid, name in readiness.CANDIDATE_FILES_V5}

    def test_intl_01_to_05_and_07_hold_for_all_eleven_authored_layers(self):
        for pid, result in self.CONFORMANCE.items():
            for rule in ("INTL-01", "INTL-02", "INTL-03", "INTL-04", "INTL-05", "INTL-07"):
                self.assertEqual(result["findings"][rule], [], f"{pid} {rule}")

    def test_intl_06_gap_is_explicit_adapters_without_a_guard_while_the_top_flag_is_false(self):
        total = sum(len(r["findings"]["INTL-06"]) for r in self.CONFORMANCE.values())
        self.assertEqual(total, 9)  # historical file selection overlaps the newer candidate bytes
        for result in self.CONFORMANCE.values():
            for finding in result["findings"]["INTL-06"]:
                self.assertTrue(finding.startswith("NO_EXTRAPOLATION_GUARD_OR_CONTRACT_STATUS:"))
        self.assertEqual(layers.conformance(_profile("profile_admission_ready_tx_cap_adult_v4.json"))["findings"]["INTL-06"], [])

    def test_checker_detects_synthetic_violations(self):
        bad = {"profile_id": "x", "international_clinical_core": {"guideline_discrepancy_resolution_matrix": [
            {"topic": "t", "positions": {"US_ONLY": "a"}, "evidence_based_resolution": ""}]},
            "national_pharmacological_and_regulatory_adapters": {"ES": {"jurisdiction_label": "x"}},
            "cross_country_smpc_extrapolation_allowed": True, "automatic_discharge_allowed": True}
        findings = layers.conformance(bad)["findings"]
        for rule in ("INTL-01", "INTL-02", "INTL-04", "INTL-05", "INTL-06", "INTL-07"):
            self.assertTrue(findings[rule], rule)


class DecisionFields(unittest.TestCase):
    def test_inconsistent_fields_are_reported_for_the_four_pending_profiles_and_nowhere_else(self):
        flagged = {pid for pid, item in REPORT.items() if item["decision_field_issues"]}
        self.assertEqual(flagged, {"tx-acute-asthma-exacerbation-adult", "tx-renal-colic-and-uti-adult", "tx-syncope-ed-adult", "tx-ssti-cellulitis-abscess-adult"})
        for pid in flagged:
            issues = REPORT[pid]["decision_field_issues"]
            self.assertIn("NEW_MATERIAL_DECISIONS_FIELD_EMPTY_WHILE_DECISION_PENDING", issues)
            self.assertTrue(any(i.startswith("REMAINING_GATES_DO_NOT_MENTION:") for i in issues))

    def test_locked_decisions_never_appear_as_open_in_any_profile(self):
        for item in REPORT.values():
            self.assertFalse([i for i in item["decision_field_issues"] if i.startswith("LOCKED_DECISION")], item["profile_id"])

    def test_checker_flags_a_locked_decision_listed_as_open_and_a_disagreeing_field(self):
        issues = readiness.decision_field_issues({"profile_id": "x", "pending_owner_medical_decisions": ["DEC-CAP-LEVO-EU-US-01"]}, [])
        self.assertIn("LOCKED_DECISION_LISTED_AS_OPEN:DEC-CAP-LEVO-EU-US-01", issues)
        self.assertTrue(any(i.startswith("PENDING_FIELD_DIFFERS_FROM_DOSSIER") for i in issues))


class DischargeConnection(unittest.TestCase):
    DIGEST = "a" * 64

    def test_payload_is_bound_to_the_digest_and_carries_no_phone_number_for_any_country(self):
        for country in (None, "US", "ES", "GB", "JP"):
            result = closure.discharge_for_treatment("tx-cap-adult", self.DIGEST, country)
            self.assertEqual(result["bound_plan_digest"], self.DIGEST)
            text = json.dumps(result["payload"], ensure_ascii=False)
            self.assertNotRegex(text, r"(?<!\d)(112|911|999)(?!\d)")
            self.assertRegex(text.lower(), r"reconsult|emergencias médicas locales")

    def test_it_never_decides_the_discharge_and_inpatient_only_profiles_stay_not_applicable(self):
        for pid, _ in readiness.CANDIDATE_FILES_V5:
            result = closure.discharge_for_treatment(pid, self.DIGEST, "ES")
            self.assertIs(result["automatic_discharge_allowed"], False)
            self.assertIs(result["iv_to_home_promotion_allowed"], False)
            self.assertIs(result["review_only"], True)
        stemi = closure.discharge_for_treatment("tx-stemi-acute-phase-adult", self.DIGEST, "ES")
        self.assertIs(stemi["direct_ed_discharge_allowed"], False)
        self.assertTrue(stemi["payload"]["template_id"].startswith("NOT_APPLICABLE"))

    def test_bad_inputs_are_refused(self):
        for digest in (None, "short", "G" * 64, "A" * 64):
            with self.assertRaises(ValueError):
                closure.discharge_for_treatment("tx-cap-adult", digest, "ES")
        with self.assertRaises(ValueError):
            closure.discharge_for_treatment("nope", self.DIGEST)


class CanonContrast(unittest.TestCase):
    CONTRAST = closure.canon_contrast()

    def test_none_of_the_five_alerts_is_canon_backed_so_all_stay_review_only(self):
        self.assertEqual(len(self.CONTRAST["alerts"]), 5)
        for rule_id, item in self.CONTRAST["alerts"].items():
            self.assertEqual(item["status"], "label_evidence_only_not_canon_backed", rule_id)
        self.assertIn("benzalkonium", self.CONTRAST["alerts"]["ALR-SALBUTAMOL-BENZALKONIUM-HYPOKALEMIA"]["tokens_missing_in_canon"])
        levofloxacin = self.CONTRAST["alerts"]["ALR-LEVOFLOXACIN-TENDON-EPILEPSY-RENAL-MYOCLONUS"]
        self.assertEqual((levofloxacin["tokens_missing_in_canon"], levofloxacin["files_with_all_tokens"]), ([], []))  # IMP-12 2H names levofloxacin in the endocarditis section; the alert's content is still in no canon file
        ipratropium = self.CONTRAST["alerts"]["ALR-IPRATROPIUM-GLAUCOMA-AND-MONOTHERAPY"]
        self.assertEqual((ipratropium["tokens_missing_in_canon"], ipratropium["files_with_all_tokens"]), ([], []))  # the words exist, in unrelated modules

    def test_words_in_two_sections_of_the_same_bundle_are_not_the_rule(self):
        parts = closure._sections("bundle.md", "# bundle\n## asthma\nipratropium\n## agitation\nglaucoma")
        self.assertEqual(sorted(parts), ["bundle.md", "bundle.md#agitation", "bundle.md#asthma"])
        self.assertFalse(any("ipratropium" in text and "glaucoma" in text for text in parts.values()))

    def test_coexistence_rules_keep_their_repository_state(self):
        c = self.CONTRAST["coexistence"]
        self.assertEqual(c["CONF-05-DKA-HHS-INSULIN-PLUS-HYPOKALEMIA"]["status"], "already_active_in_repository")
        self.assertEqual(c["CONF-07-HYPERTENSIVE-IV-PLUS-BRADYCARDIA-OR-ASTHMA"]["status"], "already_active_in_repository")
        self.assertEqual(c["CONF-04-BRADYCARDIA-ISO-PLUS-ACS-ARRHYTHMIA"]["status"], "partially_in_canon_not_activated")
        self.assertEqual(c["CONF-08-GLOBAL-SUBSTANCE-DEDUPLICATION"]["status"], "anchor_outside_repository")
        self.assertEqual(c["CONF-04-BRADYCARDIA-ISO-PLUS-ACS-ARRHYTHMIA"]["repository_activation"], "isolated")

    def test_the_contrast_changes_no_registry(self):
        import therapeutic_coexistence as co
        before = {r["conflict_id"]: r["activation"] for r in co.registry()["rules"]}
        closure.canon_contrast()
        self.assertEqual(before, {r["conflict_id"]: r["activation"] for r in co.registry()["rules"]})
        self.assertEqual(sum(1 for v in before.values() if v in co.ACTIVE), 2)


class SourceCheck(unittest.TestCase):
    CHECK = json.loads((ROOT / "references/decision-source-check-20261130.json").read_text(encoding="utf-8"))

    def test_the_four_pending_decisions_each_have_a_source_check_and_none_is_marked_decided(self):
        ids = {d["decision_id"] for d in self.CHECK["decisions"]}
        self.assertEqual(ids, {q["id"] for q in PREP["owner_questions_proposed"]})
        for decision in self.CHECK["decisions"]:
            for claim in decision["claims"]:
                self.assertIn(claim["verdict"], {"verified", "not_verified", "not_supported"})
        for question in PREP["owner_questions_proposed"]:
            self.assertEqual(question["status"], "PENDING_OWNER_EXPLICIT_DECISION")
            self.assertTrue(question["source_check_note"])

    def test_the_unsupported_and_unverified_claims_stay_visible(self):
        verdicts = {(d["decision_id"], c["verdict"]) for d in self.CHECK["decisions"] for c in d["claims"]}
        self.assertIn(("DEC-SSTI-ABSCESS-ABX-01", "not_supported"), verdicts)  # doxycycline is not in the BMJ recommendation
        self.assertIn(("DEC-SYNCOPE-BRADY-THRESHOLD-01", "not_verified"), verdicts)
        self.assertIn(("DEC-ASTHMA-MGSO4-OFFLABEL-01", "not_verified"), verdicts)
        self.assertIn(("DEC-RENAL-TAMSULOSIN-OFFLABEL-01", "verified"), verdicts)
