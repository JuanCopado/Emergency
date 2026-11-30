"""INTL-03 view of a candidate profile: scientific evidence, national adapters and driving rules kept apart, by country.

Everything is derived from the source identifiers the profile already cites; no clinical content is created and nothing is
extrapolated between countries (INTL-06). Country, interface language and guideline provenance are independent: the
language of the profile text selects nothing. A jurisdiction without a verified national contract is not_evaluable.
"""
import re

JURISDICTIONS = ("ES", "PT", "US", "GB")
CORE_REQUIRED = ("guideline_discrepancy_resolution_matrix", "cross_jurisdiction_consultation")
_REGULATORY = ("DGT-", "IMT-")


def _tokens(source_id):
    return set(re.split(r"[-_/]", source_id.upper()))


def classify_source(source_id):
    """('scientific'|'national_product'|'regulatory_driving', jurisdictions)."""
    tokens = _tokens(source_id)
    if source_id.startswith(_REGULATORY):
        return "regulatory_driving", ("ES",) if source_id.startswith("DGT-") else ("PT",)
    if source_id.startswith("DGS-"):
        return "scientific", ("PT",)  # national clinical norm: scientific layer, tagged with its country
    jurisdictions = []
    if "CIMA" in tokens:
        jurisdictions.append("ES")
    if tokens & {"INFARMED", "INFOMED"} or "PT" in tokens:
        jurisdictions.append("PT")
    if "EMA" in tokens:
        jurisdictions += ["ES", "PT"]  # centrally authorised: valid in both, never in US/GB
    if jurisdictions:
        return "national_product", tuple(dict.fromkeys(jurisdictions))
    return "scientific", ()


def derive(profile):
    scientific, products, driving = [], {j: [] for j in JURISDICTIONS}, {j: [] for j in JURISDICTIONS}
    for source in profile.get("primary_sources", []):
        kind, countries = classify_source(source["id"])
        if kind == "scientific":
            scientific.append({"id": source["id"], "country_tag": list(countries)})
        elif kind == "national_product":
            for country in countries:
                products[country].append(source["id"])
        else:
            for country in countries:
                driving[country].append(source["id"])
    adapters = {j: {"product_contract_sources": products[j], "regulatory_sources": driving[j],
                    "status": "verified_sources_listed" if products[j] or driving[j] else "not_evaluable"} for j in JURISDICTIONS}
    present_core = [name for name in CORE_REQUIRED if profile.get("international_clinical_core", {}).get(name) is not None]
    return {"profile_id": profile["profile_id"], "scientific_evidence": scientific, "national_adapters": adapters,
            "extrapolation_between_countries": False, "language_selects_country": False,
            "core_pending": [name for name in CORE_REQUIRED if name not in present_core],
            "has_authored_layers": "international_clinical_core" in profile and "national_pharmacological_and_regulatory_adapters" in profile,
            "derivation": "from_candidate_source_ids_not_adjudicated"}


FAMILY_PREFIXES = {"EU": "europe", "EMA": "europe", "ES": "national_es", "PT": "national_pt", "NATIONAL": "national", "US": "united_states", "UK": "united_kingdom",
                   "INT": "international", "INTL": "international", "GLOBAL": "international", "WHO": "international"}
NON_ISSUER_PREFIXES = ("PRIOR",)  # a reading of the previous version of the same profile, not a guideline issuer
REQUIRED_ADAPTERS = ("ES", "PT", "US", "UK_REFERENCE")


def _families(positions):
    out = set()
    for key in positions:
        head = key.split("_", 1)[0].upper()
        if head in NON_ISSUER_PREFIXES:
            continue
        if head in FAMILY_PREFIXES:
            out.add(FAMILY_PREFIXES[head])
        else:
            out.add("unclassified:" + key)
    return out


def conformance(profile):
    """Per-rule result of the authored international layers against INTL-01..07. Reads structure only; clinical content is not judged."""
    core = profile.get("international_clinical_core") or {}
    adapters = profile.get("national_pharmacological_and_regulatory_adapters") or {}
    matrix = core.get("guideline_discrepancy_resolution_matrix") or []
    findings = {f"INTL-0{i}": [] for i in range(1, 8)}
    families = set()
    for entry in matrix:
        positions = entry.get("positions") or {}
        families |= {f for f in _families(positions) if not f.startswith("unclassified") and not f.startswith("national")}
        if not entry.get("topic") or not entry.get("evidence_based_resolution") or not positions:
            findings["INTL-02"].append("INCOMPLETE_MATRIX_ENTRY:" + str(entry.get("topic")))
        unclassified = [f for f in _families(positions) if f.startswith("unclassified")]
        if unclassified:
            findings["INTL-02"].append("POSITION_KEY_WITHOUT_ISSUER_FAMILY:" + ",".join(sorted(unclassified)))
    if len(families) < 2:
        findings["INTL-01"].append("FEWER_THAN_TWO_ISSUER_FAMILIES_IN_THE_MATRIX:" + ",".join(sorted(families)))
    if not matrix:
        findings["INTL-02"].append("EMPTY_DISCREPANCY_MATRIX")
    if not core or not adapters:
        findings["INTL-03"].append("A_LAYER_IS_MISSING")
    missing = [name for name in REQUIRED_ADAPTERS if name not in adapters]
    if missing:
        findings["INTL-04"].append("MISSING_ADAPTERS:" + ",".join(missing))
    for name, adapter in adapters.items():
        if not adapter.get("jurisdiction_label"):
            findings["INTL-04"].append("ADAPTER_WITHOUT_JURISDICTION_LABEL:" + name)
    consultation = core.get("cross_jurisdiction_consultation") or {}
    if consultation.get("enabled") is not True or not consultation.get("display_rule"):
        findings["INTL-05"].append("CONSULTATION_NOT_ENABLED_OR_WITHOUT_DISPLAY_RULE")
    if profile.get("cross_country_smpc_extrapolation_allowed", False) is not False:
        findings["INTL-06"].append("TOP_LEVEL_EXTRAPOLATION_FLAG_NOT_FALSE")
    for name in ("ES", "PT", "US"):
        adapter = adapters.get(name, {})
        if name in adapters and not (adapter.get("extrapolation_guard") or adapter.get("product_contract_status")):
            findings["INTL-06"].append("NO_EXTRAPOLATION_GUARD_OR_CONTRACT_STATUS:" + name)
    if profile.get("automatic_discharge_allowed") is not False or profile.get("iv_to_home_promotion_allowed") is not False:
        findings["INTL-07"].append("DISCHARGE_GUARD_CHANGED")
    return {"profile_id": profile["profile_id"], "findings": findings, "conforms": not any(findings.values())}
