import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts/security"))
import probe_clean_candidate as probe  # noqa: E402


class ProbeCleanCandidate(unittest.TestCase):
    def test_clamp(self):
        self.assertEqual([probe.clamp_percent(v) for v in (-1, 50, 101)], [0.0, 50.0, 100.0])


if __name__ == "__main__":
    unittest.main()
