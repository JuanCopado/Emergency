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

    def test_owner_decisions_are_recorded_and_the_current_profiles_apply_them(self):
        import hashlib
        for name, ids in (("owner-decisions-2026-11-30-pediatric-protocol.json", ["DEC-PED-SE-PROTOCOL-01", "DEC-PED-DKA-PROTOCOL-01"]),
                          ("owner-decisions-2026-12-01-thyroid-dka-potassium.json", ["DEC-V11-THYROID-STEROID-01", "DEC-ADULT-DKA-K-ESCALATION-01"])):
            decision = json.loads((ROOT / "references" / name).read_text(encoding="utf-8"))
            self.assertEqual([d["response"] for d in decision["decisions"]], ["SÍ", "SÍ"])
            self.assertEqual(decision["do_not_ask_again"], ids)
            self.assertIs(decision["runtime_allowed_in_pr152"], False)
        manifest = json.loads((ROOT / "references/claude-profile-revisions-20261201.json").read_text(encoding="utf-8"))
        self.assertIs(manifest["runtime_allowed"], False)
        self.assertIn("NOT Gemini deliveries", manifest["provenance"])
        self.assertEqual(len(manifest["revisions"]), 5)
        for rev in manifest["revisions"]:
            path = ROOT / "references" / rev["dir"] / rev["file"]
            self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(), rev["sha256"], rev["file"])
            base = ROOT / "references" / rev["dir"] / rev["base_file"]
            self.assertEqual(hashlib.sha256(base.read_bytes()).hexdigest(), rev["base_sha256"], "the Gemini file it derives from is kept byte for byte")
            data = json.loads(path.read_text(encoding="utf-8"))
            self.assertIn("NOT a Gemini delivery", data["claude_code_revision"]["authored_by"])
            self.assertIs(data["runtime_allowed_in_pr152"], False)
        # Registry v12 (Gemini) supersedes the Claude Code revisions as current candidate; both stay in the repository.
        self.assertIn("Superseded", manifest["status_after_registry_v12"])
        v12 = json.loads((ROOT / "references/closure-pack-20261130/MANIFEST_REEMITTED_PROFILES_V12_20261201.json").read_text(encoding="utf-8"))
        self.assertIs(v12["runtime_allowed"], False)
        self.assertEqual(len(v12["reemitted_profiles"]), 12)
        for item in v12["reemitted_profiles"]:
            raw = (ROOT.parent / item["new_repo_rel_path"]).read_bytes()
            self.assertEqual(hashlib.sha256(raw).hexdigest(), item["new_sha256"], item["new_repo_rel_path"])
            self.assertEqual(len(raw), item["new_bytes"])
        for rev in manifest["revisions"]:
            self.assertTrue((ROOT / "references" / rev["dir"] / rev["superseded_by_gemini_v12_file"]).is_file())
        # Every detector tied to these decisions is clear on the current profiles (the detectors still fire on the Gemini v2 files).
        for pid in ("tx-dka-hhs-adult", "tx-thyroid-storm-and-myxedema-coma-adult", "tx-status-epilepticus-adult-pediatric",
                    "tx-pediatric-critical-status-epilepticus-dka-and-intussusception"):
            self.assertEqual(ROWS[pid]["material_blockers"], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"], pid)
        import sys
        sys.path.insert(0, str(ROOT / "scripts"))
        import profile_integration_readiness as readiness
        for rev in manifest["revisions"]:
            gemini = json.loads((ROOT / "references" / rev["dir"] / rev["base_file"]).read_text(encoding="utf-8"))
            if rev["profile_id"] != "tx-cap-adult":
                self.assertTrue(readiness.detect_defects(gemini), rev["profile_id"])
        # The values the decisions fix are in the revised text.
        texts = {rev["profile_id"]: (ROOT / "references" / rev["dir"] / rev["file"]).read_text(encoding="utf-8") for rev in manifest["revisions"]}
        self.assertIn("`10 mmol/h` (= `10 mEq/h`)", texts["tx-dka-hhs-adult"])
        self.assertIn("`2–4 horas`", texts["tx-dka-hhs-adult"])
        self.assertIn("`50 mg` IV c/6 h", texts["tx-thyroid-storm-and-myxedema-coma-adult"])
        self.assertIn("máx `2 g`", texts["tx-status-epilepticus-adult-pediatric"])
        ped = texts["tx-pediatric-critical-status-epilepticus-dka-and-intussusception"]
        for needle in ("levetiracetam `40 mg/kg` IV (máx `3 g`)", "KCl `40 mmol/L` (= `40 mEq/L`)", "manitol 20 % `0,5 g/kg`", "`K+ < 3,0 mmol/L`"):
            self.assertIn(needle, ped)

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
