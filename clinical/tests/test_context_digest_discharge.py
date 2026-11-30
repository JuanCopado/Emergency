"""Writing discharge documents after a validated plan must not invalidate the plan; clinical content still does."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from clinical_note_support import new_note
from therapeutic_plan_workflow import context_digest


class ContextDigestDischargeTests(unittest.TestCase):
    def test_discharge_edits_do_not_change_the_case_but_clinical_changes_do(self):
        note=new_note(age_years=45)
        base=context_digest(note)
        edited=deepcopy(note);edited["discharge"]={"report":"x","instructions":"y","treatment":"z","follow_up":"f","warning_signs":"w"}
        self.assertEqual(context_digest(edited),base)
        changed=deepcopy(note);changed["encounter"]["chief_complaint"]="different"
        self.assertNotEqual(context_digest(changed),base)
        aged=deepcopy(note);aged["encounter"]["age"]["years"]=46
        self.assertNotEqual(context_digest(aged),base)


if __name__=="__main__":unittest.main()
