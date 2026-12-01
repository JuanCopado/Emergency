import hashlib
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path

import coverage

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/security"))
import combine_measured_coverage as combine  # noqa: E402

COMMIT, TREE, RUN = "a" * 40, "b" * 40, "123"
COVERAGERC = "[run]\nbranch = True\nrelative_files = True\nparallel = True\nsource =\n    pkg\n"


class CombineMeasuredCoverage(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.previous = os.getcwd()
        self.addCleanup(os.chdir, self.previous)
        os.chdir(self.tmp.name)
        Path("pkg").mkdir()
        Path("pkg/mod.py").write_text("a = 1\nb = 2\n", encoding="utf-8")
        Path(".coveragerc").write_text(COVERAGERC, encoding="utf-8")
        self.config_hash = hashlib.sha256(COVERAGERC.encode("utf-8")).hexdigest()
        for module, directory in combine.INPUTS.items():
            directory.mkdir(parents=True, exist_ok=True)
            name = ".coverage." + module
            location = Path(".") if module == "portable" else directory
            data = coverage.CoverageData(basename=str(location / name))
            data.add_lines({"pkg/mod.py": [1, 2]})
            data.write()
            self.manifest(module, [name])
        combine.LCOV.parent.mkdir(parents=True)
        combine.LCOV.write_text("SF:app/src/a.ts\nDA:1,1\nLF:1\nLH:1\nend_of_record\n", encoding="utf-8")
        self.lcov_manifest()

    def lcov_manifest(self, **override):
        metadata = {"commit": COMMIT, "tree": TREE, "run_id": RUN, "sha256": hashlib.sha256(combine.LCOV.read_bytes()).hexdigest()}
        metadata.update(override)
        combine.LCOV_MANIFEST.parent.mkdir(parents=True, exist_ok=True)
        combine.LCOV_MANIFEST.write_text(json.dumps(metadata), encoding="utf-8")

    def manifest(self, module, names, **override):
        metadata = {"commit": COMMIT, "tree": TREE, "module": module, "coverage_version": coverage.__version__,
                    "config_sha256": self.config_hash, "data_files": names}
        metadata.update(override)
        (combine.INPUTS[module] / "manifest.json").write_text(json.dumps(metadata), encoding="utf-8")

    def test_verified_inputs_are_combined_into_a_coverage_report(self):
        combine.verify(COMMIT, TREE)
        os.environ["EXPECTED_COMMIT"], os.environ["EXPECTED_TREE"], os.environ["EXPECTED_RUN_ID"] = COMMIT, TREE, RUN
        for name in ("EXPECTED_COMMIT", "EXPECTED_TREE", "EXPECTED_RUN_ID"):
            self.addCleanup(os.environ.pop, name, None)
        combine.main()
        text = Path("coverage.xml").read_text(encoding="utf-8")
        self.assertIn("mod.py", text)

    def test_lcov_from_another_commit_or_run_or_altered_fails_closed(self):
        combine.verify_lcov(COMMIT, TREE, RUN)
        for override, message in (({"commit": "c" * 40}, "identity mismatch"), ({"run_id": "122"}, "identity mismatch"), ({"sha256": "0" * 64}, "altered")):
            self.lcov_manifest(**override)
            with self.assertRaises(SystemExit) as raised:
                combine.verify_lcov(COMMIT, TREE, RUN)
            self.assertIn(message, str(raised.exception))
        combine.LCOV_MANIFEST.unlink()
        with self.assertRaises(SystemExit) as raised:
            combine.verify_lcov(COMMIT, TREE, RUN)
        self.assertIn("Missing", str(raised.exception))

    def test_a_commit_mismatch_missing_data_or_bad_manifest_fails_closed(self):
        with self.assertRaises(SystemExit) as raised:
            combine.verify("c" * 40, TREE)
        self.assertIn("identity mismatch", str(raised.exception))
        (combine.INPUTS["t05"] / "manifest.json").write_text(json.dumps({"commit": COMMIT, "tree": TREE, "module": "t06", "coverage_version": coverage.__version__, "config_sha256": self.config_hash, "data_files": [".coverage.t05"]}), encoding="utf-8")
        with self.assertRaises(SystemExit):
            combine.verify(COMMIT, TREE)
        self.manifest("t05", ["../escape"])
        with self.assertRaises(SystemExit) as raised:
            combine.verify(COMMIT, TREE)
        self.assertIn("Invalid", str(raised.exception))
        self.manifest("t05", [".coverage.absent"])
        with self.assertRaises(SystemExit) as raised:
            combine.verify(COMMIT, TREE)
        self.assertIn("Missing", str(raised.exception))

    def test_main_requires_the_expected_identity_from_the_workflow(self):
        for name in ("EXPECTED_COMMIT", "EXPECTED_TREE", "EXPECTED_RUN_ID"):
            os.environ.pop(name, None)
        with self.assertRaises(SystemExit):
            combine.main()


if __name__ == "__main__":
    unittest.main()
