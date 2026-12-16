"""LANG-DOC — language registry, local export formats and shaping checks."""
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
from zipfile import ZipFile
import re

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from clinical_note_exporter import (_pdf_fonts, export_sections_docx, export_sections_pdf,
                                    note_to_sections, professional_report_sections)
from clinical_note_export_labels import DOCUMENT_COPY, DRAFT_LANGUAGES
from clinical_note_shaping import _runs
from clinical_note_support import new_note, validate_contract


class DocumentLanguages(unittest.TestCase):
    def test_registry_and_unknowns(self):
        active = json.loads((ROOT.parent / "app/src/i18n/locales/languages.json").read_bytes())
        codes = {entry["code"] for entry in active}
        self.assertEqual(codes, set(DOCUMENT_COPY))
        expected = {row["code"]: row["review"] for row in active}
        self.assertEqual({code: entry.get("review") for code, entry in DOCUMENT_COPY.items()}, expected)
        self.assertEqual(DRAFT_LANGUAGES, {code for code, status in expected.items() if status != "maintained"})
        schema = json.loads((ROOT / "qa/clinical-note-schema.json").read_bytes())
        self.assertEqual(set(schema["properties"]["language"]["enum"]), codes - {"pt", "es"} | {"pt-PT", "es-ES"})
        for invalid in ("xx", "en_US", "", "constructor"):
            with self.assertRaisesRegex(ValueError, "language"):
                new_note(language=invalid)

    def test_drafts_keep_identity_and_notice(self):
        with tempfile.TemporaryDirectory() as folder:
            for code in sorted(DRAFT_LANGUAGES):
                with self.subTest(language=code):
                    note = new_note(language=code)
                    self.assertFalse(validate_contract(note))
                    labels = DOCUMENT_COPY[code]
                    value = labels["chief"] + " (TEST 120/80 mmHg) · SpO2 98%"
                    note["history"]["chief_complaint"] = value
                    sections = note_to_sections(note)
                    self.assertEqual(sections[0][0], labels["title"])
                    self.assertIn(labels["warning"], sections[0][1][0])
                    self.assertIn("NO_GO_CLINICAL_RELEASE", sections[0][1][0])
                    note["discharge"] = {"report": value}
                    report = professional_report_sections(note)
                    self.assertEqual(report[0][0], labels["report"])
                    self.assertIn(value, report[0][1])
                    target = Path(folder) / code
                    export_sections_docx(sections, target)
                    with ZipFile(target) as z:
                        xml = z.read("word/document.xml").decode()
                    paragraphs = re.findall(r"<w:p>(.*?)</w:p>", xml, re.DOTALL)
                    self.assertIn(value, [re.sub(r"<[^>]+>", "", paragraph) for paragraph in paragraphs])
                    if code == "ar":
                        self.assertIn("<w:rtl/>", xml)
                        self.assertIn('<w:rtl w:val="0"/></w:rPr><w:t xml:space="preserve">(TEST 120/80 mmHg) · SpO2 98%', xml)
                    self.assertEqual("<w:bidi/>" in xml, code == "ar")
                    export_sections_pdf(report, target, report_body=True, language=code)
                    self.assertTrue(target.read_bytes().startswith(b"%PDF"))

    def test_mixed_script_in_spanish_document(self):
        from pypdf import PdfReader
        with tempfile.TemporaryDirectory() as folder:
            for code in ("ko", "hi", "ar"):
                note = new_note(language="es-ES")
                literal = DOCUMENT_COPY[code]["chief"] + " (TEST 120/80 mmHg) · SpO2 98%"
                note["history"]["chief_complaint"] = literal
                target = Path(folder) / (code + ".pdf")
                export_sections_pdf(note_to_sections(note), target, language="es-ES")
                content = PdfReader(target).pages[0].get_contents().get_data()
                self.assertIn(b"/ActualText <FEFF" + literal.encode("utf-16-be").hex().encode() + b">", content)

    def test_fonts_and_layout(self):
        root = ROOT / "assets/fonts"
        for record in json.loads((root / "document-fonts.json").read_bytes()).values():
            for name, expected in record["files"].items():
                self.assertEqual(hashlib.sha256((root / name).read_bytes()).hexdigest(), expected)
        for bold in (True, False):
            def render(text, rtl=False, bold=bold):
                return "".join(run for _, run, _ in _runs(text, rtl, bold, 12, _pdf_fonts))
            self.assertEqual(render("진료 기록"), "진료 기록")
            self.assertNotEqual(render("चिकित्सा"), "चिकित्सा")
            ar = render("العلاج (TEST 120/80 mmHg) · SpO2 98%", True)
            self.assertIn("(TEST 120/80 mmHg)", ar)
            self.assertIn("SpO2 98%", ar)
            self.assertIn("ﻼ", ar)
            with self.assertRaisesRegex(ValueError, "U[+]10FFFF"):
                render("진료\U0010ffff")
