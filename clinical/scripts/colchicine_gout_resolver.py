"""Owner-confirmed acute gout colchicine rules (DEC-COLCHICINE-EU-US-01). Not wired to any route or profile.

Sources read on 2026-11-29: CIMA 78947 (Colchicina SEID 0,5 mg, revision December 2025) sections 3, 4.2, 4.3, 4.4,
4.5, 4.6 and 4.8. Portugal (Infomed med_id=2073 RCM, approved 30-09-2022, read 2026-11-30) applies only the
owner's DEC-PT-RCM-03 (hard block at CrCl < 30 mL/min Cockcroft-Gault; halve the dose from 30 to < 50) and
DEC-PT-RCM-04 (never antidiarrhoeals for colchicine diarrhoea: reduce or stop colchicine). The Portuguese regimen and
the remaining RCM PT guards are not decided, so no Portuguese regimen is returned.
"""
import math

CYP3A4_PGP_INHIBITORS = {"claritromicina", "eritromicina", "telitromicina", "itraconazol", "ketoconazol",
                         "indinavir", "nelfinavir", "ritonavir", "saquinavir"}
MYOPATHY = {"atorvastatina", "simvastatina", "pravastatina", "fluvastatina", "gemfibrozilo", "fenofibrato",
            "acido fenofibrico", "bezafibrato", "digoxina", "ciclosporina"}
CCB = {"verapamilo", "diltiazem"}
REQUIRED_FLAGS = ("hypersensitivity", "pregnancy", "breastfeeding", "hemodialysis", "severe_hepatic_impairment",
                  "severe_gi_disorder", "gastric_ulcer", "cardiac_disorder", "hematologic_dyscrasia")
BLOCK_CODES = {"hypersensitivity": "BLOCK_HYPERSENSITIVITY", "pregnancy": "BLOCK_PREGNANCY",
               "hemodialysis": "BLOCK_SEVERE_RENAL_OR_HD", "severe_hepatic_impairment": "BLOCK_SEVERE_HEPATIC",
               "severe_gi_disorder": "BLOCK_SEVERE_GI", "gastric_ulcer": "BLOCK_GASTRIC_ULCER",
               "cardiac_disorder": "BLOCK_CARDIAC_DISORDER", "hematologic_dyscrasia": "BLOCK_HEMATOLOGIC_DYSCRASIA"}
ES_PRODUCT, US_PRODUCT, COMBO, AGEPHA = "CIMA-78947", "US-0.6MG", "CIMA-47797", "EMA-COLCHICINE-AGEPHA-0.5MG"


def _num(value):
    return float(value) if isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value) else None


def _normal(name):
    return str(name).strip().lower().replace("á", "a").replace("é", "e").replace("í", "i").replace("ó", "o").replace("ú", "u")


PT_PRODUCT = "INFOMED-2073"
PT_DIARRHEA_RULE = {"code": "ALERT_DIARRHEA_REDUCE_OR_STOP_NO_ANTIDIARRHEAL", "kind": "precaution"}


def _resolve_pt(product, crcl_cg):
    """DEC-PT-RCM-03/04 only: renal block or 50 % reduction and the diarrhoea rule; never a Portuguese regimen."""
    if product != PT_PRODUCT:
        return {"status": "NOT_EVALUABLE_PRODUCT", "blocks": [], "regimen": None, "alerts": []}
    crcl = _num(crcl_cg)
    if crcl is None or crcl <= 0:
        return {"status": "NOT_EVALUABLE_MISSING_DATA", "blocks": [], "regimen": None, "alerts": [],
                "missing": ["crcl_cg"]}
    if crcl < 30:
        return {"status": "BLOCKED", "blocks": ["BLOCK_SEVERE_RENAL_OR_HD"], "regimen": None, "alerts": []}
    alerts = [PT_DIARRHEA_RULE]
    if crcl < 50:
        alerts.append({"code": "ALERT_PT_RENAL_HALVE_DOSE", "kind": "precaution"})
    return {"status": "NOT_EVALUABLE_PT_REGIMEN_NOT_DECIDED", "blocks": [], "regimen": None, "alerts": alerts}


def resolve(jurisdiction, product, age_years, crcl_cg, flags, inhibitor_days, concomitant=(), requested_dose_mg=None,
            indication="acute_gout"):
    """Return a structured outcome; never assumes a missing safety fact is negative.

    inhibitor_days: 'none' when there was no CYP3A4/P-gp inhibitor, or the days since the last one (0 = current).
    """
    if product == AGEPHA and indication == "acute_gout":
        return {"status": "BLOCKED", "blocks": ["BLOCK_AGEPHA_WRONG_INDICATION"], "regimen": None, "alerts": []}
    if product == COMBO:
        return {"status": "NOT_PURE_PRODUCT", "blocks": [], "regimen": None,
                "alerts": [{"code": "ALERT_COLCHIMAX_ANTICHOLINERGIC", "kind": "precaution"}]}
    if jurisdiction == "PT":
        return _resolve_pt(product, crcl_cg)
    if (jurisdiction, product) not in (("ES", ES_PRODUCT), ("US", US_PRODUCT)):
        return {"status": "NOT_EVALUABLE_PRODUCT", "blocks": [], "regimen": None, "alerts": []}
    age, crcl = _num(age_years), _num(crcl_cg)
    missing = [k for k in REQUIRED_FLAGS if not isinstance(flags.get(k), bool)]
    exposure = inhibitor_days if inhibitor_days == "none" else _num(inhibitor_days)
    if age is None or age <= 0 or crcl is None or crcl <= 0 or missing or exposure is None:
        return {"status": "NOT_EVALUABLE_MISSING_DATA", "blocks": [], "regimen": None, "alerts": [],
                "missing": (["age_years"] if age is None or age <= 0 else []) + (["crcl_cg"] if crcl is None or crcl <= 0 else []) + missing + (["inhibitor_days"] if exposure is None else [])}
    drugs = {_normal(d) for d in concomitant}
    blocks = [code for key, code in BLOCK_CODES.items() if flags[key]]
    if crcl < 30:
        blocks.append("BLOCK_SEVERE_RENAL_OR_HD")
    if (exposure != "none" and exposure <= 14) or drugs & CYP3A4_PGP_INHIBITORS:
        blocks.append("BLOCK_CYP3A4_PGP_14D_GENERAL")
    if product == ES_PRODUCT and (_num(requested_dose_mg) is not None and math.isclose(_num(requested_dose_mg), 0.25)):
        blocks.append("BLOCK_SPLIT_025_CIMA78947")
    if flags["breastfeeding"]:
        blocks.append("BLOCK_BREASTFEEDING_NOT_RECOMMENDED")
    blocks = sorted(set(blocks))
    if blocks:
        return {"status": "BLOCKED", "blocks": blocks, "regimen": None, "alerts": []}
    alerts = []
    if "azitromicina" in drugs:
        alerts.append({"code": "ALERT_AZITHROMYCIN_PGP", "kind": "interaction"})
    if drugs & CCB:
        alerts.append({"code": "ALERT_CCB_INTERACTION", "kind": "interaction"})
    if drugs & MYOPATHY:
        alerts.append({"code": "ALERT_MYOPATHY_COMBINATION", "kind": "interaction"})
    if "pomelo" in drugs:
        alerts.append({"code": "ALERT_GRAPEFRUIT", "kind": "interaction"})
    regimen = ({"first_mg": 1.0, "second_mg": 0.5, "second_after_h": 1, "tablet_mg": 0.5} if product == ES_PRODUCT
               else {"first_mg": 1.2, "second_mg": 0.6, "second_after_h": 1, "tablet_mg": 0.6})
    ceilings = None
    if product == ES_PRODUCT:
        reduced = age > 70 or crcl <= 50
        ceilings = {"max_24h_mg": 2.0, "max_4d_mg": 3.0 if reduced else 6.0, "washout_days": 3}
        if age > 70:
            alerts.append({"code": "ALERT_ELDERLY_PREFER_ALTERNATIVE", "kind": "precaution"})
        if crcl <= 50:
            alerts.append({"code": "ALERT_MODERATE_RENAL_REDUCE_OR_SPACE", "kind": "precaution"})
    return {"status": "REGIMEN_AVAILABLE", "blocks": [], "regimen": regimen, "ceilings": ceilings, "alerts": alerts}
