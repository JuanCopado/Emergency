#!/usr/bin/env python3
"""Central pediatric outpatient medication safety alert engine."""

import json
import re
import unicodedata
from pathlib import Path
from pediatric_numbers import outpatient_inputs

ROOT=Path(__file__).parents[1]
RULES=ROOT/"qa"/"pediatric-outpatient-alert-rules.json"
REGISTRY=ROOT/"qa"/"pediatric-outpatient-medications.json"

SEVERITY_ORDER={"STOP":4,"ALERT":3,"CAUTION":2,"INFO":1}

from cli_paths import input_file

def _load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))

def _norm(value):
    """Lower-case words without accents, so «clavulánico» and «clavulanico» are the same name."""
    folded=unicodedata.normalize("NFKD",str(value).replace("β","beta ").replace("Β","beta ")).encode("ascii","ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+"," ",folded.lower()).strip()

def _has_words(text, term):
    """Whole words only; a final plural s is the same name."""
    return f" {term} " in f" {text} " or f" {term}s " in f" {text} "

_STRENGTH=re.compile(r"\d+(?:[.,]\d+)?\s*[a-zµ]*\s*/\s*(?:\d+(?:[.,]\d+)?\s*)?(?:ml|mg|kg|g|h|d|dia|dias|day|dose|dosis|toma)\b|\d+(?:[.,]\d+)?\s*/\s*\d+",re.I)
_SEPARATORS=re.compile(r"(?<!\d),|,(?!\d)|[;/+&()\n、，；،]|\.(?=\s|$)|\s-\s|\s(?:y|e|and|con|com|with|o|ou|or|ni|nem|nor)\s",re.I)

def _fragments(value):
    """Separate names written together: «penicilina y marca X», «A; B», «A/B».

    Strengths such as 100 mg/ml are not names. Text in another script is kept as written.
    """
    parts=_SEPARATORS.split(_STRENGTH.sub(" ",str(value)))
    return [_norm(part) or part.strip() for part in parts if any(ch.isalpha() for ch in part)]

def _recognised(text, rules):
    """Medicines named in free text (Spanish, Portuguese or English), as registry names."""
    text=_norm(text)
    return {name for name,aliases in rules.get("name_aliases",{}).items()
            if any(_has_words(text,_norm(term)) for term in (name,*aliases))}

def _ingredients(names):
    return {part for name in names for part in
            (("amoxicillin","clavulanate") if name=="amoxicillin clavulanate" else
             ("trimethoprim","sulfamethoxazole") if name=="trimethoprim sulfamethoxazole" else (name,))}

def _written(item):
    """The name exactly as entered, before normalising separators."""
    if isinstance(item,dict):
        return item.get("substance") or item.get("drug") or item.get("name") or item.get("active_ingredient") or ""
    return item

def _other_script(value):
    """Letters the dictionary cannot read (Chinese, Cyrillic, Arabic...), in any field or list."""
    if isinstance(value,dict):
        return any(map(_other_script,value.values()))
    if isinstance(value,(list,tuple,set)):
        return any(map(_other_script,value))
    return isinstance(value,str) and any(ch.isalpha() and ch not in "αβΒµμ" and
               not unicodedata.name(ch,"").startswith(("LATIN","FEMININE","MASCULINE","FULLWIDTH LATIN","MODIFIER LETTER"))
               for ch in value)

def _describes_reaction(text, rules):
    """The fragment names a severe reaction, not a medicine."""
    return (any(term in text for term in rules.get("severe_reaction_terms",[])) or
            any(_has_words(text,term) for term in rules.get("severe_reaction_words",[])))

def _recorded_allergy(item, rules):
    """Ingredients, drug classes and severity stated by one allergy entry."""
    a=_allergy_parts(item)
    aliases=rules.get("class_aliases",{})
    members=rules.get("allergen_classes",{})

    def read(text):
        names=_recognised(text,rules)
        classes={cls for cls,drugs in members.items() if names & set(drugs)}
        return names,classes | {aliases[term] for term in aliases if _has_words(text,term.replace("_"," "))}

    written=" ".join((a["substance"],a["class"].replace("_"," "))).strip()
    names,classes=read(written)
    if classes & {"penicillins","cephalosporins"}:
        classes.discard("beta_lactam")
    unreadable=_other_script(item)
    none_known=not unreadable and not a["class"] and a["substance"] in rules.get("no_allergy_statements",[])
    unread=not none_known and (not (names or classes) or unreadable or
                               any(not any(read(part)) and not _describes_reaction(part,rules) for part in _fragments(_written(item))))
    words=" ".join((a["substance"],a["severity"],a["phenotype"])).replace("_"," ")
    severe=(a["severity"] in {"severe","anaphylaxis","life_threatening"} or
            a["phenotype"] in {"immediate_severe","anaphylaxis","scar","sjs","ten","dress","agep"} or
            any(term in words for term in rules.get("severe_reaction_terms",[])) or
            any(re.search(rf"(?<!no )(?<!non )(?<!not )(?<!nao )\b{term}\b",words) for term in rules.get("severe_reaction_words",[])))
    return a,_ingredients(names),classes,severe,unread

def _med_name(item):
    if isinstance(item,str): return _norm(item)
    if isinstance(item,dict): return _norm(item.get("name") or item.get("drug") or item.get("active_ingredient") or "")
    return ""

def _med_classes(item):
    if isinstance(item,dict):
        vals=item.get("classes") or item.get("class") or []
        if isinstance(vals,str): vals=[vals]
        return {_norm(v).replace(" ","_") for v in vals}
    return set()

def _allergy_parts(item):
    if isinstance(item,str):
        return {"substance":_norm(item),"class":"","phenotype":"","severity":"","confirmed":False}
    if isinstance(item,dict):
        return {
          "substance":_norm(item.get("substance") or item.get("drug") or item.get("name") or ""),
          "class":_norm(item.get("class") or "").replace(" ","_"),
          "phenotype":_norm(item.get("phenotype") or item.get("reaction_type") or "").replace(" ","_"),
          "severity":_norm(item.get("severity") or "").replace(" ","_"),
          "confirmed":bool(item.get("confirmed",False)),
        }
    return {"substance":"","class":"","phenotype":"","severity":"","confirmed":False}

def _entry(registry,regimen_id):
    for e in registry["entries"]:
        if e["id"]==regimen_id:return e
    raise ValueError("unknown pediatric outpatient regimen: "+regimen_id)

def _drug_classes(drug,rules):
    out=set()
    nd=_norm(drug)
    for cls,drugs in rules.get("drug_classes",{}).items():
        if any(_norm(d)==nd for d in drugs): out.add(cls)
    return out

def _match_med(rule_med, active_name):
    a=_norm(rule_med); b=_norm(active_name)
    return a==b or (a and b and (a in b or b in a))

def _alert(severity,code,message,action,source_url=None,details=None):
    return {
      "severity":severity,"code":code,"message":message,"action":action,
      "source_url":source_url,"details":details or {}
    }

def _hepatic_alert(entry, patient):
    hepatic = entry.get("hepatic_adjustment") or {}
    known = patient.get("known_hepatic_impairment")
    raw = patient.get("hepatic_severity")
    if hepatic.get("block_if_severe") or hepatic.get("mode") == "block_standard_regimen":
        if known is not True:
            if (known is not None and known is not False) or raw not in (None, ""):
                return _alert("STOP", "HEPATIC_STATUS_CONFLICT",
                  "The liver impairment status and severity are inconsistent.",
                  "Check the hepatic history and severity before calculating.")
            return None
    if hepatic.get("block_if_severe"):
        severity = raw.strip().lower() if isinstance(raw, str) else ""
        if severity == "severe":
            return _alert("STOP", "HEPATIC_SEVERE_BLOCK",
              hepatic.get("message", "Severe hepatic impairment blocks this regimen."),
              "Use an alternative/product-specific regimen.")
        if severity not in ("mild", "moderate"):
            return _alert("STOP", "HEPATIC_SEVERITY_REQUIRED",
              "The standard regimen depends on the severity of known liver impairment.",
              "Document the severity and review the specific product before calculating.")
    if known is True and hepatic.get("mode") == "block_standard_regimen":
        return _alert("STOP", "HEPATIC_STANDARD_REGIMEN_BLOCKED",
          hepatic.get("message", "Standard regimen is not valid in hepatic impairment."),
          "Use a product-specific/adjusted regimen.")
    return None

def _patient_criteria(e, patient, alerts):
    # Age/weight and registry-gate preflight.
    age=patient.get("age_months")
    if (e.get("min_age_months") is not None or e.get("max_age_months") is not None) and age is None:
        alerts.append(_alert("STOP","AGE_REQUIRED","Age is required for this regimen.","Enter age before prescribing."))
    elif age is not None:
        try:
            av=float(age)
            if (e.get("min_age_months") is not None and av < e["min_age_months"]) or (
                    "min_age_months_exclusive" in e and av <= e["min_age_months_exclusive"]):
                alerts.append(_alert("STOP","AGE_BELOW_RANGE","Patient is below the regimen minimum age.","Choose an age-appropriate regimen."))
            if e.get("max_age_months") is not None and av > e["max_age_months"]:
                alerts.append(_alert("STOP","AGE_ABOVE_RANGE","Patient is above the regimen maximum age.","Choose an age-appropriate regimen."))
        except Exception:
            alerts.append(_alert("STOP","AGE_INVALID","Age value is invalid.","Correct age before prescribing."))

    basis=e.get("weight_basis")
    required_weight_field={"actual":"actual_weight_kg","ideal":"ideal_weight_kg","adjusted":"adjusted_weight_kg"}.get(basis)
    if required_weight_field and patient.get(required_weight_field) is None:
        alerts.append(_alert("STOP","DOSING_WEIGHT_REQUIRED",
          f"{required_weight_field} is required for this regimen.",
          "Enter the required dosing weight before calculating the dose."))
    if basis in {"fixed_weight_band","device"} and any(("min_weight_kg" in b or "min_weight_kg_inclusive" in b or "max_weight_kg" in b) for b in e.get("bands",[])) and patient.get("actual_weight_kg") is None:
        alerts.append(_alert("STOP","ACTUAL_WEIGHT_REQUIRED","Actual weight is required to select the correct dose/device band.","Enter current measured weight."))


def _clinical_flags(e, patient, alerts):
    for gate in e.get("required_patient_flags",[]):
        if patient.get(gate["field"]) is not gate.get("equals",True):
            alerts.append(_alert("STOP","REQUIRED_CLINICAL_CRITERION_NOT_MET",
              gate.get("message",f"{gate['field']} must be confirmed before prescribing."),
              "Resolve the clinical criterion or choose another regimen.",details={"field":gate["field"]}))
    for gate in e.get("excluded_patient_flags",[]):
        if patient.get(gate["field"]) == gate.get("equals",True):
            alerts.append(_alert("STOP","CLINICAL_EXCLUSION_PRESENT",
              gate.get("message",f"{gate['field']} excludes this regimen."),
              "Do not use this standard regimen while the exclusion is present.",details={"field":gate["field"]}))


def _clinical_values(entry, patient, alerts):
    for limit in ("minimum", "maximum"):
        for gate in entry.get(f"{limit}_patient_values", []):
            field = gate["field"]
            value = patient.get(field)
            if value is None:
                alerts.append(_alert("STOP", "REQUIRED_CLINICAL_VALUE_MISSING",
                  gate.get("missing_message", f"{field} is required."),
                  "Enter/verify the required clinical value.", details={"field": field}))
                continue
            try:
                cutoff = float(gate[limit])
                outside = float(value) < cutoff if limit == "minimum" else float(value) > cutoff
            except (KeyError, ValueError, TypeError, OverflowError):
                alerts.append(_alert("STOP", "CLINICAL_VALUE_INVALID", f"{field} is invalid.", "Correct the clinical value."))
                continue
            if outside:
                direction = "below" if limit == "minimum" else "above"
                alerts.append(_alert("STOP", f"CLINICAL_VALUE_{direction.upper()}_{limit.upper()}",
                  gate.get("message", f"{field} is {direction} the safe range for this regimen."),
                  "Use the alternative/adjusted pathway.", details={"field": field, "value": value}))


def _allergy_alerts(patient, drug, classes, rules, alerts):
    drug_norm = _norm(drug)
    allergies=patient.get("allergies") or []
    related_names = {
        "clindamycin": {"clindamicina", "lincomicina", "lincomycin"},
        "clarithromycin": {"claritromicina"},
        "trimethoprim sulfamethoxazole": {"cotrimoxazol", "cotrimoxazole", "trimetoprima",
                                         "trimetoprim", "sulfametoxazol", "sulfamidas", "sulfas"},
    }
    prescribed=_ingredients(_recognised(drug,rules))
    for raw in allergies:
        a,ingredients,recorded,severe,unread=_recorded_allergy(raw,rules)
        if a["substance"] and (a["substance"]==drug_norm or a["substance"] in drug_norm or drug_norm in a["substance"]
                               or prescribed & ingredients):
            alerts.append(_alert("STOP","ALLERGY_EXACT",
              f"Recorded allergy matches {drug}.",
              "Do not prescribe until the allergy record is clarified or an alternative is chosen.",
              details={"allergy":raw}))
        elif (related_names.get(drug_norm, set()).intersection(a["substance"].split()) or
              (drug_norm == "trimethoprim sulfamethoxazole" and
               re.search(r"\b(?:co trimoxazol[e]?|tmp smx|tmp smz)\b", a["substance"]))):
            alerts.append(_alert("STOP", "ALLERGY_RECONCILIATION",
                f"Possible hypersensitivity relevant to {drug}.",
                "Clarify the allergy before prescribing.", details={"allergy":raw}))
        beta_classes={"penicillins","cephalosporins"}
        for cls in sorted(recorded):
            if cls in beta_classes | {"beta_lactam","carbapenems"}:
                if beta_classes & classes:
                    alerts.append(_alert("STOP" if severe or cls in classes or cls=="beta_lactam" else "ALERT","ALLERGY_BETA_LACTAM",
                      "Recorded beta-lactam allergy may conflict with this beta-lactam regimen.",
                      "Review timing, phenotype and severity; immediate/severe reactions require avoidance of relevant beta-lactams.",
                      "https://www.rch.org.au/clinicalguide/guideline_index/Antibiotic_prescribing_in_children_with_reported_penicillin_or_cephalosporin_allergy/",
                      {"allergy":raw,"recorded_class":cls,"prescribed_classes":sorted(classes)}))
            elif cls in classes:
                # The ibuprofen entry lists any previous NSAID hypersensitivity as a contraindication.
                alerts.append(_alert("STOP" if severe or cls=="nsaids" else "ALERT","ALLERGY_CLASS",
                  f"Recorded {cls} allergy may conflict with {drug}.",
                  "Review allergy phenotype/severity and choose an alternative if clinically significant.",
                  details={"allergy":raw,"drug_class":cls}))

        if ingredients & {"amoxicillin","ampicillin"} and "cephalosporins" in classes:
            alerts.append(_alert("STOP" if severe or a["phenotype"]=="immediate" else "ALERT","ALLERGY_SHARED_SIDE_CHAIN",
              "Amoxicillin/ampicillin allergy may cross-react with cefalexin, especially with immediate/severe reactions.",
              "Avoid cefalexin in immediate/severe allergy; use alternate beta-lactam only for non-immediate non-severe reactions after review.",
              "https://www.rch.org.au/clinicalguide/guideline_index/Antibiotic_prescribing_in_children_with_reported_penicillin_or_cephalosporin_allergy/",
              {"allergy":raw}))
        if ingredients & set(rules.get("related_allergens",{}).get(drug_norm,[])) and not prescribed & ingredients:
            alerts.append(_alert("ALERT","ALLERGY_RELATED_MEDICINE",
              f"Recorded allergy is to a medicine related to {drug}.",
              "Clarify the reaction and tolerance before prescribing.",details={"allergy":raw}))
        if unread:
            alerts.append(_alert("ALERT","ALLERGY_NOT_RECOGNISED",
              "A recorded allergy was not matched to any known medicine or class, so it has not been checked.",
              "Check it by hand against this medicine and its excipients before prescribing.",
              details={"allergy":raw}))


def _active_classes(active, active_names, rules):
    active_classes=set()
    for x in active:
        for cls in _med_classes(x):
            active_classes.add(rules.get("class_aliases",{}).get(cls,cls))
    for cls,members in rules.get("medication_class_members",{}).items():
        for act in active_names:
            if any(_match_med(member,act) for member in members):
                active_classes.add(cls)
    return active_classes


def _unrecognised_medicines(active, registry, rules, alerts):
    known={_norm(entry["drug"]) for entry in registry["entries"]}
    for item in active:
        name=_med_name(item)
        written=item.get("name") or _written(item) if isinstance(item,dict) else item
        unreadable=_other_script(item)
        if not unreadable and (name in known or name in rules.get("no_medication_statements",[]) or _med_classes(item)):
            continue
        if unreadable or any(not _recognised(part,rules) and part not in known for part in _fragments(written)):
            alerts.append(_alert("CAUTION","MEDICATION_NOT_RECOGNISED",
              "A current medicine was not recognised, so duplicates and interactions were not checked for it.",
              "Check it by hand before prescribing.",details={"active_medication":written}))


def _duplication_alerts(drug, classes, active_names, active_classes, rules, alerts):
    drug_norm = _norm(drug)
    prescribed = _ingredients(_recognised(drug,rules))
    for name in active_names:
        if name==drug_norm or (name and drug_norm and (name in drug_norm or drug_norm in name)) or prescribed & _ingredients(_recognised(name,rules)):
            alerts.append(_alert("ALERT","DUPLICATE_INGREDIENT",
              f"{drug} appears to duplicate an active medication.",
              "Confirm whether the existing medicine should be stopped, continued or replaced before prescribing.",
              details={"active_medication":name}))

    for dr in rules.get("duplicate_rules",[]):
        cls=dr["class_name"]
        if cls in classes and cls in active_classes:
            alerts.append(_alert(dr["severity"],"DUPLICATE_CLASS",
              dr["message"],"Review therapeutic duplication and cumulative dose before prescribing.",
              details={"drug_class":cls}))


def _interaction_alerts(e, active_names, active_classes, rules, alerts):
    drug_norm = _norm(e["drug"])
    for rule in rules.get("interactions",[]):
        if _norm(rule.get("drug",""))!=drug_norm: continue
        matched=[]
        for wanted in rule.get("medications",[]):
            for act in active_names:
                if _match_med(wanted,act): matched.append(act)
        if set(rule.get("medication_classes",[])) & active_classes:
            matched.extend(sorted(set(rule.get("medication_classes",[])) & active_classes))
        if matched:
            alerts.append(_alert(rule["severity"],"DRUG_INTERACTION:"+rule["id"],
              rule["message"],rule["action"],rule.get("source_url"),{"matched":sorted(set(matched))}))


def _condition_alerts(e, patient, rules, alerts):
    drug_norm = _norm(e["drug"])
    for rule in rules.get("condition_rules",[]):
        if rule.get("drug") and _norm(rule["drug"])!=drug_norm: continue
        if rule.get("categories") and e.get("category") not in rule["categories"]: continue
        if patient.get(rule["field"])==rule.get("equals",True):
            alerts.append(_alert(rule["severity"],"CONDITION:"+rule["id"],
              rule["message"],rule["action"],rule.get("source_url"),{"field":rule["field"]}))


def _renal_alerts(e, patient, alerts):
    renal=e.get("renal_adjustment")
    if renal and (patient.get("known_renal_impairment") is True or
                  (renal.get("mode") == "standard_if_egfr_at_least" and patient.get("egfr_mL_min") is not None)):
        mode=renal.get("mode")
        if mode=="block_standard_regimen":
            alerts.append(_alert("STOP","RENAL_STANDARD_REGIMEN_BLOCKED",
              renal.get("message","Standard regimen is not valid in renal impairment."),
              "Use a renal-adjusted/product-specific regimen."))
        elif mode=="standard_if_egfr_at_least":
            egfr=patient.get("egfr_mL_min")
            if egfr is None:
                alerts.append(_alert("STOP","EGFR_REQUIRED","eGFR is required to assess this standard regimen.","Enter current eGFR/renal function."))
            else:
                try:
                    if float(egfr) < float(renal["minimum_egfr"]):
                        alerts.append(_alert("STOP","RENAL_THRESHOLD_FAILED",
                          renal.get("message","Renal function is below the standard-regimen threshold."),
                          "Use the renal-adjusted/product-specific regimen.",details={"egfr_mL_min":egfr}))
                except Exception:
                    alerts.append(_alert("STOP","EGFR_INVALID","eGFR value is invalid.","Correct renal function data."))


def _review_alerts(e, patient, alerts):
    hepatic_issue = _hepatic_alert(e, patient)
    if hepatic_issue:
        alerts.append(hepatic_issue)
    if e.get("stepdown_total_includes_iv"):
        alerts.append(_alert("ALERT", "ORAL_COURSE_RECONCILIATION_REQUIRED",
          "The full course includes previous IV therapy. Only the oral dose per administration is available.",
          "Review the last dose, remaining oral doses and stop date with the treating team.", e.get("source_url")))

    if patient.get("known_renal_impairment") is True and not e.get("renal_adjustment"):
        alerts.append(_alert("ALERT","RENAL_REVIEW_REQUIRED",
          "Known renal impairment but this regimen has no encoded renal dosing rule.",
          "Check the exact product SmPC/renal dosing reference before prescribing."))
    if patient.get("known_hepatic_impairment") is True and not e.get("hepatic_adjustment"):
        alerts.append(_alert("ALERT","HEPATIC_REVIEW_REQUIRED",
          "Known hepatic impairment but this regimen has no encoded hepatic dosing rule.",
          "Check the exact product SmPC/hepatic dosing reference before prescribing."))


def _product_alerts(e, product, alerts):
    if product is not None and product.get("concentration_mg_per_ml") is not None:
        try:
            conc=float(product["concentration_mg_per_ml"])
            allowed=[float(x["mg_per_ml"]) for x in e.get("verified_concentrations",[]) if x.get("mg_per_ml") is not None]
            if conc<=0:
                alerts.append(_alert("STOP","PRODUCT_CONCENTRATION_INVALID","Product concentration must be >0.","Verify the exact product concentration."))
            elif allowed and not any(abs(conc-x)<1e-9 for x in allowed) and product.get("external_concentration_verified") is not True:
                alerts.append(_alert("STOP","PRODUCT_CONCENTRATION_MISMATCH",
                  "Selected liquid concentration is not one of the verified concentrations for this regimen; concentration is not in registry.",
                  "Verify the exact product/SmPC or explicitly mark an externally verified concentration.",
                  details={"selected_mg_per_ml":conc,"verified_mg_per_ml":allowed}))
        except Exception:
            alerts.append(_alert("STOP","PRODUCT_CONCENTRATION_INVALID","Product concentration is invalid.","Verify the exact product concentration."))
    elif e.get("liquid_capable") is True:
        alerts.append(_alert("CAUTION","PRODUCT_CONCENTRATION_REQUIRED",
          "A liquid-capable regimen has no selected product concentration, so mL cannot be safely calculated.",
          "Select and verify the exact product concentration before finalizing the prescription."))

    if e.get("liquid_capable") is True and not e.get("verified_concentrations"):
        alerts.append(_alert("CAUTION","CONCENTRATION_NOT_PREVERIFIED",
          "No product concentration is pre-verified for automatic volume calculation.",
          "Verify the exact product/SmPC concentration before calculating mL."))


def _plausibility_alerts(e, patient, rules, alerts):
    """Project limits against typing errors; they never change a registry dose."""
    limits=rules.get("plausibility_limits")
    if not limits:
        return
    age,actual,ideal=(patient.get(k) for k in ("age_months","actual_weight_kg","ideal_weight_kg"))
    if age is not None:
        if age > limits["max_age_months"]:
            alerts.append(_alert("STOP","AGE_IMPLAUSIBLE",f"Age is above {limits['max_age_months']} months.",
              "Check that the age is in months; this calculator is paediatric."))
        band=next(b for b in limits["weight_by_age"] if age < b.get("below_months",float("inf")))
        for label,weight in (("Actual",actual),("Ideal",ideal)):
            if weight is not None and not band["min_kg"] <= weight <= band["max_kg"]:
                alerts.append(_alert("STOP","WEIGHT_AGE_IMPLAUSIBLE",
                  f"{label} weight does not fit the age (accepted {band['min_kg']}-{band['max_kg']} kg).",
                  "Check the weight and that the age is in months."))
    if e.get("weight_basis")=="ideal" and None not in (actual,ideal) and ideal > actual:
        alerts.append(_alert("STOP","IDEAL_ABOVE_ACTUAL_WEIGHT",
          "Ideal weight is above the actual weight, which would raise the dose.",
          "Check both weights. If the child really is below ideal weight, do not dose on the higher figure; the prescriber decides the dosing weight."))
    if _norm(e["drug"])=="ibuprofen" and age is not None and age < 6 and actual is not None and actual <= 5:
        alerts.append(_alert("STOP","IBUPROFEN_UNDER_6_MONTHS_WEIGHT",
          "Under 6 months this regimen's product note requires more than 5 kg.","Choose another option.",e["additional_source_urls"][-1]))


def _summarize(regimen_id, drug, alerts):
    seen=set(); dedup=[]
    for a in alerts:
        key=(a["severity"],a["code"],a["message"])
        if key not in seen:
            seen.add(key); dedup.append(a)
    dedup.sort(key=lambda x:(-SEVERITY_ORDER[x["severity"]],x["code"]))
    counts={k:sum(1 for a in dedup if a["severity"]==k) for k in SEVERITY_ORDER}
    return {
      "regimen_id":regimen_id,"drug":drug,"alerts":dedup,"counts":counts,
      "blocked":counts["STOP"]>0,
      "highest_severity":next((s for s in ("STOP","ALERT","CAUTION","INFO") if counts[s]>0),None),
      "prescription_status":"BLOCKED" if counts["STOP"] else ("REVIEW_REQUIRED" if counts["ALERT"] else "OK_WITH_CAUTIONS" if counts["CAUTION"] else "OK")
    }


def evaluate(regimen_id, patient, active_medications=None, product=None, registry=None, rules=None):
    registry=registry or _load(REGISTRY)
    rules=rules or _load(RULES)
    e=_entry(registry,regimen_id)
    try:
        outpatient_inputs(patient, product, e)
    except ValueError as exc:
        return {
            "regimen_id": regimen_id, "drug": e["drug"], "blocked": True,
            "prescription_status": "BLOCKED", "highest_severity": "STOP",
            "counts": {"STOP": 1, "ALERT": 0, "CAUTION": 0, "INFO": 0},
            "alerts": [_alert("STOP", "INVALID_NUMERIC_INPUT", str(exc), "Correct the numeric input before calculating.")],
        }
    drug=e["drug"]
    classes=_drug_classes(drug,rules)
    alerts=[]

    # Safety-context completeness.
    if "allergies" not in patient:
        alerts.append(_alert("ALERT","ALLERGY_STATUS_NOT_DOCUMENTED",
          "Drug-allergy status has not been explicitly reviewed for this prescription.",
          "Confirm and document drug allergies before prescribing."))
    if active_medications is None and "active_medications" not in patient:
        alerts.append(_alert("ALERT","MEDICATION_RECONCILIATION_NOT_DOCUMENTED",
          "Active medication reconciliation is missing, so interaction screening may be incomplete.",
          "Confirm current medicines, including OTC/herbal products, before prescribing."))
    _patient_criteria(e, patient, alerts)
    _clinical_flags(e, patient, alerts)
    _clinical_values(e, patient, alerts)
    _allergy_alerts(patient, drug, classes, rules, alerts)
    active = active_medications if active_medications is not None else patient.get("active_medications") or []
    written_names = [_med_name(x) for x in active if _med_name(x)]
    active_names = sorted({name for x in written_names for name in (x, *_recognised(x, rules))})
    _unrecognised_medicines(active, registry, rules, alerts)
    active_classes = _active_classes(active, active_names, rules)
    _duplication_alerts(drug, classes, active_names, active_classes, rules, alerts)
    _interaction_alerts(e, active_names, active_classes, rules, alerts)
    _condition_alerts(e, patient, rules, alerts)
    _renal_alerts(e, patient, alerts)
    _review_alerts(e, patient, alerts)
    _product_alerts(e, product, alerts)
    _plausibility_alerts(e, patient, rules, alerts)
    return _summarize(regimen_id, drug, alerts)


if __name__=="__main__":
    import argparse
    p=argparse.ArgumentParser()
    p.add_argument("regimen_id"); p.add_argument("patient_json", type=Path); p.add_argument("--active-medications-json", type=Path); p.add_argument("--product-json", type=Path)
    a=p.parse_args()
    # Validate every supplied path before business processing. The launcher grants the roots.
    try:
        a.patient_json = input_file(a.patient_json)
        if a.active_medications_json is not None:
            a.active_medications_json = input_file(a.active_medications_json)
        if a.product_json is not None:
            a.product_json = input_file(a.product_json)
    except argparse.ArgumentTypeError as error:
        p.error(str(error))
    patient=json.loads(a.patient_json.read_text())
    active=json.loads(a.active_medications_json.read_text()) if a.active_medications_json else None
    product=json.loads(a.product_json.read_text()) if a.product_json else None
    print(json.dumps(evaluate(a.regimen_id,patient,active,product=product),indent=2,ensure_ascii=False))
