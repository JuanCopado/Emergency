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
