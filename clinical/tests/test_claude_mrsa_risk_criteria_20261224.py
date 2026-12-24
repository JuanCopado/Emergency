"""Definition of high MRSA risk (SRG-01 to SRG-05, 2026-12-24): one text shared by the sepsis v9, pancreatitis v12 and necrotizing infection v7 profiles; review-only, no dose changes."""
import hashlib
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import closure_review as closure  # noqa: E402

ANSWER = "SÍ a SRG-01 a SRG-05"
RULES = [f"SRG-0{n}" for n in range(1, 6)]
PROFILES = {"tx-sepsis-septic-shock-adult": (2, 8, 6), "tx-acute-pancreatitis-and-cholangitis-adult": (5, 11, 3),
            "tx-sjs-ten-and-necrotizing-soft-tissue-infection-fournier-adult": (8, 6, 4)}
MANIFEST = json.loads((ROOT / "references/claude-profile-revisions-20261224-sarm.json").read_text(encoding="utf-8"))
HIGH, NOT_MET, UNKNOWN = "Alto riesgo de SARM", "Sin criterio de alto riesgo de SARM", "Riesgo de SARM «no determinado», nunca «bajo riesgo»"
FACTORS = {"long_term_care", "hemodialysis", "long_term_invasive_device", "chronic_wound", "recurrent_skin_infection_or_chronic_wound", "injection_drug_use",
           "household_mrsa_contact", "mrsa_more_than_12_months_ago"}
DOSE = r"\d[\d,.–]*\s?(?:mg/kg|mg/min|mg/mL|mg|g|mL|min)\b"


def classify(given):
    """The accepted rules, written independently of the profile text."""
    if given.get("mrsa_isolated_last_12_months") or given.get("hospitalised_and_iv_antibiotic_last_90_days"):
        return HIGH
    if given.get("history_available") is False:
        return UNKNOWN
    needed = 1 if given.get("local_mrsa_prevalence_percent", 0) > 20 else 2
    return HIGH if len(given["srg02_factors"]) >= needed else NOT_MET


def _load(pid):
    batch, previous, added = PROFILES[pid]
    row = next(r for r in closure.p1_batches_report(batches=(batch,))["profiles"] if r["profile_id"] == pid)
    revision = next(r for r in MANIFEST["revisions"] if r["profile_id"] == pid)
    directory = ROOT / "references" / revision["dir"]
    current, old = (json.loads((directory / name).read_text(encoding="utf-8")) for name in (row["file"], revision["supersedes_file"]))
    return row, revision, current, old, previous, added


def _strings(node):
    if isinstance(node, dict):
        return [s for value in node.values() for s in _strings(value)]
    if isinstance(node, list):
        return [s for value in node for s in _strings(value)]
    return [node] if isinstance(node, str) else []


class MrsaRiskCriteria(unittest.TestCase):
    def test_the_three_profiles_share_one_definition(self):
        texts, entries = set(), []
        for pid in PROFILES:
            current = _load(pid)[2]
            found = [t for t in current["required_inputs"] if t.startswith("high_mrsa_risk_criteria")]
            self.assertEqual(len(found), 1, pid)
            texts.add(found[0])
            entries.append(current["international_clinical_core"]["guideline_discrepancy_resolution_matrix"][-1])
        self.assertEqual((len(texts), entries[0]), (1, entries[1]))
        self.assertEqual(entries[1], entries[2])
        text = texts.pop()
        self.assertEqual(re.findall(r"SRG-0\d(?=: )", text), RULES)
        for needle in ("en los últimos 12 meses", "hospitalización y antibiótico IV en los últimos 90 días", "dos o más", "> 20 %", "no basta sola", "48–72 h",
                       "en infección necrosante no se usa para suspenderla", "nunca «bajo riesgo»", "decide el médico, sin retrasar el resto del antibiótico"):
            self.assertIn(needle, text)

    def test_every_case_agrees_with_the_accepted_rules(self):
        seen = set()
        for pid in PROFILES:
            _, _, current, old, _, added = _load(pid)
            new = current["test_cases"][len(old["test_cases"]):]
            self.assertEqual(len(new), added)
            for case in new:
                self.assertLessEqual(set(case["input"].get("srg02_factors", [])), FACTORS)
                self.assertTrue(case["expected"].startswith(classify(case["input"])), case["case_id"])
                seen.add(classify(case["input"]))
        self.assertEqual(seen, {HIGH, NOT_MET, UNKNOWN})

    def test_nothing_else_changes_from_the_previous_version(self):
        for pid in PROFILES:
            _, _, current, old, _, _ = _load(pid)
            for profile in (current, old):
                for key in ("profile_version", "self_review_disclosure", "claude_code_revision"):
                    profile.pop(key)
            for path in (("required_inputs",), ("primary_sources",), ("test_cases",), ("monitoring_reassessment_and_disposition", "reassessment"),
                         ("international_clinical_core", "guideline_discrepancy_resolution_matrix")):
                before, after = old, current
                for key in path:
                    before, after = before[key], after[key]
                self.assertEqual(after[:len(before)], before, path)
                self.assertGreater(len(after), len(before), path)
                del after[len(before):]
            pairs = [(a, b) for a, b in zip(_strings(old), _strings(current), strict=True) if a != b]
            self.assertEqual(len(pairs), 1, pid)
            self.assertEqual(re.findall(DOSE, pairs[0][0]), re.findall(DOSE, pairs[0][1]))
            self.assertIn("`high_mrsa_risk_criteria`", pairs[0][1])

    def test_the_nasal_screen_never_stops_cover_in_necrotizing_infection_or_option_c(self):
        lines = {pid: _load(pid)[2]["monitoring_reassessment_and_disposition"]["reassessment"][-1] for pid in PROFILES}
        self.assertIn("salvo en infección necrosante", lines["tx-sepsis-septic-shock-adult"])
        self.assertIn("no basta para suspenderla", lines["tx-acute-pancreatitis-and-cholangitis-adult"])
        self.assertIn("no se usa para suspender", lines["tx-sjs-ten-and-necrotizing-soft-tissue-infection-fournier-adult"])

    def test_revisions_are_review_only_and_record_the_literal_answer(self):
        self.assertIs(MANIFEST["runtime_allowed"], False)
        self.assertIn("NOT Gemini deliveries", MANIFEST["provenance"])
        self.assertEqual({r["profile_id"] for r in MANIFEST["revisions"]}, set(PROFILES))
        for pid in PROFILES:
            row, revision, current, _, previous, _ = _load(pid)
            version, note = f"v{previous + 1}", current["claude_code_revision"]
            for name, digest in ((revision["file"], revision["sha256"]), (revision["supersedes_file"], revision["supersedes_sha256"])):
                self.assertEqual(hashlib.sha256((ROOT / "references" / revision["dir"] / name).read_bytes()).hexdigest(), digest, name)
            self.assertEqual((row["file"], row["structural_problems"], row["material_blockers"]), (revision["file"], [], ["INDEPENDENT_HUMAN_CLINICAL_VALIDATION"]))
            self.assertEqual((revision["version"], current["profile_version"], current["runtime_allowed"], note["runtime_allowed"]), (version, version, False, False))
            self.assertEqual((revision["owner_response_literal"], note[f"owner_response_literal_{version}"]), (ANSWER, ANSWER))
            self.assertEqual([d.split(":")[0] for d in revision["decisions_applied"]], RULES)
            self.assertTrue(revision["owner_clinical_acceptance"].startswith("SRG-01_TO_SRG-05_ACCEPTED_2026-12-24; "))
            self.assertNotIn("perfil define «alto riesgo", json.dumps(note["unresolved"], ensure_ascii=False))
            record = (ROOT.parent / revision["record"]).read_text(encoding="utf-8")
            for needle in (revision["owner_question_literal"], ANSWER, *RULES, revision["file"], revision["sha256"], "**No verificado:**", "Inferencia", "No autoriza la activación"):
                self.assertIn(needle, record)


if __name__ == "__main__":
    unittest.main()
