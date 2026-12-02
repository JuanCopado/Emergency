"""Coverage of the canonical clinical modules by the assistance functions. Derived only; it creates no protocol and activates nothing.

For every module of the therapy catalog it records which canonical scales, formulas and drugs its text names, whether a reviewed flow
projection or a review-only candidate profile exists, whether a discharge template exists in the repository registry, and which
direct-answer (FAST) and TESTS calculators it could reach. A module with none of the profile layers is listed as a protocol gap: that list is the
work queue for new clinical content (Gemini) and for the owner's adjudication. Regenerate with `python3 scripts/protocol_coverage_catalog.py`.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
OUT = ROOT / "references/protocol-coverage-catalog-20261130.json"
# Closest canonical modules of each review-only candidate profile. Inference by clinical subject (most profiles carry no machine anchor);
# the test checks that every id exists, and a wrong mapping only misplaces a module in the gap list, it never activates anything.
PROFILE_MODULES = {
    "tx-cap-adult": ("empiric-antibiotics", "emergency-infectious-diseases"),
    "tx-pediatric-croup": ("croup",),
    "tx-acute-asthma-exacerbation-adult": ("acute-severe-asthma",),
    "tx-copd-exacerbation-adult": ("copd-exacerbation",),
    "tx-stemi-acute-phase-adult": ("acute-coronary-syndrome",),
    "tx-eap-acute-pulmonary-edema-adult": ("acute-heart-failure",),
    "tx-atrial-fibrillation-rvr-adult": ("adult-arrhythmias",),
    "tx-renal-colic-and-uti-adult": ("urologic-emergencies",),
    "tx-pulmonary-embolism-dvt-adult": ("pulmonary-embolism", "dvt"),
    "tx-syncope-ed-adult": ("syncope-falls-frailty",),
    "tx-ssti-cellulitis-abscess-adult": ("soft-tissue-infections",),
    # Gemini P1 batch 1 (review-only, PR157): the module ids are the existing canonical sections.
    "tx-upper-gi-bleeding-adult": ("upper-gi-bleeding",),
    "tx-anaphylaxis-adult-pediatric": ("anaphylaxis",),
    "tx-dka-hhs-adult": ("diabetic-ketoacidosis-hhs",),
    # Gemini P1 batches 2-4 (review-only, PR157)
    "tx-sepsis-septic-shock-adult": ("sepsis-shock",),
    "tx-acute-ischemic-stroke-adult": ("acute-ischemic-stroke",),
    "tx-status-epilepticus-adult-pediatric": ("status-epilepticus", "pediatric-status-epilepticus"),
    "tx-acute-bacterial-meningitis-adult": ("cns-infection",),
    "tx-severe-hyperkalemia-adult": ("potassium-emergencies",),
    "tx-nste-acs-adult": ("acute-coronary-syndrome",),
    "tx-ich-and-sah-adult": ("spontaneous-intracerebral-hemorrhage", "headache-sah"),
    "tx-acute-adrenal-crisis-adult": ("adrenal-crisis",),
    "tx-severe-symptomatic-hyponatremia-adult": ("sodium-emergencies",),
    "tx-acetaminophen-and-opioid-overdose-adult": ("toxicology",),
    "tx-bradyarrhythmia-and-tachyarrhythmia-adult": ("adult-arrhythmias",),
    "tx-major-trauma-hemorrhagic-shock-adult": ("trauma-major-hemorrhage",),
    # Gemini P1 batch 5 (review-only, PR157)
    "tx-hypertensive-emergency-and-aortic-dissection-adult": ("hypertensive-emergencies", "acute-aortic-syndrome"),
    "tx-acute-pancreatitis-and-cholangitis-adult": ("pancreatitis",),
    "tx-thyroid-storm-and-myxedema-coma-adult": ("thyroid-storm", "myxedema-coma"),
    "tx-pediatric-bronchiolitis-and-febrile-infant-sepsis": ("bronchiolitis", "febrile-infant-0-90-days", "pediatric-sepsis"),
    # Gemini P1 batch 6 (review-only, PR157)
    "tx-obstetric-emergencies-preeclampsia-eclampsia-pph": ("obstetric-emergencies",),
    "tx-acute-intra-abdominal-infection-appendicitis-diverticulitis-peritonitis-adult": ("acute-abdomen",),
    "tx-high-risk-acute-headache-gca-and-cvt-adult": ("headache-sah",),
    "tx-ophthalmic-and-ent-emergencies-aacg-and-severe-epistaxis-adult": ("ophthalmology-emergencies", "ent-emergencies"),
    # Gemini P1 batch 7 (review-only, PR157; registered version 38c7a8ed)
    "tx-febrile-neutropenia-and-tumor-lysis-syndrome-adult": ("hematology-oncology",),
    "tx-major-burns-and-smoke-inhalation-adult": ("major-burns",),
    "tx-rhabdomyolysis-and-hypercalcemia-of-malignancy-adult": ("rhabdomyolysis",),
    "tx-testicular-torsion-and-acute-urinary-retention-adult-pediatric": ("urologic-emergencies",),
    # Gemini P1 batch 8 (review-only, PR157; registry v5). Cirrhosis decompensation maps to no module on purpose: acute-liver-failure is a different condition.
    "tx-severe-agitation-serotonin-syndrome-and-nms-adult": ("psychiatric-emergencies",),
    "tx-sjs-ten-and-necrotizing-soft-tissue-infection-fournier-adult": ("dermatology-severe", "soft-tissue-infections"),
    "tx-acute-limb-ischemia-and-acute-mesenteric-ischemia-adult": ("acute-mesenteric-ischemia",),
    # Gemini P1 batches 9-10 (review-only, PR157; registry v7). Guillain-Barre/myasthenic crisis maps to no module on purpose: no canonical neuromuscular module exists.
    "tx-alcohol-withdrawal-delirium-tremens-and-wernicke-adult": ("alcohol-withdrawal",),
    "tx-open-fracture-compartment-syndrome-and-acute-spinal-cord-injury-adult": ("orthopedic-emergencies", "acute-spinal-cord-compression"),
    "tx-infective-endocarditis-and-septic-arthritis-adult": ("infective-endocarditis",),
    "tx-critical-toxicology-bb-ccb-tca-and-toxic-alcohols-adult": ("toxicology",),
    "tx-severe-accidental-hypothermia-and-heat-stroke-adult": ("environmental-emergencies",),
    "tx-cardiac-tamponade-tension-pneumothorax-and-fulminant-myocarditis-adult": ("cardiac-tamponade-pericardial-emergency", "tension-pneumothorax"),
    "tx-pediatric-critical-status-epilepticus-dka-and-intussusception": ("pediatric-status-epilepticus", "pediatric-dka"),
}
PROCEDURE_BUNDLES = ("procedures-pharmacology.md", "emergency-procedures-index.md", "emergency-procedures-visual.md", "emergency-procedures-physician-visual-index.md")


def _word(token, text):
    return re.search(r"(?<![a-z0-9])" + re.escape(token) + r"(?![a-z0-9])", text) is not None


def build():
    import load_module
    import therapeutic_plan_sources
    import clinical_formulas_api
    import clinical_scores_api
    import discharge_templates
    from therapeutic_test_calculations import SPECS as TESTS_SPECS

    registry = json.loads((ROOT / "calculators/registry.json").read_text(encoding="utf-8"))
    scales = {s["id"]: s["name"].lower() for s in registry["scales"]}
    formulas = {f["id"]: f["name"].lower() for f in registry["formulas"]}
    drugs = json.loads((ROOT.parent / "app/src/data/drugs.json").read_text(encoding="utf-8"))["drugs"]
    drug_names = {d["id"]: " ".join(str(d.get(k, "")) for k in ("id", "name", "generic")).lower() for d in drugs}
    flow_profiles = set(json.loads((ROOT / "references/therapeutic-flow-projections.json").read_text(encoding="utf-8"))["profiles"])
    candidates = {pid: list(modules) for pid, modules in PROFILE_MODULES.items()}
    discharge_ids = {t["template_id"] for t in discharge_templates.registry()["templates"]}
    fast_scores = {s["id"] for s in clinical_scores_api.catalog()["scores"]}
    fast_formulas = set(clinical_formulas_api.FORMULA_IDS)
    mapping = load_module.manifest(ROOT)
    entries = []
    for module in therapeutic_plan_sources.catalog()["modules"]:
        module_id = module["id"]
        source = mapping.get(module_id, "")
        text = load_module.load(ROOT, module_id).lower() if module_id in mapping else ""
        used_scales = sorted(i for i, n in scales.items() if _word(i, text) or (len(n) > 6 and n in text))
        used_formulas = sorted(i for i, n in formulas.items() if _word(i, text) or (len(n) > 6 and n in text))
        used_drugs = sorted(i for i, n in drug_names.items() if any(_word(t, text) for t in n.split() if len(t) > 3))
        candidate = sorted(pid for pid, modules in candidates.items() if module_id in modules)
        is_procedure = Path(source).name in PROCEDURE_BUNDLES
        has_flow = module_id in flow_profiles
        layers = {"flow_projection": has_flow, "review_only_candidate_profile": bool(candidate), "reference_only": bool(module.get("reference_only"))}
        entries.append({
            "module_id": module_id, "source": source, "populations": module.get("populations", []), "kind": "procedure" if is_procedure else "clinical",
            "layers": layers, "candidate_profile_ids": candidate,
            "calculators_named": {"scales": used_scales, "formulas": used_formulas},
            "reachable_by_fast": sorted(set(used_scales) & fast_scores) + sorted(set(used_formulas) & fast_formulas),
            "reachable_by_tests": sorted(set(used_formulas) & set(TESTS_SPECS)),
            "drugs_named": used_drugs,
            "discharge_template_in_repo": bool(discharge_ids & {t for t in discharge_ids if module_id in t}),
            "protocol_gap": not (has_flow or candidate or layers["reference_only"] or is_procedure),
        })
    entries.sort(key=lambda e: e["module_id"])
    gaps = [e["module_id"] for e in entries if e["protocol_gap"]]
    return {"schema_version": "1.0", "generated_on": "2026-11-30", "status": "DERIVED_REVIEW_ONLY", "runtime_enabled": False,
            "clinical_status": "CLINICALLY_PENDING", "release_status": "NO_GO_CLINICAL_RELEASE",
            "totals": {"modules": len(entries), "procedures": sum(e["kind"] == "procedure" for e in entries),
                       "with_flow_projection": sum(e["layers"]["flow_projection"] for e in entries),
                       "with_review_only_candidate_profile": sum(e["layers"]["review_only_candidate_profile"] for e in entries),
                       "reference_only": sum(e["layers"]["reference_only"] for e in entries),
                       "reachable_by_fast": sum(bool(e["reachable_by_fast"]) for e in entries),
                       "protocol_gaps": len(gaps)},
            "protocol_gap_module_ids": gaps, "modules": entries}


if __name__ == "__main__":
    OUT.write_text(json.dumps(build(), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(json.loads(OUT.read_text(encoding="utf-8"))["totals"]))
