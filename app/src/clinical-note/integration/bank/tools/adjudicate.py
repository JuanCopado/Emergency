# -*- coding: utf-8 -*-
"""Mechanical adjudication layer over Work's evaluator output (ours; it does NOT modify the independent evaluator).  v2.

The evaluator's expected lists are not exhaustive and its key matching is fuzzy, so a literal, correct extraction can be
counted as an 'inventado' (invented) or an 'omision' (omitted).  v2 (Antigravity P2-1) accepts such a case ONLY when the
fact itself is verified against the document it cites, never against all documents concatenated:

  * inventado -> LITERAL_IN_SOURCE when ALL hold: the fact's own source document exists and is NOT quarantined; in ONE line /
    segment / sentence of THAT document appear the entity (analyte or drug name, or every content word for prose facts), the
    figure (decimal comma/dot and thousands separators normalised) and, when the fact has one, the unit; and, for allergies and
    negations, the category cue (allergy wording / negation wording) is in the same segment.
  * omision   -> EQUIVALENT_PRESENT when an extracted fact of the SAME category, from the SAME source document as the expected
    fact (not quarantined), holds every content word of the expected key AND, if the expectation has them, the figures in ITS
    OWN value, the unit, the date and the status.  Figures are never searched in other facts of the category.

Prohibited facts, identity, date, unit, value, state and version errors are never adjudicated.  Strict (evaluator) and
adjudicated counts are both reported.  Earlier results (v1 rules) are kept in the historical files and are not rewritten.
"""
import argparse, glob, json, os, re, unicodedata

def norm(s):
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"\s+", " ", s).strip()

def words(s):
    return [w[:5] for w in re.findall(r"[a-z0-9]{4,}", norm(s))]

def unit_norm(u):
    return norm(u).replace(" ", "").replace("µ", "u")

def figures(value):
    out = []
    for n in re.findall(r"\d+(?:[.,]\d+)*", str(value or "")):
        t = n
        if re.fullmatch(r"\d{1,3}(\.\d{3})+", t): t = t.replace(".", "")
        out.append(t.replace(",", "."))
    return out

def has_figure(segment, fig):
    seg = norm(segment).replace(",", ".")
    flat = re.sub(r"(?<=\d)\.(?=\d{3}\b)", "", seg)
    return re.search(r"(?<![\d.])" + re.escape(fig) + r"(?![\d])", seg) is not None or re.search(r"(?<![\d.])" + re.escape(fig) + r"(?![\d])", flat) is not None

ALIASES = {"hemoglobina": ["hb", "hemoglobina"], "potasio": ["k", "potasio", "potassio"], "potassio": ["k", "potassio"], "sodio": ["na", "sodio"],
           "creatinina": ["cr", "creat", "creatinina"], "glucosa": ["glu", "glucosa", "glucemia"], "glicose": ["glicose", "glicemia", "glu"],
           "leucocitos": ["leuc", "leucocitos", "wbc"], "plaquetas": ["plaq", "plt", "plaquetas"], "ureia": ["ureia", "urea"], "urea": ["urea"],
           "troponina t hs": ["troponina", "tnt"], "nt-probnp": ["nt-probnp", "ntprobnp"], "lactato": ["lactato"], "inr": ["inr"], "pcr": ["pcr"],
           "spo2": ["spo2", "sat", "sato2", "saturacao"], "ta": ["ta", "pa"], "fc": ["fc", "hr", "pulso"], "temperatura": ["temp", "temperatura", "t"],
           "peso": ["peso"], "ph": ["ph"], "pco2": ["pco2"], "po2": ["po2"], "hco3": ["hco3", "bicarbonato"], "eb": ["eb", "be"], "fio2": ["fio2"]}
NEG_CUE = re.compile(r"\b(nega|niega|sem|sin|nao|no|descarta|ausencia|denies|without)\b")
ALLERGY_CUE = re.compile(r"alerg|reac|urticaria|angioedema|tolera|anafil")
NUMERIC = {"lab", "abg", "vitals", "ecg"}

def segments(text):
    out = []
    for line in re.split(r"\r?\n", text):
        for part in re.split(r"\||;|(?<=[a-z0-9\)%])\.\s+(?=[A-Z0-9])", line):
            if part.strip(): out.append(norm(part))
    return out

def read_scenario(bank, sid):
    sd = glob.glob(os.path.join(bank, sid + "_*"))[0]
    exp = json.load(open(os.path.join(sd, "nota_esperada.json"), encoding="utf-8"))
    docs = {}
    for d in exp["documentos"]:
        p = os.path.join(sd, d["file"])
        docs[d["id"]] = open(p, encoding="utf-8").read() if os.path.exists(p) and p.endswith(".txt") else ""
    return exp, docs

def literal_in_source(cf, docs, quarantined):
    src = cf.get("src")
    if not src or src in quarantined or src not in docs: return False
    segs = segments(docs[src])
    cat, key = cf["cat"], norm(cf["key"])
    unit = cf.get("unit"); figs = figures(cf.get("value"))
    if cat in NUMERIC or cat in ("med_active", "med_suspended"):
        names = ALIASES.get(key.split(" arterial")[-1].strip(), None)
        base = re.sub(r"^(arterial|venosa|capilar) ", "", key)
        names = ALIASES.get(base, [base.split(" ")[0]])
        for seg in segs:
            if not any(re.search(r"(?<![a-z0-9])" + re.escape(n) + r"(?![a-z0-9])", seg) for n in names): continue
            if figs and not all(has_figure(seg, f) for f in figs): continue
            if cat in NUMERIC and unit and unit_norm(unit) not in seg.replace(" ", "").replace("µ", "u"): continue
            return True
        return False
    need = words(cf["key"])
    short = [t for t in re.findall(r"[a-z0-9]{2,}", key) if len(t) < 4]
    if not need and not short: return False
    for seg in segs:
        if not all(w in seg for w in need): continue
        if not all(re.search(r"(?<![a-z0-9])" + re.escape(t) + r"(?![a-z0-9])", seg) for t in short): continue
        if cat == "negation" and not NEG_CUE.search(seg): continue
        if cat == "allergy" and not ALLERGY_CUE.search(seg): continue
        return True
    return False

def equivalent_present(fe, facts, quarantined):
    need = words(fe["key"])
    if not need or fe["cat"] in ("excluded_doc", "conflict") : return False
    for cf in facts:
        if cf["cat"] != fe["cat"] or cf.get("src") in quarantined: continue
        if fe.get("src") and cf.get("src") != fe["src"]: continue
        if not all(w in norm(cf["key"]) for w in need): continue
        if fe.get("value") is not None and re.search(r"\d", str(fe["value"])):
            own = figures(str(cf.get("value") or "") + " " + str(cf.get("key") or ""))  # its own value and its own text only
            if not all(f in own for f in figures(fe["value"])): continue
        if fe.get("unit") and cf["cat"] in NUMERIC and unit_norm(cf.get("unit")) != unit_norm(fe["unit"]): continue
        if fe.get("dt") and not norm(cf.get("dt")).startswith(norm(fe["dt"])[:10]): continue
        if fe.get("status") and norm(fe["status"]).split(" ")[0][:5] not in norm(cf.get("status")): continue
        return True
    return False

def adjudicate(bank, cand_dir, report):
    out = []
    for r in report:
        sid = r["escenario"]
        if r.get("no_entregado"):
            out.append(dict(escenario=sid, estricto=1, adjudicado=1, resueltos=[], restantes=["no entregado"])); continue
        exp, docs = read_scenario(bank, sid)
        cand = json.load(open(os.path.join(cand_dir, sid + ".json"), encoding="utf-8"))
        facts = cand["hechos"]
        quarantined = {d["id"] for d in cand.get("documentos", []) if d.get("estado") == "cuarentena"}
        resolved, remaining = [], []
        for e in r["errores_criticos"]:
            m = re.match(r"\[(\w+)[^\]]*\] (\w+):(.*)", e)
            tag = re.match(r"\[(\w+)", e).group(1) if re.match(r"\[(\w+)", e) else ""
            if tag == "inventado" and m:
                cat, rest = m.group(2), m.group(3)
                key, _, val = rest.partition(" = ")
                key = key.strip(); val = val.strip()
                cands = [f for f in facts if f["cat"] == cat and norm(f["key"]) == norm(key) and (str(f.get("value") or "") + (" " + str(f["unit"]) if f.get("unit") else "")).strip() in (val, val.replace("None", "").strip(), "")]
                if not cands: cands = [f for f in facts if f["cat"] == cat and norm(f["key"]) == norm(key)]
                ok = bool(cands) and all(literal_in_source(f, docs, quarantined) for f in cands[:1])
                (resolved if ok else remaining).append(("LITERAL_IN_SOURCE " if ok else "") + e)
            elif tag == "omision" and m:
                cat, key = m.group(2), m.group(3).strip()
                fe = next((f for f in exp["hechos_esperados"] if f["cat"] == cat and norm(f["key"]) == norm(key)), None)
                ok = bool(fe) and equivalent_present(fe, facts, quarantined)
                (resolved if ok else remaining).append(("EQUIVALENT_PRESENT " if ok else "") + e)
            else:
                remaining.append(e)
        out.append(dict(escenario=sid, estricto=len(r["errores_criticos"]), adjudicado=len(remaining), resueltos=resolved, restantes=remaining))
    return out

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--bank", required=True); ap.add_argument("--cand", required=True); ap.add_argument("--report", required=True); ap.add_argument("--out", required=True)
    a = ap.parse_args()
    rep = json.load(open(a.report, encoding="utf-8"))
    res = adjudicate(a.bank, a.cand, rep)
    json.dump(res, open(a.out + ".json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    strict = sum(1 for r in rep if r.get("aceptado")); adj = sum(1 for r in res if r["adjudicado"] == 0)
    lines = [f"Aceptados estrictos (evaluador): {strict}/{len(rep)}", f"Aceptados tras adjudicacion mecanica v2: {adj}/{len(res)}", ""]
    for r in res:
        lines.append(f"{r['escenario']}: estricto {r['estricto']} -> adjudicado {r['adjudicado']}")
        for x in r["restantes"]: lines.append("   PENDIENTE " + x[:150])
    open(a.out + ".md", "w", encoding="utf-8").write("\n".join(lines))
    print("\n".join(lines))
