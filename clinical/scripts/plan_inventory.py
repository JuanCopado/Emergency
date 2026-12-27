"""Inventory required by point 6 of the global clinical contract of AGENTS.md: one row per canonical section and per procedure sheet.

It is an inventory, not a source: it creates no protocol, changes no dose or evidence status and activates nothing. Facts are read from the
repository on every run (canonical text, registry, app plan registries, decision paths, translations, candidate profiles). Judgements (type,
risk, proposed priority, plan scope) live in `references/plan-inventory-judgements.json`; the priority is a proposal that only the owner decides.

Regenerate with `python3 scripts/plan_inventory.py`; verify with `--check`.
"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT.parent / "app/src"
JUDGEMENTS = ROOT / "references/plan-inventory-judgements.json"
OUT = ROOT / "references/plan-inventory.json"
REPORT = ROOT / "qa/INVENTARIO_PLANES_20261227.md"
PEDIATRIC_SECTION = "pediatric-outpatient-medications"
STATES = ("PLAN COMPLETO", "SOLO GUÍA", "PENDIENTE", "NO APLICA PLAN")
TYPES = {"cuadro": "cuadro clínico", "transversal": "tratamiento o técnica transversal", "herramienta": "escala, herramienta o marco", "imagen": "interpretación de imagen"}
SHORT = 2500  # characters of canonical text; a signal for reading order, not a clinical threshold
DOSE = re.compile(r"\d\s?(?:mg|g|mcg|µg|micrograms?|IU|units?|mmol|mEq|mL)\b(?:/\w+)?")
MONITORING = re.compile(r"monitor|capnogr|pulsiox|SpO|vigilan", re.I)
FLOW_ALWAYS = ("adult-cardiac-arrest", "altered-consciousness", "anaphylaxis", "sedoanalgesia")  # dedicated flows of GuideReader.tsx, not behind import.meta.env.DEV


def _json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def frequent_modules():
    text = (APP / "treatment-plans/frequentCatalog.ts").read_text(encoding="utf-8")
    return re.findall(r"moduleId:\s*'([a-z0-9-]+)'", text)


def guide_keys():
    text = (APP / "clinical-guides/guidePlanKeys.ts").read_text(encoding="utf-8")
    return re.findall(r"^\s+'([a-z0-9-]+)',$", text, re.M)


def pediatric_plans():
    """Outpatient paediatric plans by condition (simulation only); all of them belong to one canonical section."""
    return [p["label"] for p in _json(APP / "pediatrics/conditionPlans.json")["plans"]]


def stale_copies(bodies):
    """App plans that keep a verbatim copy of a canonical section whose lines have since changed or grown."""
    found = {}
    for source in _json(APP / "treatment-plans/adultPlanSources.json"):
        reference = source.get("canonicalReference")
        if not reference:
            continue
        copy = [line for line in reference["body"].split("\n") if line.strip()]
        current = [line for line in bodies[reference["moduleId"]].split("\n") if line.strip()]
        if copy != current:
            found[reference["moduleId"]] = source["key"]
    return found


def section_state(ident, kind, plan, keys):
    if kind in ("imagen", "herramienta"):
        return "NO APLICA PLAN"
    if plan and plan["whole_section"]:
        return "PLAN COMPLETO"
    return "PENDIENTE" if plan or ident in keys or ident == PEDIATRIC_SECTION else "SOLO GUÍA"


def plan_gaps(ident, state, plan, keys, body):
    """Gaps of a section that can hold a plan."""
    gaps = []
    if plan and not plan["whole_section"]:
        gaps.append("plan solo para " + plan["scope"] + "; falta " + plan["missing"])
    elif plan and plan["missing"]:
        gaps.append(plan["missing"])
    if ident in keys and state != "PLAN COMPLETO":
        gaps.append("plan de referencia en simulación, sin cierre")
    if ident == PEDIATRIC_SECTION:
        gaps.append("%d planes ambulatorios por patología, en simulación, fuera de la acreditación C22" % len(pediatric_plans()))
    if state != "PLAN COMPLETO" and ident not in FLOW_ALWAYS:
        gaps.append("fuera de desarrollo solo hay un esquema breve, sin algoritmo")
    if not DOSE.search(body):
        gaps.append("sección sin cifras de dosis propias")
    if len(body) < SHORT:
        gaps.append("sección breve")
    return gaps


def section_rows(judged, guides, bodies):
    registry = _json(ROOT / "references/evidence-registry.json")["modules"]
    paths = _json(APP / "clinical-guides/decisionPaths.json")
    coverage = {m["module_id"]: m for m in _json(ROOT / "references/protocol-coverage-catalog-20261130.json")["modules"]}
    translations = {p.stem for p in (APP / "clinical-guides/clinicalTranslations").glob("*.json")}
    stale, keys, titles = stale_copies(bodies), set(guide_keys()), _titles()
    rows = []
    for guide in guides:
        ident = guide["id"]
        kind, priority, risk = judged["sections"][ident]
        plan = judged["plans"].get(ident)
        state = section_state(ident, kind, plan, keys)
        gaps = [] if state == "NO APLICA PLAN" else plan_gaps(ident, state, plan, keys, bodies[ident])
        if ident in stale:
            gaps.append("copia del canon desactualizada en `adultPlanSources.json`; la vista actual no la muestra")
        if registry[ident]["status"] != "green":
            gaps.append("evidencia en " + registry[ident]["status"])
        rows.append({
            "id": ident, "title": titles[ident], "source": guide["sourcePath"], "type": kind,
            "population": coverage[ident]["populations"],
            "evidence_status": registry[ident]["status"], "state": state, "risk": risk, "gaps": gaps, "proposed_priority": priority,
            "signals": {"has_dose_figures": bool(DOSE.search(bodies[ident])), "three_step_path": ident in paths, "draft_translation": ident in translations,
                        "simulation_plan": ident in keys, "review_only_profiles": coverage[ident]["candidate_profile_ids"]},
        })
    return rows


def procedure_population(judged, procedure, family):
    if family == "PROC-PED" or "PED" in procedure["level"]:
        return ["pediatric"]
    return ["neonatal"] if procedure["id"] in judged["neonatal_procedures"] else ["unspecified"]


def procedure_rows(judged, sheets):
    rows = []
    for procedure in _json(APP / "data/generatedProcedures.json"):
        ident = procedure["id"]
        family = ident.rsplit("-", 1)[0]
        sheet = sheets[ident]
        gaps = []
        if not MONITORING.search(" ".join(sheet["provenance"]["sections"].values())):
            gaps.append("no menciona monitorización")
        if sheet["rescue"] is None:
            gaps.append("sin apartado de rescate")
        rows.append({"id": ident, "title": procedure["name"], "source": procedure["sourcePath"], "level": procedure["level"],
                     "population": procedure_population(judged, procedure, family),
                     "evidence_status": sheet["status"].lower(), "state": "SOLO GUÍA", "risk": judged["procedure_families"][family], "gaps": gaps,
                     "proposed_priority": "P1" if ident in judged["procedures_p1"] else "P3" if ident in judged["procedures_p3"] else "P2"})
    return rows


def missing_rows(judged, bodies, sheets):
    """Conditions without a section of their own, with the sections or sheets that mention them."""
    corpus = {**bodies, **{i: s["name"] + " " + " ".join(s["provenance"]["sections"].values()) for i, s in sheets.items()}}
    rows = []
    for item in judged["without_section"]:
        pattern = re.compile(item["search"], re.I)
        hits = sorted(((len(pattern.findall(body)), ident) for ident, body in corpus.items()), key=lambda h: (-h[0], h[1]))
        hits = [ident for count, ident in hits if count]
        rows.append({"title": item["title"], "population": item["population"], "state": "PENDIENTE", "search": item["search"], "mentions": hits,
                     "review_only_profiles": item.get("profiles", []), "suggested_home": item["home"], "risk": item["risk"], "proposed_priority": item["priority"]})
    return rows


def build():
    judged = _json(JUDGEMENTS)
    guides = _json(APP / "data/generatedClinicalGuides.json")
    sheets = _json(APP / "data/generatedProcedureSheets.json")
    sheets = {s["procedure_id"]: s for s in (sheets if isinstance(sheets, list) else next(v for v in sheets.values() if isinstance(v, list)))}
    bodies = {g["id"]: g["sectionBody"] for g in guides}
    sections, rows, missing = section_rows(judged, guides, bodies), procedure_rows(judged, sheets), missing_rows(judged, bodies, sheets)
    return {"schema_version": "1.0", "generated_on": "2026-12-27", "status": "DERIVED_REVIEW_ONLY", "runtime_allowed": False,
            "clinical_status": "CLINICALLY_PENDING", "release_status": "NO_GO_CLINICAL_RELEASE", "priority_status": "PROPOSED_PENDING_OWNER",
            "totals": {"sections": len(sections), "section_states": dict(sorted(Counter(s["state"] for s in sections).items())),
                       "section_types": dict(sorted(Counter(s["type"] for s in sections).items())),
                       "open_section_priorities": dict(sorted(Counter(s["proposed_priority"] for s in sections if s["state"] in ("SOLO GUÍA", "PENDIENTE")).items())),
                       "procedures": len(rows), "procedure_priorities": dict(sorted(Counter(r["proposed_priority"] for r in rows).items())),
                       "without_section": len(missing), "without_section_priorities": dict(sorted(Counter(m["proposed_priority"] for m in missing).items()))},
            "accredited_plans": [{"plan": key, "section": ident, "scope": plan["scope"], "missing_in_section": plan["missing"]} for ident, plan in judged["plans"].items() for key in plan["keys"]],
            "pediatric_simulation_plans": pediatric_plans(),
            "first_batch_decision": judged["first_batch_decision"], "first_batch_proposed": judged["first_batch_proposed"], "sections": sections, "procedures": rows, "without_section": missing}


def _titles():
    return {k: v[0] for k, v in _json(APP / "clinical-guides/titles.json").items()}


def _population(values):
    names = {"adult": "adulto", "pediatric": "pediatría", "neonatal": "neonato", "pregnancy": "gestación", "unspecified": "sin declarar"}
    return " y ".join(names[v] for v in values)


def report(data):
    t, order = data["totals"], {"P1": 0, "P2": 1, "P3": 2, "—": 3}
    sections = sorted(data["sections"], key=lambda s: (order[s["proposed_priority"]], s["id"]))
    out = ["# Inventario de cuadros y procedimientos · 27/12/2026", "",
           "Punto 6 del contrato clínico global de `AGENTS.md`. Documento generado por `clinical/scripts/plan_inventory.py`; no editar a mano.",
           "`CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false`. No cambia canon, dosis, app ni estados de evidencia.", "",
           "**La prioridad es una propuesta. La decide el propietario.** El orden de la primera tanda ya está aceptado.", "", "## Resultado", "",
           "| Grupo | Total | PLAN COMPLETO | PENDIENTE | SOLO GUÍA | NO APLICA PLAN |", "|---|---|---|---|---|---|"]
    st = t["section_states"]
    out.append("| Secciones canónicas | %d | %s |" % (t["sections"], " | ".join(str(st.get(s, 0)) for s in ("PLAN COMPLETO", "PENDIENTE", "SOLO GUÍA", "NO APLICA PLAN"))))
    out.append("| Fichas de procedimiento | %d | 0 | 0 | %d | 0 |" % (t["procedures"], t["procedures"]))
    out.append("| Cuadros sin sección propia | %d | 0 | %d | 0 | 0 |" % (t["without_section"], t["without_section"]))
    fmt = lambda c: ", ".join("%s %d" % (k, v) for k, v in c.items())
    out += ["", "Prioridad propuesta: secciones sin plan completo, %s; procedimientos, %s; cuadros sin sección, %s." % (
                fmt(t["open_section_priorities"]), fmt(t["procedure_priorities"]), fmt(t["without_section_priorities"])), "",
            "## Cómo leerlo", "",
            "- **PLAN COMPLETO:** solo la estructura acreditada en la matriz C22 (09/12/2026), y solo si el plan cubre toda la sección en adulto. No significa validado.",
            "- **PENDIENTE:** hay plan para una parte de la sección o un plan de referencia en simulación sin cierre; o el cuadro no tiene sección propia.",
            "- **SOLO GUÍA:** hay texto canónico o ficha técnica, pero no plan.",
            "- **NO APLICA PLAN:** escala, herramienta, marco o interpretación de imagen. El contrato pide no llamarlas planes.",
            "- **Hechos:** se leen del repositorio en cada ejecución. **Juicio:** tipo, riesgo, prioridad y alcance de cada plan (`clinical/references/plan-inventory-judgements.json`), sin segundo lector.",
            "- Los déficits son señales mecánicas. «Sin cifras de dosis propias» puede ser correcto si la sección remite a otra. No sustituyen la lectura clínica de cada cuadro.",
            "- Los planes y el esquema de decisión de tres pasos solo se muestran en la versión de desarrollo. Cuatro secciones tienen flujo propio también fuera de ella: `adult-cardiac-arrest`, `altered-consciousness`, `anaphylaxis` y `sedoanalgesia`.", "",
            "## Primera tanda, orden aceptado", "",
            "Decisión `%s` del propietario, %s: «%s». Alcance: %s. No cubre: %s." % tuple(data["first_batch_decision"][k] for k in ("id", "date", "answer_literal", "scope", "not_covered")), "",
            "| Orden | Cuadro | Motivo |", "|---|---|---|"]
    out += ["| %d | %s | %s |" % (i, b["what"], b["why"]) for i, b in enumerate(data["first_batch_proposed"], 1)]
    out += ["", "## Los 18 planes acreditados el 09/12/2026", "", "Su acreditación de estructura no se reabre. La tabla dice qué queda fuera en la sección a la que pertenecen.", "",
            "| Plan | Sección | Alcance dentro de la sección | Queda fuera o pendiente |", "|---|---|---|---|"]
    out += ["| `%s` | `%s` | %s | %s |" % (p["plan"], p["section"], p["scope"], p["missing_in_section"]) for p in data["accredited_plans"]]
    out += ["", "Aparte, la app tiene %d planes pediátricos ambulatorios por patología, solo en simulación y fuera de esa acreditación: %s." % (
                len(data["pediatric_simulation_plans"]), "; ".join(data["pediatric_simulation_plans"]))]
    out += ["", "## Secciones canónicas", "", "| Prioridad | ID | Título | Tipo | Población | Estado | Evidencia | Riesgo principal | Déficits | Fuente |", "|---|---|---|---|---|---|---|---|---|---|"]
    out += ["| %s | `%s` | %s | %s | %s | %s | %s | %s | %s | `%s` |" % (s["proposed_priority"], s["id"], s["title"], TYPES[s["type"]], _population(s["population"]), s["state"],
            s["evidence_status"], s["risk"], "; ".join(s["gaps"]) or "—", s["source"].replace("clinical/modules/", "").replace("modules/", "")) for s in sections]
    out += ["", "## Cuadros sin sección propia", "",
            "Menciones: secciones o fichas donde aparece el término buscado, de más a menos. Una mención no es una pauta. La búsqueda usa términos concretos: puede dejar fuera sinónimos.", "",
            "| Prioridad | Cuadro | Población | Menciones | Perfil candidato, solo revisión | Sección o ubicación sugerida | Riesgo principal |", "|---|---|---|---|---|---|---|"]
    for m in sorted(data["without_section"], key=lambda m: (order[m["proposed_priority"]], m["title"])):
        shown = ", ".join("`%s`" % i for i in m["mentions"][:4]) + (" y %d más" % (len(m["mentions"]) - 4) if len(m["mentions"]) > 4 else "")
        out.append("| %s | %s | %s | %s | %s | %s | %s |" % (m["proposed_priority"], m["title"], _population(m["population"]), shown or "ninguna",
                   ", ".join("`%s`" % p for p in m["review_only_profiles"]) or "—", m["suggested_home"], m["risk"]))
    out += ["", "## Procedimientos", "",
            "Las %d fichas tienen los 14 apartados técnicos y están en amarillo. Ninguna tiene plan. Población: la que declara la ficha." % t["procedures"], "",
            "| Prioridad | ID | Procedimiento | Nivel | Población | Estado | Riesgo de la familia | Déficits | Fuente |", "|---|---|---|---|---|---|---|---|---|"]
    out += ["| %s | `%s` | %s | %s | %s | %s | %s | %s | `%s` |" % (r["proposed_priority"], r["id"], r["title"], r["level"], _population(r["population"]), r["state"], r["risk"],
            "; ".join(r["gaps"]) or "—", r["source"].split("modules/")[-1]) for r in sorted(data["procedures"], key=lambda r: (order[r["proposed_priority"]], r["id"]))]
    return "\n".join(out) + "\n"


def main(argv):
    data = build()
    texts = {OUT: json.dumps(data, ensure_ascii=False, indent=1) + "\n", REPORT: report(data)}
    if "--check" in argv:
        old = [p.name for p, text in texts.items() if not p.exists() or p.read_text(encoding="utf-8") != text]
        print("STALE: " + ", ".join(old) if old else "PASS plan inventory")
        return 1 if old else 0
    for path, text in texts.items():
        path.write_text(text, encoding="utf-8")
    print(json.dumps(data["totals"], ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
