#!/usr/bin/env python3
"""Audit evidence coverage, freshness and normalized source provenance."""

import json
import sys
from datetime import date, datetime, timezone
from pathlib import Path

from validate_modules import validate as validate_modules


HIGH_RISK = {
    "acute-ischemic-stroke", "acute-coronary-syndrome", "pulmonary-embolism",
    "sepsis-shock", "arrhythmias-cardiac-arrest", "airway-rsi",
    "pediatric-emergencies", "pediatric-emergency-medications", "pediatric-iv-fluid-therapy", "pediatric-acute-asthma", "pediatric-airway-rsi", "pediatric-electrolyte-emergencies", "pediatric-blood-transfusion-major-hemorrhage", "pediatric-procedural-sedation", "pediatric-acute-respiratory-support", "pediatric-cns-infection", "pediatric-toxicology", "pediatric-dka", "pediatric-burns", "pediatric-sepsis", "pediatric-adrenal-crisis", "pediatric-hematology-oncology-emergencies", "pediatric-drowning-hypothermia", "pediatric-foreign-body-emergencies", "pediatric-hypertensive-emergency", "pediatric-major-trauma", "pediatric-head-injury", "pediatric-abdominal-surgical-emergencies", "obstetric-emergencies", "anticoagulation-reversal",
    "toxicology", "empiric-antibiotics", "sedoanalgesia",
    "medication-selection-safety", "clinical-image-interpretation",
    "tension-pneumothorax", "traumatic-intracranial-mass-effect",
    "trauma-major-hemorrhage", "status-epilepticus", "anaphylaxis",
    "diabetic-ketoacidosis-hhs", "sodium-emergencies", "potassium-emergencies",
    "calcium-magnesium-emergencies", "acute-respiratory-failure",
    "oxygen-therapy-emergency", "high-flow-nasal-oxygen", "noninvasive-ventilation",
    "vasoactive-inotrope-infusions", "icu-sedation-analgesia-infusions",
    "adult-arrhythmias", "adult-cardiac-arrest", "undifferentiated-shock",
    "pediatric-arrhythmias", "pediatric-cardiac-arrest", "pediatric-shock",
    "pediatric-status-epilepticus",
}

REQUIRED_SOURCE_FIELDS = {
    "source_id", "title", "organization", "source_type", "url",
    "persistent_id", "version", "publication_date", "last_verified",
    "language", "jurisdiction", "license_status", "provenance",
    "compound_identity", "modules",
}


def _review_days(priority: str, policy: dict, module_id: str = "") -> int:
    # Explicit owner-approved list of frameworks/stable references without dose or critical decision.
    if module_id and module_id in policy.get("stable_reference_modules", []):
        return int(policy.get("stable_reference_days", 30))
    # Explicit owner-approved window for a single module; its priority does not change.
    if module_id in policy.get("module_days", {}):
        return int(policy["module_days"][module_id])
    if priority == "high":
        return int(policy.get("high_risk_days", 30))
    if priority == "standard":
        return int(policy.get("standard_days", 90))
    return int(policy.get("low_change_days", 180))


def _unknown_stable_references(policy: dict, registry: dict) -> list[str]:
    lists = {"stable reference list": policy.get("stable_reference_modules", []),
             "module window list": policy.get("module_days", {})}
    unknown = {name: sorted(set(modules) - set(registry)) for name, modules in lists.items()}
    return [f"{name} has unknown modules: {modules}" for name, modules in unknown.items() if modules]


def _owner_extension_until(extension, checked: date, max_age: int) -> date | None:
    """Return the end date of a valid owner extension of a GREEN review window.

    An extension is an explicit, recorded owner decision. It never counts as an
    evidence review (``evidence_reviewed`` must be literally ``False``), it may
    not run longer than one further review window, and it must have been granted
    no later than one window after the original one expired.
    """
    if not isinstance(extension, dict):
        return None
    if extension.get("evidence_reviewed") is not False:
        return None
    if not all(
        str(extension.get(key, "")).strip()
        for key in ("granted_by", "owner_response_literal", "record", "limitations")
    ):
        return None
    try:
        granted = date.fromisoformat(extension.get("granted_on", ""))
        until = date.fromisoformat(extension.get("until", ""))
    except (TypeError, ValueError):
        return None
    if until < granted or (until - granted).days > max_age:
        return None
    if (granted - checked).days > 2 * max_age:
        return None
    return until


def _load_extensions(root: Path) -> dict:
    path = root / "references/evidence-review-extensions.json"
    if not path.is_file():
        return {}
    return json.loads(path.read_text(encoding="utf-8")).get("extensions", {})


def _record_overdue_green(message, extension, checked, max_age, today, errors, warnings):
    until = _owner_extension_until(extension, checked, max_age)
    if until is not None and today <= until:
        warnings.append(
            message
            + f"; green kept by owner extension until {until.isoformat()}"
            + " (evidence NOT re-reviewed; last_checked unchanged)"
        )
    else:
        errors.append(message + "; green cannot remain current past its review window")


def audit(root: Path, today: date | None = None):
    today = today or datetime.now(timezone.utc).date()
    manifest, module_errors = validate_modules(root)
    registry_doc = json.loads(
        (root / "references/evidence-registry.json").read_text(encoding="utf-8")
    )
    source_doc = json.loads(
        (root / "references/evidence-sources.json").read_text(encoding="utf-8")
    )
    registry = registry_doc.get("modules", {})
    policy = registry_doc.get("review_policy", {})
    extensions = _load_extensions(root)
    source_items = source_doc.get("sources", [])
    sources = {item.get("source_id"): item for item in source_items}
    module_sources = source_doc.get("module_sources", {})
    errors = list(module_errors)
    warnings = []

    if len(sources) != len(source_items):
        errors.append("normalized source catalog contains duplicate source_id values")

    unknown = sorted(set(registry) - set(manifest))
    if unknown:
        errors.append(f"registry has unknown modules: {unknown}")
    errors.extend(_unknown_stable_references(policy, registry))
    missing_high_risk = sorted(HIGH_RISK - set(registry))
    if missing_high_risk:
        errors.append(f"high-risk modules missing evidence records: {missing_high_risk}")

    for source_id, source in sources.items():
        if not source_id:
            errors.append("normalized source without source_id")
            continue
        missing_fields = sorted(REQUIRED_SOURCE_FIELDS - set(source))
        if missing_fields:
            errors.append(
                f"{source_id}: missing normalized source fields: {', '.join(missing_fields)}"
            )
        if not source.get("title"):
            errors.append(f"{source_id}: empty source title")
        if source.get("license_status") not in {"unknown", "verified", "restricted"}:
            errors.append(f"{source_id}: invalid license_status")

    manifest_ids = set(manifest)
    if set(module_sources) != manifest_ids:
        missing = sorted(manifest_ids - set(module_sources))
        extra = sorted(set(module_sources) - manifest_ids)
        if missing:
            errors.append(f"modules missing normalized source map: {', '.join(missing)}")
        if extra:
            errors.append(f"unknown modules in normalized source map: {', '.join(extra)}")

    for module_id, refs in module_sources.items():
        if not refs:
            errors.append(f"{module_id}: normalized source list is empty")
            continue
        for ref in refs:
            source_id = ref.get("source_id")
            if source_id not in sources:
                errors.append(f"{module_id}: unknown normalized source_id {source_id}")
                continue
            if module_id not in sources[source_id].get("modules", []):
                errors.append(
                    f"{module_id}: reverse source mapping missing in {source_id}"
                )
            if not ref.get("role") or not ref.get("claim_scope"):
                errors.append(f"{module_id}: incomplete source relationship metadata")

    for module_id, record in registry.items():
        status = record.get("status")
        if status not in {"green", "yellow", "red"}:
            errors.append(f"{module_id}: invalid evidence status")
        if not record.get("primary_source") or not record.get("stored_version"):
            errors.append(f"{module_id}: incomplete evidence identity")

        try:
            checked = date.fromisoformat(record.get("last_checked", ""))
        except ValueError:
            errors.append(f"{module_id}: invalid last_checked date")
            continue

        if checked > today:
            errors.append(f"{module_id}: last_checked is in the future ({checked.isoformat()})")
            continue

        max_age = _review_days(record.get("priority", ""), policy, module_id)
        age_days = (today - checked).days
        if age_days > max_age:
            message = (
                f"{module_id}: evidence review overdue "
                f"({age_days} days; limit {max_age}; status {status})"
            )
            if status == "green":
                _record_overdue_green(
                    message, extensions.get(module_id), checked, max_age, today, errors, warnings
                )
            else:
                warnings.append(message)

    absent = sorted(set(manifest) - set(registry))
    if absent:
        errors.append(f"modules missing evidence records: {', '.join(absent)}")

    counts = {
        status: sum(1 for item in registry.values() if item.get("status") == status)
        for status in ("green", "yellow", "red")
    }
    compound_count = sum(
        1 for item in sources.values() if item.get("compound_identity")
    )
    return {
        "audit_date": today.isoformat(),
        "total_modules": len(manifest),
        "registered": len(registry),
        "normalized_sources": len(sources),
        "compound_sources_pending_split": compound_count,
        "unregistered": len(absent),
        "status_counts": counts,
        "errors": errors,
        "warnings": warnings,
    }


if __name__ == "__main__":
    skill_root = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parents[1])
    result = audit(skill_root)
    print(json.dumps(result, indent=2, ensure_ascii=False))
    raise SystemExit(bool(result["errors"]))
