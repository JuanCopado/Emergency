"""Original TXT -> reviewed candidates -> admitted anion-gap engine."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from clinical_note_support import new_note,add_report,validate_for_analysis
from clinical_note_api import dispatch
from therapeutic_plan_workflow import export_findings
from therapeutic_test_calculations import prepare,calculate,trusted_calculation
from therapeutic_flow import test_context as project_test_context
from test_therapeutic_flow import request
from therapeutic_flow import generate
from therapeutic_plan_workflow import validate


def payload(text="Na 140 mmol/L\nCl 100 mmol/L\nHCO3 20 mmol/L"):
    note=new_note(age_years=45,language="en")
    note["privacy"].update(direct_identifiers_removed=True,free_text_screened=True,source_metadata_checked=True,burned_in_identifiers_checked=True)
    add_report(note,"laboratory_report","official_report",official_report=text,
        source_reference="sha256:"+"a"*64,time_label="SYNTHETIC-T0",privacy_checked=True)
    return {"note":note,"report":{"bucket":"laboratory","index":0},"calculator":"anion-gap"}


class TestCalculationTests(unittest.TestCase):
    def test_original_candidates_require_review_before_existing_engine_without_reentry(self):
        original=payload();before=deepcopy(original["note"])
        response=prepare(original);self.assertFalse(response["blocked"])
        candidate=response["candidate"]
        self.assertEqual([candidate["fields"][key]["matches"][0]["value"] for key in ("Na","Cl","HCO3")],[140,100,20])
        self.assertTrue(calculate({"note":before,"candidate":candidate,"review":{"confirmed":False}})["blocked"])
        result=calculate({"note":before,"candidate":candidate,"review":{"confirmed":True}})
        self.assertFalse(result["blocked"])
        self.assertEqual(result["result"]["value"],20);self.assertEqual(result["result"]["unit"],"mmol/L")
        self.assertEqual(result["result"]["edited_fields"],[])
        self.assertEqual(result["note"]["complementary_tests"]["laboratory"],before["complementary_tests"]["laboratory"])
        derived=result["note"]["complementary_tests"]["other"][-1]
        self.assertEqual(derived["kind"],"calculated_result");self.assertIsNone(derived["official_report"])
        self.assertIn("DERIVED",derived["findings"]);self.assertEqual(derived["time_label"],"SYNTHETIC-T0")
        self.assertEqual(derived["routed_modules"],["clinical-scores-calculators"])
        self.assertTrue(trusted_calculation(derived))
        self.assertEqual(project_test_context(result["note"])[-1]["review_state"],"recorded_calculation")
        derived["findings"]+=" SYNTHETIC_LATER_EDIT"
        self.assertFalse(trusted_calculation(derived))
        self.assertEqual(project_test_context(result["note"])[-1]["review_state"],"pending_review")
        self.assertEqual(original["note"],before)

    def test_duplicates_missing_and_unknown_units_do_not_calculate_silently(self):
        for text in ("Na 140 mmol/L\nNa 142 mmol/L\nCl 100 mmol/L\nHCO3 20 mmol/L",
                     "Na 140\nCl 100 mmol/L\nHCO3 20 mmol/L",
                     "Na 140 mEq/L\nCl 100 mmol/L\nHCO3 20 mmol/L",
                     "Na 140 mmol/L\nCl 100 mmol/L"):
            p=payload(text);c=prepare(p)["candidate"]
            self.assertTrue(calculate({"note":p["note"],"candidate":c,"review":{"confirmed":True}})["blocked"])

    def test_explicit_reviewed_selection_records_difference_and_keeps_original(self):
        p=payload("Na 140 mmol/L\nNa 142 mmol/L\nCl 100 mmol/L\nHCO3 20 mmol/L")
        c=prepare(p)["candidate"]
        result=calculate({"note":p["note"],"candidate":c,"review":{"confirmed":True,"values":{
            "Na":{"value":142,"unit":"mmol/L"},"Cl":{"value":100,"unit":"mmol/L"},"HCO3":{"value":20,"unit":"mmol/L"}}}})
        self.assertFalse(result["blocked"]);self.assertEqual(result["result"]["value"],22)
        self.assertIn("Na",result["result"]["edited_fields"])
        self.assertEqual(result["note"]["complementary_tests"]["laboratory"][0]["official_report"],p["note"]["complementary_tests"]["laboratory"][0]["official_report"])

    def test_changed_episode_report_or_tampered_candidate_is_rejected(self):
        p=payload();candidate=prepare(p)["candidate"]
        for mutate in (lambda n:n["encounter"].update(encounter_id="OTHER_SYNTHETIC_EPISODE"),
                       lambda n:n["complementary_tests"]["laboratory"][0].update(time_label="SYNTHETIC-T1")):
            changed=deepcopy(p["note"]);mutate(changed)
            self.assertTrue(calculate({"note":changed,"candidate":candidate,"review":{"confirmed":True}})["blocked"])
        changed=deepcopy(candidate);changed["fields"]["Na"]["matches"][0]["value"]=145
        self.assertEqual(calculate({"note":p["note"],"candidate":changed,"review":{"confirmed":True}})["issues"][0]["code"],"TEST_CANDIDATE_INVALID")

    def test_new_derived_context_invalidates_previous_therapy_review_without_losing_edits(self):
        p=payload();r=request();r["note"]=p["note"]
        generated=generate(r);note=generated["context_note"];note["therapeutic_plan"]=generated["plan"]
        note["therapeutic_plan"]["sections"]["monitoring"]="SYNTHETIC_EXISTING_DOCTOR_EDIT"
        result=validate({"note":note,"confirmations":{"individualized":True,"medication_safety_reviewed":True}})
        self.assertFalse(result["blocked"],result.get("issues"));note["therapeutic_review"]=result["review"]
        candidate=prepare({**p,"note":note})["candidate"]
        calculated=calculate({"note":note,"candidate":candidate,"review":{"confirmed":True}})
        self.assertEqual(calculated["note"]["therapeutic_plan"]["sections"]["monitoring"],"SYNTHETIC_EXISTING_DOCTOR_EDIT")
        self.assertIn("THERAPY_CONTEXT_CHANGED",[i["code"] for i in export_findings(calculated["note"])])

    def test_unknown_original_time_stays_unknown_and_no_ocr_is_claimed(self):
        p=payload();p["note"]["complementary_tests"]["laboratory"][0]["time_label"]=None
        c=prepare(p)["candidate"];result=calculate({"note":p["note"],"candidate":c,"review":{"confirmed":True}})
        self.assertIsNone(result["result"]["source"]["time_label"])
        self.assertIsNone(result["note"]["complementary_tests"]["other"][0]["time_label"])
        p["note"]["complementary_tests"]["laboratory"][0]["official_report"]=None
        self.assertEqual(prepare(p)["issues"][0]["code"],"TEST_PLAIN_TEXT_REQUIRED")

    def test_api_routes_and_invalid_review_inputs(self):
        p=payload();code,result=dispatch("/api/clinical-note/therapy/tests/prepare",p)
        self.assertEqual(code,200)
        code,calculated=dispatch("/api/clinical-note/therapy/tests/calculate",{"note":p["note"],"candidate":result["candidate"],"review":{"confirmed":True}})
        self.assertEqual(code,200);self.assertEqual(calculated["result"]["value"],20)
        for invalid in (True,"140",float("inf"),float("nan")):
            with self.assertRaises(ValueError):calculate({"note":p["note"],"candidate":result["candidate"],"review":{"confirmed":True,"values":{
                "Na":{"value":invalid,"unit":"mmol/L"},"Cl":{"value":100,"unit":"mmol/L"},"HCO3":{"value":20,"unit":"mmol/L"}}}})

    def test_explicit_zero_is_a_number_not_missing_and_uses_canonical_domain(self):
        p=payload("Na 0 mmol/L\nCl 0 mmol/L\nHCO3 0 mmol/L")
        c=prepare(p)["candidate"]
        self.assertTrue(all(row["state"]=="single" for row in c["fields"].values()))
        calculated=calculate({"note":p["note"],"candidate":c,"review":{"confirmed":True}})
        self.assertFalse(calculated["blocked"]);self.assertEqual(calculated["result"]["value"],0)
        self.assertFalse(any(i.get("severity")=="STOP" for i in validate_for_analysis(calculated["note"])))
        self.assertIn("Physiological plausibility",str(calculated["note"]["complementary_tests"]["other"][0]["limitations"]))

if __name__=="__main__":unittest.main()
