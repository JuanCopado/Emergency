"""Gemini P1 batches 1-4 (PR157): 16 profiles incorporated as review material only. Self-review is not independent validation."""
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402
import profile_integration_readiness as readiness  # noqa: E402

REPORT = closure.p1_batches_report()
ROWS = {row["profile_id"]: row for row in REPORT["profiles"]}
EXPECTED = {
    1: ["tx-acute-gout-flare-adult", "tx-upper-gi-bleeding-adult", "tx-anaphylaxis-adult-pediatric", "tx-dka-hhs-adult"],
    2: ["tx-sepsis-septic-shock-adult", "tx-acute-ischemic-stroke-adult", "tx-status-epilepticus-adult-pediatric", "tx-acute-bacterial-meningitis-adult"],
    3: ["tx-severe-hyperkalemia-adult", "tx-nste-acs-adult", "tx-ich-and-sah-adult", "tx-acute-adrenal-crisis-adult"],
    4: ["tx-severe-symptomatic-hyponatremia-adult", "tx-acetaminophen-and-opioid-overdose-adult", "tx-bradyarrhythmia-and-tachyarrhythmia-adult", "tx-major-trauma-hemorrhagic-shock-adult"],
    5: ["tx-hypertensive-emergency-and-aortic-dissection-adult", "tx-acute-pancreatitis-and-cholangitis-adult", "tx-thyroid-storm-and-myxedema-coma-adult", "tx-pediatric-bronchiolitis-and-febrile-infant-sepsis"],
    6: ["tx-obstetric-emergencies-preeclampsia-eclampsia-pph", "tx-acute-intra-abdominal-infection-appendicitis-diverticulitis-peritonitis-adult", "tx-high-risk-acute-headache-gca-and-cvt-adult", "tx-ophthalmic-and-ent-emergencies-aacg-and-severe-epistaxis-adult"],
    7: ["tx-febrile-neutropenia-and-tumor-lysis-syndrome-adult", "tx-major-burns-and-smoke-inhalation-adult", "tx-rhabdomyolysis-and-hypercalcemia-of-malignancy-adult", "tx-testicular-torsion-and-acute-urinary-retention-adult-pediatric"],
    8: ["tx-severe-agitation-serotonin-syndrome-and-nms-adult", "tx-sjs-ten-and-necrotizing-soft-tissue-infection-fournier-adult", "tx-cirrhosis-decompensation-sbp-he-and-hrs-aki-adult", "tx-acute-limb-ischemia-and-acute-mesenteric-ischemia-adult"],
    9: ["tx-alcohol-withdrawal-delirium-tremens-and-wernicke-adult", "tx-open-fracture-compartment-syndrome-and-acute-spinal-cord-injury-adult", "tx-infective-endocarditis-and-septic-arthritis-adult", "tx-guillain-barre-syndrome-and-myasthenic-crisis-adult"],
    10: ["tx-critical-toxicology-bb-ccb-tca-and-toxic-alcohols-adult", "tx-severe-accidental-hypothermia-and-heat-stroke-adult", "tx-cardiac-tamponade-tension-pneumothorax-and-fulminant-myocarditis-adult", "tx-pediatric-critical-status-epilepticus-dka-and-intussusception"],
}


class Batches(unittest.TestCase):
    def test_forty_profiles_in_ten_batches_hash_pinned_and_structurally_clean(self):
        self.assertIs(REPORT["runtime_enabled"], False)
        self.assertEqual(len(REPORT["profiles"]), sum(len(v) for v in EXPECTED.values()), "a delivered batch is missing from EXPECTED")
        self.assertEqual(len(REPORT["profiles"]), 40)
        for batch, ids in EXPECTED.items():
            self.assertEqual([r["profile_id"] for r in REPORT["profiles"] if r["batch"] == batch], ids)
        for pid, row in ROWS.items():
            self.assertEqual(row["structural_problems"], [], pid)
            self.assertIs(row["ready_for_activation"], False, pid)
            self.assertIs(row["runtime_enabled"], False, pid)
            self.assertIn(readiness.UNIVERSAL_BLOCKER, row["material_blockers"], pid)

    def test_no_fixed_emergency_number_and_no_unknown_calculator_in_any_profile(self):
        for pid, row in ROWS.items():
            self.assertNotIn("EMERGENCY_NUMBER_HARDCODED", row["structural_problems"], pid)
            self.assertFalse([p for p in row["structural_problems"] if p.startswith("UNKNOWN_CALCULATOR")], pid)
        for path in ROOT.glob("references/profile-candidates-p1-batch*/*.json"):
            self.assertIsNone(re.search(r"(?<!\d)(112|911|999)(?!\d)", json.dumps(json.loads(path.read_text(encoding="utf-8")).get("discharge_patient_instructions", {}))), path.name)

    def test_every_profile_keeps_intl_06_and_the_two_layers(self):
        for pid, row in ROWS.items():
            self.assertFalse([b for b in row["material_blockers"] if b.startswith(("INTL-03", "INTL-06", "INTL-04", "INTL-05", "INTL-07"))], pid)
        for path in ROOT.glob("references/profile-candidates-p1-batch*/*.json"):
            profile = json.loads(path.read_text(encoding="utf-8"))
            self.assertIs(profile["cross_country_smpc_extrapolation_allowed"], False, path.name)
            self.assertTrue(profile["international_clinical_core"] and profile["national_pharmacological_and_regulatory_adapters"], path.name)

    def test_registry_v9_corrections_are_verified_against_the_profile_text_not_assumed(self):
        # DKA: the start rate must follow ADA 2024 (10 mmol/h, not a universal ceiling) and the old 10-40 mEq/h start must be gone.
        dka = ROWS["tx-dka-hhs-adult"]["material_blockers"]
        self.assertFalse(any(b.startswith("DKA_POTASSIUM_RATE_ABOVE_ADA_2024_START_RATE") for b in dka))
        text = (ROOT / "references/profile-candidates-p1-batch1/profile_admission_ready_tx_dka_hhs_adult_v2.json").read_text(encoding="utf-8")
        self.assertIn("10 mmol/h", text)
        self.assertNotIn("10–40 mEq/h según vía", text)
        # INTL-01/02 are closed structurally (two or more issuer families with citations); that is Gemini's self-review, not independent validation.
        for pid, rule in (("tx-sepsis-septic-shock-adult", "INTL-01"), ("tx-acute-ischemic-stroke-adult", "INTL-02"), ("tx-dka-hhs-adult", "INTL-01")):
            self.assertFalse(any(b.startswith(rule) for b in ROWS[pid]["material_blockers"]), (pid, rule))
        # The human validation blocker never goes away by itself.
        self.assertTrue(all("INDEPENDENT_HUMAN_CLINICAL_VALIDATION" in r["material_blockers"] for r in ROWS.values()))

    def test_phenytoin_ceiling_below_the_owner_approved_2_g_is_reported_until_the_profile_is_reissued(self):
        # Registry v10 reconciliation (DELTA-397-380-04), confirmed against neurologic.md: the profile carries the fosphenytoin 1,500 mg PE ceiling.
        blockers = ROWS["tx-status-epilepticus-adult-pediatric"]["material_blockers"]
        self.assertTrue(any(b.startswith("PHENYTOIN_ADULT_CEILING_BELOW_OWNER_APPROVED_2G") for b in blockers))
        neuro = (ROOT / "modules/neurologic.md").read_text(encoding="utf-8")
        self.assertIn("20 mg/kg IV, maximum 2 g", neuro)

    def test_pediatric_protocol_decision_is_recorded_and_the_unaligned_profile_stays_blocked(self):
        decision = json.loads((ROOT / "references/owner-decisions-2026-11-30-pediatric-protocol.json").read_text(encoding="utf-8"))
        self.assertEqual([d["response"] for d in decision["decisions"]], ["SÍ", "SÍ"])
        self.assertEqual(decision["do_not_ask_again"], ["DEC-PED-SE-PROTOCOL-01", "DEC-PED-DKA-PROTOCOL-01"])
        self.assertIs(decision["runtime_allowed_in_pr152"], False)
        blockers = " ".join(ROWS["tx-pediatric-critical-status-epilepticus-dka-and-intussusception"]["material_blockers"])
        self.assertIn("PEDIATRIC_SE_PROFILE_NOT_ALIGNED_WITH_OWNER_DECISION_HSE_2025", blockers)
        self.assertIn("PEDIATRIC_DKA_PROFILE_NOT_ALIGNED_WITH_OWNER_DECISION_RCH_2025", blockers)
        text = (ROOT / "modules/special-populations.md").read_text(encoding="utf-8")
        self.assertRegex(text, r"40 mg/kg")  # the canonical HSE 2025 loading reference the decision keeps

    def test_thyroid_and_dka_potassium_decisions_are_recorded_and_the_unaligned_profiles_stay_blocked(self):
        decision = json.loads((ROOT / "references/owner-decisions-2026-12-01-thyroid-dka-potassium.json").read_text(encoding="utf-8"))
        self.assertEqual([d["response"] for d in decision["decisions"]], ["SÍ", "SÍ"])
        self.assertEqual(decision["do_not_ask_again"], ["DEC-V11-THYROID-STEROID-01", "DEC-ADULT-DKA-K-ESCALATION-01"])
        self.assertIs(decision["runtime_allowed_in_pr152"], False)
        self.assertIn("open_verification", decision["decisions"][0])  # the primary text of the 2026 consensus is still to be read and cited
        self.assertIn("1 mmol = 2 mEq", decision["owner_instruction"]["not_extended_to"])
        self.assertTrue(any(b.startswith("DKA_POTASSIUM_ESCALATION_TIER_NOT_REMOVED") for b in ROWS["tx-dka-hhs-adult"]["material_blockers"]))
        self.assertTrue(any(b.startswith("THYROID_STORM_PROFILE_STILL_ATA_2016_HYDROCORTISONE") for b in ROWS["tx-thyroid-storm-and-myxedema-coma-adult"]["material_blockers"]))

    def test_registry_v9_keeps_portugal_honest_and_the_monuril_sulfite_alert_active(self):
        # Third-party PDFs (manufacturer sites, pharmacists' order) are not Infomed readings: no profile may carry that label.
        for path in sorted((ROOT / "references").glob("profile-candidates-*/*.json")):
            self.assertNotIn("PRIMARY_INFOMED_RCM", path.read_text(encoding="utf-8"), path.name)
        colic = (ROOT / "references/profile-candidates-v5/profile_admission_ready_tx_renal_colic_uti_adult_v6.json").read_text(encoding="utf-8")
        self.assertIn("ALERTA DE SULFITOS ACTIVA EN ES Y PT", colic)
        self.assertIn("PT-PENDING-INFOMED-MONURIL-3G", colic)

    def test_portuguese_colchicine_stays_blocked_in_the_gout_profile(self):
        gout = json.loads((ROOT / "references/profile-candidates-p1-batch1/profile_admission_ready_tx_acute_gout_flare_adult_v2.json").read_text(encoding="utf-8"))
        text = json.dumps(gout, ensure_ascii=False)
        self.assertIn("NOT_EVALUABLE_PT_REGIMEN_NOT_DECIDED", text)
        self.assertFalse([b for b in ROWS["tx-acute-gout-flare-adult"]["material_blockers"] if b.startswith("PT_COLCHICINE_REGIMEN_CONTRADICTS")])
        self.assertEqual(len(gout["new_material_decisions_required"]), 1)  # the open PT regimen question is recorded, not decided here

    def test_a_tampered_profile_is_detected_by_the_hash_pin(self):
        import hashlib
        prep, directory = closure._p1_paths(1)
        entry = closure._json(prep)["profiles"][0]
        raw = (directory / entry["file"]).read_bytes()
        self.assertEqual(hashlib.sha256(raw).hexdigest(), entry["sha256"])
        self.assertNotEqual(hashlib.sha256(raw + b" ").hexdigest(), entry["sha256"])

    def test_review_only_nothing_in_the_runtime_references_the_new_profiles(self):
        ids = [pid for pids in EXPECTED.values() for pid in pids]
        for path in (ROOT / "scripts").glob("*.py"):
            if path.name in {"closure_review.py", "protocol_coverage_catalog.py", "care_pathway_review.py"}:
                continue
            text = path.read_text(encoding="utf-8")
            for pid in ids:
                self.assertNotIn(pid, text, f"{path.name}:{pid}")


if __name__ == "__main__":
    unittest.main()
