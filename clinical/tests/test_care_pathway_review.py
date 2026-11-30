"""Complete synthetic cases through the review-only care pathway of the closed profiles."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import care_pathway_review as pathway  # noqa: E402
import colchicine_gout_resolver as colchicine  # noqa: E402
import protocol_coverage_catalog  # noqa: E402

CATALOG = protocol_coverage_catalog.build()

# (profile, case, expected treatment-stage predicate description, discharge expected to open?)
CASES = {
    "syncope_low_risk": ("tx-syncope-ed-adult", {"ecg_done": True, "hr_bpm": 72, "qtc_s": 0.42, "rhythm": "sinus"}, True),
    "syncope_without_ecg": ("tx-syncope-ed-adult", {"ecg_done": False}, False),
    "syncope_long_qtc_keeps_discharge_closed": ("tx-syncope-ed-adult", {"ecg_done": True, "hr_bpm": 75, "qt_value": 520, "qt_input_unit": "ms"}, False),
    "pe_doac_with_data": ("tx-pulmonary-embolism-dvt-adult", {"proposed_drug": "apixaban", "weight_kg": 80, "crcl_cg": 90}, True),
    "pe_bleeding_blocks_anticoagulation": ("tx-pulmonary-embolism-dvt-adult", {"bleed_contra": True}, False),
    "pe_enoxaparin_without_crcl": ("tx-pulmonary-embolism-dvt-adult", {"proposed_drug": "enoxaparin", "weight_kg": 80}, False),
    "ssti_simple": ("tx-ssti-cellulitis-abscess-adult", {"proposed_drug": "cefalexin", "crcl_cg": 90}, True),
    "ssti_necrotizing_red_flag": ("tx-ssti-cellulitis-abscess-adult", {"disproportionate_pain": True}, False),
    "ssti_photo_only": ("tx-ssti-cellulitis-abscess-adult", {"source": "clinical_photo_only"}, False),
    "asthma_mg_severe_es": ("tx-acute-asthma-exacerbation-adult", {"severe_or_life_threatening": True, "no_response_after_1h": True, "jurisdiction": "ES",
                                                                   "concentration_percent": 15, "crcl_ml_min": 90, "av_block_or_severe_arrhythmia": False, "myasthenia_gravis": False}, True),
    "renal_tamsulosin_confirmed": ("tx-renal-colic-and-uti-adult", {"stone_location": "distal_ureter", "stone_size_mm": 7, "imaging_confirmed": True,
                                                                    "red_flags_conf10": False, "pregnant": False, "severe_orthostatic_hypotension": False}, True),
    "croup_moderate_with_weight": ("tx-pediatric-croup", {"severity": "moderate", "stridor": True, "weight_kg": 14}, True),
    "croup_missing_stridor": ("tx-pediatric-croup", {"severity": "mild", "stridor": None, "weight_kg": 12}, False),
    "cap_stable": ("tx-cap-adult", {"temperature_c": 37.0, "heart_rate": 80, "respiratory_rate": 18, "systolic_bp": 120, "mental_normal": True, "spo2_room_air": 96}, True),
    "cap_missing_oxygenation": ("tx-cap-adult", {"temperature_c": 37.0, "heart_rate": 80, "respiratory_rate": 18, "systolic_bp": 120, "mental_normal": True}, False),
    "cap_hr_100_borderline_is_not_stable": ("tx-cap-adult", {"temperature_c": 37.0, "heart_rate": 100, "respiratory_rate": 18, "systolic_bp": 120, "mental_normal": True, "spo2_room_air": 96}, False),
}


class Pathway(unittest.TestCase):
    def test_every_synthetic_case_runs_end_to_end_and_the_discharge_stage_follows_the_treatment_stage(self):
        for name, (profile_id, case, opens) in CASES.items():
            out = pathway.run(profile_id, case, catalog=CATALOG)
            self.assertIs(out["review_only"], True, name)
            self.assertIs(out["automatic_discharge_allowed"], False, name)
            self.assertIs(out["physician_decides_discharge"], True, name)
            self.assertEqual(out["discharge"]["status"], "document_candidate" if opens else "stopped_by_treatment_stage", name)
            if opens:
                doc = out["discharge"]["document"]
                self.assertEqual(doc["profile_id"], profile_id)
                self.assertEqual(len(doc["bound_plan_digest"]), 64)
                self.assertIs(doc["automatic_discharge_allowed"], False)
                self.assertNotRegex(json.dumps(doc["payload"], ensure_ascii=False), r"(?<!\d)(112|911|999)(?!\d)")

    def test_blocking_findings_are_surfaced_in_the_alert_stage(self):
        self.assertIn("ECG_12_LEAD_REQUIRED", pathway.run(*CASES["syncope_without_ecg"][:2], catalog=CATALOG)["alerts"]["codes"])
        pe = pathway.run(*CASES["pe_bleeding_blocks_anticoagulation"][:2], catalog=CATALOG)["alerts"]
        self.assertIn("CONF-13", pe["codes"])
        self.assertIn("THERAPEUTIC_ANTICOAGULATION", pe["blocks"])
        self.assertIn("SURGICAL_EMERGENCY", pathway.run(*CASES["ssti_necrotizing_red_flag"][:2], catalog=CATALOG)["alerts"]["codes"])
        self.assertIn("BLOCK_ANTIBIOTIC_OR_TETANUS_FROM_PHOTO_ONLY", pathway.run(*CASES["ssti_photo_only"][:2], catalog=CATALOG)["alerts"]["codes"])

    def test_clinically_meaningful_outcomes_of_the_treatment_stage(self):
        asthma = pathway.run(*CASES["asthma_mg_severe_es"][:2], catalog=CATALOG)["treatment"]
        self.assertEqual((asthma["dose_g"], asthma["infusion_minutes"]), (2, 20))
        tams = pathway.run(*CASES["renal_tamsulosin_confirmed"][:2], catalog=CATALOG)["treatment"]
        self.assertEqual(tams["dose_mg_q24h"], 0.4)
        croup = pathway.run(*CASES["croup_moderate_with_weight"][:2], catalog=CATALOG)["treatment"]
        self.assertGreater(croup["dose_mg"], 0)
        borderline = pathway.run(*CASES["cap_hr_100_borderline_is_not_stable"][:2], catalog=CATALOG)["treatment"]
        self.assertIs(borderline["stable"], False)
        self.assertIs(borderline["borderline_stability_verify_clinician"], True)
        missing_stridor = pathway.run(*CASES["croup_missing_stridor"][:2], catalog=CATALOG)["treatment"]
        self.assertIsNone(missing_stridor["dose_mg"])

    def test_fast_stage_reports_whether_the_profile_module_is_reachable_by_fast(self):
        for pid in pathway.RESOLVERS:
            link = pathway.fast_link(pid, CATALOG)
            self.assertTrue(link["modules"], pid)
            self.assertIsInstance(link["connected"], bool)
        self.assertTrue(any(pathway.fast_link(pid, CATALOG)["connected"] for pid in pathway.RESOLVERS))

    def test_profile_without_resolver_is_refused_and_nothing_is_called_by_a_route(self):
        with self.assertRaises(ValueError):
            pathway.run("tx-dka-hhs-adult", {})
        for path in (ROOT / "scripts").glob("*.py"):
            if path.name != "care_pathway_review.py":
                self.assertNotIn("care_pathway_review", path.read_text(encoding="utf-8"), path.name)


EXTRA = {  # (profile, resolver, case, discharge status expected)
    "tnk_elderly_half_dose_with_discrepancy": ("tx-stemi-acute-phase-adult", "tenecteplase_elderly", {"age_years": 78, "weight_kg": 70}),
    "tnk_under_75_not_proposed": ("tx-stemi-acute-phase-adult", "tenecteplase_elderly", {"age_years": 60, "weight_kg": 70}),
    "enoxaparin_stratum_blocked_without_cg": ("tx-stemi-acute-phase-adult", "enoxaparin_stratum", {"age_years": 80, "crcl_ml_min": 60, "weight_kg": 70}),
    "levofloxacin_es_500": ("tx-cap-adult", "levofloxacin", {"presentation": "ES_PT_500MG", "crcl_cg": 90}),
    "croup_severe_adrenaline_capped": ("tx-pediatric-croup", "adrenaline_nebulized", {"severity": "severe", "weight_kg": 14}),
    "croup_moderate_no_adrenaline": ("tx-pediatric-croup", "adrenaline_nebulized", {"severity": "moderate", "weight_kg": 14}),
}


class ExtraResolvers(unittest.TestCase):
    def run_extra(self, name):
        profile_id, resolver, case = EXTRA[name]
        return pathway.run(profile_id, case, catalog=CATALOG, resolver=resolver)

    def test_tenecteplase_in_the_elderly_keeps_the_label_discrepancy_and_the_stemi_profile_has_no_discharge_document(self):
        out = self.run_extra("tnk_elderly_half_dose_with_discrepancy")
        self.assertEqual((out["treatment"]["dose_mg"], out["treatment"]["reference_full_dose_mg"]), (20.0, 40.0))
        self.assertIn("DISCREPANCY_SMPC_EMA_METALYSE_4_2", json.dumps(out["treatment"]))
        self.assertIn(out["discharge"]["status"], {"document_candidate"})  # the matrix carries the inpatient hand-over block, never a home discharge
        self.assertIs(out["discharge"]["document"]["direct_ed_discharge_allowed"], False)
        self.assertIsNone(self.run_extra("tnk_under_75_not_proposed")["treatment"]["dose_mg"])

    def test_enoxaparin_stratum_blocks_what_the_confirmed_decision_does_not_cover(self):
        out = self.run_extra("enoxaparin_stratum_blocked_without_cg")
        self.assertIsNone(out["treatment"]["dose_mg"])
        self.assertEqual(out["discharge"]["status"], "stopped_by_treatment_stage")

    def test_levofloxacin_and_croup_adrenaline_follow_their_confirmed_decisions(self):
        levo = self.run_extra("levofloxacin_es_500")["treatment"]
        self.assertEqual((levo["status"], levo["regimen"]["dose_mg"]), ("RESOLVED", 500))
        severe = self.run_extra("croup_severe_adrenaline_capped")["treatment"]
        self.assertEqual((severe["dose_ml"], severe["route"]), (5.0, "nebulized"))
        self.assertIsNone(self.run_extra("croup_moderate_no_adrenaline")["treatment"]["dose_ml"])

    def test_gout_colchicine_keeps_the_approved_portuguese_block_and_never_returns_a_pt_regimen(self):
        flags = {k: False for k in colchicine.REQUIRED_FLAGS}
        base = {"age_years": 55, "flags": flags, "inhibitor_days": "none"}
        es = pathway.run("tx-acute-gout-flare-adult", {**base, "jurisdiction": "ES", "product": colchicine.ES_PRODUCT, "crcl_cg": 90}, catalog=CATALOG, resolver="colchicine")
        self.assertEqual(es["treatment"]["regimen"]["first_mg"], 1.0)
        self.assertEqual(es["treatment"]["ceilings"]["max_24h_mg"], 2.0)
        self.assertEqual(es["discharge"]["status"], "no_discharge_document_for_profile")
        pt = pathway.run("tx-acute-gout-flare-adult", {**base, "jurisdiction": "PT", "product": colchicine.PT_PRODUCT, "crcl_cg": 90}, catalog=CATALOG, resolver="colchicine")
        self.assertIsNone(pt["treatment"]["regimen"])
        self.assertEqual(pt["treatment"]["status"], "NOT_EVALUABLE_PT_REGIMEN_NOT_DECIDED")
        low = pathway.run("tx-acute-gout-flare-adult", {**base, "jurisdiction": "PT", "product": colchicine.PT_PRODUCT, "crcl_cg": 25}, catalog=CATALOG, resolver="colchicine")
        self.assertIn("BLOCK_SEVERE_RENAL_OR_HD", low["alerts"]["blocks"])
        agepha = pathway.run("tx-acute-gout-flare-adult", {**base, "jurisdiction": "ES", "product": colchicine.AGEPHA, "crcl_cg": 90}, catalog=CATALOG, resolver="colchicine")
        self.assertIn("BLOCK_AGEPHA_WRONG_INDICATION", agepha["alerts"]["blocks"])

    def test_unknown_resolver_name_is_refused(self):
        with self.assertRaises(ValueError):
            pathway.run("tx-cap-adult", {}, resolver="nope")


if __name__ == "__main__":
    unittest.main()
