"""The Windows local package must carry every data file its own scripts read.

On 2026-12-25 the note export returned HTTP 500 in the installed package: a new
label file was read by the exporter but was not listed in the package data.

Limits: only JSON files, named literally in a script or in the coexistence rules.
It does not see paths built from parts, folder listings or other file types.
"""
import ast
import importlib.util
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCRIPTS = ROOT / "clinical/scripts"
ENTRY = "clinical_note_api"
DATA_ROOTS = ("clinical", "app/src")
# Named by a bundled script but not read by the installed package. Give the reason.
NOT_NEEDED = {
    "clinical/calculators/review-fields.json": "opt-in review profile; its environment variables are not passed to the local worker",
    "clinical/tests/evidence-extension-cases.json": "test data, named only in a docstring",
}


def _bundle():
    folder = ROOT / "tools/local-installation"
    spec = importlib.util.spec_from_file_location("backend_bundle_under_test", folder / "backend_bundle.py")
    module = importlib.util.module_from_spec(spec)
    sys.path.insert(0, str(folder))
    try:
        spec.loader.exec_module(module)
    finally:
        sys.path.remove(str(folder))
    return module


def _bundled_scripts():
    """Same import walk as backend_bundle.collect_backend, over the working tree."""
    available = {path.stem: path for path in SCRIPTS.glob("*.py")}
    pending, texts = [ENTRY], {}
    while pending:
        name = pending.pop()
        if name in texts:
            continue
        texts[name] = available[name].read_text(encoding="utf-8-sig")
        for node in ast.walk(ast.parse(texts[name])):
            if isinstance(node, ast.Import):
                names = [alias.name.split(".")[0] for alias in node.names]
            elif isinstance(node, ast.ImportFrom) and node.module:
                names = [node.module.split(".")[0]]
            else:
                names = []
            pending.extend(n for n in names if n in available and n not in texts)
    return texts


class LocalBundleDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = set(_bundle().DATA)
        cls.scripts = _bundled_scripts()
        cls.by_name = {}
        for base in DATA_ROOTS:
            for path in (ROOT / base).rglob("*.json"):
                cls.by_name.setdefault(path.name, set()).add(path.relative_to(ROOT).as_posix())

    def test_every_json_named_by_a_bundled_script_is_bundled(self):
        missing = {}
        for script, text in self.scripts.items():
            for name in set(re.findall(r"[A-Za-z0-9_.-]+\.json", text)):
                paths = self.by_name.get(name, set())
                if paths and not paths & (self.data | set(NOT_NEEDED)):
                    missing.setdefault(script, []).extend(sorted(paths))
        self.assertEqual(missing, {})

    def test_files_named_by_the_coexistence_rules_are_bundled(self):
        """therapeutic_coexistence opens the paths that this data file names, not literal names in the script."""
        text = (ROOT / "clinical/references/coexistence-rules.json").read_text(encoding="utf-8")
        named = {path for path in re.findall(r'"((?:app|clinical)/[^"#]+\.json)', text)}
        self.assertTrue(named)
        self.assertEqual(sorted(named - self.data), [])

    def test_exceptions_are_real_and_not_also_bundled(self):
        for path in NOT_NEEDED:
            self.assertTrue((ROOT / path).is_file(), path)
            self.assertNotIn(path, self.data)

    def test_bundled_data_files_exist(self):
        self.assertEqual(sorted(path for path in self.data if not (ROOT / path).is_file()), [])


if __name__ == "__main__":
    unittest.main()
