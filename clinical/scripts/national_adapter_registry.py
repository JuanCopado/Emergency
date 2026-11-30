"""Reusable national pharmacological adapter registry (INTL-03 / INTL-06).

A country gets product-level support by dropping ONE contract file into references/national-adapters/<CC>.json; no protocol, resolver
or profile is edited. Contracts list the verified source identifiers (SmPC / product information) that apply to that country only.
Nothing is extrapolated: a source listed for ES never resolves for PT, a centrally authorised (EMA) source resolves for EU/EEA
members as `eea_central_only` (national product information and availability still unverified), and any other country is
`not_evaluable`. Review-only: no route imports this module and it prescribes nothing.
"""
import glob
import json
from pathlib import Path

import intl03_layers

ROOT = Path(__file__).resolve().parents[1]
ADAPTER_DIR = ROOT / "references/national-adapters"
PROFILE_DIRS = (ROOT / "references/profile-candidates-v5", *(ROOT / f"references/profile-candidates-p1-batch{n}" for n in range(1, 5)))
EEA = frozenset("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO".split())
STATUSES = {"verified_national_sources_listed", "eea_central_authorisation"}
REQUIRED = ("country", "authority", "status", "sources", "extrapolation_to_other_countries")


def _tokens(source_id):
    return intl03_layers._tokens(source_id)


def classify(source_id):
    """('national', CC) | ('eea_central', None) | ('ambiguous', None) | ('not_product', None). Ambiguous = names two jurisdictions."""
    if source_id.startswith(("DGT-", "IMT-", "DGS-")):
        return "not_product", None
    tokens = _tokens(source_id)
    national = set()
    if "CIMA" in tokens:
        national.add("ES")
    if tokens & {"INFARMED", "INFOMED"} or "PT" in tokens:
        national.add("PT")
    if len(national) > 1:
        return "ambiguous", None
    if national:
        return "national", national.pop()
    if "EMA" in tokens:
        return "eea_central", None
    return "not_product", None


def derive_from_profiles(directories=PROFILE_DIRS):
    """The country contracts supported by data already in the repository: product sources cited by the candidate profiles."""
    sources = {"ES": set(), "PT": set(), "EEA": set(), "AMBIGUOUS": set()}
    paths = sorted(p for d in ([directories] if isinstance(directories, (str, Path)) else directories) for p in glob.glob(str(Path(d) / "*.json")))
    for path in paths:
        for source in json.loads(Path(path).read_text(encoding="utf-8")).get("primary_sources", []):
            kind, country = classify(source["id"])
            if kind == "national":
                sources[country].add(source["id"])
            elif kind == "eea_central":
                sources["EEA"].add(source["id"])
            elif kind == "ambiguous":
                sources["AMBIGUOUS"].add(source["id"])
    return {key: sorted(value) for key, value in sources.items()}


def build_contracts(directories=PROFILE_DIRS):
    derived = derive_from_profiles(directories)
    authority = {"ES": "AEMPS · CIMA", "PT": "INFARMED · Infomed"}
    contracts = {}
    for cc in ("ES", "PT"):
        contracts[cc] = {"country": cc, "authority": authority[cc], "status": "verified_national_sources_listed",
                         "sources": derived[cc], "extrapolation_to_other_countries": False,
                         "derivation": "product_source_ids_cited_by_review_only_profiles_not_adjudicated"}
    contracts["EEA"] = {"country": "EEA", "authority": "EMA (central authorisation)", "status": "eea_central_authorisation",
                        "sources": derived["EEA"], "members": sorted(EEA), "extrapolation_to_other_countries": False,
                        "national_product_information_verified": False,
                        "derivation": "ema_source_ids_cited_by_review_only_profiles_not_adjudicated"}
    contracts["unassigned_ambiguous_sources"] = derived["AMBIGUOUS"]
    return contracts


def validate_contract(contract):
    problems = [f"MISSING:{name}" for name in REQUIRED if name not in contract]
    if problems:
        return problems
    if contract["status"] not in STATUSES:
        problems.append("UNKNOWN_STATUS")
    if contract["extrapolation_to_other_countries"] is not False:
        problems.append("EXTRAPOLATION_ENABLED")
    if contract["status"] == "verified_national_sources_listed":
        if not (isinstance(contract["country"], str) and len(contract["country"]) == 2 and contract["country"].isupper()):
            problems.append("COUNTRY_CODE_INVALID")
        for source_id in contract["sources"]:
            kind, country = classify(source_id)
            if kind == "ambiguous":
                problems.append(f"AMBIGUOUS_SOURCE:{source_id}")
            elif kind == "national" and country != contract["country"]:
                problems.append(f"FOREIGN_SOURCE:{source_id}")
    if contract["status"] == "eea_central_authorisation":
        if contract.get("national_product_information_verified") is not False:
            problems.append("NATIONAL_VERIFICATION_CLAIMED")
        problems += [f"NOT_CENTRAL_SOURCE:{s}" for s in contract["sources"] if classify(s)[0] != "eea_central"]
    return problems


def load(directory=ADAPTER_DIR):
    """Every contract file in the directory, validated. A new country is a new file, nothing else."""
    contracts, problems = {}, {}
    for path in sorted(glob.glob(str(Path(directory) / "*.json"))):
        contract = json.loads(Path(path).read_text(encoding="utf-8"))
        key = Path(path).stem
        issues = validate_contract(contract) if isinstance(contract, dict) and "status" in contract else ["NOT_A_CONTRACT"]
        if issues:
            problems[key] = issues
        else:
            contracts[key] = contract
    return contracts, problems


def resolve(country_code, source_id, directory=ADAPTER_DIR):
    """Status of one product source for the declared country. Never inferred from language; never borrowed from another country."""
    contracts, _ = load(directory)
    national = contracts.get(country_code) if isinstance(country_code, str) else None
    if national and national["status"] == "verified_national_sources_listed" and source_id in national["sources"]:
        return {"status": "verified_national", "country": country_code, "source_id": source_id}
    central = contracts.get("EEA")
    if central and isinstance(country_code, str) and country_code in central.get("members", ()) and source_id in central["sources"]:
        return {"status": "eea_central_only", "country": country_code, "source_id": source_id,
                "national_product_information_verified": False}
    return {"status": "not_evaluable", "country": country_code, "source_id": source_id,
            "reason": "NO_VERIFIED_ADAPTER_SOURCE_FOR_THIS_COUNTRY"}


def coverage(directory=ADAPTER_DIR):
    contracts, problems = load(directory)
    national = sorted(k for k, v in contracts.items() if v["status"] == "verified_national_sources_listed")
    central = contracts.get("EEA", {}).get("members", [])
    return {"national_adapters": national, "eea_central_members": len(central),
            "countries_with_any_product_support": len(set(national) | set(central)), "problems": problems}


if __name__ == "__main__":
    import sys
    if "--write" in sys.argv:
        ADAPTER_DIR.mkdir(exist_ok=True)
        built = build_contracts()
        for key in ("ES", "PT", "EEA"):
            (ADAPTER_DIR / f"{key}.json").write_text(json.dumps(built[key], ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        (ROOT / "references/national-adapters-unassigned-sources.json").write_text(json.dumps({"sources": built["unassigned_ambiguous_sources"], "note": "Source ids that name two jurisdictions; assigned to none until verified"}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(coverage(), ensure_ascii=False))
