"""Claude Code revision v4 of the necrotizing soft tissue infection profile (2026-12-24): review-only, linezolid with opioids; the Gemini v3 file stays byte for byte."""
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
ANSWER = "SÍ a FOU-01 a FOU-05"
SEROTONIN = "ALR-SEROTONIN-LINEZOLID-AND-DANTROLENE-CCB"
MANIFEST = json.loads((ROOT / "references/claude-profile-revisions-20261223.json").read_text(encoding="utf-8"))
(REVISION,) = (r for r in MANIFEST["revisions"] if r["profile_id"] == PID)
DIRECTORY = ROOT / "references" / REVISION["dir"]
ROW = next(r for r in closure.p1_batches_report(batches=(8,))["profiles"] if r["profile_id"] == PID)
BASE, CURRENT = (json.loads((DIRECTORY / name).read_text(encoding="utf-8")) for name in (REVISION["base_file"], ROW["file"]))


def _strata(profile):
    return profile["treatment_and_pharmacological_preparation"]["regimen_strata_mutually_exclusive"]


def _doses(text):
    return re.findall(r"\d[\d.,–/ ]*(?:mg/kg|mg/min|mg|g/0,5 g|g)\b|c/\d+ h|cada \d+ horas", text)


class FournierProfile(unittest.TestCase):
    def test_revision_is_hash_pinned_review_only_and_keeps_its_base(self):
        self.assertIs(MANIFEST["runtime_allowed"], False)
        self.assertEqual((ROW["file"], ROW["structural_problems"], ROW["material_blockers"]), (REVISION["file"], [], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"]))
        for name, digest in ((REVISION["file"], REVISION["sha256"]), (REVISION["base_file"], REVISION["base_sha256"])):
            self.assertEqual(hashlib.sha256((DIRECTORY / name).read_bytes()).hexdigest(), digest, name)
        note = CURRENT["claude_code_revision"]
        self.assertIn("NOT a Gemini delivery", note["authored_by"])
        self.assertEqual((note["owner_response_literal"], REVISION["owner_response_literal"]), (ANSWER, ANSWER))
        self.assertEqual([d.split(":")[0] for d in note["decisions_applied"]], [f"FOU-0{n}" for n in range(1, 6)])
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
        self.assertEqual(set(cases) - {c["case_id"] for c in BASE["test_cases"]}, {"SJS-NEG-04", "SJS-NEG-05", "SJS-BND-02", "SJS-BND-03"})
        self.assertIn("CONTRAINDICADO", cases["SJS-NEG-04"]["expected"])
        self.assertIn("la excepción FOU-03 no se aplica", cases["SJS-NEG-05"]["expected"])
        self.assertIn("linezolid `600 mg` IV cada `12 h`, con vigilancia", cases["SJS-BND-02"]["expected"])
        self.assertIn("sin control estrecho de la tensión arterial", cases["SJS-BND-03"]["expected"])
        self.assertIn("sin Linezolid", cases["SJS-POS-01"]["expected"])

    def test_no_dose_changes_and_nothing_else_differs_from_v3(self):
        old, new = json.loads(json.dumps(BASE)), json.loads(json.dumps(CURRENT))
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
        record = (ROOT.parent / REVISION["record"]).read_text(encoding="utf-8")
        for needle in (REVISION["owner_question_literal"], ANSWER, "revocada el 25/01/2023", "**Sin pauta:**", "máximo de la carga de vancomicina en este perfil"):
            self.assertIn(needle, record)


if __name__ == "__main__":
    unittest.main()
