import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "clinical/scripts"))
import build_corticosteroid_catalog as corticosteroids  # noqa: E402


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, check=True, capture_output=True, text=True).stdout


class BuildReproducibility(unittest.TestCase):
    def test_generated_catalogs_are_stored_and_checked_out_with_lf(self):
        files = git("ls-files", "app/src/data/generated*.json").split()
        self.assertEqual(len(files), 5)
        for name in files:
            attributes = git("check-attr", "text", "eol", "--", name)
            self.assertIn("text: set", attributes, name)
            self.assertIn("eol: lf", attributes, name)
            self.assertNotIn(b"\r", (ROOT / name).read_bytes(), name)

    def test_python_generators_never_depend_on_the_platform_newline(self):
        offenders = []
        for name in ("build_corticosteroid_catalog.py", "build_pediatric_catalog.py"):
            text = (ROOT / "clinical/scripts" / name).read_text(encoding="utf-8")
            for number, line in enumerate(text.splitlines(), 1):
                if ".write_text(" in line and "newline=" not in line:
                    offenders.append(f"{name}:{number}")
        self.assertEqual(offenders, [])

    def test_the_corticosteroid_generator_writes_lf_bytes_identical_to_the_check(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "nested" / "catalog.generated.json"
            with mock.patch.object(corticosteroids, "OUTPUT", output):
                self.assertEqual(corticosteroids.main([]), 0)
                data = output.read_bytes()
                self.assertNotIn(b"\r", data)
                self.assertEqual(data, corticosteroids.rendered_catalog().encode("utf-8"))
                self.assertEqual(corticosteroids.main(["--check"]), 0)
            output.write_bytes(data + b"\n")
            with mock.patch.object(corticosteroids, "OUTPUT", output):
                self.assertEqual(corticosteroids.main(["--check"]), 1)


if __name__ == "__main__":
    unittest.main()
