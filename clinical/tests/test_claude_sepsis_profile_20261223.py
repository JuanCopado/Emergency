"""Claude Code revisions v5, v6 and v7 of the sepsis profile: review-only, vancomycin infusion time, loading-dose cap, single load and weight basis for the initial crystalloid; the Gemini v4 file stays byte for byte."""
import hashlib
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402

PID = "tx-sepsis-septic-shock-adult"
RATE = "ALR-VANCOMYCIN-INFUSION-RATE-10MGMIN"
MANIFEST = json.loads((ROOT / "references/claude-profile-revisions-20261223.json").read_text(encoding="utf-8"))
V5, V6, REVISION = (r for r in MANIFEST["revisions"] if r["profile_id"] == PID)
DIRECTORY = ROOT / "references" / REVISION["dir"]
SRG = {r["supersedes_file"]: r["file"] for r in json.loads((ROOT / "references/claude-profile-revisions-20261224-sarm.json").read_text(encoding="utf-8"))["revisions"]}  # later revision, SRG-01 to SRG-05
ROW = next(r for r in closure.p1_batches_report(batches=(2,))["profiles"] if r["profile_id"] == PID)
BASE, FIFTH, SIXTH, CURRENT = (json.loads((DIRECTORY / name).read_text(encoding="utf-8")) for name in (REVISION["base_file"], V5["file"], V6["file"], REVISION["file"]))
MAX_RATE_MG_MIN, MIN_MINUTES, LOADING_CAP_MG, MAINTENANCE_CAP_MG = 10, 60, 3000, 2000


def _medications(profile):
    return profile["treatment_and_pharmacological_preparation"]["regimen_strata_mutually_exclusive"][0]["medications"]


def _minutes(dose_mg):
    return max(MIN_MINUTES, dose_mg // MAX_RATE_MG_MIN)


class SepsisProfile(unittest.TestCase):
    def test_revision_is_hash_pinned_review_only_and_keeps_its_base(self):
        self.assertIs(MANIFEST["runtime_allowed"], False)
        self.assertIn("NOT Gemini deliveries", MANIFEST["provenance"])
        self.assertEqual((ROW["file"], ROW["structural_problems"], ROW["material_blockers"]), (SRG[REVISION["superseded_by_file"]], [], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"]))
        for name, digest in ((REVISION["file"], REVISION["sha256"]), (V6["file"], V6["sha256"]), (V5["file"], V5["sha256"]), (REVISION["base_file"], REVISION["base_sha256"])):
            self.assertEqual(hashlib.sha256((DIRECTORY / name).read_bytes()).hexdigest(), digest, name)
        for older, newer in ((V5, V6), (V6, REVISION)):
            self.assertEqual((older["superseded_by_file"], newer["supersedes_file"], newer["supersedes_sha256"]), (newer["file"], older["file"], older["sha256"]))
        note = CURRENT["claude_code_revision"]
        self.assertIn("NOT a Gemini delivery", note["authored_by"])
        self.assertEqual((note["owner_clinical_acceptance"], note["owner_response_literal"], note["owner_response_literal_v6"], note["owner_response_literal_v7"]), (REVISION["owner_clinical_acceptance"], "Si", V6["owner_response_literal"], REVISION["owner_response_literal"]))
        for flag in ("runtime_allowed", "runtime_allowed_in_pr152", "automatic_discharge_allowed", "iv_to_home_promotion_allowed"):
            self.assertIs(CURRENT[flag], False, flag)

    def test_infusion_time_is_the_longer_of_sixty_minutes_and_ten_mg_per_minute(self):
        self.assertEqual([_minutes(dose) for dose in (500, 1000, 2000, 3000)], [60, 100, 200, 300])
        regimen = _medications(CURRENT)[1]["regimen"]
        for needle in ("**`<= 10 mg/min`** y **`>= 60 min`**, lo que dure más", "`100 min` para `1 g`", "`200 min` para `2 g`", "`300 min` para `3 g`"):
            self.assertIn(needle, regimen)
        alert = next(a for a in CURRENT["contraindications_and_resolved_dependencies"]["resolved_additional_alerts"] if a["id"] == RATE)
        self.assertIn("lo que dure más (`100 min` por gramo a `10 mg/min`)", alert["resolution"])
        clinical = json.dumps({k: v for k, v in CURRENT.items() if k != "claude_code_revision"}, ensure_ascii=False)
        for stale in ("120–200 min", "`>= 60 min` para `1 g`", "`>= 60 min` por gramo"):
            self.assertIn(stale, json.dumps(BASE, ensure_ascii=False))
            self.assertNotIn(stale, clinical)

    def test_loading_and_maintenance_caps_are_separate(self):
        regimen = _medications(CURRENT)[1]["regimen"]
        self.assertIn("máx **`3 g`** para la carga, ASHP/IDSA 2020", regimen)
        self.assertIn("máx `2 g` por dosis de mantenimiento según FT CIMA", regimen)
        source = next(s for s in CURRENT["primary_sources"] if s["id"] == "ASHP-IDSA-PIDS-SIDP-2020-VANCOMYCIN")
        self.assertEqual(source["doi"], "10.1093/ajhp/zxaa036")
        self.assertIn("máximo 3.000 mg; B-II", source["verified_locator"])

    def test_boundary_cases_follow_the_accepted_arithmetic(self):
        cases = {case["case_id"]: case for case in CURRENT["test_cases"]}
        for case_id in ("SEP-BND-01", "SEP-BND-03"):
            given, expected = cases[case_id]["input"], cases[case_id]["expected"]
            self.assertLess(given["proposed_infusion_min"], _minutes(given["vancomycin_dose_mg"]))
            self.assertIn(f"BLOQUEO `{RATE}`: `{given['vancomycin_dose_mg']} mg` requiere `>= {_minutes(given['vancomycin_dose_mg'])} min`", expected)
        for case_id, per_kg, cap in (("SEP-BND-04", (25, 30), LOADING_CAP_MG), ("SEP-BND-05", (15, 20), MAINTENANCE_CAP_MG)):
            low, high = (cases[case_id]["input"]["weight_kg"] * dose for dose in per_kg)
            self.assertGreater(high, cap)
            self.assertIn(f"`{low}–{high} mg`", cases[case_id]["expected"])
            self.assertIn(f"`{cap} mg`", cases[case_id]["expected"])
            self.assertIn(f"`>= {_minutes(cap)} min`", cases[case_id]["expected"])

    def test_v5_changes_nothing_else_from_v4(self):
        changed = {"profile_version", "self_review_disclosure", "primary_sources", "treatment_and_pharmacological_preparation", "contraindications_and_resolved_dependencies",
                   "test_cases", "international_clinical_core", "claude_code_revision"}
        self.assertEqual({k for k in FIFTH if FIFTH[k] != BASE.get(k)}, changed)
        current, base = json.loads(json.dumps(FIFTH)), json.loads(json.dumps(BASE))
        for profile in (current, base):
            _medications(profile)[1]["regimen"] = ""
            alerts = profile["contraindications_and_resolved_dependencies"]["resolved_additional_alerts"]
            next(a for a in alerts if a["id"] == RATE)["resolution"] = ""
        for key in ("treatment_and_pharmacological_preparation", "contraindications_and_resolved_dependencies"):
            self.assertEqual(current[key], base[key], key)
        kept = {case["case_id"]: case for case in FIFTH["test_cases"]}
        self.assertEqual([kept[case["case_id"]] for case in BASE["test_cases"]], BASE["test_cases"])
        sources = {s["id"]: s for s in FIFTH["primary_sources"]}
        self.assertEqual([s["id"] for s in BASE["primary_sources"] if sources[s["id"]] != s], ["CIMA-73785-85651"])
        matrix = FIFTH["international_clinical_core"]["guideline_discrepancy_resolution_matrix"]
        self.assertEqual(matrix[:-1], BASE["international_clinical_core"]["guideline_discrepancy_resolution_matrix"])
        self.assertIn("queda registrado y no se aplica", matrix[-1]["evidence_based_resolution"])

    def test_v6_changes_only_the_overlap_with_infected_pancreatic_necrosis(self):
        old, new = json.loads(json.dumps(FIFTH)), json.loads(json.dumps(SIXTH))
        for profile in (old, new):
            for key in ("profile_version", "claude_code_revision", "self_review_disclosure"):
                profile.pop(key)
        added = [item for item in new["required_inputs"] if item not in old["required_inputs"]]
        self.assertEqual(len(added), 1)
        new["required_inputs"].remove(added[0])
        entry = new["international_clinical_core"]["guideline_discrepancy_resolution_matrix"].pop()
        self.assertIn("NSV-01", entry["evidence_based_resolution"])
        extra = {c["case_id"]: c for c in new["test_cases"] if c not in old["test_cases"]}
        self.assertEqual(set(extra), {"SEP-BND-06", "SEP-NEG-04"})
        new["test_cases"] = [c for c in new["test_cases"] if c["case_id"] not in extra]
        before, after = (_medications(p)[1]["regimen"] for p in (old, new))
        self.assertTrue(after.startswith(before))
        for needle in ("los `3 g` valen solo por el alto riesgo de SARM", "carga máxima `2 g` en `200 min` (NSV-01)", "**Una sola carga:**", "ni repetirla o completarla si ya se administró", "(NSV-02)"):
            self.assertIn(needle, after[len(before):])
        _medications(new)[1]["regimen"] = before
        self.assertEqual(old, new)
        weight = extra["SEP-BND-06"]["input"]["weight_kg"]
        self.assertIn(f"`{25 * weight}–{30 * weight} mg`, limitada a `{MAINTENANCE_CAP_MG} mg` en `{_minutes(MAINTENANCE_CAP_MG)} min`", extra["SEP-BND-06"]["expected"])
        self.assertIn("NO administrar una segunda carga ni completar", extra["SEP-NEG-04"]["expected"])

    def test_v7_changes_only_the_weight_basis_of_the_initial_crystalloid(self):
        old, new = json.loads(json.dumps(SIXTH)), json.loads(json.dumps(CURRENT))
        for profile in (old, new):
            for key in ("profile_version", "claude_code_revision", "self_review_disclosure"):
                profile.pop(key)
        before, after = json.dumps(old, ensure_ascii=False), json.dumps(new, ensure_ascii=False)
        added = " Calcular con el peso real; con el ajustado o ideal si IMC >30 kg/m² (SSC 2026)."
        self.assertEqual((before.count(added), after.count(added)), (0, 1))
        self.assertEqual(after.replace(added, ""), before)
        fluids = next(line for line in after.split('", "') if "**FLUIDOTERAPIA" in line)
        self.assertIn("**`30 mL/kg`**", fluids)
        self.assertTrue(fluids.endswith(added))

    def test_both_profiles_state_the_same_overlap_rule(self):
        batch5 = ROOT / "references/profile-candidates-p1-batch5"
        row = next(r for r in closure.p1_batches_report(batches=(5,))["profiles"] if r["profile_id"] == "tx-acute-pancreatitis-and-cholangitis-adult")
        other = json.loads((batch5 / row["file"]).read_text(encoding="utf-8"))
        entries = [next(e for e in p["international_clinical_core"]["guideline_discrepancy_resolution_matrix"] if "necrosis pancreática infectada con sepsis" in e["topic"]) for p in (json.loads((DIRECTORY / ROW["file"]).read_text(encoding="utf-8")), other)]
        self.assertEqual(entries[0], entries[1])

    def test_the_app_copy_follows_the_current_profile(self):
        entry = next(e for e in json.loads((ROOT.parent / "app/src/treatment-plans/adultPlanSources.json").read_text(encoding="utf-8")) if e["profileId"] == PID)
        self.assertEqual((entry["profileVersion"], entry["runtimeAllowed"]), ("v9", False))
        self.assertEqual(entry["source"]["path"], f"clinical/references/{REVISION['dir']}/{ROW['file']}")
        self.assertEqual(entry["source"]["sha256"], hashlib.sha256((DIRECTORY / ROW["file"]).read_bytes()).hexdigest())
        current = json.loads((DIRECTORY / ROW["file"]).read_text(encoding="utf-8"))
        for copy, original in (("requiredInputs", "required_inputs"), ("treatment", "treatment_and_pharmacological_preparation"),
                               ("contraindications", "contraindications_and_resolved_dependencies"), ("followUp", "monitoring_reassessment_and_disposition"),
                               ("sources", "primary_sources"), ("externalGates", "remaining_external_gates")):
            self.assertEqual(entry[copy], current[original], copy)

    def test_record_states_the_answer_and_the_limits(self):
        record = (ROOT.parent / V5["record"]).read_text(encoding="utf-8")
        for needle in ("SEP-VAN-01", "SEP-VAN-02", "«Si»", "No autoriza la activación", "10–15 mg/min", "600 mL"):
            self.assertIn(needle, record)


if __name__ == "__main__":
    unittest.main()
