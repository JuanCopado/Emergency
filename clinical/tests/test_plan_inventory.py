import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import plan_inventory as inventory

STORED = json.loads(inventory.OUT.read_text(encoding="utf-8"))
JUDGED = json.loads(inventory.JUDGEMENTS.read_text(encoding="utf-8"))
MODULES = ROOT / "modules"
CANON = re.findall(r"^## ([a-z0-9-]+)\s*$", "\n".join(p.read_text(encoding="utf-8") for p in sorted(MODULES.glob("*.md"))), re.M)
PROCEDURES = re.findall(r"^#+ (PROC-[A-Z]+-\d+) (?!.*— REFERENCIA$)", "\n".join(p.read_text(encoding="utf-8") for p in sorted((MODULES / "procedures").glob("*.md"))), re.M)


class PlanInventory(unittest.TestCase):
    def test_the_stored_rows_are_current_and_the_report_matches_them(self):
        # Text-derived signals (gaps, mentions) may lag behind an edit of the canon; `plan_inventory.py --check` compares everything.
        def stable(data):
            fields = ("id", "source", "type", "population", "state", "proposed_priority")
            return {k: [{f: row.get(f) for f in fields} for row in data[k]] for k in ("sections", "procedures")} | {"plans": data["accredited_plans"]}
        self.assertEqual(stable(STORED), stable(inventory.build()), "regenerate with: python3 scripts/plan_inventory.py")
        self.assertEqual(inventory.REPORT.read_text(encoding="utf-8"), inventory.report(STORED))

    def test_every_canonical_section_and_procedure_has_exactly_one_row(self):
        self.assertEqual(sorted(CANON), sorted(s["id"] for s in STORED["sections"]))
        self.assertEqual(sorted(PROCEDURES), sorted(p["id"] for p in STORED["procedures"]))
        self.assertEqual(sorted(CANON), sorted(JUDGED["sections"]))
        self.assertEqual(len({m["title"] for m in STORED["without_section"]}), len(STORED["without_section"]))

    def test_every_row_carries_the_fields_of_the_contract(self):
        for row in STORED["sections"] + STORED["procedures"]:
            self.assertIn(row["state"], inventory.STATES, row["id"])
            for field in ("source", "population", "risk", "proposed_priority"):
                self.assertTrue(row[field], (row["id"], field))
            self.assertIsInstance(row["gaps"], list)

    def test_a_complete_plan_needs_an_accredited_plan_for_the_whole_section(self):
        accredited = set(re.findall(r"^\| ([a-z-]+) \| (?:frequent|acute|four) \| PLAN COMPLETO \(estructura\)", (ROOT.parent / JUDGED["plans_source"]).read_text(encoding="utf-8"), re.M))
        self.assertEqual(len(accredited), 18)
        self.assertEqual(accredited, {p["plan"] for p in STORED["accredited_plans"]})
        complete = {s["id"] for s in STORED["sections"] if s["state"] == "PLAN COMPLETO"}
        self.assertEqual(complete, {i for i, p in JUDGED["plans"].items() if p["whole_section"]})
        for ident in complete:
            self.assertNotIn("pediatric", next(s for s in STORED["sections"] if s["id"] == ident)["population"])
        self.assertFalse([p["id"] for p in STORED["procedures"] if p["state"] == "PLAN COMPLETO"])

    def test_simulation_plans_and_partial_plans_stay_pending(self):
        states = {s["id"]: s["state"] for s in STORED["sections"]}
        for ident in [*inventory.guide_keys(), *inventory.frequent_modules(), inventory.PEDIATRIC_SECTION]:
            self.assertEqual(states[ident], "PENDIENTE", ident)

    def test_scales_and_images_are_not_called_plans(self):
        for row in STORED["sections"]:
            self.assertEqual(row["state"] == "NO APLICA PLAN", row["type"] in ("herramienta", "imagen"), row["id"])
            self.assertEqual(row["proposed_priority"] == "—", row["state"] in ("NO APLICA PLAN", "PLAN COMPLETO"), row["id"])

    def test_nothing_is_activated_and_judgements_hold_no_dose(self):
        self.assertIs(STORED["runtime_allowed"], False)
        self.assertEqual((STORED["clinical_status"], STORED["release_status"], STORED["priority_status"]), ("CLINICALLY_PENDING", "NO_GO_CLINICAL_RELEASE", "PROPOSED_PENDING_OWNER"))
        self.assertEqual((STORED["first_batch_decision"]["id"], len(STORED["first_batch_proposed"])), ("PLAN-INV-01", 10))
        self.assertIsNone(inventory.DOSE.search(json.dumps(JUDGED, ensure_ascii=False)))

    def test_candidate_profiles_named_for_conditions_without_section_exist(self):
        known = "\n".join(p.read_text(encoding="utf-8") for p in (ROOT / "references").glob("profile-adjudication-prep-*.json"))
        for row in STORED["without_section"]:
            for profile in row["review_only_profiles"]:
                self.assertIn(profile, known, row["title"])


if __name__ == "__main__":
    unittest.main()
