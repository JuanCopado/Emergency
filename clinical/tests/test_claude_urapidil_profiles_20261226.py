"""Claude Code revisions of 2026-12-26: urapidil in Spain, two v5 profiles (URA-01 to URA-05). Accepted as reference on 2026-12-27, not activated."""
import hashlib
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402
import profile_integration_readiness as readiness  # noqa: E402

MANIFEST = json.loads((ROOT / "references/claude-profile-revisions-20261226-urapidil.json").read_text(encoding="utf-8"))
NOTES = ("claude_code_revision", "self_review_disclosure")
DOSE = re.compile(r"\d+(?:[.,]\d+)?(?:[–-]\d+(?:[.,]\d+)?)?\s*(?:mg|mcg|mL)(?:/\w+)*")


def _load(revision, key):
    return json.loads((ROOT / "references" / revision["dir"] / revision[key]).read_text(encoding="utf-8"))


def _regimens(profile):
    return [m["regimen"] for s in profile["treatment_and_pharmacological_preparation"]["regimen_strata_mutually_exclusive"] for m in s["medications"]]


HTA, ICH = MANIFEST["revisions"]
PAIRS = [(r, _load(r, "base_file"), _load(r, "file")) for r in (HTA, ICH)]


class UrapidilProfilesV5(unittest.TestCase):
    def test_v5_files_are_hash_pinned_review_only_and_the_current_candidates(self):
        self.assertIs(MANIFEST["runtime_allowed"], False)
        for revision, _, current in PAIRS:
            directory = ROOT / "references" / revision["dir"]
            for name, digest in ((revision["file"], revision["sha256"]), (revision["base_file"], revision["base_sha256"])):
                self.assertEqual(hashlib.sha256((directory / name).read_bytes()).hexdigest(), digest, name)
            self.assertEqual((directory / revision["file"]).stat().st_size, revision["bytes"])
            note = current["claude_code_revision"]
            self.assertIn("NOT a Gemini delivery", note["authored_by"])
            self.assertEqual((note["owner_clinical_acceptance"], revision["owner_clinical_acceptance"]), ("URA-01_TO_URA-05_V5_ACCEPTED_AS_REFERENCE_2026-12-27",) * 2)
            self.assertIs(note["runtime_allowed"], False)
            self.assertEqual((current["profile_version"], current["clinical_status"]), ("v5", "CLINICALLY_PENDING"))
            for flag in ("runtime_allowed_in_pr152", "automatic_discharge_allowed", "iv_to_home_promotion_allowed", "cross_country_smpc_extrapolation_allowed"):
                self.assertIs(current[flag], False, flag)
            self.assertEqual(readiness.detect_defects(current), [])
            batch = int(revision["dir"][-1])
            row = next(r for r in closure.p1_batches_report(batches=(batch,))["profiles"] if r["profile_id"] == revision["profile_id"])
            self.assertEqual((row["file"], row["structural_problems"], row["material_blockers"]), (revision["file"], [], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"]))

    def test_every_regimen_naming_urapidil_carries_the_label_text_and_no_dose_changes(self):
        for revision, base, current in PAIRS:
            named = 0
            for old, new in zip(_regimens(base), _regimens(current), strict=True):
                notice = re.search(r"\*\*Urapidil, España .*?ficha de Kalceks\.", new)
                self.assertEqual(bool(notice), "urapidil" in old.lower(), revision["file"])
                if not notice:
                    self.assertEqual(new, old)
                    continue
                named += 1
                for text in ("contraindicado con estenosis del istmo de la aorta (coartación) o shunt arteriovenoso, salvo el de diálisis hemodinámicamente inactivo", "esperar a que haga efecto y reducir la dosis de urapidil", "bradicardia o paro cardiaco", "No se recomienda con IECA"):
                    self.assertIn(text, notice.group())
                self.assertEqual(DOSE.findall(notice.group()), [])
                self.assertEqual(DOSE.findall(new), DOSE.findall(old))
            self.assertEqual(named, 2, revision["file"])

    def test_beta_blocker_still_comes_before_the_vasodilator(self):
        vasodilator = _regimens(PAIRS[0][2])[1]
        self.assertIn("**PROHIBIDO iniciar vasodilatador puro sin bloqueo beta previo en disección aórtica.**", vasodilator)

    def test_new_cases_are_appended_and_the_rest_is_unchanged(self):
        for (revision, base, current), ids in zip(PAIRS, (["HTN-NEG-04", "HTN-BND-03"], ["ICH-NEG-04", "ICH-BND-05"]), strict=True):
            self.assertEqual(current["test_cases"][:-2], base["test_cases"])
            contraindicated, warning = current["test_cases"][-2:]
            self.assertEqual([contraindicated["case_id"], warning["case_id"]], ids)
            self.assertTrue(contraindicated["expected"].startswith("CONTRAINDICADO"))
            self.assertTrue(warning["expected"].startswith("AVISO, no bloqueo"))
            self.assertIn("no da la cifra", warning["expected"])
            self.assertEqual(current["required_inputs"][:-1], base["required_inputs"])
            changed = {k for k in current if current[k] != base.get(k)}
            self.assertLessEqual(changed, {*NOTES, "profile_version", "primary_sources", "required_inputs", "treatment_and_pharmacological_preparation", "test_cases", "international_clinical_core", "national_pharmacological_and_regulatory_adapters"}, revision["file"])

    def test_spain_lists_both_marketed_products_and_names_elgadil_only_as_revoked(self):
        for revision, _, current in PAIRS:
            profile = json.loads(json.dumps({k: v for k, v in current.items() if k not in NOTES}))
            spain = profile["national_pharmacological_and_regulatory_adapters"]["ES"]
            self.assertTrue(any("76741" in p and "85873" in p for p in spain["verified_products"]))
            self.assertEqual(spain["localized_unavailability_restrictions"].pop("elgadil_es")["status"], "MEDICAMENTO_REVOCADO_2025-01-14")
            self.assertNotRegex(json.dumps(profile, ensure_ascii=False), "Elgadil|60241")
            self.assertIn("CIMA-76741-85873-URAPIDIL", [s["id"] for s in profile["primary_sources"]])
            guard = profile["national_pharmacological_and_regulatory_adapters"]["PT"]["extrapolation_guard"]
            self.assertIn("`85873`", guard, revision["file"])


if __name__ == "__main__":
    unittest.main()
