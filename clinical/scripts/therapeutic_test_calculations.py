"""Reviewed plain-text report candidates -> existing canonical calculators.

Connected formulas (all from clinical/calculators/registry.json, evaluated by clinical_calculator.calculate):
anion-gap, albumin-corrected-anion-gap, delta-ratio, corrected-sodium-glucose, corrected-calcium,
effective-osmolality, calculated-osmolality, winter-pco2, cockcroft-gault, ckd-epi-2021, qtc-bazett, qtc-fridericia, free-water-deficit, bedside-schwartz, pao2-fio2, maddrey-formula, fena, feurea, aa-gradient, meld-na-formula.
Input contracts (accepted units, literal zero, reviewer-only fields) are declared in SPECS; the formulas are untouched.

No OCR, clinical inference, unit guessing, remote service or new formula.
Candidates cannot calculate until a physician explicitly reviews the values,
units and sample context. A derived result is never labelled a lab measurement.
"""
from copy import deepcopy
from datetime import datetime,timezone
import hashlib
from pathlib import Path
import re

from clinical_calculator import calculate as canonical_calculate
from clinical_note_support import validate_for_analysis,add_report
from pediatric_numbers import PATIENT_WEIGHT_RANGE_ERROR,finite_number
from clinical_numeric_input import structured_number,unambiguous_entry
from therapeutic_plan_workflow import context_digest,_digest,_sign,_valid_signature

PATTERNS={"Na":r"(?:Na|sodium|sodio)","Cl":r"(?:Cl|chloride|cloro|cloruro)","HCO3":r"(?:HCO3|bicarbonate|bicarbonato)",
    "glucose":r"(?:glucose|glucosa|glicemia|glucemia|glicose|Glu)","albumin":r"(?:albumin|albumina|Alb)",
    "Ca":r"(?:total\s+calcium|calcio\s+total|calcium|calcio|Ca)(?!\s*(?:2\+|\+\+|ioniz|i[oó]nic))",
    "BUN":r"(?:BUN|urea\s+nitrogen|nitr[oó]geno\s+ureico)","Scr":r"(?:creatinine|creatinina|Cr|Scr|SCr)",
    "PaO2":r"(?:PaO2|pO2\s+arterial)","bilirubin":r"(?:bilirubin|bilirrubina|BT)","QT":r"(?:intervalo\s+QT|QT(?![cC]))","Hb":r"(?:hemoglobin|hemoglobina|Hgb|Hb)","SaO2":r"(?:SaO2|sat(?:uraci[oó]n|ura[cç][aã]o)?\s+(?:de\s+)?ox[ií]geno\s+arterial)","HR":r"(?:HR|FC|heart\s+rate|frecuencia\s+card[ií]aca)"}
IONIZED_CALCIUM=re.compile(r"(?:ioniz|i[oó]nic|Ca\s*2\+|Ca\s*\+\+|\biCa\b)",re.I)
_UNIT_ALIASES={"%":"%","mmol/l":"mmol/L","mg/dl":"mg/dL","g/dl":"g/dL","ms":"ms","bpm":"bpm","lpm":"bpm","/min":"bpm","mmhg":"mmHg"}
SEXES=("female","male");SAMPLES=("arterial","venous")


def _f(key,unit=None,kind="number",options=None,nonzero=False,pattern=True,minimum=None,maximum=None):
    """One input of a connected calculator. pattern=False: entered only by the reviewing physician."""
    return {"key":key,"unit":unit,"kind":kind,"options":options,"nonzero":nonzero,"pattern":pattern,"minimum":minimum,"maximum":maximum}


def check_limits(row,value):
    """Limits a field declares, decided on the digits written. Outside them there is no result, never a clipped value."""
    if row["minimum"] is None:return
    if isinstance(value,dict):
        try:structured_number(value,unit=row["unit"],minimum=row["minimum"],maximum=row["maximum"]);return
        except ValueError:pass
    elif row["minimum"]<=value<=row["maximum"]:return
    raise ValueError(PATIENT_WEIGHT_RANGE_ERROR)


def _ag(x):return canonical_calculate("anion-gap",{"Na":x["Na"],"Cl":x["Cl"],"HCO3":x["HCO3"]})[0]
def _agc(x):return canonical_calculate("albumin-corrected-anion-gap",{"AG":_ag(x),"albumin_g_dL":x["albumin"]})[0]
_ELECTROLYTES=lambda:[_f("Na","mmol/L"),_f("Cl","mmol/L"),_f("HCO3","mmol/L")]
_NOTE_RENAL="Not valid when kidney function is not in a steady state (acute or rapidly changing); age, weight and sex are entered by the reviewer, never inferred."
SPECS={
 "anion-gap":{"fields":_ELECTROLYTES(),"compute":lambda x:canonical_calculate("anion-gap",{"Na":x["Na"],"Cl":x["Cl"],"HCO3":x["HCO3"]}),"notes":[]},
 "albumin-corrected-anion-gap":{"fields":_ELECTROLYTES()+[_f("albumin","g/dL")],"compute":lambda x:canonical_calculate("albumin-corrected-anion-gap",{"AG":_ag(x),"albumin_g_dL":x["albumin"]}),
    "intermediate":lambda x:f"Intermediate anion-gap = {_ag(x):g} mmol/L (Na - (Cl + HCO3))","notes":["Albumin must be the serum value in g/dL; a literal 0 is kept as a value, never as missing."]},
 "delta-ratio":{"fields":_ELECTROLYTES()+[_f("albumin","g/dL")],"compute":lambda x:canonical_calculate("delta-ratio",{"AGcorr":_agc(x),"HCO3":x["HCO3"]}),
    "intermediate":lambda x:f"Intermediate anion-gap = {_ag(x):g} mmol/L; albumin-corrected anion-gap = {_agc(x):g} mmol/L","notes":["Uses the albumin-corrected anion gap; interpretation of the ratio is not evaluated."]},
 "corrected-sodium-glucose":{"fields":[_f("Na","mmol/L",nonzero=True),_f("glucose","mg/dL",nonzero=True)],"compute":lambda x:canonical_calculate("corrected-sodium-glucose",{"Na":x["Na"],"glucose_mg_dL":x["glucose"]}),
    "notes":["Glucose accepted only in mg/dL as written; mmol/L is rejected, never converted or guessed from its magnitude."]},
 "corrected-calcium":{"fields":[_f("Ca","mg/dL",nonzero=True),_f("albumin","g/dL",nonzero=True)],"compute":lambda x:canonical_calculate("corrected-calcium",{"Ca_mg_dL":x["Ca"],"albumin_g_dL":x["albumin"]}),
    "ionized_guard":True,"notes":["Total calcium only; a report mentioning ionized calcium needs explicit review. Measured ionized calcium is preferred when available."]},
 "effective-osmolality":{"fields":[_f("Na","mmol/L",nonzero=True),_f("glucose","mg/dL",nonzero=True)],"compute":lambda x:canonical_calculate("effective-osmolality",{"Na":x["Na"],"glucose_mg_dL":x["glucose"]}),"notes":[]},
 "calculated-osmolality":{"fields":[_f("Na","mmol/L",nonzero=True),_f("glucose","mg/dL",nonzero=True),_f("BUN","mg/dL",nonzero=True)],"compute":lambda x:canonical_calculate("calculated-osmolality",{"Na":x["Na"],"glucose_mg_dL":x["glucose"],"BUN_mg_dL":x["BUN"]}),
    "notes":["BUN nitrogen in mg/dL only; urea values are not accepted as BUN."]},
 "winter-pco2":{"fields":[_f("HCO3","mmol/L"),_f("sample_type",kind="choice",options=SAMPLES,pattern=False)],"compute":lambda x:canonical_calculate("winter-pco2",{"HCO3":x["HCO3"]}),
    "notes":["Expected PaCO2 for metabolic acidosis; the sample type is recorded as entered and a venous sample is never converted into an arterial one. FiO2 is not required."]},
 "cockcroft-gault":{"fields":[_f("Scr","mg/dL",nonzero=True),_f("age","years",nonzero=True,pattern=False),_f("weight_kg","kg",nonzero=True,pattern=False,minimum=1,maximum=180),_f("sex",kind="choice",options=SEXES,pattern=False)],
    "compute":lambda x:canonical_calculate("cockcroft-gault",{"age":x["age"],"weight_kg":x["weight_kg"],"Scr_mg_dL":x["Scr"],"sex":x["sex"]}),"notes":[_NOTE_RENAL]},
 "ckd-epi-2021":{"fields":[_f("Scr","mg/dL",nonzero=True),_f("age","years",nonzero=True,pattern=False),_f("sex",kind="choice",options=SEXES,pattern=False)],
    "compute":lambda x:canonical_calculate("ckd-epi-2021",{"age":x["age"],"Scr_mg_dL":x["Scr"],"sex":x["sex"]}),"notes":[_NOTE_RENAL]},
 "free-water-deficit":{"fields":[_f("Na","mmol/L",nonzero=True),_f("tbw","L",nonzero=True,pattern=False)],"compute":lambda x:canonical_calculate("free-water-deficit",{"TBW_L":x["tbw"],"Na":x["Na"]}),
    "notes":["Total body water is entered by the reviewer, never estimated. The result does not determine the correction rate, and a sodium of 140 mmol/L or less gives no deficit."]},
 "bedside-schwartz":{"fields":[_f("Scr","mg/dL",nonzero=True),_f("height_cm","cm",nonzero=True,pattern=False),_f("age","years",nonzero=True,pattern=False)],"compute":lambda x:canonical_calculate("bedside-schwartz",{"height_cm":x["height_cm"],"Scr_mg_dL":x["Scr"]}),
    "validate":lambda x:None if 1<=x["age"]<=16 else (_ for _ in ()).throw(ValueError("bedside Schwartz is only accepted for ages 1 to 16 years")),
    "notes":["Pediatric equation (1 to 16 years); height and age are entered by the reviewer. Not valid when kidney function is not in a steady state."]},
 "pao2-fio2":{"fields":[_f("PaO2","mmHg",nonzero=True),_f("FiO2","fraction",nonzero=True,pattern=False),_f("sample_type",kind="choice",options=("arterial",),pattern=False)],"compute":lambda x:canonical_calculate("pao2-fio2",{"PaO2_mmHg":x["PaO2"],"FiO2_fraction":x["FiO2"]}),
    "validate":lambda x:None if 0.21<=x["FiO2"]<=1 else (_ for _ in ()).throw(ValueError("FiO2 must be a fraction from 0.21 to 1; a percentage is never converted silently")),
    "notes":["Requires an arterial sample confirmed by the reviewer; FiO2 is entered as a fraction (0.21 to 1)."]},
 "maddrey-formula":{"fields":[_f("bilirubin","mg/dL",nonzero=True),_f("PT_patient","s",nonzero=True,pattern=False),_f("PT_control","s",nonzero=True,pattern=False)],"compute":lambda x:canonical_calculate("maddrey-formula",{"PT_patient":x["PT_patient"],"PT_control":x["PT_control"],"bilirubin_mg_dL":x["bilirubin"]}),
    "notes":["The control prothrombin time must be the one stated by the originating laboratory; it is never assumed."]},
 "fena":{"fields":[_f("UNa","mmol/L",nonzero=True,pattern=False),_f("PNa","mmol/L",nonzero=True,pattern=False),_f("UCr","mg/dL",nonzero=True,pattern=False),_f("PCr","mg/dL",nonzero=True,pattern=False)],
    "compute":lambda x:canonical_calculate("fena",{"UNa":x["UNa"],"PNa":x["PNa"],"UCr":x["UCr"],"PCr":x["PCr"]}),
    "notes":["Urine and plasma values are entered by the reviewer from the same paired samples, never read from one report where they could be confused; numerator and denominator share units by contract.","Diuretics and chronic kidney disease interfere with the interpretation; it is not evaluated here."]},
 "feurea":{"fields":[_f("UUrea","mg/dL",nonzero=True,pattern=False),_f("PUrea","mg/dL",nonzero=True,pattern=False),_f("UCr","mg/dL",nonzero=True,pattern=False),_f("PCr","mg/dL",nonzero=True,pattern=False)],
    "compute":lambda x:canonical_calculate("feurea",{"UUrea":x["UUrea"],"PUrea":x["PUrea"],"UCr":x["UCr"],"PCr":x["PCr"]}),
    "notes":["Urine and plasma values are entered by the reviewer from the same paired samples; urea is accepted as urea in mg/dL, never as BUN.","Preferable to FENa when diuretics were given; interpretation is not evaluated here."]},
 "aa-gradient":{"fields":[_f("PaO2","mmHg",nonzero=True),_f("PaCO2","mmHg",nonzero=True,pattern=False),_f("FiO2","fraction",nonzero=True,pattern=False),
        _f("Patm","mmHg",nonzero=True,pattern=False),_f("PH2O","mmHg",pattern=False),_f("RQ","ratio",nonzero=True,pattern=False),_f("sample_type",kind="choice",options=("arterial",),pattern=False)],
    "compute":lambda x:canonical_calculate("aa-gradient",{"PaO2_mmHg":x["PaO2"],"PaCO2_mmHg":x["PaCO2"],"FiO2_fraction":x["FiO2"],"Patm_mmHg":x["Patm"],"PH2O_mmHg":x["PH2O"],"RQ":x["RQ"]}),
    "validate":lambda x:None if 0.21<=x["FiO2"]<=1 else (_ for _ in ()).throw(ValueError("FiO2 must be a fraction from 0.21 to 1; a percentage is never converted silently")),
    "intermediate":lambda x:f"Alveolar PAO2 = {canonical_calculate('alveolar-o2',{'FiO2_fraction':x['FiO2'],'PaCO2_mmHg':x['PaCO2'],'Patm_mmHg':x['Patm'],'PH2O_mmHg':x['PH2O'],'RQ':x['RQ']})[0]:g} mmHg",
    "notes":["Requires an arterial gas confirmed by the reviewer. Barometric pressure, water vapour pressure and respiratory quotient are entered explicitly; no default is assumed."]},
 "cao2":{"fields":[_f("Hb","g/dL",nonzero=True),_f("SaO2","%",nonzero=True),_f("PaO2","mmHg",nonzero=True),_f("sample_type",kind="choice",options=("arterial",),pattern=False)],
    "compute":lambda x:canonical_calculate("cao2",{"Hb":x["Hb"],"SaO2_fraction":x["SaO2"]/100,"PaO2":x["PaO2"]}),
    "validate":lambda x:None if 0<x["SaO2"]<=100 else (_ for _ in ()).throw(ValueError("SaO2 must be a percentage above 0 and up to 100")),
    "intermediate":lambda x:f"Declared conversion: SaO2 {x['SaO2']:g} % = {x['SaO2']/100:g} (fraction)",
    "notes":["Requires an arterial gas confirmed by the reviewer; SaO2 is accepted only as a percentage and converted to a fraction by a declared, shown step. Hemoglobin in g/dL only."]},
 "meld-na-formula":{"fields":[_f("bilirubin","mg/dL",nonzero=True),_f("INR","ratio",nonzero=True,pattern=False),_f("Scr","mg/dL",nonzero=True),_f("Na","mmol/L",nonzero=True),
        _f("dialysis_last_7_days",kind="choice",options=("no","yes"),pattern=False),_f("legacy_acknowledged",kind="choice",options=("acknowledged",),pattern=False)],
    "compute":lambda x:canonical_calculate("meld-na-formula",{"bilirubin_mg_dL":x["bilirubin"],"INR":x["INR"],"creatinine_mg_dL":x["Scr"],"sodium_mmol_L":x["Na"],
        "dialysis_twice_last_7_days":x["dialysis_last_7_days"]=="yes","legacy_meld_na_acknowledged":x["legacy_acknowledged"]=="acknowledged"}),
    "notes":["Legacy MELD-Na equation (OPTN 9.1.D), calculated only after the reviewer acknowledges it is legacy; current OPTN adult allocation uses MELD 3.0, which this path does not calculate.","Dialysis status is declared by the reviewer; it is never inferred from the report."]},
 "qtc-bazett":{"fields":[_f("QT","ms",nonzero=True),_f("HR","bpm",nonzero=True)],"compute":lambda x:canonical_calculate("qtc-bazett",{"QT_s":x["QT"]/1000,"RR_s":60/x["HR"]}),
    "intermediate":lambda x:f"Declared conversions: QT {x['QT']:g} ms = {x['QT']/1000:g} s; RR = 60 / {x['HR']:g} bpm = {60/x['HR']:g} s","notes":["Manual or reviewed ECG measurement only; no automatic reading of an ECG image. A wide QRS limits the standard formula."]},
 "qtc-fridericia":{"fields":[_f("QT","ms",nonzero=True),_f("HR","bpm",nonzero=True)],"compute":lambda x:canonical_calculate("qtc-fridericia",{"QT_s":x["QT"]/1000,"RR_s":60/x["HR"]}),
    "intermediate":lambda x:f"Declared conversions: QT {x['QT']:g} ms = {x['QT']/1000:g} s; RR = 60 / {x['HR']:g} bpm = {60/x['HR']:g} s","notes":["Manual or reviewed ECG measurement only; no automatic reading of an ECG image. A wide QRS limits the standard formula."]},
}
for _name,_spec in SPECS.items():
    _spec["keys"]=tuple(row["key"] for row in _spec["fields"]);_spec["by_key"]={row["key"]:row for row in _spec["fields"]}
KEYS=SPECS["anion-gap"]["keys"]
ROOT=Path(__file__).resolve().parents[1]


def revision():
    paths=[Path(__file__),*(Path(__file__).with_name(n) for n in ("clinical_calculator.py","pediatric_numbers.py")),ROOT/"calculators/registry.json"]
    return hashlib.sha256(b"\0".join(p.read_bytes() for p in paths)).hexdigest()


def _issue(code,message,field=None):
    return {"code":code,"severity":"REVIEW","message":message,**({"field":field} if field else {})}


def _report(note,reference):
    if (not isinstance(reference,dict) or set(reference)!={"bucket","index"}
            or not isinstance(reference["bucket"],str)
            or reference["bucket"] not in {"laboratory","blood_gas","other"}
            or type(reference["index"]) is not int or reference["index"]<0):
        raise ValueError("invalid test report reference")
    reports=note["complementary_tests"][reference["bucket"]]
    if reference["index"]>=len(reports):
        raise ValueError("test report reference not found")
    return reports[reference["index"]]


def _meta(row):
    return {"unit":row["unit"],"kind":row["kind"],"options":list(row["options"]) if row["options"] else None}


def _fields(text,spec):
    fields={}
    for row in spec["fields"]:
        key=row["key"]
        if not row["pattern"]:
            # Entered only by the reviewing physician: never read from the report, never inferred from the note.
            fields[key]={"state":"missing","matches":[],**_meta(row)}
            continue
        matches=[]
        pattern=rf"(?<![\w]){PATTERNS[key]}\s*[:=;,]?\s*(?P<number>[+-]?\d+(?:[.,]\d+)?)"
        for match in re.finditer(pattern,text,re.I):
            number=match["number"]
            tail=text[match.end():match.end()+25]
            # Known units first (they may contain spaces); any other token is kept as written so it is rejected later.
            unit_match=re.match(r"[\s,;]{0,4}(?P<unit>(?:mmol|mEq|mg|g)[ \t]{0,3}/[ \t]{0,3}d?l\b|(?:ms|bpm|lpm)\b|/[ \t]{0,3}min\b|%)",tail,re.I) or re.match(r"[\s,;]{0,4}(?P<unit>\S{1,25})",tail)
            raw_unit=unit_match["unit"] if unit_match else None
            unit=_UNIT_ALIASES.get(re.sub(r"\s+","",raw_unit).lower(),raw_unit) if raw_unit else raw_unit
            quantity=unambiguous_entry(number,unit or '')
            value=structured_number(quantity,unit=unit or '') if quantity else None
            end=match.end()+(unit_match.end() if unit_match else 0)
            matches.append({"raw":text[match.start():end],"value":value,"unit":unit,"start":match.start(),"end":end,**({"numeric_entry":quantity} if quantity else {})})
        state="missing" if not matches else ("ambiguous" if len(matches)>1 or matches[0]["value"] is None else ("single" if matches[0]["unit"]==row["unit"] else "unsupported_unit"))
        fields[key]={"state":state,"matches":matches,**_meta(row)}
    if spec.get("ionized_guard") and IONIZED_CALCIUM.search(text) and "Ca" in fields:
        # A mention of ionized calcium may be the number found: the physician must choose, nothing is picked silently.
        fields["Ca"]["state"]="ambiguous"
    return fields


def prepare(payload):
    note=payload.get("note")
    if not isinstance(note,dict):raise ValueError("test calculation requires a structured note")
    issues=validate_for_analysis(note)
    if any(i.get("severity")=="STOP" for i in issues):return {"blocked":True,"issues":issues,"candidate":None}
    calculator=payload.get("calculator")
    spec=SPECS.get(calculator) if isinstance(calculator,str) else None
    if spec is None:raise ValueError("calculator is not connected: "+", ".join(SPECS))
    reference=payload.get("report");report=_report(note,reference)
    text=report.get("official_report")
    if not isinstance(text,str) or not text.strip() or len(text)>50000:
        return {"blocked":True,"issues":[_issue("TEST_PLAIN_TEXT_REQUIRED","A bounded original plain-text report is required; this path does not perform OCR or image interpretation.")],"candidate":None}
    fields=_fields(text,spec)
    issues.extend(_issue("TEST_VALUE_REVIEW_REQUIRED","Review the original value and unit; this field is missing, ambiguous, not in the supported unit or entered only by the reviewer.",key) for key,row in fields.items() if row["state"]!="single")
    candidate={"schema_version":"1.0","calculator":calculator,"report":deepcopy(reference),
        "source":{"reference":report.get("source_reference"),"time_label":report.get("time_label"),"provenance":report["provenance"],"sha256":_digest(report)},
        "fields":fields,"context_digest":context_digest(note),"calculator_revision":revision()}
    candidate["generation_token"]=_sign("reviewed-test-candidates-v1",candidate)
    return {"blocked":False,"issues":issues,"candidate":candidate}


def _findings(result):
    spec=SPECS[result["calculator"]]
    shown=", ".join((f"{k}={result['inputs'][k]:g} {spec['by_key'][k]['unit']}" if spec["by_key"][k]["kind"]=="number" else f"{k}={result['inputs'][k]}") for k in spec["keys"])
    if result.get('numeric_provenance'):
        shown += '. Numeric representation: '+'; '.join(k+' = '+v['whole']+('.'+v['fraction'] if v['fraction'] else '')+' '+v['unit']+' (original '+v['origin'].get('raw','decimal control')+')' for k,v in result['numeric_provenance'].items())
    middle=(". "+spec["intermediate"](result["inputs"])) if spec.get("intermediate") else ""
    return (f"DERIVED {result['calculator']} = {result['value']:g} {result['unit']}. Reviewed inputs: "+shown+middle+
        ". Canonical calculator revision: "+result["calculator_revision"]+". Edited/selected fields: "+(",".join(result["edited_fields"]) or "none"))


def _source_reference(result):
    return (result["source"]["reference"] or "sha256:"+result["source"]["sha256"])+";derived-sha256:"+_digest(result)


def _limitations(result):
    return ["Calculated arithmetic result, not a laboratory measurement or autonomous interpretation.",
            "Physiological plausibility and clinical interpretation are not automatically evaluated.",
            "Original sample time not available." if result["source"]["time_label"] is None else "Original sample time label retained verbatim.",
            *SPECS[result["calculator"]]["notes"]]


def trusted_calculation(report):
    """Authenticate only this recorded calculation, never the final note."""
    result=report.get("calculation_provenance")
    if not isinstance(result,dict):return False
    fields={"calculator","value","unit","inputs","source","edited_fields","context_digest","calculator_revision","reviewed_at","calculation_token"}
    spec=SPECS.get(result.get("calculator")) if isinstance(result.get("calculator"),str) else None
    if set(result)-{'numeric_provenance'}!=fields or spec is None or not isinstance(result.get("inputs"),dict) or set(result["inputs"])!=set(spec["keys"]):return False
    unsigned={k:v for k,v in result.items() if k!="calculation_token"}
    if not _valid_signature(result["calculation_token"],_sign("reviewed-test-result-v1",unsigned)) or result["calculator_revision"]!=revision():return False
    return (report.get("kind")=="calculated_result" and report.get("provenance")=="clinician_entry"
            and all(report.get(k) is None for k in ("official_report","ai_interpretation","impression"))
            and report.get("findings")==_findings(result) and report.get("source_reference")==_source_reference(result)
            and report.get("time_label")==result["source"]["time_label"] and report.get("limitations")==_limitations(result))


def _reviewed_number(key,spec,value):
    if isinstance(value,dict):
        number=structured_number(value,unit=spec['unit']);check_limits(spec,value)
        return number,{key:deepcopy(value)}
    number=finite_number(key,value);check_limits(spec,number)
    return number,{}


def calculate(payload):
    note=payload.get("note");candidate=payload.get("candidate");review=payload.get("review")
    if not isinstance(note,dict) or not isinstance(candidate,dict):raise ValueError("structured note and signed candidates are required")
    keys={"schema_version","calculator","report","source","fields","context_digest","calculator_revision","generation_token"}
    if set(candidate)!=keys:raise ValueError("invalid calculation candidate shape")
    unsigned={k:v for k,v in candidate.items() if k!="generation_token"}
    if not _valid_signature(candidate["generation_token"],_sign("reviewed-test-candidates-v1",unsigned)):
        return {"blocked":True,"issues":[_issue("TEST_CANDIDATE_INVALID","Candidate integrity changed; prepare the original report again.")],"result":None,"note":None}
    if candidate["context_digest"]!=context_digest(note):
        return {"blocked":True,"issues":[_issue("TEST_CONTEXT_CHANGED","The episode, source report or clinical context changed; existing edits were not replaced.")],"result":None,"note":None}
    if candidate["calculator_revision"]!=revision():
        return {"blocked":True,"issues":[_issue("TEST_CALCULATOR_CHANGED","The canonical calculator/source revision changed; review new candidates.")],"result":None,"note":None}
    current=prepare({"note":note,"report":candidate["report"],"calculator":candidate["calculator"]})
    if current["blocked"] or current["candidate"]!=candidate:
        return {"blocked":True,"issues":[_issue("TEST_SOURCE_CHANGED","Original report candidates no longer match the current source.")],"result":None,"note":None}
    if not isinstance(review,dict) or set(review)-{"confirmed","values"} or review.get("confirmed") is not True:
        return {"blocked":True,"issues":[_issue("TEST_REVIEW_REQUIRED","Explicitly review values, units and that the measurements belong to the same sample; unknown dates remain unknown.")],"result":None,"note":None}
    spec=SPECS[candidate["calculator"]]
    supplied=review.get("values")
    if supplied is None:
        if any(row["state"]!="single" for row in candidate["fields"].values()):
            return {"blocked":True,"issues":[_issue("TEST_AMBIGUOUS_VALUES","Select or explicitly edit the ambiguous/missing values and units before calculating.")],"result":None,"note":None}
        supplied={key:{"value":row["matches"][0].get("numeric_entry",row["matches"][0]["value"]),"unit":row["matches"][0]["unit"]} for key,row in candidate["fields"].items()}
    if not isinstance(supplied,dict) or set(supplied)!=set(spec["keys"]):raise ValueError("review requires exactly: "+", ".join(spec["keys"]))
    inputs={};edited=[];numeric_provenance={}
    for key in spec["keys"]:
        row_spec=spec["by_key"][key];value=supplied[key]
        if not isinstance(value,dict) or set(value)!={"value","unit"}:raise ValueError("each reviewed value requires value and unit")
        row=candidate["fields"][key]
        if row_spec["kind"]=="choice":
            if value["unit"] is not None or type(value["value"]) is not str or value["value"] not in row_spec["options"]:
                raise ValueError(f"{key} must be one of: "+", ".join(row_spec["options"]))
            inputs[key]=value["value"];edited.append(key);continue
        if value["unit"]!=row_spec["unit"]:raise ValueError(f"each reviewed value requires explicit {row_spec['unit']} units")
        inputs[key],origin=_reviewed_number(key,row_spec,value['value'])
        numeric_provenance.update(origin)
        if row_spec["nonzero"] and inputs[key]==0:raise ValueError(f"{key} must not be zero")
        if not row_spec["pattern"] or row["state"]!="single" or inputs[key]!=row["matches"][0]["value"] or value["unit"]!=row["matches"][0]["unit"]:edited.append(key)
    if spec.get("validate"):spec["validate"](inputs)
    value,unit=spec["compute"](inputs)
    result={"calculator":candidate["calculator"],"value":value,"unit":unit,"inputs":inputs,
        "source":deepcopy(candidate["source"]),"edited_fields":edited,"context_digest":candidate["context_digest"],
        "calculator_revision":candidate["calculator_revision"],"reviewed_at":datetime.now(timezone.utc).isoformat()}
    result.update({'numeric_provenance':numeric_provenance} if numeric_provenance else {})
    result["calculation_token"]=_sign("reviewed-test-result-v1",result)
    updated=deepcopy(note)
    source=candidate["source"]
    source_report=_report(note,candidate["report"])
    report=add_report(updated,"calculated_result","clinician_entry",official_report=None,
        findings=_findings(result),source_reference=_source_reference(result),time_label=source["time_label"],
        privacy_checked=source_report.get("privacy_checked") is True,limitations=_limitations(result))
    report["calculation_provenance"]=deepcopy(result)
    updated["clinician_validation"].update(reviewed=False,reviewed_at=None,changes_made="Reviewed derived calculation added; prior therapeutic context requires review again.")
    findings=validate_for_analysis(updated)
    if any(i.get("severity")=="STOP" for i in findings):
        return {"blocked":True,"issues":findings,"result":None,"note":None}
    return {"blocked":False,"issues":[],"result":result,"note":updated}
