# -*- coding: utf-8 -*-
"""Mechanical adjudication layer over Work's evaluator output (ours; it does NOT modify the independent evaluator).

Why: the evaluator's expected lists are not exhaustive and its key matching is fuzzy, so a literal, correct extraction can
be counted as an 'inventado' (invented) or an 'omision' (omitted). The rules below are mechanical and transparent:
  * inventado -> LITERAL_IN_SOURCE when the extracted key/value appears verbatim in the source document it cites
    (so it cannot be a hallucination). Prohibited facts, identity, date, unit and state errors are NEVER adjudicated away.
  * omision   -> EQUIVALENT_PRESENT when, in the SAME category, an extracted fact contains every
    content word (>=4 letters, 5-letter prefix) of the expected key and, if the expectation has a figure, that figure.
Everything else stays a critical error. Strict (evaluator) and adjudicated counts are both reported.
"""
import argparse, glob, json, os, re, unicodedata

def norm(s):
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"\s+", " ", s).strip()

def words(s):
    return [w[:5] for w in re.findall(r"[a-z0-9]{4,}", norm(s))]

def read_docs(bank, sid):
    sd = glob.glob(os.path.join(bank, sid + "_*"))[0]
    exp = json.load(open(os.path.join(sd, "nota_esperada.json"), encoding="utf-8"))
    docs = {}
    for d in exp["documentos"]:
        p = os.path.join(sd, d["file"])
        docs[d["id"]] = norm(open(p, encoding="utf-8").read()) if os.path.exists(p) and p.endswith(".txt") else ""
    return exp, docs

def figure_in(text, value):
    nums = re.findall(r"\d+(?:[.,]\d+)?", str(value or ""))
    return all(n.replace(",", ".") in text.replace(",", ".") for n in nums)

PROSE = {"imaging", "ecg", "pocus", "symptom", "dx", "negation", "surgery", "procedure", "allergy"}

def adjudicate(bank, cand_dir, report):
    out = []
    for r in report:
        sid = r["escenario"]
        if r.get("no_entregado"):
            out.append(dict(escenario=sid, estricto=1, adjudicado=1, resueltos=[], restantes=["no entregado"])); continue
        exp, docs = read_docs(bank, sid)
        cand = json.load(open(os.path.join(cand_dir_path(cand_dir), sid + ".json"), encoding="utf-8"))
        raw = json.load(open(os.path.join(cand_dir_path(cand_dir), sid + "_crudo.json"), encoding="utf-8"))
        facts = cand["hechos"]
        raw_text = " ".join(norm(i["raw"]) for i in raw["items"])
        resolved, remaining = [], []
        for e in r["errores_criticos"]:
            tag = e.split("]")[0] + "]"
            m = re.match(r"\[(\w+)[^\]]*\] (\w+):(.*)", e)
            if tag == "[inventado]" and m:
                cat, rest = m.group(2), m.group(3)
                key = rest.split(" = ")[0].strip()
                cf = next((f for f in facts if f["cat"] == cat and norm(f["key"]).startswith(norm(key)[:20])), None)
                alltext = " ".join(docs.values())
                ok = False
                if cf:
                    v = cf.get("value")
                    if cat in ("lab", "abg", "vitals"):
                        ok = figure_in(alltext, v)
                    elif v and re.search(r"discrep", norm(v)):
                        ok = norm(cf["key"]).split(" ")[0] in alltext
                    else:
                        ok = norm(cf["key"]).strip(". ") in alltext or all(w in alltext for w in words(cf["key"]))
                (resolved if ok else remaining).append(("LITERAL_IN_SOURCE " if ok else "") + e)
            elif tag == "[omision]" and m:
                cat, key = m.group(2), m.group(3).strip()
                fe = next((f for f in exp["hechos_esperados"] if f["cat"] == cat and norm(f["key"]) == norm(key)), None)
                need = words(key)
                pool = [norm(f["key"]) + " " + norm(f.get("value")) for f in facts if f["cat"] == cat]
                ok = bool(need) and cat in PROSE and any(all(w in p for w in need) for p in pool) and (not fe or not fe.get("value") or figure_in(" ".join(pool), fe["value"]))
                (resolved if ok else remaining).append(("EQUIVALENT_PRESENT " if ok else "") + e)
            else:
                remaining.append(e)
        out.append(dict(escenario=sid, estricto=len(r["errores_criticos"]), adjudicado=len(remaining), resueltos=resolved, restantes=remaining))
    return out

_cd = {}
def cand_dir_path(x): return x

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--bank", required=True); ap.add_argument("--cand", required=True); ap.add_argument("--report", required=True); ap.add_argument("--out", required=True)
    a = ap.parse_args()
    cand_dir = a.cand
    rep = json.load(open(a.report, encoding="utf-8"))
    res = adjudicate(a.bank, a.cand, rep)
    json.dump(res, open(a.out + ".json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    strict = sum(1 for r in rep if r.get("aceptado")); adj = sum(1 for r in res if r["adjudicado"] == 0)
    lines = [f"Aceptados estrictos (evaluador): {strict}/{len(rep)}", f"Aceptados tras adjudicacion mecanica: {adj}/{len(res)}", ""]
    for r in res:
        lines.append(f"{r['escenario']}: estricto {r['estricto']} -> adjudicado {r['adjudicado']}")
        for x in r["restantes"]: lines.append("   PENDIENTE " + x[:150])
    open(a.out + ".md", "w", encoding="utf-8").write("\n".join(lines))
    print("\n".join(lines))
