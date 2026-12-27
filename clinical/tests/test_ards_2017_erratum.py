"""`SDRA-02`: grados de la guía ATS/ESICM/SCCM 2017 según su fe de erratas (10.1164/rccm.19511erratum)."""
from pathlib import Path
import unittest

MODULE = Path(__file__).resolve().parents[1] / "modules" / "infection-respiratory.md"


class Ards2017ErratumTests(unittest.TestCase):
    def test_overview_confidence_ratings_follow_the_published_erratum(self):
        lines = MODULE.read_text(encoding="utf-8").splitlines()
        # La fe de erratas no corrige la 3a (PEEP): conserva su grado impreso.
        for item, rating, corrected in (("1b", "moderate-high", True), ("2a", "moderate-high", True),
                                        ("3a", "moderate", False), ("3b", "low-moderate", True)):
            with self.subTest(item=item):
                found = [line for line in lines if f"[ATS/ESICM/SCCM 2017; Overview {item}," in line]
                self.assertEqual(len(found), 1)
                self.assertIn(f"; {rating} confidence in effect estimates", found[0])
                self.assertEqual("https://doi.org/10.1164/rccm.19511erratum" in found[0], corrected)


if __name__ == "__main__":
    unittest.main()
