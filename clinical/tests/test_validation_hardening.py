import importlib.util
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
        extended = ('blood-gas-image', 'ct-mri-screenshot', 'ecg-image', 'ecg-pocus-integration',
                    'ophthalmology-image', 'pocus-image', 'final-human-review-gate')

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

    def test_owner_extension_is_rejected_unless_explicit_bounded_and_not_a_review(self):
        checked, until = date(2026, 11, 20), date(2027, 1, 19)
        good = {"granted_by": "owner", "granted_on": "2026-12-20", "until": "2027-01-19",
                "owner_response_literal": "x", "evidence_reviewed": False, "record": "r", "limitations": "l"}
        self.assertEqual(AUDIT._owner_extension_until(good, checked, 30), until)
        for bad in (None, {}, {**good, "evidence_reviewed": True}, {**good, "owner_response_literal": " "},
                    {**good, "until": "2027-02-28"}, {**good, "until": "2026-12-01"},
                    {**good, "granted_on": "2027-03-01", "until": "2027-03-20"}, {**good, "until": "soon"},
                    {k: v for k, v in good.items() if k != "evidence_reviewed"}):
            self.assertIsNone(AUDIT._owner_extension_until(bad, checked, 30), bad)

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
