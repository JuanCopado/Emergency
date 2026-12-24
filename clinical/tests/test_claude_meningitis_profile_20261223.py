"""Claude Code revisions v2 and v3 of the adult meningitis profile (2026-12-23 and 2026-12-24): review-only vancomycin maximum in 24 h and community-acquired MRSA; the Gemini v1 file stays byte for byte."""
import hashlib
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402

PID = "tx-acute-bacterial-meningitis-adult"
MANIFEST = json.loads((ROOT / "references/claude-profile-revisions-20261223.json").read_text(encoding="utf-8"))
V2, REVISION = (r for r in MANIFEST["revisions"] if r["profile_id"] == PID)
DIRECTORY = ROOT / "references" / REVISION["dir"]
ROW = next(r for r in closure.p1_batches_report(batches=(2,))["profiles"] if r["profile_id"] == PID)
BASE, SECOND, CURRENT = (json.loads((DIRECTORY / name).read_text(encoding="utf-8")) for name in (REVISION["base_file"], V2["file"], REVISION["file"]))
MAX_24H_MG, MAX_24H_WITHOUT_LEVELS_MG = 4000, 3000
MRSA = "meningitis-community-mrsa-confirmed"
LINEZOLID = "ALR-SEROTONIN-LINEZOLID-AND-DANTROLENE-CCB"
ANSWER = "SÍ a SRM-01 a SRM-05"


def _medications(profile):
    return [m for s in profile["treatment_and_pharmacological_preparation"]["regimen_strata_mutually_exclusive"] for m in s["medications"]]


class MeningitisProfile(unittest.TestCase):
    def test_revision_is_hash_pinned_review_only_and_keeps_its_base(self):
        self.assertEqual((ROW["file"], ROW["structural_problems"], ROW["material_blockers"]), (REVISION["superseded_by_file"], [], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"]))
        for name, digest in ((REVISION["file"], REVISION["sha256"]), (V2["file"], V2["sha256"]), (REVISION["base_file"], REVISION["base_sha256"])):
            self.assertEqual(hashlib.sha256((DIRECTORY / name).read_bytes()).hexdigest(), digest, name)
        self.assertEqual((V2["superseded_by_file"], REVISION["supersedes_file"], REVISION["supersedes_sha256"]), (REVISION["file"], V2["file"], V2["sha256"]))
        note = CURRENT["claude_code_revision"]
        self.assertIn("NOT a Gemini delivery", note["authored_by"])
        self.assertIs(note["runtime_allowed"], False)
        self.assertEqual((note["owner_clinical_acceptance"], note["owner_response_literal"], note["owner_response_literal_v3"], REVISION["owner_response_literal"]), (REVISION["owner_clinical_acceptance"], "Si", ANSWER, ANSWER))
        for flag in ("runtime_allowed_in_pr152", "automatic_discharge_allowed", "iv_to_home_promotion_allowed"):
            self.assertIs(CURRENT[flag], False, flag)

    def test_every_regimen_with_vancomycin_states_the_maximum(self):
        regimens = [m["regimen"] for m in _medications(CURRENT) if "**Vancomicina IV" in m["regimen"]]
        self.assertEqual(len(regimens), 4)
        for regimen in regimens:
            for needle in ("`4 g`", "`3 g`", "24 h", "si no se pueden medir niveles", "función renal normal"):
                self.assertIn(needle, regimen)
        for needle in ("(máx `2 g/dosis`, `<= 10 mg/min`)", "**La carga cuenta en el total de las primeras 24 h**", "este perfil no propone más dosis: decisión de Infecciosas o UCI"):
            self.assertIn(needle, regimens[0])

    def test_boundary_cases_follow_the_accepted_arithmetic(self):
        cases = {c["case_id"]: c for c in CURRENT["test_cases"]}
        every_8h = cases["MEN-BND-03"]
        total = every_8h["input"]["weight_kg"] * every_8h["input"]["proposed_mg_per_kg"] * 24 // every_8h["input"]["interval_h"]
        self.assertGreater(total, MAX_24H_MG)
        self.assertIn(f"`{total} mg`", every_8h["expected"])
        for case_id, cap, allowed in (("MEN-BND-04", MAX_24H_MG, True), ("MEN-NEG-03", MAX_24H_WITHOUT_LEVELS_MG, False)):
            given, expected = cases[case_id]["input"], cases[case_id]["expected"]
            total = given["loading_dose_mg"] + given["proposed_dose_mg"]
            self.assertIs(given["vancomycin_levels_available"], cap == MAX_24H_MG)
            self.assertIs(total <= cap, allowed, case_id)
            self.assertIn(f"`{total} mg`", expected)
        given, expected = cases["MEN-NEG-03"]["input"], cases["MEN-NEG-03"]["expected"]
        left = MAX_24H_WITHOUT_LEVELS_MG - given["loading_dose_mg"]
        self.assertIn(f"Quedan `{left} mg`", expected)
        self.assertIn(f"`{left / given['weight_kg']} mg/kg`".replace(".", ","), expected)
        self.assertIn("el perfil no propone más dosis", cases["MEN-BND-05"]["expected"])

    def test_v2_changes_nothing_else_from_v1(self):
        old, new = json.loads(json.dumps(BASE)), json.loads(json.dumps(SECOND))
        for profile in (old, new):
            for key in ("profile_version", "self_review_disclosure", "claude_code_revision"):
                profile.pop(key, None)
        for before, after in zip(_medications(old), _medications(new), strict=True):
            if before["regimen"] != after["regimen"]:
                self.assertIn("**Vancomicina IV", before["regimen"])
                self.assertIn("MDV-0", after["regimen"])
                after["regimen"] = before["regimen"]
        matrix = new["international_clinical_core"]["guideline_discrepancy_resolution_matrix"]
        self.assertIn("la carga cuenta en las primeras 24 h (MDV-03, inferencia de seguridad)", matrix.pop()["evidence_based_resolution"])
        for old_list, new_list, added in ((old["primary_sources"], new["primary_sources"], 3), (old["required_inputs"], new["required_inputs"], 2), (old["test_cases"], new["test_cases"], 4),
                                          (old["monitoring_reassessment_and_disposition"]["monitoring"], new["monitoring_reassessment_and_disposition"]["monitoring"], 1)):
            self.assertEqual(len(new_list) - len(old_list), added)
            del new_list[len(old_list):]
        self.assertEqual(old, new)

    def test_record_and_app_text_state_the_accepted_limits(self):
        record = (ROOT.parent / V2["record"]).read_text(encoding="utf-8")
        for needle in ("MDV-01", "MDV-02", "MDV-03", "«Si»", "No autoriza la activación", "Inferencia de seguridad", "solo al adulto"):
            self.assertIn(needle, record)
        app = (ROOT.parent / "app/src/treatment-plans/sncB.ts").read_text(encoding="utf-8")
        self.assertIn("en meningitis del adulto con función renal normal 4 g, o 3 g si no se pueden medir niveles", app)

    def test_mrsa_stratum_states_every_accepted_option_and_limit(self):
        (stratum,) = (s for s in CURRENT["treatment_and_pharmacological_preparation"]["regimen_strata_mutually_exclusive"] if s["stratum_id"] == MRSA)
        for needle in ("SARM confirmado", "NO aplicar a niños", "asociada a la asistencia", "sensible a meticilina: sin pauta"):
            self.assertIn(needle, stratum["eligibility"])
        vancomycin, linezolid, specialist = stratum["medications"]
        for needle in ("SRM-01", "`2 g/dosis`", "`<= 10 mg/min`", "`15–20 mg/kg` c/8–12 h", "valle de `15–20 mg/L`", "al menos `14 días`", "sin estudios comparativos"):
            self.assertIn(needle, vancomycin["regimen"])
        for needle in ("`> 2 mg/L`", "contraindicada", "fracaso", "Decidir con Infecciosas"):
            self.assertIn(needle, linezolid["condition"])
        for needle in ("`600 mg` IV cada `12 h`", "FUERA DE FICHA", "guía británica de 2021 recomienda NO usarlo", "BLOQUEADO con IMAO", LINEZOLID, "opioides", "vasopresores", "ceftriaxona", "`28 días`"):
            self.assertIn(needle, linezolid["regimen"])
        self.assertIn("Solo si lo decide Infecciosas", specialist["condition"])
        self.assertIn("Sin pauta automática", specialist["regimen"])
        self.assertIn("NUNCA sola", specialist["regimen"])
        self.assertNotRegex(specialist["regimen"], r"\d\s*(mg|g)\b")
        references = {r["id"]: r["resolution"] for r in CURRENT["contraindications_and_resolved_dependencies"]["resolved_normalized_references"]}
        for needle in ("contraindicado con IMAO o en las 2 semanas siguientes", "opioides", "absolutamente necesario", "confusional"):
            self.assertIn(needle, references[LINEZOLID])

    def test_suspected_s_aureus_keeps_vancomycin_and_triggers_the_search_for_a_focus(self):
        suspected, isolated = CURRENT["monitoring_reassessment_and_disposition"]["reassessment"][-2:]
        for needle in ("no retirar la vancomicina hasta conocer la sensibilidad a meticilina", "racimos", "hemocultivos", "endocarditis", "SARM previo", "inyección de drogas", "traumatismo craneal penetrante"):
            self.assertIn(needle, suspected)
        for needle in ("repetir hemocultivos", "ecocardiograma", "Infecciosas", "RM de columna", "Neurocirugía", "prolongar", "Suspender dexametasona"):
            self.assertIn(needle, isolated)

    def test_mrsa_cases_follow_the_accepted_thresholds(self):
        cases = {c["case_id"]: c for c in CURRENT["test_cases"]}
        self.assertEqual(len(cases), len(CURRENT["test_cases"]))
        given, expected = cases["MEN-POS-03"]["input"], cases["MEN-POS-03"]["expected"]
        dose = given["weight_kg"] * given["proposed_mg_per_kg"]
        total = dose * 24 // given["interval_h"]
        self.assertLessEqual(total, MAX_24H_MG)
        self.assertIn(f"`{dose} mg`", expected)
        self.assertIn(f"`{total} mg`", expected)
        for case_id, above in (("MEN-BND-06", False), ("MEN-BND-07", True)):
            self.assertIs(cases[case_id]["input"]["vancomycin_mic_mg_l"] > 2, above)
            self.assertIs("linezolid" in cases[case_id]["expected"], above, case_id)
        for case_id in ("MEN-NEG-04", "MEN-NEG-05", "MEN-NEG-06"):
            self.assertTrue(cases[case_id]["expected"].startswith("BLOQUEO"), case_id)
        self.assertIn(LINEZOLID, cases["MEN-NEG-05"]["expected"])

    def test_v3_changes_nothing_else_from_v2(self):
        old, new = json.loads(json.dumps(SECOND)), json.loads(json.dumps(CURRENT))
        for profile in (old, new):
            for key in ("profile_version", "self_review_disclosure", "claude_code_revision"):
                profile.pop(key, None)

        def lists(profile):
            adapters, review = profile["national_pharmacological_and_regulatory_adapters"], profile["monitoring_reassessment_and_disposition"]
            return (profile["primary_sources"], profile["required_inputs"], profile["test_cases"], review["monitoring"], review["reassessment"],
                    profile["treatment_and_pharmacological_preparation"]["regimen_strata_mutually_exclusive"], profile["contraindications_and_resolved_dependencies"]["resolved_normalized_references"],
                    profile["international_clinical_core"]["guideline_discrepancy_resolution_matrix"], *(adapters[c]["verified_products"] for c in ("ES", "PT", "US")))
        for before, after, added in zip(lists(old), lists(new), (5, 3, 8, 1, 2, 1, 1, 2, 1, 1, 1), strict=True):
            self.assertEqual(len(after) - len(before), added)
            del after[len(before):]
        self.assertEqual(old, new)

    def test_mrsa_record_and_app_text_state_the_accepted_scope(self):
        record = (ROOT.parent / REVISION["record"]).read_text(encoding="utf-8")
        for needle in (*(f"SRM-0{i}" for i in range(1, 6)), f"«{ANSWER}»", REVISION["owner_question_literal"], "No autoriza la activación", "No incluye niños", "**No usar**"):
            self.assertIn(needle, record)
        app = (ROOT.parent / "app/src/treatment-plans/sncB.ts").read_text(encoding="utf-8")
        for needle in ("no retirar la vancomicina hasta conocer la sensibilidad a meticilina", "linezolid 600 mg IV cada 12 h", "Rifampicina nunca sola"):
            self.assertIn(needle, app)


if __name__ == "__main__":
    unittest.main()
