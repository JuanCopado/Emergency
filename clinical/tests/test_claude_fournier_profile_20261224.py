"""Claude Code revisions v4 and v5 of the necrotizing soft tissue infection profile (2026-12-24): review-only, linezolid with opioids and vancomycin dosing limits; the Gemini v3 file stays byte for byte."""
import hashlib
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402

PID = "tx-sjs-ten-and-necrotizing-soft-tissue-infection-fournier-adult"
ANSWER, ANSWER_V5 = "SÍ a FOU-01 a FOU-05", "SÍ a FOU-06 a FOU-09"
SEROTONIN = "ALR-SEROTONIN-LINEZOLID-AND-DANTROLENE-CCB"
MANIFEST = json.loads((ROOT / "references/claude-profile-revisions-20261223.json").read_text(encoding="utf-8"))
V4, REVISION = (r for r in MANIFEST["revisions"] if r["profile_id"] == PID)
DIRECTORY = ROOT / "references" / REVISION["dir"]
SRG = {r["supersedes_file"]: r["file"] for r in json.loads((ROOT / "references/claude-profile-revisions-20261224-sarm.json").read_text(encoding="utf-8"))["revisions"]}  # later revision, SRG-01 to SRG-05
ROW = next(r for r in closure.p1_batches_report(batches=(8,))["profiles"] if r["profile_id"] == PID)
BASE, FOURTH, CURRENT = (json.loads((DIRECTORY / name).read_text(encoding="utf-8")) for name in (REVISION["base_file"], V4["file"], REVISION["file"]))
RATE = "ALR-VANCOMYCIN-INFUSION-RATE-10MGMIN"
MAX_RATE_MG_MIN, MAX_MG_ML, HIGH_RISK_CAP_MG, CAP_MG = 10, 5, 3000, 2000


def _strata(profile):
    return profile["treatment_and_pharmacological_preparation"]["regimen_strata_mutually_exclusive"]


def _doses(text):
    return re.findall(r"\d[\d.,–/ ]*(?:mg/kg|mg/min|mg|g/0,5 g|g)\b|c/\d+ h|cada \d+ horas", text)


class FournierProfile(unittest.TestCase):
    def test_revision_is_hash_pinned_review_only_and_keeps_its_base(self):
        self.assertIs(MANIFEST["runtime_allowed"], False)
        self.assertEqual((ROW["file"], ROW["structural_problems"], ROW["material_blockers"]), (SRG[REVISION["superseded_by_file"]], [], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"]))
        for name, digest in ((REVISION["file"], REVISION["sha256"]), (V4["file"], V4["sha256"]), (REVISION["base_file"], REVISION["base_sha256"])):
            self.assertEqual(hashlib.sha256((DIRECTORY / name).read_bytes()).hexdigest(), digest, name)
        note = CURRENT["claude_code_revision"]
        self.assertIn("NOT a Gemini delivery", note["authored_by"])
        self.assertEqual((V4["superseded_by_file"], REVISION["supersedes_file"], REVISION["supersedes_sha256"]), (REVISION["file"], V4["file"], V4["sha256"]))
        self.assertEqual((note["owner_response_literal"], V4["owner_response_literal"]), (ANSWER, ANSWER))
        self.assertEqual((note["owner_response_literal_v5"], REVISION["owner_response_literal"]), (ANSWER_V5, ANSWER_V5))
        self.assertEqual([d.split(":")[0] for d in note["decisions_applied"]], [f"FOU-0{n}" for n in range(1, 10)])
        self.assertIs(note["runtime_allowed"], False)
        for flag in ("runtime_allowed", "runtime_allowed_in_pr152", "automatic_discharge_allowed", "iv_to_home_promotion_allowed"):
            self.assertIs(CURRENT[flag], False, flag)

    def test_linezolid_states_the_five_decisions(self):
        backbone, gram_positive = (m["regimen"] for m in _strata(CURRENT)[1]["medications"])
        self.assertIn("preferir Meropenem** a Piperacilina/Tazobactam", backbone)
        for needle in ("**Si recibe o va a recibir opioides, incluidas anestesia y analgesia, elegir (A)**",
                       "**CONTRAINDICADO con serotoninérgicos, incluidos ISRS, IRSN y todos los opioides, salvo que sea absolutamente necesario**",
                       "solo si vancomicina o clindamicina no pueden usarse, decidido con UCI o Infecciosas; evitar tramadol, petidina y metadona",
                       "hipertermia, hiperreflexia, descoordinación y deterioro cognitivo", "`Linezolid Normon CIMA 80679`",
                       "linezolid solo con control estrecho de la tensión arterial (FOU-05)"):
            self.assertIn(needle, gram_positive)
        alert = next(a for a in CURRENT["contraindications_and_resolved_dependencies"]["resolved_normalized_references"] if a["id"] == SEROTONIN)
        self.assertIn("contraindicado con IMAO o en las 2 semanas siguientes, sin excepción", alert["resolution"])

    def test_revoked_product_is_gone_from_the_clinical_text(self):
        clinical = {k: v for k, v in CURRENT.items() if k not in ("claude_code_revision", "self_review_disclosure")}
        self.assertNotIn("80027", json.dumps(clinical, ensure_ascii=False))
        self.assertIn("80027", json.dumps(BASE, ensure_ascii=False))
        source = next(s for s in CURRENT["primary_sources"] if s["id"] == "CIMA-80679-79295-LINEZOLID-IV")
        self.assertIn("`13,7 g` glucosa", source["product"])
        self.assertTrue(source["url"].endswith("/80679/FT_80679.html"))

    def test_cases_cover_opioid_maoi_exception_and_vasopressor(self):
        cases = {c["case_id"]: c for c in CURRENT["test_cases"]}
        self.assertEqual({c["case_id"] for c in FOURTH["test_cases"]} - {c["case_id"] for c in BASE["test_cases"]}, {"SJS-NEG-04", "SJS-NEG-05", "SJS-BND-02", "SJS-BND-03"})
        self.assertIn("CONTRAINDICADO", cases["SJS-NEG-04"]["expected"])
        self.assertIn("la excepción FOU-03 no se aplica", cases["SJS-NEG-05"]["expected"])
        self.assertIn("linezolid `600 mg` IV cada `12 h`, con vigilancia", cases["SJS-BND-02"]["expected"])
        self.assertIn("sin control estrecho de la tensión arterial", cases["SJS-BND-03"]["expected"])
        self.assertIn("sin Linezolid", cases["SJS-POS-01"]["expected"])

    def test_v4_changes_no_dose_and_nothing_else_differs_from_v3(self):
        old, new = json.loads(json.dumps(BASE)), json.loads(json.dumps(FOURTH))
        for before, after in zip(_strata(old)[1]["medications"], _strata(new)[1]["medications"], strict=True):
            self.assertTrue(_doses(before["regimen"]))
            self.assertEqual(_doses(before["regimen"]), _doses(after["regimen"]))
            after["regimen"] = before["regimen"]
        for profile in (old, new):
            for key in ("profile_version", "self_review_disclosure", "claude_code_revision"):
                profile.pop(key, None)
        for old_list, new_list, added, edited in (
                (old["primary_sources"], new["primary_sources"], 0, 1), (old["required_inputs"], new["required_inputs"], 0, 1), (old["test_cases"], new["test_cases"], 4, 2),
                (old["monitoring_reassessment_and_disposition"]["monitoring"], new["monitoring_reassessment_and_disposition"]["monitoring"], 1, 0),
                (old["contraindications_and_resolved_dependencies"]["resolved_normalized_references"], new["contraindications_and_resolved_dependencies"]["resolved_normalized_references"], 1, 1),
                (old["contraindications_and_resolved_dependencies"]["resolved_additional_alerts"], new["contraindications_and_resolved_dependencies"]["resolved_additional_alerts"], 0, 1),
                (old["international_clinical_core"]["guideline_discrepancy_resolution_matrix"], new["international_clinical_core"]["guideline_discrepancy_resolution_matrix"], 1, 1),
                (old["national_pharmacological_and_regulatory_adapters"]["ES"]["verified_products"], new["national_pharmacological_and_regulatory_adapters"]["ES"]["verified_products"], 0, 1),
                (old["national_pharmacological_and_regulatory_adapters"]["PT"]["verified_products"], new["national_pharmacological_and_regulatory_adapters"]["PT"]["verified_products"], 0, 1),
                (old["national_pharmacological_and_regulatory_adapters"]["US"]["verified_products"], new["national_pharmacological_and_regulatory_adapters"]["US"]["verified_products"], 1, 0)):
            self.assertEqual(len(new_list) - len(old_list), added)
            self.assertEqual(sum(a != b for a, b in zip(old_list, new_list)), edited)
            new_list[:] = old_list
        guard = "extrapolation_guard"
        old_pt, new_pt = (p["national_pharmacological_and_regulatory_adapters"]["PT"] for p in (old, new))
        self.assertEqual(old_pt[guard].replace("80027", "80679"), new_pt[guard])
        new_pt[guard] = old_pt[guard]
        self.assertEqual(old, new)

    def test_record_states_the_question_the_answer_and_the_open_points(self):
        record = (ROOT.parent / V4["record"]).read_text(encoding="utf-8")
        for needle in (V4["owner_question_literal"], ANSWER, "revocada el 25/01/2023", "**Sin pauta:**", "máximo de la carga de vancomicina en este perfil"):
            self.assertIn(needle, record)

    def test_v5_vancomycin_limits_match_the_arithmetic(self):
        gram_positive = _strata(CURRENT)[1]["medications"][1]["regimen"]
        self.assertNotIn("carga `25–30 mg/kg` `<= 10 mg/min`)", gram_positive)
        self.assertIn(f"máximo **`{HIGH_RISK_CAP_MG // 1000} g` con alto riesgo de SARM y `{CAP_MG // 1000} g` en el resto**", gram_positive)
        for grams in (CAP_MG // 1000, HIGH_RISK_CAP_MG // 1000):
            self.assertIn(f"`{grams * 1000 // MAX_RATE_MG_MIN} min` para `{grams} g`", gram_positive)
            self.assertIn(f"`>= {grams * 1000 // MAX_MG_ML} mL` para `{grams} g`", gram_positive)
        for needle in ("peso real, sin reducir por función renal", "sin retrasar la cirugía ni el betalactámico", "vigilancia cardíaca estrecha", "no sumarla, repetirla ni completarla",
                       "`15–20 mg/kg` c/8–12 h, máximo `2 g` por dosis"):
            self.assertIn(needle, gram_positive)
        cases = {c["case_id"]: c for c in CURRENT["test_cases"]}
        for case_id, cap in (("SJS-BND-04", HIGH_RISK_CAP_MG), ("SJS-BND-05", CAP_MG)):
            weight, expected = cases[case_id]["input"]["weight_kg"], cases[case_id]["expected"]
            self.assertEqual(cases[case_id]["input"]["high_mrsa_risk"], cap == HIGH_RISK_CAP_MG)
            self.assertIn(f"`{min(25 * weight, cap)} mg` (`25–30 mg/kg` = `{25 * weight}–{30 * weight} mg`", expected)
            self.assertIn(f"`{cap // MAX_RATE_MG_MIN} min` a `10 mg/min` y en `>= {cap // MAX_MG_ML} mL`", expected)
        weight = cases["SJS-BND-06"]["input"]["weight_kg"]
        self.assertIn(f"`{15 * weight}–{20 * weight} mg`, limitado a `{CAP_MG} mg` por dosis en `>= {CAP_MG // MAX_RATE_MG_MIN} min`", cases["SJS-BND-06"]["expected"])
        weight = cases["SJS-BND-07"]["input"]["weight_kg"]
        self.assertIn(f"`{25 * weight}–{min(30 * weight, CAP_MG)} mg` (`25–30 mg/kg` = `{25 * weight}–{30 * weight} mg`", cases["SJS-BND-07"]["expected"])
        self.assertIn(f"`{25 * weight // MAX_RATE_MG_MIN}–{min(30 * weight, CAP_MG) // MAX_RATE_MG_MIN} min`", cases["SJS-BND-07"]["expected"])
        self.assertIn("NO administrar una segunda carga ni completar", cases["SJS-NEG-06"]["expected"])
        self.assertIn(f"BLOQUEO `{RATE}`", cases["SJS-NEG-07"]["expected"])

    def test_v5_changes_only_vancomycin(self):
        old, new = json.loads(json.dumps(FOURTH)), json.loads(json.dumps(CURRENT))
        before, after = (_strata(p)[1]["medications"][1]["regimen"] for p in (old, new))
        head, tail = before.split("(`CIMA 85651`, carga `25–30 mg/kg` `<= 10 mg/min`) **+ Clindamicina")
        self.assertTrue(after.startswith(head) and after.endswith("**+ Clindamicina" + tail))
        _strata(new)[1]["medications"][1]["regimen"] = before
        for profile in (old, new):
            for key in ("profile_version", "self_review_disclosure", "claude_code_revision"):
                profile.pop(key)
        for path, added in ((("primary_sources",), 4), (("required_inputs",), 1), (("test_cases",), 6), (("monitoring_reassessment_and_disposition", "monitoring"), 1),
                            (("contraindications_and_resolved_dependencies", "resolved_normalized_references"), 1), (("international_clinical_core", "guideline_discrepancy_resolution_matrix"), 1)):
            old_list, new_list = old, new
            for key in path:
                old_list, new_list = old_list[key], new_list[key]
            self.assertEqual((new_list[:len(old_list)], len(new_list) - len(old_list)), (old_list, added), path)
            del new_list[len(old_list):]
        old_es, new_es = (p["national_pharmacological_and_regulatory_adapters"]["ES"]["verified_products"] for p in (old, new))
        self.assertEqual(new_es[2].replace(": `<= 5 mg/mL`, `<= 10 mg/min` y `>= 60 min`; máximo `2 g` por dosis de mantenimiento", ""), old_es[2])
        new_es[2] = old_es[2]
        self.assertEqual(old, new)

    def test_v5_loading_rule_agrees_with_the_sepsis_profile(self):
        sepsis_row = next(r for r in closure.p1_batches_report(batches=(2,))["profiles"] if r["profile_id"] == "tx-sepsis-septic-shock-adult")
        sepsis = (ROOT / "references/profile-candidates-p1-batch2" / sepsis_row["file"]).read_text(encoding="utf-8")
        for shared in ("Añadir ÚNICAMENTE si alto riesgo de SARM", "(máx **`3 g`** para la carga", "`200 min` para `2 g`, `300 min` para `3 g`", "máx `2 g` por dosis de mantenimiento"):
            self.assertIn(shared, sepsis)

    def test_v5_record_states_the_question_the_answer_and_the_open_points(self):
        record = (ROOT.parent / REVISION["record"]).read_text(encoding="utf-8")
        for needle in (REVISION["owner_request_literal"], REVISION["owner_question_literal"], ANSWER_V5, "**Sin definir:**", "**No verificado:**"):
            self.assertIn(needle, record)


if __name__ == "__main__":
    unittest.main()
