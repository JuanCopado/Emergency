"""All 21 connected TESTS formulas: normal cases against independent hand oracles, boundaries, wrong units and missing data."""
from pathlib import Path
import math
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from clinical_note_support import new_note,add_report
from clinical_numeric_input import unambiguous_entry
from therapeutic_test_calculations import SPECS,prepare,calculate

N=lambda v,u:{"value":v,"unit":u}
# Independent oracles written from the published equations, not from the engine.
def ckd_epi_2021(scr,age,female):
    k=0.7 if female else 0.9;a=-0.241 if female else -0.302
    return 142*min(scr/k,1)**a*max(scr/k,1)**-1.2*0.9938**age*(1.012 if female else 1)
CASES={
 "anion-gap":({"Na":N(140,"mmol/L"),"Cl":N(100,"mmol/L"),"HCO3":N(20,"mmol/L")},20),
 "albumin-corrected-anion-gap":({"Na":N(140,"mmol/L"),"Cl":N(100,"mmol/L"),"HCO3":N(20,"mmol/L"),"albumin":N(2,"g/dL")},25),
 "delta-ratio":({"Na":N(140,"mmol/L"),"Cl":N(100,"mmol/L"),"HCO3":N(20,"mmol/L"),"albumin":N(2,"g/dL")},(25-12)/(24-20)),
 "corrected-sodium-glucose":({"Na":N(140,"mmol/L"),"glucose":N(500,"mg/dL")},140+1.6*(500-100)/100),
 "corrected-calcium":({"Ca":N(8,"mg/dL"),"albumin":N(2,"g/dL")},8+0.8*(4-2)),
 "effective-osmolality":({"Na":N(140,"mmol/L"),"glucose":N(500,"mg/dL")},2*140+500/18),
 "calculated-osmolality":({"Na":N(140,"mmol/L"),"glucose":N(500,"mg/dL"),"BUN":N(28,"mg/dL")},2*140+500/18+28/2.8),
 "winter-pco2":({"HCO3":N(20,"mmol/L"),"sample_type":N("arterial",None)},1.5*20+8),
 "cockcroft-gault":({"Scr":N(1.2,"mg/dL"),"age":N(60,"years"),"weight_kg":N(70,"kg"),"sex":N("male",None)},(140-60)*70/(72*1.2)),
 "ckd-epi-2021":({"Scr":N(1.2,"mg/dL"),"age":N(60,"years"),"sex":N("male",None)},ckd_epi_2021(1.2,60,False)),
 "qtc-bazett":({"QT":N(400,"ms"),"HR":N(75,"bpm")},0.4/math.sqrt(0.8)),
 "qtc-fridericia":({"QT":N(400,"ms"),"HR":N(75,"bpm")},0.4/0.8**(1/3)),
 "free-water-deficit":({"Na":N(154,"mmol/L"),"tbw":N(30,"L")},30*(154/140-1)),
 "bedside-schwartz":({"Scr":N(1.0,"mg/dL"),"height_cm":N(120,"cm"),"age":N(8,"years")},0.413*120/1.0),
 "pao2-fio2":({"PaO2":N(80,"mmHg"),"FiO2":N(0.4,"fraction"),"sample_type":N("arterial",None)},80/0.4),
 "maddrey-formula":({"bilirubin":N(3,"mg/dL"),"PT_patient":N(20,"s"),"PT_control":N(12,"s")},4.6*(20-12)+3),
 "fena":({"UNa":N(20,"mmol/L"),"PNa":N(140,"mmol/L"),"UCr":N(100,"mg/dL"),"PCr":N(1.0,"mg/dL")},100*(20*1.0)/(140*100)),
 "feurea":({"UUrea":N(300,"mg/dL"),"PUrea":N(30,"mg/dL"),"UCr":N(100,"mg/dL"),"PCr":N(1.0,"mg/dL")},100*(300*1.0)/(30*100)),
 "aa-gradient":({"PaO2":N(80,"mmHg"),"PaCO2":N(40,"mmHg"),"FiO2":N(0.21,"fraction"),"Patm":N(760,"mmHg"),"PH2O":N(47,"mmHg"),"RQ":N(0.8,"ratio"),"sample_type":N("arterial",None)},0.21*(760-47)-40/0.8-80),
 "cao2":({"Hb":N(14,"g/dL"),"SaO2":N(98,"%"),"PaO2":N(95,"mmHg"),"sample_type":N("arterial",None)},1.34*14*0.98+0.0031*95),
 "meld-na-formula":({"bilirubin":N(2,"mg/dL"),"INR":N(1.5,"ratio"),"Scr":N(1.2,"mg/dL"),"Na":N(130,"mmol/L"),"dialysis_last_7_days":N("no",None),"legacy_acknowledged":N("acknowledged",None)},21),
}


def request(calculator,text="No values here"):
    note=new_note(age_years=45,language="en")
    note["privacy"].update(direct_identifiers_removed=True,free_text_screened=True,source_metadata_checked=True,burned_in_identifiers_checked=True)
    add_report(note,"laboratory_report","official_report",official_report=text,source_reference="sha256:"+"c"*64,time_label="SYNTHETIC-T0",privacy_checked=True)
    return {"note":note,"report":{"bucket":"laboratory","index":0},"calculator":calculator}


def run(calculator,values,text="No values here"):
    req=request(calculator,text);prepared=prepare(req)
    return calculate({"note":req["note"],"candidate":prepared["candidate"],"review":{"confirmed":True,"values":values}})


class FormulaMatrixTests(unittest.TestCase):
    def test_every_connected_formula_has_a_case(self):
        self.assertEqual(set(CASES),set(SPECS));self.assertEqual(len(SPECS),21)

    def test_normal_cases_match_the_independent_oracle(self):
        for name,(values,expected) in CASES.items():
            with self.subTest(name):
                out=run(name,values)
                self.assertFalse(out["blocked"],out["issues"])
                self.assertAlmostEqual(out["result"]["value"],expected,places=6)
                self.assertEqual(out["note"]["complementary_tests"]["other"][-1]["kind"],"calculated_result")

    def test_a_wrong_unit_is_rejected_for_every_number_field(self):
        for name,(values,_) in CASES.items():
            for key,row in SPECS[name]["by_key"].items():
                if row["kind"]!="number":continue
                with self.subTest(name=name,field=key):
                    with self.assertRaises(ValueError):run(name,{**values,key:N(values[key]["value"],"wrong-unit")})

    def test_a_forbidden_zero_and_a_non_finite_value_are_rejected(self):
        for name,(values,_) in CASES.items():
            for key,row in SPECS[name]["by_key"].items():
                if row["kind"]!="number":continue
                if row["nonzero"]:
                    with self.subTest(name=name,field=key,case="zero"):
                        with self.assertRaises(ValueError):run(name,{**values,key:N(0,row["unit"])})
                for bad in (float("nan"),float("inf"),True,"7"):
                    with self.subTest(name=name,field=key,case=repr(bad)):
                        with self.assertRaises(ValueError):run(name,{**values,key:N(bad,row["unit"])})

    def test_a_missing_or_extra_field_never_calculates(self):
        for name,(values,_) in CASES.items():
            first=next(iter(values))
            with self.subTest(name=name,case="missing"):
                with self.assertRaises(ValueError):run(name,{k:v for k,v in values.items() if k!=first})
            with self.subTest(name=name,case="extra"):
                with self.assertRaises(ValueError):run(name,{**values,"unexpected":N(1,"mg/dL")})

    def test_without_reviewed_values_an_empty_report_is_blocked_not_calculated(self):
        for name in SPECS:
            with self.subTest(name):
                req=request(name);prepared=prepare(req)
                out=calculate({"note":req["note"],"candidate":prepared["candidate"],"review":{"confirmed":True}})
                self.assertTrue(out["blocked"]);self.assertIsNone(out["result"])

    def test_boundaries(self):
        # Free-water deficit is zero at 140 and the equation is not clamped by this path.
        v,_=CASES["free-water-deficit"];self.assertEqual(run("free-water-deficit",{**v,"Na":N(140,"mmol/L")})["result"]["value"],0)
        # Schwartz is refused outside 1-16 years; FiO2 is a fraction.
        v,_=CASES["bedside-schwartz"]
        for age in (0.5,17):
            with self.assertRaises(ValueError):run("bedside-schwartz",{**v,"age":N(age,"years")})
        v,_=CASES["pao2-fio2"]
        for fio2 in (0.2,21,1.1):
            with self.assertRaises(ValueError):run("pao2-fio2",{**v,"FiO2":N(fio2,"fraction")})
        self.assertAlmostEqual(run("pao2-fio2",{**v,"FiO2":N(1,"fraction")})["result"]["value"],80)
        # MELD-Na never calculates without the explicit legacy acknowledgement or with an unknown dialysis answer.
        v,_=CASES["meld-na-formula"]
        with self.assertRaises(ValueError):run("meld-na-formula",{**v,"legacy_acknowledged":N("yes",None)})
        with self.assertRaises(ValueError):run("meld-na-formula",{**v,"dialysis_last_7_days":N("unknown",None)})
        # Dialysis fixes the creatinine at 4.0 in the legacy equation.
        high=run("meld-na-formula",{**v,"dialysis_last_7_days":N("yes",None)})["result"]["value"]
        self.assertGreater(high,run("meld-na-formula",v)["result"]["value"])
        # Cockcroft-Gault female factor.
        v,_=CASES["cockcroft-gault"]
        self.assertAlmostEqual(run("cockcroft-gault",{**v,"sex":N("female",None)})["result"]["value"],(140-60)*70/(72*1.2)*0.85,places=6)
        # Its weight is 1 to 180 kg inclusive, decided on the digits written.
        for weight in (0.99,180.5,187,400,unambiguous_entry("180.0000000000000001","kg"),unambiguous_entry("0.99999999999999999","kg")):
            with self.assertRaisesRegex(ValueError,"between 1 and 180 kg"):run("cockcroft-gault",{**v,"weight_kg":N(weight,"kg")})
        for weight in (1,180):
            self.assertAlmostEqual(run("cockcroft-gault",{**v,"weight_kg":N(weight,"kg")})["result"]["value"],(140-60)*weight/(72*1.2),places=6)


if __name__=="__main__":unittest.main()
