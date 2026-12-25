from copy import deepcopy
import json
from pathlib import Path
import unittest
from unittest.mock import patch

from clinical_note_support import new_note,validate_for_analysis
from clinical_note_numeric import valid_therapy_context
from therapeutic_test_calculations import prepare,calculate,trusted_calculation
from test_therapeutic_test_calculations import payload
from test_therapeutic_flow import request
from therapeutic_flow import generate
import clinical_scores_api as scores


def selected(raw,whole,unit,interpretation='decimal'):
    return dict(schema='clinical-decimal/v1',whole=whole,fraction='',unit=unit,
                origin=dict(kind='explicit_choice',raw=raw,interpretation=interpretation))


class NumericNoteRoutes(unittest.TestCase):
    def test_report_token_is_not_normalized_into_an_unresolved_or_comma_quantity(self):
        source=payload('Na 1.0000 mmol/L\nCl 100 mmol/L\nHCO3 20 mmol/L')
        candidate=prepare(source)['candidate']
        entry=candidate['fields']['Na']['matches'][0]['numeric_entry']
        self.assertEqual(entry['origin'],{'kind':'validated_text','raw':'1.0000'})
        result=calculate({'note':source['note'],'candidate':candidate,'review':{'confirmed':True}})
        self.assertFalse(result['blocked'])
        self.assertEqual(result['result']['numeric_provenance']['Na'],entry)
        for raw in ['1,25','1.000','1e3','1.000.5']:
            source=payload('Na '+raw+' mmol/L\nCl 100 mmol/L\nHCO3 20 mmol/L')
            candidate=prepare(source)['candidate']
            result=calculate({'note':source['note'],'candidate':candidate,'review':{'confirmed':True}})
            self.assertTrue(result['blocked'],raw)
            self.assertIsNone(result['result'])

    def test_note_and_therapy_revalidate_correspondence_and_owner_weight_domain(self):
        note=new_note(age_years=1)
        entry=selected('1.000','1','years')
        note['encounter']['numeric_provenance']={'years':entry}
        self.assertFalse(any(x['severity']=='STOP' for x in validate_for_analysis(note)))
        for change in [dict(unit='months'),dict(whole='1000'),dict(origin={'kind':'validated_text','raw':'1.000'})]:
            note['encounter']['numeric_provenance']['years']={**entry,**change}
            self.assertTrue(any(x['code']=='NUMERIC_PROVENANCE_MISMATCH' for x in validate_for_analysis(note)))
        for weight in [0,0.5,181,1000]:
            self.assertFalse(valid_therapy_context({'weight_kg':weight,'allergies_reviewed':True}))
        for weight in [1,70,180]:
            self.assertTrue(valid_therapy_context({'weight_kg':weight,'allergies_reviewed':True}))
        self.assertFalse(valid_therapy_context({'weight_kg':1,'allergies_reviewed':True,
                                              'numeric_provenance':{'weight_kg':selected('1.000','1','mg')}}))

    def test_reviewed_tests_keep_two_readings_and_original_then_detect_tampering(self):
        source=payload('Na 1.000 mmol/L\nCl 100 mmol/L\nHCO3 20 mmol/L')
        original=deepcopy(source['note'])
        candidate=prepare(source)['candidate']
        for whole,interpretation,expected in [('1','decimal',-119),('1000','integer',880)]:
            entry=selected('1.000',whole,'mmol/L',interpretation)
            values={'Na':{'value':entry,'unit':'mmol/L'},'Cl':{'value':100,'unit':'mmol/L'},'HCO3':{'value':20,'unit':'mmol/L'}}
            result=calculate({'note':original,'candidate':candidate,'review':{'confirmed':True,'values':values}})
            self.assertFalse(result['blocked'],result)
            self.assertEqual(result['result']['value'],expected)
            self.assertEqual(result['result']['numeric_provenance']['Na'],entry)
            self.assertEqual(result['note']['complementary_tests']['laboratory'],original['complementary_tests']['laboratory'])
            report=result['note']['complementary_tests']['other'][-1]
            self.assertTrue(trusted_calculation(report))
            report['calculation_provenance']['numeric_provenance']['Na']['unit']='mg/dL'
            self.assertFalse(trusted_calculation(report))
        entry['unit']='mg/dL'
        with self.assertRaises(ValueError):
            calculate({'note':original,'candidate':candidate,'review':{'confirmed':True,'values':values}})

    def test_infusion_decodes_units_before_the_existing_engine_and_binds_provenance(self):
        body=request('adult-arrhythmias')
        body['intent']['query']='Isoprenalina, BAV completo, 80 años'
        body['facts']={'infusion_proposal':{'amount_mg':selected('1.000','1','mg'),'final_volume_ml':50,'dose_mcg_min':5}}
        result=generate(body)
        self.assertFalse(result['blocked'],result)
        self.assertEqual(result['flow']['infusion_proposal']['amount_mg'],1)
        self.assertEqual(result['flow']['numeric_provenance']['infusion_proposal.amount_mg'],body['facts']['infusion_proposal']['amount_mg'])
        self.assertIn('original 1.000',result['plan']['sections']['medications'])
        body['facts']['infusion_proposal']['amount_mg']['unit']='mL'
        with self.assertRaises(ValueError):
            generate(body)

    def test_language_withdrawn_vital_cannot_be_exported_as_reviewed(self):
        note=new_note()
        note['exam']['vitals']=[dict(time_label='12:00',bp=None,hr=None,rr=None,spo2=None,
            oxygen=None,temperature_c=None,gcs=None,source='clinician_entry',numeric_review_pending=True,
            numeric_provenance={'spo2':selected('1.000','1','%')})]
        self.assertIn('NUMERIC_PROVENANCE_MISMATCH',[issue['code'] for issue in validate_for_analysis(note)])

    def test_N6_zero_dose_preserves_the_existing_nonnegative_infusion_contract(self):
        body=request('adult-arrhythmias')
        body['intent']['query']='Isoprenalina, BAV completo, 80 años'
        body['facts']={'infusion_proposal':{'dose_mcg_min':dict(schema='clinical-decimal/v1',whole='0',fraction='',unit='mcg/min',origin={'kind':'validated_text','raw':'0'})}}
        result=generate(body)
        self.assertFalse(result['blocked'],result)
        self.assertEqual(result['flow']['infusion_proposal']['dose_mcg_min'],0)
        body['facts']['infusion_proposal']['dose_mcg_min']['whole']='-1'
        with self.assertRaises(ValueError):
            generate(body)

    def test_H11_skipped_extended_fields_are_neither_interpreted_nor_echoed_as_validated(self):
        forms=json.loads((Path(__file__).resolve().parents[1]/'calculators/review-fields.json').read_text(encoding='utf-8'))
        fields=forms['pecarn-head-injury']
        values={f['key']:(False if f['type']=='choice' else 0) for f in fields}
        values.update(age_years=1,gcs=15,acting_normally_parent=True)
        # Only the infant branch applies: this malformed dictionary must not be
        # returned as evidence that the irrelevant older-child branch was validated.
        values['vomiting']={'not':'validated'}
        with patch.object(scores,'EXTENDED',True),patch.dict(scores.FORMS,{'pecarn-head-injury':fields}):
            result=scores.calculate_request({'score_id':'pecarn-head-injury','revision':scores.catalog()['revision'],'values':values})
        self.assertNotIn('vomiting',result['inputs'])
        self.assertNotIn('vomiting',result.get('numeric_provenance',{}))


if __name__=='__main__':
    unittest.main()
