"""Fever without source from 3 months to 5 years (NICE NG143): thresholds, limits and wiring."""
from __future__ import annotations

import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODULE = "pediatric-fever-3-months-5-years"
DOSE = r"\d\s*(?:mg|mcg|micrograms|g|units)\b"


def section() -> str:
    text = (ROOT / "modules/special-populations.md").read_text(encoding="utf-8")
    match = re.search(rf"^## {MODULE}\n(.*?)(?=^## |\Z)", text, re.M | re.S)
    assert match is not None, f"missing module {MODULE}"
    return match.group(1)


def line(tag: str) -> str:
    found = [row for row in section().splitlines() if row.startswith(f"- **{tag} |")]
    assert len(found) == 1, (tag, len(found))
    return found[0]


class FebrileChildTest(unittest.TestCase):
    def check(self, tag: str, *phrases: str) -> str:
        text = line(tag)
        for phrase in phrases:
            self.assertIn(phrase, text)
        return text

    def test_scope_sends_younger_infants_and_other_risks_elsewhere(self) -> None:
        scope = section().strip().splitlines()[0]
        for target in ("`febrile-infant-0-90-days`", "`pediatric-sepsis`", "`pediatric-hematology-oncology-emergencies`"):
            self.assertIn(target, scope)

    def test_first_look(self) -> None:
        self.check("3O-FC01", "Could this be sepsis?", "capillary refill time", "blood pressure",
                   "do not use the height of the temperature alone", "recent travel abroad")

    def test_red_features(self) -> None:
        text = self.check("3O-FC02", "respiratory rate more than 60 breaths per minute", "non-blanching rash",
                          "bulging fontanelle", "neck stiffness", "status epilepticus", "focal seizures",
                          "reduced skin turgor", "within 2 hours")
        self.assertIn("38°C or higher is a red feature only under 3 months", text)

    def test_amber_features_keep_every_age_limit(self) -> None:
        self.check("3O-FC03", "more than 50 breaths per minute from 6 to 12 months", "more than 40 over 12 months",
                   "SpO2 95% or less in air", "more than 160 beats per minute under 12 months",
                   "more than 150 from 12 to 24 months", "more than 140 from 2 to 5 years", "3 seconds or longer",
                   "39°C or higher from 3 to 6 months", "fever for 5 days or longer")

    def test_green_and_safety_net(self) -> None:
        self.check("3O-FC04", "none of the amber or red features", "Do not prescribe oral antibiotics",
                   "specified time and place")

    def test_investigations_by_colour(self) -> None:
        self.check("3O-FC05", "Red without apparent source:", "Amber without apparent source:", "Green without apparent source:", "greater than 39°C", "greater than 20 × 10⁹/L",
                   "unless an experienced paediatrician deems them unnecessary", "younger than 1 year", "after 1 to 2 hours")

    def test_treatment_has_no_invented_dose(self) -> None:
        self.check("3O-FC06", "10 mL/kg", "0.9% sodium chloride", "less than 92%", "third-generation cephalosporin",
                   "not printed; incomplete, not executable")
        self.assertNotRegex(section(), DOSE)

    def test_specific_diseases(self) -> None:
        self.check("3O-FC07", "larger than 2 mm", "often absent in infants", "more than 60 at 0 to 5 months",
                   "urinary tract infection", "septic arthritis or osteomyelitis")

    def test_kawasaki_is_suspicion_only(self) -> None:
        self.check("3O-FC08", "5 days or longer", "without exudate", "strawberry tongue", "polymorphous rash",
                   "cervical lymphadenopathy", "may have resolved", "under 1 year", "coronary artery",
                   "treatment not printed; not executable")

    def test_admission_home_care_and_antipyretics(self) -> None:
        self.check("3O-FC09", "ill longer than expected", "has a fit", "non-blanching rash", "lasts 5 days or longer")
        self.check("3O-FC10", "do not give both at the same time", "do not prevent febrile convulsions", "Tepid sponging")

    def test_audit_findings_stay_fixed(self) -> None:
        self.check("3O-FC09", "After assessment by a paediatric specialist", "1.5.24, 1.5.25, 1.7.2 and 1.7.3 [2007, 2019]")
        self.check("3O-FC05", "with or without apparent source, reassess every child", "3O-CN18")
        self.check("3O-FC06", "Neisseria meningitidis", "at 92%")
        self.assertEqual(line("3O-FC07").count("any of"), 4)
        self.check("3O-FC07", "high-pitched cry")
        self.check("3O-FC01", "including compromise of airway", "forehead chemical thermometers")

    def test_second_reading_findings_stay_fixed(self) -> None:
        """Dose pointers must lead to a dose for this age, and each test sentence must say who it covers."""
        self.check("3O-FC04", "are in 3O-CN20, and how to prepare benzylpenicillin in 3O-CN22")
        self.check("3O-FC06", "suspected meningitis, encephalitis or meningococcal disease: `pediatric-cns-infection`",
                   "This line has no antibiotic or aciclovir doses", "at 92%, consider oxygen",
                   "parenteral benzylpenicillin or a third-generation cephalosporin")
        self.check("3O-FC05", "Red without apparent source:", "Any red:", "Any green:",
                   "Fever without apparent source: consider a period of observation")
        self.check("3O-FC09", "must not send a child with a red feature home with a safety net")
        self.check("3O-FC01", "that definition has no numeric cut-off")

    def test_every_line_names_its_source_and_population(self) -> None:
        rows = [row for row in section().splitlines() if row.startswith("- **3O-FC")]
        self.assertEqual(len(rows), 10)
        for row in rows:
            for phrase in ("NICE NG143, 7 November 2019", "| UK;", "| ungraded |", "web page read 26/12/2026:**"):
                self.assertIn(phrase, row)
            self.assertNotIn("heart rate", row.lower())  # the catalogue script reads "heart" as the HEART score

    def test_module_is_reachable_and_accepted_as_reference(self) -> None:
        router = (ROOT / "references/router.md").read_text(encoding="utf-8")
        self.assertRegex(router, rf"3 months to 5 years.*-> {MODULE} \+ pediatric-emergencies")
        entry = json.loads((ROOT / "references/evidence-registry.json").read_text(encoding="utf-8"))["modules"][MODULE]
        self.assertEqual(entry["status"], "green")
        catalog = json.loads((ROOT / "references/protocol-coverage-catalog-20261130.json").read_text(encoding="utf-8"))
        self.assertEqual([m["populations"] for m in catalog["modules"] if m["module_id"] == MODULE], [["pediatric"]])
        self.assertIn("accepted by the owner as reference on 2026-12-26 (NICE-PED-05 and NICE-PED-06)", entry["note"])


if __name__ == "__main__":
    unittest.main()
