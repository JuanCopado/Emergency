"""Detector de cambios en las guías citadas: sin red, con fichas reales recortadas de PubMed."""
import datetime as dt
import json
from pathlib import Path
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import guideline_change_detector as gcd  # noqa: E402

BRADY = "10.1161/cir.0000000000000628"
BRADY_FIX = "10.1161/cir.0000000000000721"

MEDLINE = """
PMID- 30586772
DP  - 2019 Aug 20
TI  - 2018 ACC/AHA/HRS Guideline on the Evaluation and Management of Patients With 
      Bradycardia and Cardiac Conduction Delay.
LID - 10.1161/CIR.0000000000000628 [doi]
PT  - Journal Article
PT  - Practice Guideline
TA  - Circulation
EIN - Circulation. 2019 Aug 20;140(8):e506-e508. doi: 10.1161/CIR.0000000000000721. 
      PMID: 31424988
EDAT- 2018/12/28 06:00
AID - 10.1161/CIR.0000000000000628 [doi]
"""


def record(pmid, doi, title="Guidelines on Bradycardia and Conduction Delay", entered="2026/12/20", types=("Practice Guideline",), extra=""):
    kinds = "".join(f"PT  - {kind}\n" for kind in types)
    return (f"\nPMID- {pmid}\nDP  - 2026 Dec\nTI  - {title}\nLID - {doi} [doi]\n{kinds}"
            f"{extra}EDAT- {entered} 06:00\n")


class FakeClient:
    def __init__(self, records=(), recent=(), nice=None, broken=()):
        self.records = {gcd.parse_medline(text)[0]["pmid"]: text for text in records}
        self.recent, self.nice, self.broken = list(recent), nice or {}, set(broken)

    def pubmed(self, tool, params):
        if tool in self.broken:
            raise gcd.SourceError("HTTP 500")
        if tool == "esearch":
            if "[edat]" in params["term"]:
                if "recent" in self.broken:
                    raise gcd.SourceError("HTTP 500")
                self.recent_term, wanted = params["term"], self.recent
            else:
                wanted = [pmid for pmid, text in self.records.items()
                          if any(f'"{doi}"' in params["term"] for doi in gcd.parse_medline(text)[0]["dois"])]
            return json.dumps({"esearchresult": {"count": str(len(wanted)), "idlist": wanted}})
        return "\n".join(self.records[pmid] for pmid in params["id"].split(",") if pmid in self.records)

    def nice_page(self, code):
        if code not in self.nice:
            raise gcd.SourceError("HTTP 503")
        if self.nice[code] is None:
            raise gcd.PageMoved("HTTP 301")
        return self.nice[code]


def module(text, checked="2026-12-25"):
    return {"text": text, "last_checked": dt.date.fromisoformat(checked)}


def run(modules, client, documented=""):
    return gcd.detect(modules, documented, client)


class IdentifierTests(unittest.TestCase):
    def test_doi_from_markdown_keeps_its_own_parentheses(self):
        dois, nice = gcd.extract_identifiers(
            "([10.1016/S0140-6736(26)01949-5](https://doi.org/10.1016/S0140-6736(26)01949-5)); "
            "(doi 10.1542/peds.2026-078568). NICE NG240 y https://www.nice.org.uk/guidance/ng39/chapter/1")
        self.assertEqual(dois, {"10.1016/s0140-6736(26)01949-5", "10.1542/peds.2026-078568"})
        self.assertEqual(nice, {"NG240", "NG39"})

    def test_real_repository_gives_every_registered_module(self):
        modules, documented = gcd.load_modules(ROOT)
        registry = json.loads((ROOT / "references/evidence-registry.json").read_text(encoding="utf-8"))
        self.assertEqual(set(modules), set(registry["modules"]))
        self.assertIn(BRADY, gcd.extract_identifiers(modules["arrhythmias-cardiac-arrest"]["text"])[0])
        self.assertTrue(BRADY_FIX in documented.lower())  # sin volcar 30 MB si falla


    def test_own_reports_do_not_count_as_documentation(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            for name in ("modules", "qa", "references", "updates"):
                (root / name).mkdir()
            (root / "references/evidence-registry.json").write_text(
                '{"modules": {"a": {"last_checked": "2026-12-25"}}}', encoding="utf-8")
            (root / "references/evidence-sources.json").write_text('{"sources": []}', encoding="utf-8")
            (root / "qa/DETECTOR_CAMBIOS_GUIAS_20261227.md").write_text(BRADY_FIX, encoding="utf-8")
            (root / "qa/OTRA.md").write_text(BRADY, encoding="utf-8")
            documented = gcd.load_modules(root)[1]
        self.assertIn(BRADY, documented)
        self.assertNotIn(BRADY_FIX, documented)


class ParsingTests(unittest.TestCase):
    def test_medline_wrapped_erratum_is_read_whole(self):
        item, = gcd.parse_medline(MEDLINE)
        self.assertEqual(item["pmid"], "30586772")
        self.assertIn("With Bradycardia", item["title"])
        self.assertEqual(item["entered"], dt.date(2018, 12, 28))
        self.assertEqual([(n["kind"], n["doi"], n["pmid"]) for n in item["notices"]],
                         [("corrección", BRADY_FIX, "31424988")])

    def test_nice_uses_last_update_and_falls_back_to_publication(self):
        published = 'Published:&nbsp;\n<time class="x" datetime="2022-04-27">'
        self.assertEqual(gcd.parse_nice_date(published + '\nLast updated:&nbsp;\n<time datetime="2026-08-05">'),
                         dt.date(2026, 8, 5))
        self.assertEqual(gcd.parse_nice_date(published), dt.date(2022, 4, 27))
        with self.assertRaises(gcd.SourceError):
            gcd.parse_nice_date("<html>Just a moment...</html>")


class DetectionTests(unittest.TestCase):
    def test_unrecorded_correction_is_a_change(self):
        report = run({"a": module(f"doi {BRADY}")}, FakeClient([MEDLINE]))
        self.assertEqual(report["modules"]["a"]["status"], gcd.CHANGED)
        self.assertEqual(report["modules"]["a"]["changes"][0]["doi"], BRADY_FIX)
        self.assertTrue(report["complete"])

    def test_recorded_correction_is_listed_apart_and_not_as_new(self):
        cited = run({"a": module(f"{BRADY} y {BRADY_FIX}")}, FakeClient([MEDLINE]))["modules"]["a"]
        self.assertEqual((cited["status"], cited["documented"]), (gcd.UNCHANGED, []))
        noted = run({"a": module(BRADY)}, FakeClient([MEDLINE]), f"acta: {BRADY_FIX}")["modules"]["a"]
        self.assertEqual(noted["status"], gcd.UNCHANGED)
        self.assertEqual(noted["documented"][0]["doi"], BRADY_FIX)

    def test_correction_cited_by_its_short_number_is_listed_apart(self):
        """Los módulos escriben a veces «correction 1485» o «Correction notices ehad776», sin DOI."""
        for text, expected in (("with correction 0721 where cited", gcd.UNCHANGED),
                               ("page 721; correction pending", gcd.CHANGED)):
            with self.subTest(text=text):
                item = run({"a": module(f"{BRADY}. {text}")}, FakeClient([MEDLINE]))["modules"]["a"]
                self.assertEqual(item["status"], expected)
                self.assertEqual(len(item["documented"]) + len(item["changes"]), 1)
        self.assertTrue(gcd.cited_by_number("10.1093/eurheartj/ehad776", "Correction notices ehad776 (p. 1) and ehae877"))
        self.assertTrue(gcd.cited_by_number("10.1093/eurheartj/ehae877", "Correction notices ehad776 (p. 1) and ehae877"))
        self.assertFalse(gcd.cited_by_number(None, "correction 1485"))

    def test_a_longer_doi_does_not_hide_a_shorter_one(self):
        report = run({"a": module(BRADY)}, FakeClient([MEDLINE]), f"acta: {BRADY_FIX}9")
        self.assertEqual(report["modules"]["a"]["status"], gcd.CHANGED)

    def test_retracted_source_is_a_change(self):
        text = record("1", "10.1/a", types=("Journal Article", "Retracted Publication"))
        item = run({"a": module("10.1000/a")}, FakeClient([text.replace("10.1/a", "10.1000/a")]))["modules"]["a"]
        self.assertEqual(item["changes"][0]["kind"], "retractada")

    def test_new_guideline_on_the_same_topic_since_the_review_is_a_change(self):
        new = record("2", "10.1000/new", "2026 Guideline for Bradycardia and Cardiac Conduction Delay")
        old = record("3", "10.1000/old", entered="2025/01/01")
        letter = record("4", "10.1000/letter", types=("Letter", "Comment"))
        other = record("5", "10.1000/other", "2026 Guideline for the Management of Asthma")
        client = FakeClient([MEDLINE, new, old, letter, other], ["2", "3", "4", "5"])
        item = run({"a": module(f"{BRADY} {BRADY_FIX}")}, client)["modules"]["a"]
        self.assertEqual([change["doi"] for change in item["changes"]], ["10.1000/new"])
        self.assertIn('"Circulation"[ta]', client.recent_term)

    def test_each_module_uses_its_own_review_date(self):
        client = FakeClient([MEDLINE, record("2", "10.1000/new", entered="2026/10/01")], ["2"])
        text = f"{BRADY} {BRADY_FIX}"
        result = run({"recent": module(text), "older": module(text, "2026-09-20")}, client)["modules"]
        self.assertEqual((result["recent"]["status"], result["older"]["status"]), (gcd.UNCHANGED, gcd.CHANGED))

    def test_nice_update_after_the_review_and_moved_page(self):
        page = 'Last updated:&nbsp;<time datetime="2026-12-26">'
        client = FakeClient(nice={"NG1": page, "NG2": None})
        result = run({"new": module("NICE NG1"), "seen": module("NICE NG1", "2026-12-26"),
                      "moved": module("NICE NG2")}, client)["modules"]
        self.assertEqual([result[key]["status"] for key in ("new", "seen", "moved")],
                         [gcd.CHANGED, gcd.UNCHANGED, gcd.CHANGED])


class TopicTests(unittest.TestCase):
    """Títulos reales de guías y de la que las sustituyó."""

    def test_replacement_shares_the_topic(self):
        pairs = [
            ("2020 ESC Guidelines for the diagnosis and management of atrial fibrillation developed in collaboration "
             "with the European Association for Cardio-Thoracic Surgery (EACTS)",
             "2024 ESC Guidelines for the management of atrial fibrillation developed in collaboration with the "
             "European Association for Cardio-Thoracic Surgery (EACTS)."),
            ("Guidelines for the management of aneurysmal subarachnoid hemorrhage: a guideline for healthcare "
             "professionals from the American Heart Association/american Stroke Association.",
             "2023 Guideline for the Management of Patients With Aneurysmal Subarachnoid Hemorrhage: A Guideline "
             "From the American Heart Association/American Stroke Association."),
        ]
        for old, new in pairs:
            with self.subTest(old=old[:50]):
                self.assertTrue(gcd.same_topic(gcd.topic(old), gcd.topic(new)))

    def test_shared_society_or_generic_words_are_not_a_topic(self):
        self.assertFalse(gcd.same_topic(
            gcd.topic("2022 Guideline for the Management of Patients With Spontaneous Intracerebral Hemorrhage: "
                      "A Guideline From the American Heart Association/American Stroke Association"),
            gcd.topic("Management of community-acquired pneumonia in adults: 2026 clinical practice guidelines")))
        self.assertFalse(gcd.same_topic(gcd.topic("European Resuscitation Council Guidelines 2025 First Aid"),
                                        gcd.topic("WHO Issues First Guidelines for Type 1 Diabetes in Adults.")))
        self.assertFalse(gcd.same_topic(set(), set()))


class FailClosedTests(unittest.TestCase):
    def test_a_failed_query_is_never_reported_as_unchanged(self):
        for tool in ("esearch", "efetch", "recent"):
            with self.subTest(tool=tool):
                report = run({"a": module(f"{BRADY} {BRADY_FIX}")}, FakeClient([MEDLINE], broken=[tool]))
                self.assertEqual(report["modules"]["a"]["status"], gcd.INCOMPLETE)
                self.assertFalse(report["complete"])
        report = run({"a": module("NICE NG1")}, FakeClient())
        self.assertEqual(report["modules"]["a"]["status"], gcd.INCOMPLETE)

    def test_module_without_checkable_source_says_so(self):
        report = run({"none": module("RCH, web"), "unknown": module("10.9999/noexiste")}, FakeClient())
        self.assertEqual({item["status"] for item in report["modules"].values()}, {gcd.UNCHECKABLE})
        self.assertEqual(report["modules"]["unknown"]["not_found"], ["10.9999/noexiste"])

    def test_partial_answers_from_pubmed_are_errors(self):
        with self.assertRaises(gcd.SourceError):
            gcd.read_json('{"error":"API rate limit exceeded"}')
        with self.assertRaises(gcd.SourceError):
            gcd.read_json("<html>")

    def test_only_the_two_approved_hosts_are_contacted(self):
        for url in ("https://example.org/x", "http://eutils.ncbi.nlm.nih.gov/x",
                    "https://www.nice.org.uk.example.org/x", "https://u@www.nice.org.uk/x"):
            with self.subTest(url=url), self.assertRaises(ValueError):
                gcd.checked_url(url)


class OutputTests(unittest.TestCase):
    def test_report_states_limits_and_writes_nothing_in_the_repository(self):
        report = run({"a": module(BRADY)}, FakeClient([MEDLINE]))
        text = gcd.render(report)
        self.assertIn("No renueva", text)
        self.assertIn(BRADY_FIX, text)
        with tempfile.TemporaryDirectory() as folder:
            gcd.write_report(report, Path(folder))
            self.assertEqual({path.name for path in Path(folder).iterdir()},
                             {"cambios-guias.json", "cambios-guias.md"})
        with self.assertRaises(ValueError):
            gcd.write_report(report, ROOT / "references")


if __name__ == "__main__":
    unittest.main()
