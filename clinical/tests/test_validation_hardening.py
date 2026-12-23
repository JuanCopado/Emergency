import importlib.util
import json
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path


CLINICAL_ROOT = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = CLINICAL_ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))


def load_script(name: str):
    path = CLINICAL_ROOT / "scripts" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


VALIDATE = load_script("validate_modules")
AUDIT = load_script("audit_evidence_coverage")


class ValidationHardeningTests(unittest.TestCase):
    def test_current_evidence_windows_have_no_expired_green(self):
        result = AUDIT.audit(CLINICAL_ROOT, today=date(2026, 10, 2))
        stale_green = [
            item for item in result["errors"]
            if "green cannot remain current past its review window" in item
        ]
        self.assertEqual(stale_green, [])

    def test_future_audit_detects_expired_green(self):
        result = AUDIT.audit(CLINICAL_ROOT, today=date(2027, 1, 31))
        self.assertTrue(
            any(
                "green cannot remain current past its review window" in item
                for item in result["errors"]
            )
        )

    def test_owner_extension_keeps_green_only_inside_its_recorded_window(self):
        # The other three extended modules follow the 120-day stable reference window since 2026-12-22.
        extended = ('blood-gas-image', 'ct-mri-screenshot', 'ecg-image', 'ophthalmology-image')

        def stale(day):
            result = AUDIT.audit(CLINICAL_ROOT, today=day)
            hits = lambda items, text: {i.split(':')[0] for i in items if text in i}
            return (hits(result["errors"], "green cannot remain current past its review window"),
                    hits(result["warnings"], "green kept by owner extension until 2027-01-19"))

        errors, warnings = stale(date(2026, 12, 21))
        self.assertFalse(errors & set(extended))
        self.assertEqual(warnings, set(extended))
        errors, warnings = stale(date(2027, 1, 19))
        self.assertFalse(errors & set(extended))
        errors, warnings = stale(date(2027, 1, 20))
        self.assertTrue(set(extended) <= errors)
        self.assertEqual(warnings, set())

    def test_stable_reference_window_is_120_days_and_only_for_the_listed_modules(self):
        policy = json.loads((CLINICAL_ROOT / "references/evidence-registry.json").read_text(encoding="utf-8"))["review_policy"]
        self.assertEqual((policy["high_risk_days"], policy["standard_days"], policy["low_change_days"],
                          policy["stable_reference_days"]), (30, 90, 180, 120))
        stable = {"ecg-pocus-integration", "final-human-review-gate", "other-clinical-image", "pocus", "pocus-image"}
        self.assertEqual(set(policy["stable_reference_modules"]), stable)
        self.assertFalse(stable & AUDIT.HIGH_RISK)
        self.assertEqual(AUDIT._review_days("high", policy, "pocus"), 120)
        self.assertEqual(AUDIT._review_days("high", policy, "ecg-image"), 30)
        self.assertEqual(AUDIT._review_days("standard", policy, "pancreatitis"), 90)
        self.assertEqual(AUDIT._review_days("high", {"stable_reference_modules": ["pocus"]}, "pocus"), 30)
        self.assertEqual(AUDIT._unknown_stable_references(policy, dict.fromkeys(stable)), [])
        self.assertEqual(AUDIT._unknown_stable_references({"stable_reference_modules": ["no-such-module"]}, {}),
                         ["stable reference list has unknown modules: ['no-such-module']"])

        def expired(day):
            return {i.split(":")[0] for i in AUDIT.audit(CLINICAL_ROOT, today=day)["errors"]
                    if "green cannot remain current past its review window" in i}

        since_november = stable - {"pocus"}
        self.assertFalse(expired(date(2027, 3, 20)) & since_november)
        self.assertTrue(since_november <= expired(date(2027, 3, 21)))

    def test_stable_references_state_no_dose(self):
        fields = load_script("module_field_evidence")
        for module_id in json.loads((CLINICAL_ROOT / "references/evidence-registry.json").read_text(
                encoding="utf-8"))["review_policy"]["stable_reference_modules"]:
            text = fields.load_module.load(CLINICAL_ROOT, module_id)
            self.assertIsNone(fields.DOSE.search(text), module_id)

    def test_owner_extension_is_rejected_unless_explicit_bounded_and_not_a_review(self):
        checked, until, today = date(2026, 11, 20), date(2027, 1, 19), date(2026, 12, 23)
        good = {"granted_by": "owner", "granted_on": "2026-12-20", "until": "2027-01-19",
                "owner_response_literal": "x", "evidence_reviewed": False, "record": "r", "limitations": "l"}
        self.assertEqual(AUDIT._owner_extension_until(good, checked, 30, today), until)
        for bad in (None, {}, {**good, "evidence_reviewed": True}, {**good, "owner_response_literal": " "},
                    {**good, "until": "2027-02-28"}, {**good, "until": "2026-12-01"},
                    {**good, "granted_on": "2027-03-01", "until": "2027-03-20"}, {**good, "until": "soon"},
                    {k: v for k, v in good.items() if k != "evidence_reviewed"}):
            self.assertIsNone(AUDIT._owner_extension_until(bad, checked, 30, date(2027, 3, 1)), bad)

    def test_owner_extension_shared_cases(self):
        # The app applies the same rule: app/src/treatment-plans/evidenceExtension.test.tsx reads this file too.
        document = json.loads((CLINICAL_ROOT / "tests/evidence-extension-cases.json").read_text(encoding="utf-8"))
        base = document["base"]
        for case in document["cases"]:
            with self.subTest(case=case["name"]):
                until = AUDIT._owner_extension_until(
                    {**base["extension"], **case.get("patch", {})}, date.fromisoformat(base["checked"]),
                    base["days"], date.fromisoformat(case.get("today", base["today"])))
                self.assertEqual(until and until.isoformat(), case["until"])

    def test_owner_extension_only_names_green_modules(self):
        registry = {"a": {"status": "green"}, "b": {"status": "yellow"}, "c": {"status": "red"}}
        self.assertEqual(AUDIT._extension_scope_errors({"a": {}}, registry), [])
        self.assertEqual([e.split(":")[0] for e in AUDIT._extension_scope_errors({"a": {}, "b": {}, "c": {}, "d": {}}, registry)],
                         ["b", "c", "d"])

    def test_v144_high_risk_expansions_are_retained(self):
        for module_id in ('pediatric-emergency-medications', 'pediatric-iv-fluid-therapy',
                          'pediatric-sepsis', 'pediatric-major-trauma',
                          'adult-arrhythmias', 'adult-cardiac-arrest',
                          'undifferentiated-shock', 'pediatric-status-epilepticus'):
            self.assertIn(module_id, AUDIT.HIGH_RISK)

    def test_duplicate_manifest_ids_are_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "references").mkdir()
            (root / "modules").mkdir()
            (root / "references" / "module-index.md").write_text(
                "| Module ID | Bundle |\n"
                "|---|---|\n"
                "| alpha-module | `modules/a.md` |\n"
                "| alpha-module | `modules/a.md` |\n",
                encoding="utf-8",
            )
            (root / "references" / "router.md").write_text(
                "- alpha -> alpha-module\n", encoding="utf-8"
            )
            (root / "modules" / "a.md").write_text(
                "## alpha-module\n", encoding="utf-8"
            )
            _, errors = VALIDATE.validate(root)
            self.assertTrue(
                any("duplicate module IDs in manifest" in item for item in errors)
            )

    def test_router_uses_exact_module_id_boundaries(self):
        self.assertTrue(VALIDATE._contains_exact_module(" -> dvt + pulmonary-embolism", "dvt"))
        self.assertFalse(VALIDATE._contains_exact_module(" -> adult-dvt-route", "dvt"))


if __name__ == "__main__":
    unittest.main()
