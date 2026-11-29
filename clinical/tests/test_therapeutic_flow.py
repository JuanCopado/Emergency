"""Flow contracts: age/weight, source integrity and exact reviewed content."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from clinical_note_support import new_note, add_report
from clinical_note_api import dispatch
from therapeutic_flow import generate, recognize
from therapeutic_plan_workflow import validate, export_findings, export_sections


def request(module="acute-heart-failure", origin="direct", status="established"):
    note = new_note(age_years=80, language="en")
    note["privacy"].update(direct_identifiers_removed=True, free_text_screened=True,
                           source_metadata_checked=True, burned_in_identifiers_checked=True)
    return {"note": note, "intent": {"diagnosis": {"label": module, "module_id": module,
             "status": status, "origin": origin}}, "context": {"weight_kg": None, "allergies_reviewed": True}}


class TherapeuticFlowTests(unittest.TestCase):
    def test_fast_does_not_turn_age_into_weight_or_select_unknown_drug(self):
        entities = recognize("perfusión de isoprenalina, BAV completo, 80 años")
        self.assertEqual(entities["drug"], "isoprenaline")
        self.assertEqual(entities["age_years"], 80)
        self.assertIsNone(entities["weight_kg"])
        self.assertEqual(entities["diagnosis"]["module_id"], "adult-arrhythmias")
        self.assertIsNone(recognize("perfusión de fármaco-no-existente, 80 años")["drug"])
        r = request(); r["intent"]["query"] = "perfusión de fármaco-no-existente, 80 años"
        self.assertTrue(generate(r)["blocked"])

    def test_fast_negated_and_conflicting_entities_are_not_applied(self):
        negated=recognize("perfusión de adrenalina, sin isoprenalina, BAV completo, 80 años")
        self.assertIsNone(negated["drug"]);self.assertTrue(negated["unknown_drug_request"])
        unknown_weight=recognize("perfusión de isoprenalina, BAV completo, 80 años, peso desconocido, no 80 kg")
        self.assertIsNone(unknown_weight["weight_kg"])
        self.assertEqual(unknown_weight["age_years"],80)
        self.assertEqual(recognize("80 años, no 80 kg, sino 70 kg")["weight_kg"],70)
        self.assertEqual(recognize("80 años, no 80 kg sino 70 kg")["weight_kg"],70)
        self.assertIsNone(recognize("sin BAV completo, 80 años")["diagnosis"])
        for query in ("isoprenalina y adrenalina", "80 años, 70 años", "80 kg, 70 kg"):
            r=request("adult-arrhythmias");r["intent"]["query"]=query
            result=generate(r);self.assertTrue(result["blocked"])
            self.assertEqual(result["issues"][0]["code"],"FLOW_ENTITIES_AMBIGUOUS")

    def test_direct_and_later_diagnosis_same_plan_source_without_full_history(self):
        direct, later = generate(request()), generate(request(origin="episode"))
        self.assertFalse(direct["blocked"], direct.get("issues"))
        self.assertFalse(later["blocked"], later.get("issues"))
        self.assertEqual(direct["plan"]["sections"], later["plan"]["sections"])
        self.assertNotEqual(direct["flow"]["diagnosis"]["origin"], later["flow"]["diagnosis"]["origin"])
        self.assertEqual(direct["flow"]["completeness"], "partial_coverage")

    def test_isoprenaline_keeps_real_clinical_preparation_gap_open(self):
        r = request("adult-arrhythmias");r["intent"]["query"] = "perfusión de isoprenalina, BAV completo, 80 años"
        result = generate(r)
        self.assertFalse(result["blocked"], result.get("issues"))
        self.assertIn("5 micrograms/min", result["plan"]["sections"]["medications"])
        self.assertNotIn("Amiodarone", result["plan"]["sections"]["medications"])
        self.assertIsNone(result["plan"]["context"]["weight_kg"])
        self.assertIn("ISOPRENALINE_PREPARATION_REQUIRED", [x["code"] for x in result["flow"]["missing"]])

    def test_isoprenaline_explicit_case_preparation_uses_fixed_engine_without_weight(self):
        for volume,expected in ((500,75),(50,7.5)):
            r=request("adult-arrhythmias");r["intent"]["query"]="perfusión de isoprenalina, BAV completo, 80 años"
            # Explicit dimensional fixture, NOT a newly admitted clinical product.
            r["facts"]={"infusion_preparation":{"drug":"isoprenaline","amount_mg":2,"final_volume_ml":volume,
                "diluent":"Synthetic explicitly reviewed diluent fixture","product_reference":"Synthetic product review fixture",
                "product_verified":True,"compatibility_verified":True}}
            result=generate(r)
            self.assertFalse(result["blocked"],result.get("issues"))
            self.assertEqual(result["flow"]["infusion"]["rate_ml_h"],expected)
            self.assertFalse(result["flow"]["infusion"]["weight_required"])
            self.assertEqual(result["flow"]["recognized"]["age_years"],80)
            self.assertIsNone(result["plan"]["context"]["weight_kg"])
            self.assertEqual(result["flow"]["completeness"],"partial_coverage")
            r["facts"]["infusion_preparation"]["product_verified"]=False
            self.assertNotIn("infusion",generate(r)["flow"])
        for invalid in (True,0,-1,"2",float("inf"),float("nan")):
            r["facts"]["infusion_preparation"]["amount_mg"]=invalid
            with self.assertRaises(ValueError):generate(r)

    def test_hypotheses_not_summed_and_coexisting_conflict_visible(self):
        result = generate(request(status="hypothesis"))
        self.assertEqual(result["flow"]["completeness"], "reference")
        r = request();r["facts"] = {"coexisting_diagnoses": ["Coexisting diagnosis synthetic"]}
        result = generate(r)
        self.assertIn("COEXISTING_RECONCILIATION_REQUIRED", [a["code"] for a in result["flow"]["alerts"]])
        self.assertNotIn("Coexisting diagnosis synthetic", result["plan"]["sections"]["medications"])

    def test_no_medication_list_is_not_allergy_or_interaction_clearance(self):
        result = generate(request())
        alerts = {a["code"]:a for a in result["flow"]["alerts"]}
        self.assertEqual(alerts["ALLERGY_COVERAGE"]["state"], "not_evaluable")
        self.assertEqual(alerts["INTERACTION_COVERAGE"]["state"], "not_evaluable")
        self.assertEqual(result["flow"]["source_updates"][0]["state"], "monitor_not_available")

    def test_test_context_preserves_source_units_time_and_invalidates_after_change(self):
        r=request();report=add_report(r["note"],"laboratory_report","clinician_entry",
            official_report="Synthetic potassium 4.1 mmol/L; sample time synthetic-T0",source_reference="sha256:"+"a"*64,time_label="synthetic-T0",privacy_checked=True)
        result=generate(r)
        self.assertFalse(result["blocked"],result.get("issues"))
        self.assertEqual(result["flow"]["tests"][0]["review_state"],"pending_review")
        self.assertEqual(result["flow"]["tests"][0]["content"]["official_report"],report["official_report"])
        self.assertEqual(result["flow"]["tests"][0]["time_label"],"synthetic-T0")
        self.assertEqual(result["flow"]["tests"][0]["numeric_extraction"],"not_performed")
        note=result["context_note"];note["therapeutic_plan"]=result["plan"]
        note["complementary_tests"]["laboratory"][0]["official_report"]="Synthetic updated result 5.0 mmol/L"
        self.assertIn("THERAPY_CONTEXT_CHANGED",[i["code"] for i in validate({"note":note})["issues"]])

    def test_metadata_tamper_and_context_change_invalidate_review(self):
        r=request();result=generate(r);note=result["context_note"];note["therapeutic_plan"]=result["plan"]
        note["therapeutic_plan"]["flow"]["completeness"]="complete_for_scope"
        self.assertTrue(validate({"note":note})["blocked"])
        note["therapeutic_plan"]=deepcopy(generate(r)["plan"])
        note["encounter"]["age"]["years"]=81
        self.assertIn("THERAPY_CONTEXT_CHANGED",[x["code"] for x in validate({"note":note})["issues"]])

    def test_reviewed_edited_sections_are_only_exported_plan(self):
        r=request();result=generate(r);note=result["context_note"];note["therapeutic_plan"]=result["plan"]
        note["therapeutic_plan"]["sections"]={k:"Synthetic clinician edit "+k for k in note["therapeutic_plan"]["sections"]}
        response=validate({"note":note,"confirmations":{"individualized":True,"medication_safety_reviewed":True}})
        self.assertFalse(response["blocked"], response.get("issues"))
        note["therapeutic_review"]=response["review"]
        self.assertFalse(export_findings(note))
        text=str(export_sections(note))
        self.assertIn("Synthetic clinician edit medications",text)
        self.assertNotIn("Give oxygen for hypoxemia",text)
        note["therapeutic_plan"]["sections"]["medications"]+=" changed"
        self.assertTrue(export_findings(note))

    def test_route_and_untrusted_extra_facts_fail_closed(self):
        code,result=dispatch("/api/clinical-note/therapy/flow",request())
        self.assertEqual(code,200);self.assertFalse(result["blocked"])
        r=request();r["facts"]={"allergy_status":"not known negative"}
        with self.assertRaises(ValueError):generate(r)
        for value in (None,[],{},True):
            r=request();r["intent"]["diagnosis"]["module_id"]=value
            self.assertTrue(generate(r)["blocked"])
        r=request();r["intent"]["diagnosis"]["status"]=[]
        self.assertTrue(generate(r)["blocked"])
        r=request();r["note"]={}
        self.assertTrue(generate(r)["blocked"])

if __name__=="__main__":unittest.main()
