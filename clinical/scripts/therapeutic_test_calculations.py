"""Reviewed plain-text report candidates -> existing anion-gap calculator.

No OCR, clinical inference, unit guessing, remote service or new formula.
Candidates cannot calculate until a physician explicitly reviews the values,
units and sample context. A derived result is never labelled a lab measurement.
"""
from copy import deepcopy
from datetime import datetime,timezone
from decimal import Decimal,InvalidOperation
import hashlib
import json
import math
from pathlib import Path
import re

from clinical_calculator import calculate as canonical_calculate
from clinical_note_support import validate_for_analysis,add_report
from pediatric_numbers import finite_number
from therapeutic_plan_workflow import context_digest,_digest,_sign,_valid_signature

KEYS=("Na","Cl","HCO3")
PATTERNS={"Na":r"(?:Na|sodium|sodio)","Cl":r"(?:Cl|chloride|cloro|cloruro)","HCO3":r"(?:HCO3|bicarbonate|bicarbonato)"}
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


def _fields(text):
    fields={}
    for key,alias in PATTERNS.items():
        matches=[]
        pattern=rf"(?<![\w]){alias}\s*[:=;,]?\s*(?P<number>[+-]?\d+(?:[.,]\d+)?)"
        for match in re.finditer(pattern,text,re.I):
            number=match["number"]
            # Grouping versus three-decimal notation needs human resolution.
            ambiguous_number=bool(re.fullmatch(r"[+-]?\d{1,3}[.,]\d{3}",number))
            try:
                exact=Decimal(number.replace(",","."))
                value=None if ambiguous_number else float(exact)
                if value is not None and (not math.isfinite(value) or (value==0 and exact!=0)):value=None
            except (InvalidOperation,ValueError,OverflowError):value=None
            unit_match=re.match(r"\s*[,;]?\s*(?P<unit>mmol\s*/\s*l|mEq\s*/\s*l|mg\s*/\s*d[lL]|\S+)",text[match.end():match.end()+25],re.I)
            raw_unit=unit_match["unit"] if unit_match else None
            unit="mmol/L" if raw_unit and re.fullmatch(r"mmol\s*/\s*l",raw_unit,re.I) else raw_unit
            end=match.end()+(unit_match.end() if unit_match else 0)
            matches.append({"raw":text[match.start():end],"value":value,"unit":unit,"start":match.start(),"end":end})
        state="missing" if not matches else ("ambiguous" if len(matches)>1 or matches[0]["value"] is None else ("single" if matches[0]["unit"]=="mmol/L" else "unsupported_unit"))
        fields[key]={"state":state,"matches":matches}
    return fields


def prepare(payload):
    note=payload.get("note")
    if not isinstance(note,dict):raise ValueError("test calculation requires a structured note")
    issues=validate_for_analysis(note)
    if any(i.get("severity")=="STOP" for i in issues):return {"blocked":True,"issues":issues,"candidate":None}
    if payload.get("calculator")!="anion-gap":raise ValueError("only the existing anion-gap calculation is connected")
    reference=payload.get("report");report=_report(note,reference)
    text=report.get("official_report")
    if not isinstance(text,str) or not text.strip() or len(text)>50000:
        return {"blocked":True,"issues":[_issue("TEST_PLAIN_TEXT_REQUIRED","A bounded original plain-text report is required; this path does not perform OCR or image interpretation.")],"candidate":None}
    fields=_fields(text)
    issues.extend(_issue("TEST_VALUE_REVIEW_REQUIRED","Review the original value and unit; this field is missing, ambiguous or not in supported mmol/L units.",key) for key,row in fields.items() if row["state"]!="single")
    candidate={"schema_version":"1.0","calculator":"anion-gap","report":deepcopy(reference),
        "source":{"reference":report.get("source_reference"),"time_label":report.get("time_label"),"provenance":report["provenance"],"sha256":_digest(report)},
        "fields":fields,"context_digest":context_digest(note),"calculator_revision":revision()}
    candidate["generation_token"]=_sign("reviewed-test-candidates-v1",candidate)
    return {"blocked":False,"issues":issues,"candidate":candidate}


def _findings(result):
    return (f"DERIVED anion-gap = {result['value']:g} {result['unit']}. Reviewed inputs: "+
        ", ".join(f"{k}={result['inputs'][k]:g} mmol/L" for k in KEYS)+
        ". Canonical calculator revision: "+result["calculator_revision"]+". Edited/selected fields: "+(",".join(result["edited_fields"]) or "none"))


def _source_reference(result):
    return (result["source"]["reference"] or "sha256:"+result["source"]["sha256"])+";derived-sha256:"+_digest(result)


def _limitations(result):
    return ["Calculated arithmetic result, not a laboratory measurement or autonomous interpretation.",
            "Physiological plausibility and clinical interpretation are not automatically evaluated.",
            "Original sample time not available." if result["source"]["time_label"] is None else "Original sample time label retained verbatim."]


def trusted_calculation(report):
    """Authenticate only this recorded calculation, never the final note."""
    result=report.get("calculation_provenance")
    if not isinstance(result,dict):return False
    fields={"calculator","value","unit","inputs","source","edited_fields","context_digest","calculator_revision","reviewed_at","calculation_token"}
    if set(result)!=fields or result.get("calculator")!="anion-gap":return False
    unsigned={k:v for k,v in result.items() if k!="calculation_token"}
    if not _valid_signature(result["calculation_token"],_sign("reviewed-test-result-v1",unsigned)) or result["calculator_revision"]!=revision():return False
    return (report.get("kind")=="calculated_result" and report.get("provenance")=="clinician_entry"
            and all(report.get(k) is None for k in ("official_report","ai_interpretation","impression"))
            and report.get("findings")==_findings(result) and report.get("source_reference")==_source_reference(result)
            and report.get("time_label")==result["source"]["time_label"] and report.get("limitations")==_limitations(result))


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
    supplied=review.get("values")
    if supplied is None:
        if any(row["state"]!="single" for row in candidate["fields"].values()):
            return {"blocked":True,"issues":[_issue("TEST_AMBIGUOUS_VALUES","Select or explicitly edit the ambiguous/missing values and units before calculating.")],"result":None,"note":None}
        supplied={key:{"value":row["matches"][0]["value"],"unit":row["matches"][0]["unit"]} for key,row in candidate["fields"].items()}
    if not isinstance(supplied,dict) or set(supplied)!=set(KEYS):raise ValueError("review requires exactly Na, Cl and HCO3")
    inputs={};edited=[]
    for key in KEYS:
        value=supplied[key]
        if not isinstance(value,dict) or set(value)!={"value","unit"} or value["unit"]!="mmol/L":
            raise ValueError("each reviewed value requires explicit mmol/L units")
        inputs[key]=finite_number(key,value["value"])
        row=candidate["fields"][key]
        if row["state"]!="single" or inputs[key]!=row["matches"][0]["value"] or value["unit"]!=row["matches"][0]["unit"]:edited.append(key)
    value,unit=canonical_calculate("anion-gap",inputs)
    result={"calculator":"anion-gap","value":value,"unit":unit,"inputs":inputs,
        "source":deepcopy(candidate["source"]),"edited_fields":edited,"context_digest":candidate["context_digest"],
        "calculator_revision":candidate["calculator_revision"],"reviewed_at":datetime.now(timezone.utc).isoformat()}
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
