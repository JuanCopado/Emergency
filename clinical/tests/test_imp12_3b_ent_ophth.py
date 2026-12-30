import hashlib
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[2]
MODULE = ROOT / "clinical/modules/disposition-crosscutting.md"
EXPECTED = {
    "ent-emergencies": ("EN", 13, "5c7f7b48cb9800f096ebd740aed536471832b820dd4f4df707d5caecaf281835"),
    "ophthalmology-emergencies": ("OR", 4, "a189c67a7ff12bc1b87c3313a0cc89c54f481c10ef94cbd9a1f3771fa5bd8ba0"),
}
DOSE = re.compile(r"\d\s*(?:mg|g|mcg|µg|μg|ml|units|iu)\b|\d\s*/\s*kg\b", re.I)

class TestImp12_3b(unittest.TestCase):
    def test_sections(self):
        content = MODULE.read_bytes().decode("utf-8", "strict")
        for section, (prefix, count, expected_hash) in EXPECTED.items():
            with self.subTest(section=section):
                matches = list(re.finditer(r"(?m)^## " + re.escape(section) + r"[ \t]*\r?$", content))
                self.assertEqual(len(matches), 1, section)
                start = matches[0].end()
                following = re.search(r"(?m)^## ", content[start:])
                body = content[start:start + following.start()] if following else content[start:]
                selected = []
                for i in range(1, count + 1):
                    ident = f"3B-{prefix}{i:02}"
                    found = re.findall(r"(?m)^- \*\*" + ident + r" \|[^\r\n]*", body)
                    self.assertEqual(len(found), 1, ident)
                    selected.append(found[0])
                    self.assertNotIn("?", found[0])
                    self.assertNotIn("\ufffd", found[0])
                    self.assertIsNone(DOSE.search(found[0]), ident)
                block = "\n".join(selected) + "\n"
                self.assertTrue(body.replace("\r\n", "\n").rstrip().endswith(block.rstrip()), "block must be contiguous and at the end of its section")
                self.assertEqual(hashlib.sha256(block.encode("utf-8")).hexdigest(), expected_hash)

if __name__ == "__main__":
    unittest.main()
