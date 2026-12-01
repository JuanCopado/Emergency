"""Regression for the 'four discrepancies v4' package (Gemini, 30/11/2026 08:05 UTC).

The package carries older profile versions (CAP v3, renal v2, AF v2). They are NOT imported: the current candidates (CAP v4, renal v5,
AF v3) already contain the four corrections, and importing the package would regress them. These tests keep the corrections from
regressing and replay the package's own boundary cases against the current resolvers and profiles.
"""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import pending_decision_resolvers as pending  # noqa: E402
import profile_integration_readiness as readiness  # noqa: E402
import treatment_decision_resolvers as treatment  # noqa: E402

FILES = dict(readiness.CANDIDATE_FILES_V6)


def blob(pid):
    return (readiness.CANDIDATES_V5 / FILES[pid]).read_text(encoding="utf-8")


class V4Discrepancies(unittest.TestCase):
    def test_disc_01_cap_stability_boundary_hr_100_rr_24(self):
        ok = dict(temperature_c=37.8, respiratory_rate=23, systolic_bp=90, mental_normal=True, spo2_room_air=90)
        borderline = treatment.cap_clinical_stability(heart_rate=100, **ok)
        self.assertIs(borderline["stable"], False)
        self.assertIs(borderline["borderline_stability_verify_clinician"], True)
        self.assertIs(treatment.cap_clinical_stability(heart_rate=101, **ok)["borderline_stability_verify_clinician"], False)  # CAP-BND-02
        self.assertIn("borderline_stability_verify_clinician", blob("tx-cap-adult"))
        for study in ("Halm 1998", "Dinh 2021", "Uranga 2016"):
            self.assertIn(study, blob("tx-cap-adult"))

    def test_disc_02_levofloxacin_renal_table_below_10_is_125_mg_every_24_h_for_both_regimens(self):
        for crcl in (8, 5, 9.9):
            out = pending.cap_levofloxacin("ES_PT_500MG", crcl, confirmed=True)["renal_adjustment"]  # CAP-BND-04 (also on hemodialysis/CAPD: no extra dose)
            self.assertEqual((out["initial"], out["q24"], out["q12"]), ("500 mg", "125 mg/24 h", "125 mg/24 h"), crcl)
        mid = pending.cap_levofloxacin("ES_PT_500MG", 15, confirmed=True)["renal_adjustment"]
        self.assertEqual((mid["q24"], mid["q12"]), ("125 mg/24 h", "125 mg/12 h"))
        es = pending.cap_levofloxacin("ES_PT_500MG", 42, confirmed=True)["renal_adjustment"]  # CAP-BND-03
        self.assertEqual((es["initial"], es["q24"], es["q12"]), ("500 mg", "250 mg/24 h", "250 mg/12 h"))
        self.assertIn("sin dosis adicional", blob("tx-cap-adult").lower())

    def test_disc_03_nitrofurantoin_regimen_depends_on_the_verified_presentation(self):
        text = blob("tx-renal-colic-and-uti-adult")
        self.assertRegex(text, r"c/8 h|cada 8 horas")
        self.assertIn("Furadantina", text)
        self.assertRegex(text, r"PROHIBIDO aplicar `100 mg c/12 h`|NO `c/12 h`|no_evaluable|not_evaluable")
        self.assertRegex(text, r"liberación prolongada|Macrobid")

    def test_disc_04_af_cardioversion_window_and_preexcited_af(self):
        text = blob("tx-atrial-fibrillation-rvr-adult")
        self.assertIn("24 horas", text)
        self.assertRegex(text, r"ACC/AHA 2023")
        self.assertRegex(text, r"amiodarona IV[^\"]{0,80}(FA preexcitada|WPW|contraindicad)")
        self.assertRegex(text, r"cardioversión eléctrica sincronizada")

    def test_the_package_older_profile_versions_are_not_part_of_the_candidates(self):
        names = {p.name for p in readiness.CANDIDATES_V5.glob("*.json")}
        for stale in ("profile_admission_ready_tx_cap_adult_v3.json", "profile_admission_ready_tx_renal_colic_uti_adult_v2.json",
                      "profile_admission_ready_tx_atrial_fibrillation_rvr_adult_v2.json"):
            self.assertNotIn(stale, names)
        self.assertEqual(dict(readiness.CANDIDATE_FILES_V6)["tx-cap-adult"], "profile_admission_ready_tx_cap_adult_v6_claude.json")


if __name__ == "__main__":
    unittest.main()
