"""Flow contracts: age/weight, source integrity and exact reviewed content."""
from copy import deepcopy
from pathlib import Path
import json
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from clinical_note_support import new_note, add_report
from clinical_note_api import dispatch, export_note_bytes
from therapeutic_flow import generate, recognize
from therapeutic_plan_workflow import validate, export_findings, export_sections
from therapeutic_flow_profiles import coverage_status, FIELDS
from clinical_note_exporter import note_to_sections


CASES = json.loads((Path(__file__).parent / "fixtures/narrative-measurement-cases.json").read_text(encoding="utf-8"))
CONFIRMED = {"infusion_proposal": {"dose_mcg_min": 5}}


def request(module="acute-heart-failure", origin="direct", status="established"):
    note = new_note(age_years=80, language="en")
    note["privacy"].update(direct_identifiers_removed=True, free_text_screened=True,
                           source_metadata_checked=True, burned_in_identifiers_checked=True)
    return {"note": note, "intent": {"diagnosis": {"label": "Complete AV block" if module=="adult-arrhythmias" else module, "module_id": module,
             "status": status, "origin": origin}}, "context": {"weight_kg": None, "allergies_reviewed": True}}


class TherapeuticFlowTests(unittest.TestCase):
    def test_weight_written_in_the_request_is_used_only_when_confirmed_in_the_context(self):
        def run(query, weight=None):
            payload = request()
            payload["intent"]["query"] = query
            payload["context"]["weight_kg"] = weight
            return generate(payload)
        for query in ("EAP, 72 kg", "EAP. La madre pesa 64 kg. Desfibrilador, peso 6 kg", "EAP. Peso 78 kg en 2019"):
            result = run(query)
            self.assertFalse(result["blocked"], query)
            self.assertIsNotNone(result["flow"]["recognized"]["weight_kg"], query)
            self.assertIsNone(result["plan"]["context"]["weight_kg"], query)
        self.assertEqual(run("EAP, 72 kg", 72)["plan"]["context"]["weight_kg"], 72)
        with self.assertRaises(ValueError):
            run("EAP, 72 kg", 27)
        # Several written weights: blocked until the clinician says which one is the patient's.
        two = "EAP. Peso 70 kg. Peso 80 kg"
        self.assertEqual(run(two)["issues"][0]["code"], "FLOW_ENTITIES_AMBIGUOUS")
        self.assertEqual(run(two, 80)["plan"]["context"]["weight_kg"], 80)
        self.assertEqual(run("EAP, 60 años y 70 años. Peso 70 kg. Peso 80 kg", 80)["issues"][0]["code"], "FLOW_ENTITIES_AMBIGUOUS")
        # The confirmation chooses between the written weights; it never brings in a third one.
        for query, other in ((two, 75), (two, 5), ("EAP. Peso 72 o 80 kg", 75), ("EAP, 72 kg, 80 kg, 64 kg", 70)):
            result = run(query, other)
            self.assertEqual(result["issues"][0]["code"], "FLOW_ENTITIES_AMBIGUOUS", (query, other))
            self.assertIsNone(result["plan"])
        # A weight that cannot be read is never offered: it is asked for, and the one the physician typed is kept.
        for unread in ("EAP. Peso 72; 5 kg", "EAP. Peso ferritina 72 kg", "EAP. Paciente de 72 con 50 kg"):
            result = run(unread)
            self.assertEqual([issue["code"] for issue in result["issues"]], ["FLOW_WEIGHT_REWRITE_REQUIRED"], unread)
            self.assertNotRegex(result["issues"][0]["message"], r"\d")
            self.assertIsNone(result["plan"])
            self.assertEqual(run(unread, 70)["plan"]["context"]["weight_kg"], 70, unread)
        mixed = "EAP. Peso 80 kg.\nPeso 72; 5 kg"
        self.assertEqual(run(mixed)["issues"][0]["code"], "FLOW_WEIGHT_REWRITE_REQUIRED")
        # The comma of a weight that is not offered never voids the typed one: it is not an error of the request.
        for listed in ("EAP. Creatinina y peso 1,72 kg", "EAP. GRACE: peso 140,72 kg", "EAP. Hipertenso, peso 72,5 kg", "EAP. Peso una, 5 kg"):
            self.assertEqual([issue["code"] for issue in run(listed)["issues"]], ["FLOW_WEIGHT_REWRITE_REQUIRED"], listed)
            self.assertIsNone(run(listed)["plan"])
            self.assertEqual(run(listed, 70)["plan"]["context"]["weight_kg"], 70, listed)
        self.assertEqual(run("EAP. Peso 72.5 kg. Peso 80 kg", 72.5)["plan"]["context"]["weight_kg"], 72.5)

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
        self.assertEqual(negated["drug"],"adrenaline");self.assertFalse(negated["supported_flow"])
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

    def test_known_medication_catalog_is_not_hidden_as_unrecognized_or_substituted(self):
        r=request("adult-arrhythmias");r["intent"]["query"]="perfusión de adrenalina, sin isoprenalina, BAV completo, 80 años"
        result=generate(r);self.assertTrue(result["blocked"])
        self.assertEqual(result["issues"][0]["code"],"FLOW_KNOWN_DRUG_NOT_CONNECTED")
        self.assertEqual(result["flow"]["recognized"]["drug"],"adrenaline")
        self.assertIn("anaphylaxis-adult",result["flow"]["recognized"]["matched_contracts"])
        self.assertIsNone(result["plan"])

    def test_direct_and_later_diagnosis_same_plan_source_without_full_history(self):
        direct, later = generate(request()), generate(request(origin="episode"))
        self.assertFalse(direct["blocked"], direct.get("issues"))
        self.assertFalse(later["blocked"], later.get("issues"))
        self.assertEqual(direct["plan"]["sections"], later["plan"]["sections"])
        self.assertNotEqual(direct["flow"]["diagnosis"]["origin"], later["flow"]["diagnosis"]["origin"])
        self.assertEqual(direct["flow"]["completeness"], "partial_coverage")

    def test_fast_explicit_diagnosis_status_survives_without_catalog_selection(self):
        for status,expected in (("established","missing_data"),("hypothesis","reference")):
            r=request();r["intent"]={"query":"perfusión de isoprenalina, BAV completo, 80 años","diagnosis_status":status,"diagnosis_origin":"direct"};r["facts"]=CONFIRMED
            result=generate(r)
            self.assertFalse(result["blocked"],result.get("issues"))
            self.assertEqual(result["flow"]["diagnosis"]["status"],status)
            self.assertEqual(result["flow"]["completeness"],expected)
        r["intent"].pop("diagnosis_status")
        self.assertEqual(generate(r)["flow"]["diagnosis"]["status"],"hypothesis")

    def test_a_dose_read_from_the_text_calculates_nothing_until_it_is_confirmed(self):
        for text, dose in (("isoprenalina 10 mcg/min, BAV completo", 10), ("isoprenalina, BAV completo, mantener 10 mcg/min por vía central", 10),
                           ("isoprenalina 5 mcg/min, BAV completo", 5)):
            with self.subTest(text=text):
                r = request("adult-arrhythmias")
                r["intent"]["query"] = text
                result = generate(r)
                self.assertTrue(result["blocked"])
                self.assertIsNone(result["plan"])
                self.assertEqual([x["code"] for x in result["issues"]], ["FLOW_DOSE_CONFIRMATION_REQUIRED"])
                self.assertEqual(result["flow"]["recognized"]["requested_dose_mcg_min"], dose)
                self.assertEqual(result["flow"]["dose_to_confirm"], {"value": dose, "unit": "microgram/min", "origin": "request_text"})
                self.assertNotIn("infusion_proposal", result["flow"])
                self.assertNotIn("rate_ml_h", json.dumps(result))
                # A volume alone does not confirm the dose.
                r["facts"] = {**r.get("facts", {}), "infusion_proposal": {"final_volume_ml": 100}}
                self.assertEqual([x["code"] for x in generate(r)["issues"]], ["FLOW_DOSE_CONFIRMATION_REQUIRED"])
                r["facts"]["infusion_proposal"] = {"dose_mcg_min": dose}
                confirmed = generate(r)
                self.assertFalse(confirmed["blocked"], confirmed.get("issues"))
                self.assertEqual([o["rate_ml_h"] for o in confirmed["flow"]["infusion_proposal"]["options"]], [6 * dose, 15 * dose, 30 * dose])
                r["facts"]["infusion_proposal"] = {"dose_mcg_min": dose + 1}
                with self.assertRaisesRegex(ValueError, "conflicts"):
                    generate(r)

    def test_the_initial_dose_is_offered_and_calculates_nothing_until_it_is_confirmed(self):
        for text in CASES["dose_initial"]:
            with self.subTest(text=text):
                r = request("adult-arrhythmias")
                r["intent"]["query"] = text
                preparation = {"drug": "isoprenaline", "amount_mg": 2, "final_volume_ml": 50, "diluent": "Synthetic diluent",
                               "product_reference": "Synthetic product", "product_verified": True, "compatibility_verified": True}
                for facts in ({}, {"infusion_proposal": {"final_volume_ml": 50}}, {"infusion_proposal": {"base_amount_mg": 1, "concentration_multiplier": 2}},
                              {"infusion_preparation": preparation}):
                    r["facts"] = facts
                    result = generate(r)
                    self.assertTrue(result["blocked"])
                    self.assertIsNone(result["plan"])
                    self.assertEqual([x["code"] for x in result["issues"]], ["FLOW_DOSE_CONFIRMATION_REQUIRED"])
                    self.assertIn("5 micrograms/min is the fixed initial dose of Emergency, not read from the text", result["issues"][0]["message"])
                    self.assertIsNone(result["flow"]["recognized"]["requested_dose_mcg_min"])
                    self.assertEqual(result["flow"]["dose_to_confirm"], {"value": 5, "unit": "microgram/min", "origin": "emergency_initial"})
                    self.assertFalse({"infusion_proposal", "infusion"} & set(result["flow"]))
                    self.assertNotRegex(json.dumps(result), "rate_ml_h|mL/h|amount_mg|final_volume")
                r["facts"] = {"infusion_proposal": {"dose_mcg_min": 5}}
                confirmed = generate(r)
                self.assertFalse(confirmed["blocked"], confirmed.get("issues"))
                self.assertEqual([o["rate_ml_h"] for o in confirmed["flow"]["infusion_proposal"]["options"]], [30, 75, 150])

    def test_no_isoprenaline_request_calculates_without_a_confirmed_dose(self):
        for text in [row[0] for group in ("dose", "dose_per_kg") for row in CASES[group]] + CASES["dose_initial"] + ["isoprenalina por peso"]:
            r = request("adult-arrhythmias")
            r["intent"]["query"] = text
            try:
                result = generate(r)
            except ValueError:
                continue
            with self.subTest(text=text):
                self.assertNotIn("rate_ml_h", json.dumps(result))
                if result["flow"]["recognized"]["drug"] == "isoprenaline":
                    self.assertTrue(result["blocked"])
                    self.assertIsNone(result["plan"])

    def test_a_written_dose_that_is_not_understood_is_asked_for_and_never_replaced_by_the_initial_one(self):
        for text in ("isoprenalina 10 mcg por min, BAV completo", "isoprenalina diez mcg/min, BAV completo", "isoprenalina, BAV completo, dos coma cinco mcg/min",
                     "isoprenalina 5 mcg/min, elevar a 8, BAV completo", "BAV completo, isoprenalina 10 mcg/min en la luz distal de blorfaxina",
                     "isoprenalina, BAV completo, mantener 10 mcg/min por vía central, nitroglicerina"):
            for facts in ({}, {"infusion_proposal": {"final_volume_ml": 50}}, {"infusion_proposal": {"dose_mcg_min": 5}}):
                with self.subTest(text=text, facts=facts):
                    r = request("adult-arrhythmias")
                    r["intent"]["query"] = text
                    r["facts"] = {**r.get("facts", {}), **facts}
                    result = generate(r)
                    self.assertTrue(result["blocked"])
                    self.assertIsNone(result["plan"])
                    self.assertEqual([x["code"] for x in result["issues"]], ["FLOW_DOSE_REWRITE_REQUIRED"])
                    self.assertIsNone(result["flow"]["recognized"]["requested_dose_mcg_min"])
                    self.assertNotIn("rate_ml_h", json.dumps(result))
                    self.assertNotRegex(result["issues"][0]["message"], r"\d")

    def test_a_typed_age_settles_years_that_are_not_clearly_the_age(self):
        r = request("adult-arrhythmias")
        r["intent"]["query"] = "perfusión de isoprenalina, BAV completo, 30 años de diabetes"
        r["facts"] = CONFIRMED
        r["note"]["encounter"]["age"] = {"years": 80, "months": None}
        self.assertFalse(generate(r)["blocked"])
        r["note"]["encounter"]["age"] = {"years": None, "months": None}
        self.assertEqual([x["code"] for x in generate(r)["issues"]], ["FLOW_ENTITIES_AMBIGUOUS"])
        r["intent"]["query"] = "perfusión de isoprenalina, BAV completo. Varón de 60 años, 30 años de diabetes"
        r["note"]["encounter"]["age"] = {"years": 80, "months": None}
        self.assertEqual([x["code"] for x in generate(r)["issues"]], ["FLOW_ENTITIES_AMBIGUOUS"])

    def test_an_age_read_from_the_text_is_never_written_into_the_note(self):
        r = request("adult-arrhythmias")
        r["intent"]["query"] = "perfusión de isoprenalina, BAV completo, 80 años"
        r["facts"] = CONFIRMED
        r["note"]["encounter"]["age"] = {"years": None, "months": None}
        result = generate(r)
        self.assertTrue(result["blocked"])
        self.assertIsNone(result["plan"])
        self.assertIn("THERAPY_AGE_REQUIRED", [x["code"] for x in result["issues"]])
        self.assertEqual(result["flow"]["recognized"]["age_years"], 80)
        r["note"]["encounter"]["age"] = {"years": 80, "months": None}
        self.assertFalse(generate(r)["blocked"])

    def test_isoprenaline_asks_only_decisive_final_volume_without_claiming_stock(self):
        r = request("adult-arrhythmias");r["intent"]["query"] = "perfusión de isoprenalina, BAV completo, 80 años"
        r["facts"] = CONFIRMED
        result = generate(r)
        self.assertFalse(result["blocked"], result.get("issues"))
        self.assertIn("5 micrograms/min", result["plan"]["sections"]["medications"])
        self.assertNotIn("Amiodarone", result["plan"]["sections"]["medications"])
        self.assertIsNone(result["plan"]["context"]["weight_kg"])
        self.assertEqual([x["code"] for x in result["flow"]["missing"]],["ISOPRENALINE_FINAL_VOLUME_REQUIRED"])
        proposal=result["flow"]["infusion_proposal"]
        self.assertEqual(proposal["amount_mg"],1)
        self.assertEqual([o["rate_ml_h"] for o in proposal["options"]],[30,75,150])
        self.assertFalse(proposal["weight_required"]);self.assertFalse(proposal["stock_assumed"])
        self.assertEqual(proposal["owner_decision"]["id"],"OWNER-ISOPRENALINE-FIXED-20261129")

    def test_broad_arrhythmia_module_does_not_apply_bradycardia_regimen_to_tachycardia(self):
        r=request("adult-arrhythmias");r["intent"]["diagnosis"]["label"]="Ventricular tachycardia"
        result=generate(r)
        self.assertFalse(result["blocked"],result.get("issues"))
        self.assertNotIn("atropine",result["plan"]["sections"]["medications"])
        self.assertNotIn("Pacing",result["plan"]["sections"]["initial_actions"])
        self.assertEqual(result["flow"]["completeness"],"partial_coverage")

    def test_isoprenaline_explicit_case_preparation_uses_fixed_engine_without_weight(self):
        for volume,expected in ((500,75),(50,7.5)):
            r=request("adult-arrhythmias");r["intent"]["query"]="perfusión de isoprenalina, BAV completo, 80 años"
            # Explicit dimensional fixture, NOT a newly admitted clinical product.
            r["facts"]={**CONFIRMED,"infusion_preparation":{"drug":"isoprenaline","amount_mg":2,"final_volume_ml":volume,
                "diluent":"Synthetic explicitly reviewed diluent fixture","product_reference":"Synthetic product review fixture",
                "product_verified":True,"compatibility_verified":True}}
            result=generate(r)
            self.assertFalse(result["blocked"],result.get("issues"))
            self.assertEqual(result["flow"]["infusion"]["rate_ml_h"],expected)
            self.assertFalse(result["flow"]["infusion"]["weight_required"])
            self.assertEqual(result["flow"]["recognized"]["age_years"],80)
            self.assertIsNone(result["plan"]["context"]["weight_kg"])
            self.assertEqual(result["flow"]["completeness"],"complete_for_scope")
            r["facts"]["infusion_preparation"]["product_verified"]=False
            self.assertNotIn("infusion",generate(r)["flow"])
        for invalid in (True,0,-1,"2",float("inf"),float("nan")):
            r["facts"]["infusion_preparation"]["amount_mg"]=invalid
            with self.assertRaises(ValueError):generate(r)

    def test_owner_fixed_proposal_one_mg_volume_choices_and_edited_target(self):
        for origin in ("direct","episode"):
            for volume,expected in ((100,30),(250,75),(500,150)):
                r=request("adult-arrhythmias",origin=origin);r["intent"]["query"]="perfusión de isoprenalina, BAV completo, 80 años"
                r["facts"]={"infusion_proposal":{"final_volume_ml":volume,"dose_mcg_min":5}}
                result=generate(r)
                self.assertFalse(result["blocked"],result.get("issues"))
                self.assertEqual(result["flow"]["completeness"],"complete_for_scope")
                proposal=result["flow"]["infusion_proposal"]
                self.assertEqual(proposal["dose_mcg_min"],5);self.assertEqual(proposal["amount_mg"],1)
                self.assertEqual(next(o["rate_ml_h"] for o in proposal["options"] if o["final_volume_ml"]==volume),expected)
                self.assertNotIn("atropine",result["plan"]["sections"]["medications"])
                self.assertFalse(proposal["stock_assumed"])
                note=result["context_note"];note["therapeutic_plan"]=result["plan"]
                reviewed=validate({"note":note,"confirmations":{"individualized":True,"medication_safety_reviewed":True}})
                self.assertFalse(reviewed["blocked"],reviewed.get("issues"))
                note["therapeutic_plan"]["sections"]["medications"]+=" Physician free-text dose edit to10."
                denied=validate({"note":note,"confirmations":{"individualized":True,"medication_safety_reviewed":True}})
                self.assertIn("THERAPY_INFUSION_RECALCULATION_REQUIRED",[i["code"] for i in denied["issues"]])
        r["facts"]["infusion_proposal"].update(final_volume_ml=250,dose_mcg_min=10)
        result=generate(r)
        self.assertEqual(next(o["rate_ml_h"] for o in result["flow"]["infusion_proposal"]["options"] if o["final_volume_ml"]==250),150)
        self.assertIn("physician-selected fixed target",result["plan"]["sections"]["medications"])
        self.assertEqual(result["flow"]["infusion_proposal"]["initial_dose_mcg_min"],5)
        r["intent"]["query"]="Aleudrina, BAV completo, 80 años"
        self.assertEqual(generate(r)["flow"]["recognized"]["drug"],"isoprenaline")
        r["intent"]["query"]="isoprenalina 0.01 mcg/kg/min, BAV completo, 80 años"
        self.assertEqual(generate(r)["issues"][0]["code"],"ISOPRENALINE_FIXED_ONLY")

    def test_an_age_in_the_request_that_differs_from_the_episode_is_refused(self):
        r = request("adult-arrhythmias")
        r["intent"]["query"] = "perfusión de isoprenalina, BAV completo, 80 años"
        r["facts"] = CONFIRMED
        self.assertFalse(generate(r)["blocked"])
        for age in ({"years": 40, "months": None}, {"years": None, "months": 6}):
            with self.subTest(age=age):
                other = deepcopy(r)
                other["note"]["encounter"]["age"] = age
                with self.assertRaisesRegex(ValueError, "query age conflicts with episode age"):
                    generate(other)

    def test_infusion_edited_with_structured_numbers_is_validated_and_exported(self):
        def entry(whole, fraction, unit):
            return {"schema": "clinical-decimal/v1", "whole": whole, "fraction": fraction, "unit": unit, "origin": {"kind": "decimal_control"}}
        edits = ({"dose_mcg_min": entry("2", "5", "mcg/min")}, {"final_volume_ml": entry("100", "", "mL")},
                 {"dose_mcg_min": entry("2", "5", "mcg/min"), "amount_mg": entry("2", "", "mg"), "final_volume_ml": entry("250", "", "mL")})
        for edit in edits:
            with self.subTest(edit=sorted(edit)):
                r = request("adult-arrhythmias"); r["intent"]["query"] = "perfusión de isoprenalina, BAV completo, 80 años"
                r["note"]["history"]["chief_complaint"] = "Synthetic"
                r["facts"] = {"infusion_proposal": {"final_volume_ml": 100, "dose_mcg_min": 5, **edit}}
                result = generate(r)
                self.assertFalse(result["blocked"], result.get("issues"))
                self.assertIn("Numeric representations", result["plan"]["sections"]["medications"])
                note = result["context_note"]; note["therapeutic_plan"] = result["plan"]
                confirmations = {"individualized": True, "medication_safety_reviewed": True}
                reviewed = validate({"note": note, "confirmations": confirmations})
                self.assertFalse(reviewed["blocked"], reviewed.get("issues"))
                note["therapeutic_review"] = reviewed["review"]; note["clinician_validation"]["reviewed"] = True
                self.assertTrue(export_note_bytes(note, "docx"))
                # Any later change of that text, its numeric line included, still requires a new calculation.
                written = note["therapeutic_plan"]["sections"]["medications"]
                for changed in (written.replace("Numeric representations", "Numeric representation"), written + " 10"):
                    edited = deepcopy(note); edited["therapeutic_plan"]["sections"]["medications"] = changed
                    denied = validate({"note": edited, "confirmations": confirmations})
                    self.assertIn("THERAPY_INFUSION_RECALCULATION_REQUIRED", [i["code"] for i in denied["issues"]])

    def test_concentration_multiplier_uses_explicit_base_without_multiplying_clinical_dose(self):
        r=request("adult-arrhythmias");r["intent"]["query"]="isoprenalina, BAV completo, 80 años"
        r["facts"]={"infusion_proposal":{"dose_mcg_min":5,"base_amount_mg":1,"concentration_multiplier":1,"final_volume_ml":250}}
        for factor,amount,rate in ((1,1,75),(2,2,37.5),(4,4,18.75),(1,1,75)):
            r["facts"]["infusion_proposal"]["concentration_multiplier"]=factor
            result=generate(r);self.assertFalse(result["blocked"],result.get("issues"))
            proposal=result["flow"]["infusion_proposal"]
            self.assertEqual(proposal["dose_mcg_min"],5);self.assertEqual(proposal["amount_mg"],amount)
            self.assertEqual(proposal["base_amount_mg"],1)
            option=next(o for o in proposal["options"] if o["final_volume_ml"]==250)
            self.assertEqual(option["rate_ml_h"],rate);self.assertEqual(option["base_rate_ml_h"],75)
        r["facts"]["infusion_proposal"]["concentration_multiplier"]=3
        with self.assertRaises(ValueError):generate(r)
        r["facts"]["infusion_proposal"].update(concentration_multiplier=2,amount_mg=1)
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
        self.assertEqual(result["flow"]["source_updates"][-1]["state"], "monitor_not_available")
        self.assertEqual(result["flow"]["source_updates"][0]["state"], "incorporated")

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

    def test_changed_calculation_dependency_requires_review_without_modifying_source(self):
        result=generate(request());note=result["context_note"];note["therapeutic_plan"]=result["plan"]
        original=Path.read_bytes
        def changed(path):
            data=original(path)
            return data+b"\n# synthetic changed dependency fixture\n" if path.name=="infusion_calculator.py" else data
        with patch.object(Path,"read_bytes",changed):
            response=validate({"note":note})
        self.assertIn("THERAPY_SOURCE_CHANGED",[i["code"] for i in response["issues"]])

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

    def test_component_completeness_is_not_hardcoded_or_five_nonempty_boxes(self):
        # Abstract metadata fixture only: no fabricated accepted clinical plan.
        coverage={key:{"state":"source_bound","reason":"Synthetic component metadata fixture"} for key in FIELDS}
        self.assertEqual(coverage_status(coverage,[],{})[0],"complete_for_scope")
        self.assertEqual(coverage_status(coverage,["required_fact"],{})[0],"missing_data")
        fact={"required_fact":{"state":"confirmed","value":1,"unit":"synthetic","source":"synthetic source"}}
        self.assertEqual(coverage_status(coverage,["required_fact"],fact)[0],"complete_for_scope")
        coverage["preparation_administration"]["state"]="pending"
        self.assertEqual(coverage_status(coverage,[],{})[0],"partial_coverage")

    def test_alerts_survive_monitoring_edit_in_canonical_preview_word_pdf_and_json(self):
        import io,json,zipfile
        from pypdf import PdfReader
        r=request();result=generate(r);note=result["context_note"];note["therapeutic_plan"]=result["plan"]
        note["therapeutic_plan"]["sections"]["monitoring"]="SYNTHETIC_REVIEWED_MONITORING_EDIT"
        _,draft=dispatch("/api/clinical-note/therapy/preview",{"note":note})
        self.assertFalse(draft["reviewed"]);self.assertIn("DRAFT",draft["text"])
        reviewed=validate({"note":note,"confirmations":{"individualized":True,"medication_safety_reviewed":True}})
        self.assertFalse(reviewed["blocked"],reviewed.get("issues"))
        note["therapeutic_review"]=reviewed["review"];note["clinician_validation"]["reviewed"]=True
        _,preview=dispatch("/api/clinical-note/therapy/preview",{"note":note})
        self.assertTrue(preview["reviewed"])
        self.assertEqual(preview["sections"],[{"title":title,"lines":lines} for title,lines in note_to_sections(note)])
        pdf_text="\n".join(p.extract_text() for p in PdfReader(io.BytesIO(export_note_bytes(note,"pdf"))).pages)
        with zipfile.ZipFile(io.BytesIO(export_note_bytes(note,"docx"))) as z:docx=z.read("word/document.xml").decode()
        as_json=json.loads(export_note_bytes(note,"json"))
        for alert in note["therapeutic_plan"]["flow"]["alerts"]:
            for text in (preview["text"],pdf_text,docx):self.assertIn(alert["code"],text)
        self.assertEqual(as_json["therapeutic_plan"]["flow"]["alerts"],note["therapeutic_plan"]["flow"]["alerts"])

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
