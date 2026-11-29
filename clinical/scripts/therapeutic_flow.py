"""Case orchestration over canonical therapeutic sources and signed note plans.

This module does not invent doses, approve a product, or replace the existing
therapy review/export gates. Missing clinical coverage is an explicit result.
"""
from copy import deepcopy
import hashlib
from pathlib import Path
import re
import unicodedata

import load_module
from therapeutic_plan_sources import ROOT, _paragraphs
from infusion_calculator import fixed_dose_ml_h
from pediatric_numbers import positive


def revision():
    return hashlib.sha256(Path(__file__).read_bytes()).hexdigest()


def _normal(value):
    text = unicodedata.normalize("NFKD", value).casefold()
    return " ".join("".join(c for c in text if not unicodedata.combining(c)).split())


def _negated(text, start):
    # Deliberately bounded recognition, not a claim of general clinical NLP.
    # If a supported entity occurs under an explicit nearby negation, it must
    # never become a positive dose/context input. Preserve original query.
    prefix = re.split(r"[,;.\n]|\bsino\b", text[:start])[-1]
    return re.search(r"\b(?:no|sin|sem|nao|not|without|niega|denies|deny)(?:\s+\w+){0,3}\s*$", prefix) is not None


def _number_entity(text, pattern):
    values = {float(m[1].replace(",", ".")) for m in re.finditer(pattern, text) if not _negated(text, m.start())}
    return (next(iter(values)) if len(values) == 1 else None), len(values) > 1


def recognize(query):
    """Explicit finite vocabulary: never fall back from unknown drug to another."""
    if not isinstance(query, str) or len(query) > 2000:
        raise ValueError("query must be a bounded string")
    text = _normal(query)
    age_years, age_conflict = _number_entity(text, r"\b(\d{1,3}(?:[.,]\d+)?)\s*(?:anos|years?|yrs?|岁)\b")
    weight_kg, weight_conflict = _number_entity(text, r"\b(\d{1,3}(?:[.,]\d+)?)\s*kg\b")
    if age_years is not None and not 0 <= age_years <= 130:
        raise ValueError("age outside supported range")
    if weight_kg is not None and not 0 < weight_kg <= 1000:
        raise ValueError("weight outside supported range")
    drug_patterns = {"isoprenaline":r"\b(?:isoprenalina|isoprenaline|isoproterenol)\b",
                     "adrenaline":r"\b(?:adrenalina|adrenaline|epinephrine)\b",
                     "noradrenaline":r"\b(?:noradrenalina|noradrenaline|norepinephrine)\b"}
    drugs = [name for name,pattern in drug_patterns.items() if any(not _negated(text,m.start()) for m in re.finditer(pattern,text))]
    drug = drugs[0] if len(drugs)==1 and drugs[0]=="isoprenaline" else None
    ambiguities = [name for name,conflict in (("age",age_conflict),("weight",weight_conflict),("drug",len(drugs)>1)) if conflict]
    diagnosis = None
    def present(pattern):
        return any(not _negated(text,m.start()) for m in re.finditer(pattern,text))
    if present(r"\b(?:bav completo|bloqueo av completo|complete (?:av|heart) block)\b"):
        diagnosis = {"label": "Complete AV block", "module_id": "adult-arrhythmias"}
    elif present(r"\b(?:eap|edema agudo (?:de )?pulmon|pulmonary edema|acute heart failure)\b"):
        diagnosis = {"label": "Acute pulmonary edema", "module_id": "acute-heart-failure"}
    elif present(r"\b(?:stemi|iam (?:con )?elevacion|iamcest)\b"):
        diagnosis = {"label": "ST-elevation myocardial infarction", "module_id": "acute-coronary-syndrome"}
    drug_request = bool(re.search(r"\b(?:perfusion|infusion|dose|dosis)\b", text))
    return {"query": query, "drug": drug, "age_years": age_years,
            "weight_kg": weight_kg, "diagnosis": diagnosis,
            "ambiguities": ambiguities,
            "unknown_drug_request": drug_request and drug is None}


def _alert(code, state, message, action, *, severity="REVIEW", affected="plan", sources=None):
    return {"code": code, "state": state, "severity": severity, "affected": affected,
            "message": message, "action": action, "source_refs": sources or []}


def _source_updates(module_id):
    """Read documented states, not an invented periodic monitoring service."""
    return [{"state": "monitor_not_available", "module_id": module_id,
             "message": "No live periodic source monitor is connected to this request. Canonical source hashes are rechecked at validation."}]


def test_context(note):
    """Reuse the existing accepted-report model; do not reparse numbers/units.

    A recorded acceptance is not a cryptographic attestation of the final note.
    Editing an accepted report removes this projection's recorded-acceptance
    state unless its existing accepted-field record is updated through review.
    """
    result = []
    fields = ("official_report", "ai_interpretation", "findings", "impression", "limitations")
    for bucket,reports in note.get("complementary_tests", {}).items():
        for index,report in enumerate(reports):
            receipt = report.get("acceptance_provenance") or {}
            current = {k:deepcopy(report.get(k, [] if k=="limitations" else None)) for k in fields}
            recorded = receipt.get("accepted") == current and bool(receipt.get("prepared_integrity_token"))
            result.append({"bucket": bucket, "index": index, "kind": report.get("kind", ""),
                "source_reference": report.get("source_reference"), "time_label": report.get("time_label"),
                "provenance": report.get("provenance", ""), "content": current,
                "review_state": "recorded_acceptance" if recorded else "pending_review",
                "numeric_extraction": "not_performed", "final_note_attestation": False})
    return result


def _infusion(proposed, canonical_text):
    """Reuse admitted dimensional engine; preparation is explicitly provided.

    Confirmation records the physician's review of that case/product; it is
    never represented as product authorization or a stock/compatibility lookup.
    """
    if proposed is None:
        return None
    required = {"drug", "amount_mg", "final_volume_ml", "diluent", "product_reference", "product_verified", "compatibility_verified"}
    if not isinstance(proposed, dict) or set(proposed) != required or proposed["drug"] != "isoprenaline":
        raise ValueError("invalid infusion preparation")
    for key in ("product_verified", "compatibility_verified"):
        if type(proposed[key]) is not bool:
            raise ValueError("preparation confirmation must be boolean")
    for key in ("diluent", "product_reference"):
        if not isinstance(proposed[key], str) or not 0 < len(proposed[key].strip()) <= 500:
            raise ValueError("preparation requires diluent and product source")
    amount = positive("amount_mg", proposed["amount_mg"])
    volume = positive("final_volume_ml", proposed["final_volume_ml"])
    concentration = positive("concentration_mcg_ml", amount * 1000 / volume)
    if not proposed["product_verified"] or not proposed["compatibility_verified"]:
        return None
    if "isoprenaline starting at 5 micrograms/min" not in canonical_text:
        raise ValueError("canonical initial isoprenaline dose changed; reconcile source")
    rate = fixed_dose_ml_h(5 * 60, concentration)
    return {"drug": "isoprenaline", "dose_mcg_min": 5, "concentration_mcg_ml": concentration,
            "rate_ml_h": rate, "preparation": deepcopy(proposed), "weight_required": False,
            "scope": "Canonical initial reference plus physician-confirmed preparation; not autonomous administration clearance."}


def evaluate_alerts(note, plan, facts):
    sources = plan["source_refs"]
    allergies = note.get("history", {}).get("allergies", [])
    medications = note.get("history", {}).get("chronic_medications", [])
    alerts = []
    # An empty list is not a documented negative history.
    alerts.append(_alert("ALLERGY_COVERAGE", "not_evaluable",
        "No automatic class/cross-reactivity allergy rule is implemented for this selected regimen.",
        "Review known allergies and each proposed medicine; empty history is not a negative finding.", sources=sources))
    alerts.append(_alert("INTERACTION_COVERAGE", "not_evaluable",
        "The complete medication-interaction set is not evaluated by this flow.",
        "Reconcile concomitant medicines and obtain an appropriate interaction review.", sources=sources))
    # Exact duplicate entries are data reconciliation, not a claim to detect all
    # pharmacological duplications or all aliases of an active ingredient.
    names = [_normal(m.get("name", "")) for m in medications if isinstance(m.get("name"), str)]
    duplicates = sorted({n for n in names if n and names.count(n) > 1})
    duplicate_state = "detected" if duplicates else ("not_evaluable" if facts.get("medication_status", "unknown") == "unknown" else "clear_within_coverage")
    alerts.append(_alert("EXACT_MEDICATION_DUPLICATE", duplicate_state,
        "Repeated exact medication names in the documented list: " + ", ".join(duplicates) if duplicates else "No repeated exact medication names in the supplied list; the medication history is unknown unless explicitly reviewed, and therapeutic duplication and aliases remain unevaluated.",
        "Reconcile duplicate records; do not stop medicines automatically.", sources=sources))
    if allergies:
        alerts.append(_alert("ALLERGIES_DOCUMENTED", "detected", "Allergy entries are present; this flow does not clear them against every proposed medicine.",
                             "Review the documented substance, reaction and uncertainty.", sources=sources))
    if facts.get("coexisting_diagnoses"):
        alerts.append(_alert("COEXISTING_RECONCILIATION_REQUIRED", "not_evaluable",
            "Additional established diagnoses require a reconciled plan; their separate reference regimens have not been added together.",
            "Reconcile priorities, current treatments and conflicts before validating a combined plan.", sources=sources))
    if plan["diagnosis"]["module_id"] == "acute-heart-failure":
        alerts.append(_alert("AHF_PHENOTYPE_REQUIRED", "not_evaluable",
            "Choice of nitrate, diuresis and positive pressure depends on blood pressure, perfusion, congestion and preload-dependent conditions.",
            "Review BP/perfusion, critical aortic stenosis, right-ventricular infarction and obstructive shock before selection.", sources=sources))
    if plan["diagnosis"]["module_id"] == "acute-coronary-syndrome":
        alerts.append(_alert("ACS_REPERFUSION_SELECTION", "not_evaluable",
            "Antiplatelet, anticoagulant and fibrinolysis selection is not resolved by a generic ACS diagnosis.",
            "Confirm reperfusion strategy, bleeding risk, current antithrombotics and contraindications.", sources=sources))
    return alerts


def _explicit_sections(module_id, population):
    """Explicit source paragraph selection; NEVER label this complete care."""
    source = load_module.load(ROOT, module_id)
    body = source.split("\n## " + module_id + "\n", 1)[1]
    paragraphs = [p for p in _paragraphs(body) if p.startswith("- ")]
    sections = {k: "" for k in ("initial_actions", "medications", "monitoring", "reassessment", "disposition")}
    if population != "adult":
        return sections
    if module_id == "acute-heart-failure" and len(paragraphs) == 5:
        sections.update(initial_actions="\n\n".join(paragraphs[:2]), medications="\n\n".join(paragraphs[2:4]),
                        monitoring=paragraphs[4], reassessment=paragraphs[4], disposition=paragraphs[4])
    elif module_id == "acute-coronary-syndrome" and len(paragraphs) == 5:
        sections.update(initial_actions="\n\n".join(paragraphs[:4]), medications=paragraphs[4],
                        monitoring=paragraphs[4], reassessment=paragraphs[4], disposition=paragraphs[4])
    elif module_id == "adult-arrhythmias" and len(paragraphs) == 10:
        # Only the bradycardia/pacing bullets, never add unrelated tachycardia
        # medication regimens from this multi-indication source.
        brady = [p for p in paragraphs if p.startswith("- **Bradycardia") or p.startswith("- **Pacing:")]
        boundary = [p for p in paragraphs if p.startswith("- These are ERC/RCUK2025")]
        sections.update(initial_actions="\n\n".join([paragraphs[0], *brady[1:]]), medications="\n\n".join(brady[:1]),
                        monitoring="\n\n".join([paragraphs[0], *boundary]), reassessment="\n\n".join(brady[1:]), disposition=paragraphs[7])
    return sections


def generate(payload):
    from therapeutic_plan_workflow import suggest, _sign, _metadata, _digest
    from clinical_note_support import validate_for_analysis
    if not isinstance(payload, dict) or not isinstance(payload.get("note"), dict):
        raise ValueError("flow requires a structured note")
    note = deepcopy(payload.get("note") or {})
    intent = payload.get("intent")
    context = payload.get("context")
    facts = payload.get("facts", {})
    if not isinstance(facts, dict) or set(facts) - {"allergy_status", "medication_status", "coexisting_diagnoses", "infusion_preparation"}:
        raise ValueError("invalid facts")
    for field in ("allergy_status", "medication_status"):
        if not isinstance(facts.get(field, "unknown"), str) or facts.get(field, "unknown") not in {"unknown", "reviewed_none", "documented"}:
            raise ValueError("invalid confirmed/unknown fact state")
    coexist = facts.get("coexisting_diagnoses", [])
    if not isinstance(coexist, list) or len(coexist) > 20 or any(not isinstance(v, str) or not 0 < len(v) <= 200 for v in coexist):
        raise ValueError("invalid coexisting diagnoses")
    if not isinstance(intent, dict) or set(intent) - {"query", "diagnosis"}:
        raise ValueError("invalid flow intent")
    entities = recognize(intent.get("query", ""))
    note_issues = validate_for_analysis(note)
    if any(i.get("severity") == "STOP" for i in note_issues):
        return {"blocked": True, "issues": note_issues, "plan": None,
                "flow": {"recognized": entities, "completeness": "missing_data"}}
    if entities["ambiguities"]:
        return {"blocked": True, "issues": [{"code": "FLOW_ENTITIES_AMBIGUOUS", "severity": "REVIEW", "message": "Clarify conflicting age, weight or medicine entities before using this request."}], "plan": None, "flow": {"recognized": entities, "completeness": "missing_data"}}
    diagnosis = intent.get("diagnosis")
    if diagnosis is None and entities["diagnosis"]:
        # Parsing is not physician confirmation. A FAST reference may show the
        # requested condition, but must remain a reference until established.
        diagnosis = {**entities["diagnosis"], "status": "hypothesis", "origin": "direct"}
    if (not isinstance(diagnosis, dict) or set(diagnosis) != {"label", "module_id", "status", "origin"}
            or not isinstance(diagnosis["label"], str) or not 0 < len(diagnosis["label"].strip()) <= 200
            or not isinstance(diagnosis["module_id"], str) or not re.fullmatch(r"[a-z0-9][a-z0-9:-]{0,100}", diagnosis["module_id"])
            or not isinstance(diagnosis["status"], str) or not isinstance(diagnosis["origin"], str)
            or diagnosis["status"] not in {"established", "hypothesis"}
            or diagnosis["origin"] not in {"direct", "episode"}):
        return {"blocked": True, "issues": [{"code": "FLOW_DIAGNOSIS_REQUIRED", "severity": "REVIEW", "message": "Establish or select the intended diagnosis; an unrecognized drug is not substituted."}], "plan": None, "flow": {"recognized": entities, "completeness": "reference"}}
    if entities["unknown_drug_request"]:
        return {"blocked": True, "issues": [{"code": "FLOW_DRUG_UNRECOGNIZED", "severity": "REVIEW", "message": "The requested drug has no recognized flow contract; no alternative medicine was selected."}], "plan": None, "flow": {"recognized": entities, "completeness": "partial_coverage"}}
    if entities["diagnosis"] and entities["diagnosis"]["module_id"] != diagnosis["module_id"]:
        raise ValueError("query diagnosis conflicts with selected diagnosis")
    if entities["age_years"] is not None:
        existing_age = note.get("encounter", {}).get("age", {})
        if existing_age.get("years") not in (None, entities["age_years"]) or existing_age.get("months") is not None:
            raise ValueError("query age conflicts with episode age")
        note["encounter"]["age"] = {"years": entities["age_years"], "months": None}
    if not isinstance(context, dict):
        raise ValueError("invalid context")
    context = deepcopy(context)
    if entities["weight_kg"] is not None:
        if context.get("weight_kg") not in (None, entities["weight_kg"]):
            raise ValueError("query weight conflicts with verified weight")
        context["weight_kg"] = entities["weight_kg"]
    selection = {"label": diagnosis["label"], "module_id": diagnosis["module_id"], "selection": "manual"}
    result = suggest({"note": note, "selection": selection, "context": context})
    if result["blocked"]:
        return {**result, "flow": {"recognized": entities, "completeness": "missing_data"}}
    plan = result["plan"]
    selected = _explicit_sections(diagnosis["module_id"], plan["population"])
    if any(selected.values()):
        plan["sections"] = selected
    missing = [{"code": "CLINICAL_PROFILE_INCOMPLETE", "field": "coverage", "message": "Canonical source excerpts are available, but no admitted complete individualized regimen profile exists for this case yet."}]
    if diagnosis["module_id"] == "acute-heart-failure":
        missing.extend([
            {"code":"AHF_LOOP_DIURETIC_REGIMEN","field":"medications","message":"The linked acute-heart-failure profile does not specify the initial loop-diuretic dose, adjustment for prior therapy, response-based repeat dosing or termination criteria."},
            {"code":"AHF_HEMODYNAMIC_SELECTION","field":"context","message":"Blood pressure, congestion, perfusion/shock and preload-dependent conditions must determine the applicable branch; the diagnosis label alone cannot select all treatments."},
            {"code":"AHF_INFUSION_LINK","field":"preparation","message":"Source-bound nitrate/vasopressor preparation and deterministic calculation must be connected for the selected indication/product; no unselected infusion has been calculated."}])
    if diagnosis["module_id"] == "acute-coronary-syndrome":
        missing.extend([
            {"code":"ACS_REPERFUSION_STRATEGY","field":"context","message":"Confirm primary PCI versus fibrinolysis eligibility and timing, bleeding risk and contraindications before selecting an antithrombotic regimen."},
            {"code":"ACS_ANTIPLATELET_REGIMEN","field":"medications","message":"A source-bound aspirin/P2Y12 loading and continuation regimen is not incorporated in this profile yet."},
            {"code":"ACS_ANTICOAGULATION_REGIMEN","field":"medications","message":"An indication-, strategy-, age-, renal- and weight-appropriate anticoagulant/fibrinolytic contract is not incorporated in this profile yet."}])
    if entities["drug"] == "isoprenaline":
        missing.append({"code": "ISOPRENALINE_PREPARATION_REQUIRED", "field": "preparation", "message": "The canonical bradycardia source supports an initial reference dose of 5 micrograms/min; a supported product, compatible preparation and final concentration remain required before a pump rate can be proposed."})
    infusion = _infusion(facts.get("infusion_preparation"), plan["reference_text"]) if entities["drug"] == "isoprenaline" else None
    if infusion:
        missing = [m for m in missing if m["code"] != "ISOPRENALINE_PREPARATION_REQUIRED"]
        plan["sections"]["medications"] += (f"\n\nPhysician-confirmed preparation: {infusion['preparation']['amount_mg']:g} mg "
            f"in a FINAL volume of {infusion['preparation']['final_volume_ml']:g} mL, "
            f"{infusion['preparation']['diluent']}; {infusion['concentration_mcg_ml']:g} micrograms/mL. "
            f"Canonical initial reference 5 micrograms/min = {infusion['rate_ml_h']:g} mL/h for THIS preparation only. "
            f"Product source: {infusion['preparation']['product_reference']}. "
            "Bridge while arranging pacing in the source's conditional bradycardia pathway; not an unconditional treatment order.")
    flow = {"diagnosis": diagnosis, "recognized": entities, "facts": facts, "flow_revision": revision(),
            "completeness": "reference" if diagnosis["status"] == "hypothesis" else "partial_coverage",
            "missing": missing, "alerts": evaluate_alerts(note, plan, facts),
            "source_updates": _source_updates(diagnosis["module_id"]), "tests": test_context(note)}
    if any(t["review_state"] == "pending_review" for t in flow["tests"]):
        flow["alerts"].append(_alert("TESTS_PENDING_REVIEW", "not_evaluable",
            "One or more reports lack a matching recorded acceptance; their text has not been converted into numeric calculation inputs.",
            "Review original, source, units and time/sample before using a dependent result.", sources=plan["source_refs"]))
    if infusion:
        flow["infusion"] = infusion
    plan["flow"] = flow
    # The visible alert snapshot is part of the same editable content exported
    # by the existing formatter; metadata is independently generation-signed.
    alert_text = "\n".join(f"[{a['state']}] {a['code']}: {a['message']} {a['action']}" for a in flow["alerts"])
    plan["sections"]["monitoring"] = (plan["sections"]["monitoring"] + "\n\n" + alert_text).strip()
    plan["suggested_content_digest"] = _digest(plan["sections"])
    plan["generation_token"] = _sign("therapy-draft-v1", _metadata(plan))
    proposed = deepcopy(note)
    proposed["therapeutic_plan"] = plan
    issues = validate_for_analysis(proposed)
    if any(i.get("severity") == "STOP" for i in issues):
        return {"blocked": True, "issues": issues, "plan": None, "flow": {"recognized": entities, "completeness": "missing_data"}}
    return {**result, "plan": plan, "flow": flow, "context_note": note}
