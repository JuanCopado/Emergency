import unittest
from clinical_note_support import new_note,validate_for_analysis
from clinical_note_diagnostic_engine import _structured_signals

class GcsNumericResidual(unittest.TestCase):
    def note(self,raw):
        note=new_note(age_years=40)
        note['exam']['vitals']=[dict(time_label=None,bp=None,hr=None,rr=None,spo2=None,oxygen=None,temperature_c=None,gcs=raw,source='clinician_entry')]
        return note
    def test_pending_or_invalid_gcs_never_generates_a_prefix_alert(self):
        for raw in ['12.500','12,5','1e1','0.5','99','2','16']:
            with self.subTest(raw=raw):
                note=self.note(raw)
                self.assertFalse(any(s[0]=='altered_consciousness' for s in _structured_signals(note)))
                self.assertTrue(any(i['severity']=='STOP' and i['code']=='NUMERIC_GCS_INVALID' for i in validate_for_analysis(note)))
    def test_existing_valid_gcs_rules_are_unchanged(self):
        for raw,weight in [('3',2),('12',2),('13',1),('14',1),('15',None)]:
            signals=[s[1] for s in _structured_signals(self.note(raw)) if s[0]=='altered_consciousness']
            self.assertEqual(signals,[] if weight is None else [weight])

if __name__=='__main__':unittest.main()
