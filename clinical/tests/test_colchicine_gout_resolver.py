"""Colchicine for acute gout: confirmed regimens, section 4.3 blocks, boundaries, Portugal gate, not wired."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import colchicine_gout_resolver as col

CLEAR = {k: False for k in col.REQUIRED_FLAGS}
DECISION = {d["decision_id"]: d for d in json.loads((ROOT / "references/owner-decisions-2026-11-29.json").read_text(encoding="utf-8"))["decisions"]}["DEC-COLCHICINE-EU-US-01"]


def run(**kw):
    base = dict(jurisdiction="ES", product=col.ES_PRODUCT, age_years=55, crcl_cg=85, flags=dict(CLEAR), inhibitor_days="none")
    base.update(kw)
    return col.resolve(**base)


class Regimens(unittest.TestCase):
    def test_spain_pure_half_milligram_tablet(self):
        out = run()
        self.assertEqual(out["status"], "REGIMEN_AVAILABLE")
        self.assertEqual(out["regimen"], {"first_mg": 1.0, "second_mg": 0.5, "second_after_h": 1, "tablet_mg": 0.5})
        self.assertEqual(out["ceilings"], {"max_24h_mg": 2.0, "max_4d_mg": 6.0, "washout_days": 3})

    def test_us_pure_06_tablet_has_no_invented_ceiling(self):
        out = run(jurisdiction="US", product=col.US_PRODUCT)
        self.assertEqual(out["regimen"], {"first_mg": 1.2, "second_mg": 0.6, "second_after_h": 1, "tablet_mg": 0.6})
        self.assertIsNone(out["ceilings"])


class Blocks(unittest.TestCase):
    def test_each_section_43_condition_blocks(self):
        for key, code in col.BLOCK_CODES.items():
            flags = dict(CLEAR, **{key: True})
            self.assertIn(code, run(flags=flags)["blocks"], key)

    def test_inhibitor_window_includes_day_14_and_not_day_15(self):
        self.assertIn("BLOCK_CYP3A4_PGP_14D_GENERAL", run(inhibitor_days=14)["blocks"])
        self.assertIn("BLOCK_CYP3A4_PGP_14D_GENERAL", run(inhibitor_days=0)["blocks"])
        self.assertEqual(run(inhibitor_days=15)["status"], "REGIMEN_AVAILABLE")

    def test_current_cyp3a4_antiinfective_blocks_even_without_a_date(self):
        self.assertIn("BLOCK_CYP3A4_PGP_14D_GENERAL", run(concomitant=["Claritromicina"])["blocks"])

    def test_renal_boundary_30(self):
        self.assertIn("BLOCK_SEVERE_RENAL_OR_HD", run(crcl_cg=29.9)["blocks"])
        out = run(crcl_cg=30)
        self.assertEqual(out["status"], "REGIMEN_AVAILABLE")
        self.assertEqual(out["ceilings"]["max_4d_mg"], 3.0)

    def test_quarter_milligram_and_breastfeeding_and_pregnancy(self):
        self.assertIn("BLOCK_SPLIT_025_CIMA78947", run(requested_dose_mg=0.25)["blocks"])
        self.assertIn("BLOCK_BREASTFEEDING_NOT_RECOMMENDED", run(flags=dict(CLEAR, breastfeeding=True))["blocks"])
        self.assertIsNone(run(flags=dict(CLEAR, pregnancy=True))["regimen"])

    def test_blocked_outcomes_never_carry_a_regimen(self):
        for out in (run(crcl_cg=10), run(inhibitor_days=3), run(flags=dict(CLEAR, cardiac_disorder=True))):
            self.assertEqual(out["status"], "BLOCKED")
            self.assertIsNone(out["regimen"])


class Boundaries(unittest.TestCase):
    def test_elderly_over_70_gets_the_3_mg_ceiling_at_71_not_at_70(self):
        self.assertEqual(run(age_years=71, crcl_cg=65)["ceilings"]["max_4d_mg"], 3.0)
        self.assertEqual(run(age_years=70, crcl_cg=65)["ceilings"]["max_4d_mg"], 6.0)
        self.assertIn("ALERT_ELDERLY_PREFER_ALTERNATIVE", [a["code"] for a in run(age_years=71)["alerts"]])

    def test_moderate_renal_is_flagged_with_the_conservative_boundary_at_50(self):
        for crcl in (35, 50):
            out = run(crcl_cg=crcl)
            self.assertIn("ALERT_MODERATE_RENAL_REDUCE_OR_SPACE", [a["code"] for a in out["alerts"]])
            self.assertEqual(out["ceilings"]["max_4d_mg"], 3.0)
        self.assertEqual(run(crcl_cg=50.1)["ceilings"]["max_4d_mg"], 6.0)

    def test_interactions_are_alerts_not_silent(self):
        codes = [a["code"] for a in run(concomitant=["azitromicina", "verapamilo", "simvastatina", "digoxina", "pomelo"])["alerts"]]
        for code in ("ALERT_AZITHROMYCIN_PGP", "ALERT_CCB_INTERACTION", "ALERT_MYOPATHY_COMBINATION", "ALERT_GRAPEFRUIT"):
            self.assertIn(code, codes)


class MissingDataAndGates(unittest.TestCase):
    def test_missing_safety_facts_are_never_assumed_negative(self):
        flags = dict(CLEAR)
        del flags["pregnancy"]
        for kw in ({"flags": flags}, {"age_years": None}, {"crcl_cg": None}, {"inhibitor_days": None}):
            out = run(**kw)
            self.assertEqual(out["status"], "NOT_EVALUABLE_MISSING_DATA", kw)
            self.assertIsNone(out["regimen"])

    def test_non_finite_numbers_are_missing_data(self):
        for value in (float("nan"), float("inf")):
            self.assertEqual(run(crcl_cg=value)["status"], "NOT_EVALUABLE_MISSING_DATA")
            self.assertEqual(run(age_years=value)["status"], "NOT_EVALUABLE_MISSING_DATA")

    def test_requested_quarter_milligram_is_matched_without_float_equality(self):
        self.assertIn("BLOCK_SPLIT_025_CIMA78947", run(requested_dose_mg=0.25)["blocks"])
        self.assertNotIn("BLOCK_SPLIT_025_CIMA78947", run(requested_dose_mg=0.5)["blocks"])

    def test_portugal_unknown_product_is_not_evaluable(self):
        out = run(jurisdiction="PT", product="Colchicine 1 mg Jaba Recordati")
        self.assertEqual(out["status"], "NOT_EVALUABLE_PRODUCT")
        self.assertIsNone(out["regimen"])

    def test_portugal_renal_block_below_30_and_half_dose_below_50(self):
        # DEC-PT-RCM-03: hard block at CrCl < 30; 30 to < 50 halves the dose; never a Portuguese regimen.
        pt = lambda crcl: run(jurisdiction="PT", product=col.PT_PRODUCT, crcl_cg=crcl)
        self.assertEqual(pt(29.9)["blocks"], ["BLOCK_SEVERE_RENAL_OR_HD"])
        for crcl, halved in ((30, True), (49.9, True), (50, False), (90, False)):
            out = pt(crcl)
            self.assertEqual(out["status"], "NOT_EVALUABLE_PT_REGIMEN_NOT_DECIDED", crcl)
            self.assertEqual(out["blocks"], [], crcl)
            self.assertIsNone(out["regimen"], crcl)
            self.assertEqual("ALERT_PT_RENAL_HALVE_DOSE" in [a["code"] for a in out["alerts"]], halved, crcl)
        for value in (None, float("nan"), 0):
            self.assertEqual(pt(value)["status"], "NOT_EVALUABLE_MISSING_DATA")

    def test_portugal_diarrhea_rule_never_suggests_antidiarrheals(self):
        # DEC-PT-RCM-04: reduce or stop colchicine; the RCM PT §4.4 antidiarrhoeal sentence is not followed.
        out = run(jurisdiction="PT", product=col.PT_PRODUCT, crcl_cg=80)
        self.assertIn("ALERT_DIARRHEA_REDUCE_OR_STOP_NO_ANTIDIARRHEAL", [a["code"] for a in out["alerts"]])

    def test_agepha_and_colchimax(self):
        self.assertEqual(run(product=col.AGEPHA)["blocks"], ["BLOCK_AGEPHA_WRONG_INDICATION"])
        out = run(product=col.COMBO)
        self.assertEqual(out["status"], "NOT_PURE_PRODUCT")
        self.assertIsNone(out["regimen"])

    def test_unknown_product_is_not_evaluable(self):
        self.assertEqual(run(product="OTHER")["status"], "NOT_EVALUABLE_PRODUCT")


class Record(unittest.TestCase):
    def test_confirmed_not_pending_not_active_and_not_wired(self):
        self.assertEqual(DECISION["approval_status"], "CONFIRMED_BY_OWNER")
        self.assertIs(DECISION["runtime_enabled"], False)
        self.assertEqual(DECISION["implementation_status"], "RESOLVER_PREPARED_PROFILE_NOT_ADMITTED")
        for path in (ROOT / "scripts").glob("*.py"):
            if path.name not in ("colchicine_gout_resolver.py", "care_pathway_review.py"):  # review-only pathway, never called by a route
                self.assertNotIn("colchicine_gout_resolver", path.read_text(encoding="utf-8"), path.name)


if __name__ == "__main__":
    unittest.main()
