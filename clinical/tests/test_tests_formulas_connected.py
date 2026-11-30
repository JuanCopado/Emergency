"""Every connected TESTS formula runs through the same review, provenance and stale-response gates."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from clinical_calculator import calculate as canonical
from clinical_note_support import new_note,add_report
from therapeutic_test_calculations import SPECS,prepare,calculate,trusted_calculation

TEXT="Na 140 mmol/L\nCl 100 mmol/L\nHCO3 20 mmol/L\nAlbumin 2 g/dL\nGlucose 500 mg/dL\nCa 8 mg/dL\nBUN 28 mg/dL\nCr 1.2 mg/dL\nQT 400 ms\nHR 60 bpm"


def payload(calculator,text=TEXT):
    note=new_note(age_years=45,language="en")
    note["privacy"].update(direct_identifiers_removed=True,free_text_screened=True,source_metadata_checked=True,burned_in_identifiers_checked=True)
    add_report(note,"laboratory_report","official_report",official_report=text,source_reference="sha256:"+"b"*64,time_label="SYNTHETIC-T0",privacy_checked=True)
    return {"note":note,"report":{"bucket":"laboratory","index":0},"calculator":calculator}


def run(calculator,values=None,text=TEXT):
    request=payload(calculator,text);prepared=prepare(request)
    return request,prepared,calculate({"note":request["note"],"candidate":prepared["candidate"],"review":{"confirmed":True,**({"values":values} if values is not None else {})}})


def full(calculator,**given):
    """Reviewed values for every field of the calculator: report values as read, reviewer-only ones from `given`."""
    request=payload(calculator);fields=prepare(request)["candidate"]["fields"];out={}
    for key,row in fields.items():
        out[key]=given[key] if key in given else {"value":row["matches"][0]["value"],"unit":row["matches"][0]["unit"]}
    return out


class ConnectedFormulaTests(unittest.TestCase):
    def test_every_connected_formula_exists_in_the_registry_and_in_the_canonical_engine(self):
        import json
        registry={row["id"] for row in json.loads((Path(__file__).resolve().parents[1]/"calculators/registry.json").read_text())["formulas"]}
        self.assertLessEqual(set(SPECS),registry)

    def test_formulas_read_from_the_report_match_the_canonical_engine(self):
        cases={
            "anion-gap":(canonical("anion-gap",{"Na":140,"Cl":100,"HCO3":20}),{}),
            "albumin-corrected-anion-gap":(canonical("albumin-corrected-anion-gap",{"AG":20,"albumin_g_dL":2}),{}),
            "delta-ratio":(canonical("delta-ratio",{"AGcorr":25,"HCO3":20}),{}),
            "corrected-sodium-glucose":(canonical("corrected-sodium-glucose",{"Na":140,"glucose_mg_dL":500}),{}),
            "corrected-calcium":(canonical("corrected-calcium",{"Ca_mg_dL":8,"albumin_g_dL":2}),{}),
            "effective-osmolality":(canonical("effective-osmolality",{"Na":140,"glucose_mg_dL":500}),{}),
            "calculated-osmolality":(canonical("calculated-osmolality",{"Na":140,"glucose_mg_dL":500,"BUN_mg_dL":28}),{}),
            "qtc-bazett":(canonical("qtc-bazett",{"QT_s":0.4,"RR_s":1.0}),{}),
            "qtc-fridericia":(canonical("qtc-fridericia",{"QT_s":0.4,"RR_s":1.0}),{}),
        }
        for name,(expected,given) in cases.items():
            with self.subTest(calculator=name):
                request,prepared,result=run(name)
                self.assertFalse(prepared["blocked"]);self.assertFalse(result["blocked"],result["issues"])
                self.assertEqual((result["result"]["value"],result["result"]["unit"]),expected)
                self.assertEqual(result["result"]["edited_fields"],[])
                derived=result["note"]["complementary_tests"]["other"][-1]
                self.assertEqual(derived["kind"],"calculated_result");self.assertIsNone(derived["official_report"])
                self.assertTrue(trusted_calculation(derived))
                tampered=deepcopy(derived);tampered["findings"]+=" X"
                self.assertFalse(trusted_calculation(tampered))
                self.assertFalse(result["note"]["clinician_validation"]["reviewed"])

    def test_reviewer_only_fields_block_until_the_physician_enters_them(self):
        for name in ("winter-pco2","cockcroft-gault","ckd-epi-2021"):
            with self.subTest(calculator=name):
                request,prepared,result=run(name)
                self.assertTrue(result["blocked"]);self.assertEqual(result["issues"][0]["code"],"TEST_AMBIGUOUS_VALUES")
        values=full("cockcroft-gault",age={"value":60,"unit":"years"},weight_kg={"value":70,"unit":"kg"},sex={"value":"male","unit":None})
        request,prepared,result=run("cockcroft-gault",values)
        self.assertEqual(result["result"]["value"],canonical("cockcroft-gault",{"age":60,"weight_kg":70,"Scr_mg_dL":1.2,"sex":"male"})[0])
        self.assertEqual(sorted(result["result"]["edited_fields"]),["age","sex","weight_kg"])
        values=full("ckd-epi-2021",age={"value":60,"unit":"years"},sex={"value":"female","unit":None})
        request,prepared,result=run("ckd-epi-2021",values)
        self.assertEqual(result["result"]["unit"],"mL/min/1.73m2")
        self.assertIn("steady state",result["note"]["complementary_tests"]["other"][-1]["limitations"][-1])
        values=full("winter-pco2",sample_type={"value":"venous","unit":None})
        request,prepared,result=run("winter-pco2",values)
        self.assertEqual(result["result"]["value"],38.0);self.assertEqual(result["result"]["inputs"]["sample_type"],"venous")

    def test_additional_formulas_with_reviewer_entered_inputs(self):
        text=TEXT+"\nPaO2 90 mmHg"
        cases=[("free-water-deficit",{"tbw":{"value":42,"unit":"L"}},canonical("free-water-deficit",{"TBW_L":42,"Na":140})),
               ("bedside-schwartz",{"height_cm":{"value":120,"unit":"cm"},"age":{"value":8,"unit":"years"}},canonical("bedside-schwartz",{"height_cm":120,"Scr_mg_dL":1.2})),
               ("pao2-fio2",{"FiO2":{"value":0.4,"unit":"fraction"},"sample_type":{"value":"arterial","unit":None}},canonical("pao2-fio2",{"PaO2_mmHg":90,"FiO2_fraction":0.4})),
               ("maddrey-formula",{"PT_patient":{"value":24,"unit":"s"},"PT_control":{"value":12,"unit":"s"}},canonical("maddrey-formula",{"PT_patient":24,"PT_control":12,"bilirubin_mg_dL":5}))]
        text=text+"\nBilirrubina 5 mg/dL"
        for name,extra,expected in cases:
            with self.subTest(calculator=name):
                request=payload(name,text);prepared=prepare(request)
                fields=prepared["candidate"]["fields"]
                values={k:(extra[k] if k in extra else {"value":row["matches"][0]["value"],"unit":row["matches"][0]["unit"]}) for k,row in fields.items()}
                result=calculate({"note":request["note"],"candidate":prepared["candidate"],"review":{"confirmed":True,"values":values}})
                self.assertFalse(result["blocked"],result["issues"])
                self.assertEqual((result["result"]["value"],result["result"]["unit"]),expected)
                self.assertTrue(trusted_calculation(result["note"]["complementary_tests"]["other"][-1]))

    def test_age_range_fio2_fraction_and_sample_type_guards(self):
        text=TEXT+"\nPaO2 90 mmHg"
        def attempt(name,extra):
            request=payload(name,text);prepared=prepare(request);fields=prepared["candidate"]["fields"]
            values={k:(extra[k] if k in extra else {"value":row["matches"][0]["value"],"unit":row["matches"][0]["unit"]}) for k,row in fields.items()}
            return calculate({"note":request["note"],"candidate":prepared["candidate"],"review":{"confirmed":True,"values":values}})
        with self.assertRaises(ValueError):
            attempt("bedside-schwartz",{"height_cm":{"value":120,"unit":"cm"},"age":{"value":30,"unit":"years"}})
        with self.assertRaises(ValueError):
            attempt("pao2-fio2",{"FiO2":{"value":40,"unit":"fraction"},"sample_type":{"value":"arterial","unit":None}})
        with self.assertRaises(ValueError):
            attempt("pao2-fio2",{"FiO2":{"value":0.4,"unit":"fraction"},"sample_type":{"value":"venous","unit":None}})

    def test_urinary_alveolar_and_legacy_meld_formulas_keep_their_canonical_restrictions(self):
        n=lambda v,u:{"value":v,"unit":u}
        vals=full("fena",UNa=n(20,"mmol/L"),PNa=n(140,"mmol/L"),UCr=n(100,"mg/dL"),PCr=n(1.0,"mg/dL"))
        request=payload("fena");prepared=prepare(request)
        self.assertTrue(all(row["state"]=="missing" for row in prepared["candidate"]["fields"].values()),"urine and plasma values are reviewer-only")
        out=calculate({"note":request["note"],"candidate":prepared["candidate"],"review":{"confirmed":True,"values":vals}})
        self.assertAlmostEqual(out["result"]["value"],canonical("fena",{"UNa":20,"PNa":140,"UCr":100,"PCr":1.0})[0])
        zero=dict(vals,UCr=n(0,"mg/dL"))
        with self.assertRaises(ValueError):calculate({"note":request["note"],"candidate":prepared["candidate"],"review":{"confirmed":True,"values":zero}})
        with self.assertRaises(ValueError):calculate({"note":request["note"],"candidate":prepared["candidate"],"review":{"confirmed":True,"values":dict(vals,UNa=n(20,"mEq/L"))}})
        request=payload("feurea");prepared=prepare(request)
        values={"UUrea":n(300,"mg/dL"),"PUrea":n(30,"mg/dL"),"UCr":n(100,"mg/dL"),"PCr":n(1.0,"mg/dL")}
        out=calculate({"note":request["note"],"candidate":prepared["candidate"],"review":{"confirmed":True,"values":values}})
        self.assertAlmostEqual(out["result"]["value"],canonical("feurea",{"UUrea":300,"PUrea":30,"UCr":100,"PCr":1.0})[0])
        request=payload("aa-gradient");prepared=prepare(request)
        base={"PaO2":n(80,"mmHg"),"PaCO2":n(40,"mmHg"),"FiO2":n(0.21,"fraction"),"Patm":n(760,"mmHg"),"PH2O":n(47,"mmHg"),"RQ":n(0.8,"ratio"),"sample_type":n("arterial",None)}
        out=calculate({"note":request["note"],"candidate":prepared["candidate"],"review":{"confirmed":True,"values":base}})
        self.assertAlmostEqual(out["result"]["value"],canonical("aa-gradient",{"PaO2_mmHg":80,"PaCO2_mmHg":40,"FiO2_fraction":0.21,"Patm_mmHg":760,"PH2O_mmHg":47,"RQ":0.8})[0])
        self.assertIn("Alveolar PAO2",out["note"]["complementary_tests"]["other"][-1]["findings"] if out["note"]["complementary_tests"]["other"] else str(out["note"]))
        with self.assertRaises(ValueError):calculate({"note":request["note"],"candidate":prepared["candidate"],"review":{"confirmed":True,"values":dict(base,FiO2=n(21,"fraction"))}})
        request=payload("meld-na-formula");prepared=prepare(request)
        meld={"bilirubin":n(2,"mg/dL"),"INR":n(1.5,"ratio"),"Scr":n(1.2,"mg/dL"),"Na":n(130,"mmol/L"),"dialysis_last_7_days":n("no",None),"legacy_acknowledged":n("acknowledged",None)}
        out=calculate({"note":request["note"],"candidate":prepared["candidate"],"review":{"confirmed":True,"values":meld}})
        self.assertEqual(out["result"]["value"],21)
        self.assertIn("legacy",out["result"]["unit"])
        with self.assertRaises(ValueError):calculate({"note":request["note"],"candidate":prepared["candidate"],"review":{"confirmed":True,"values":dict(meld,legacy_acknowledged=n("no",None))}})

    def test_unit_capture_keeps_spaced_known_units_and_stops_before_punctuation(self):
        text="Na 140 mmol / L, Cl 100 mmol/L; HCO3 20 mmol/L\nQT 400 ms, HR 60 bpm\nGlucose 100 mg / dL"
        for calculator,key,unit in (("anion-gap","Na","mmol/L"),("qtc-bazett","QT","ms"),("qtc-bazett","HR","bpm"),("corrected-sodium-glucose","glucose","mg/dL")):
            fields=prepare(payload(calculator,text))["candidate"]["fields"]
            self.assertEqual(fields[key]["state"],"single",(calculator,key))
            self.assertEqual(fields[key]["matches"][0]["unit"],unit)
        odd=prepare(payload("anion-gap","Na 140 furlongs"))["candidate"]["fields"]["Na"]
        self.assertEqual(odd["state"],"unsupported_unit")

    def test_units_are_never_converted_or_guessed(self):
        text=TEXT.replace("Glucose 500 mg/dL","Glucose 27.7 mmol/L")
        prepared=prepare(payload("corrected-sodium-glucose",text))
        self.assertEqual(prepared["candidate"]["fields"]["glucose"]["state"],"unsupported_unit")
        self.assertTrue(run("corrected-sodium-glucose",text=text)[2]["blocked"])
        with self.assertRaises(ValueError):
            run("corrected-sodium-glucose",{"Na":{"value":140,"unit":"mmol/L"},"glucose":{"value":27.7,"unit":"mmol/L"}},text)
        urea=TEXT.replace("BUN 28 mg/dL","Urea 30 mg/dL")
        self.assertEqual(prepare(payload("calculated-osmolality",urea))["candidate"]["fields"]["BUN"]["state"],"missing")
        grams=TEXT.replace("Albumin 2 g/dL","Albumin 20 g/L")
        self.assertEqual(prepare(payload("corrected-calcium",grams))["candidate"]["fields"]["albumin"]["state"],"unsupported_unit")

    def test_ionized_calcium_mention_needs_explicit_review(self):
        text=TEXT+"\nCa ionizado 1.1 mmol/L"
        fields=prepare(payload("corrected-calcium",text))["candidate"]["fields"]
        self.assertEqual(fields["Ca"]["state"],"ambiguous")
        self.assertTrue(run("corrected-calcium",text=text)[2]["blocked"])

    def test_literal_zero_is_a_value_for_albumin_in_the_anion_gap_but_not_where_it_is_forbidden(self):
        zero=TEXT.replace("Albumin 2 g/dL","Albumin 0 g/dL")
        request,prepared,result=run("albumin-corrected-anion-gap",text=zero)
        self.assertEqual(prepared["candidate"]["fields"]["albumin"]["state"],"single")
        self.assertEqual(result["result"]["value"],canonical("albumin-corrected-anion-gap",{"AG":20,"albumin_g_dL":0})[0])
        with self.assertRaises(ValueError):
            run("corrected-calcium",text=zero)
        with self.assertRaises(ValueError):
            run("qtc-bazett",text=TEXT.replace("HR 60 bpm","HR 0 bpm"))

    def test_booleans_nan_and_wrong_shapes_are_rejected_without_a_result(self):
        for bad in (True,float("nan"),float("inf"),"140"):
            with self.subTest(bad=bad):
                values={"Na":{"value":bad,"unit":"mmol/L"},"Cl":{"value":100,"unit":"mmol/L"},"HCO3":{"value":20,"unit":"mmol/L"}}
                with self.assertRaises(ValueError):
                    run("anion-gap",values)
        with self.assertRaises(ValueError):
            run("anion-gap",{"Na":{"value":140,"unit":"mmol/L"}})
        with self.assertRaises(ValueError):
            run("cockcroft-gault",{**full("cockcroft-gault",age={"value":60,"unit":"years"},weight_kg={"value":70,"unit":"kg"},sex={"value":"M","unit":None})})

    def test_unknown_calculator_and_late_changes_are_refused(self):
        with self.assertRaises(ValueError):
            prepare(payload("map"))
        request=payload("corrected-calcium");prepared=prepare(request)
        changed=deepcopy(request["note"]);changed["complementary_tests"]["laboratory"][0]["official_report"]+=" more"
        late=calculate({"note":changed,"candidate":prepared["candidate"],"review":{"confirmed":True}})
        self.assertTrue(late["blocked"])
        tampered=deepcopy(prepared["candidate"]);tampered["calculator"]="corrected-sodium-glucose"
        self.assertTrue(calculate({"note":request["note"],"candidate":tampered,"review":{"confirmed":True}})["blocked"])

    def test_qtc_declares_its_unit_conversions(self):
        request,prepared,result=run("qtc-fridericia")
        findings=result["note"]["complementary_tests"]["other"][-1]["findings"]
        self.assertIn("QT 400 ms = 0.4 s",findings);self.assertIn("RR = 60 / 60 bpm = 1 s",findings)

    def test_signed_values_survive_a_javascript_client_round_trip(self):
        def js(value):
            # JSON.parse/stringify in the browser writes 140.0 as 140.
            if isinstance(value,float) and value.is_integer():return int(value)
            if isinstance(value,dict):return {k:js(v) for k,v in value.items()}
            if isinstance(value,list):return [js(v) for v in value]
            return value
        for name in ("anion-gap","albumin-corrected-anion-gap","corrected-calcium"):
            with self.subTest(calculator=name):
                request=payload(name);candidate=js(prepare(request)["candidate"])
                result=calculate({"note":js(request["note"]),"candidate":candidate,"review":{"confirmed":True}})
                self.assertFalse(result["blocked"],result["issues"])
                derived=js(result["note"]["complementary_tests"]["other"][-1])
                self.assertTrue(trusted_calculation(derived))


if __name__=="__main__":
    unittest.main()
