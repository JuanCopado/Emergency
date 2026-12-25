"""High-risk source boundaries: age, CT triage, dose caps and escalation."""
import hashlib
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from pediatric_burn_calculator import burn_plan


def module(module_id, bundle='special-populations'):
    text = (ROOT / f'modules/{bundle}.md').read_text()
    return re.search(r'^## ' + re.escape(module_id) + r'\n(.*?)(?=^## |\Z)', text, re.M | re.S)[1]


class TbiPediatricReferenceSafetyTests(unittest.TestCase):
    def test_observed_cohort_metrics_do_not_become_universal_npv_99(self):
        review = json.loads((ROOT / 'qa/TBI_AND_EIGHT_PEDIATRIC_REVIEW_2026-11-14.json').read_text())
        safety = review['biomarker_safety']; cohort = safety['cohort']
        self.assertEqual(sum(cohort[k] for k in ['true_positive', 'false_negative', 'true_negative', 'false_positive']), 970)
        self.assertAlmostEqual(100 * cohort['true_negative'] / (cohort['true_negative'] + cohort['false_negative']), 96.5156794425)
        self.assertAlmostEqual(100 * cohort['true_positive'] / (cohort['true_positive'] + cohort['false_negative']), 96.4664310954)
        self.assertFalse(safety['automatic_ct_avoidance'])
        self.assertFalse(safety['automatic_discharge'])
        self.assertFalse(safety['pediatric_adult_cutoff_extrapolation'])
        self.assertTrue(safety['same_cohort_not_independent_replication'])

    def test_biomarkers_do_not_override_adult_emergency_or_pediatric_age_gates(self):
        adult = module('traumatic-intracranial-mass-effect', 'neurologic')
        child = module('pediatric-head-injury')
        self.assertIn('a negative result cannot cancel urgent CT', adult)
        self.assertIn('age >=18', adult)
        self.assertIn('within 24 h', adult)
        self.assertIn('Ages **16--17**', child)
        self.assertIn('do not use adult GFAP/UCH-L1 or S100B thresholds', child)
        self.assertIn('Horta', adult)
        self.assertIn('5 mL/kg IV over 5--20 minutes', adult)

    def test_head_injury_escalation_includes_gcs_eight_and_two_point_fall(self):
        text = module('pediatric-head-injury')
        self.assertIn('persistent **GCS <=8**', text)
        self.assertIn('fall of >=2 GCS points', text)
        self.assertNotIn('persistent **GCS <8**', text)
        self.assertIn('not 1 or 0', text)
        self.assertIn('NT', text)

    def test_sedation_has_product_dependent_caps_rescue_and_recovery(self):
        text = module('pediatric-procedural-sedation')
        for anchor in ['100 micrograms', '75 micrograms', '300 micrograms/mL', 'capnography', 're-sedation', '3--5 min', 'responsible adult']:
            self.assertIn(anchor, text)
        self.assertIn('after two doses', text)

    def test_hfno_checkpoints_never_delay_deterioration_response(self):
        text = module('pediatric-acute-respiratory-support')
        self.assertIn('not permission to wait', text)
        self.assertIn('not a reason to remove needed oxygen', text)
        self.assertIn('maximum **50 L/min**', text)
        self.assertIn('ready invasive-airway rescue plan', text)

    def test_infant_cns_doses_are_not_older_child_vancomycin(self):
        text = module('pediatric-cns-infection')
        self.assertIn('infants <=90 days require the infant-specific regimen', text)
        self.assertIn('>90 days with normal renal function', text)
        self.assertIn('max 2 g in this 0--2-month RCH table', text)
        self.assertIn('reference duration is **4 days**', text)
        self.assertIn('not the meningitis dose', text)

    def test_paracetamol_special_exposures_do_not_follow_single_ingestion_nomogram(self):
        text = module('pediatric-toxicology')
        self.assertIn('Do not use the nomogram for repeated supratherapeutic ingestion', text)
        self.assertIn('within 8 h', text)
        self.assertIn('modified-release', text.lower())
        self.assertIn('>2 times', text)
        self.assertIn('final infusion volume', text)

    def test_dka_retains_no_bolus_and_rapid_acting_overlap_boundary(self):
        text = module('pediatric-dka')
        for anchor in ['Do **not** give an insulin bolus', 'K <3.5 mmol/L at presentation',
                       'withhold insulin if K falls <3.0', 'at least 4 h before stopping',
                       'rapid-acting dose with a meal **15--30 min before stopping',
                       'restart 1 h before stopping the infusion and do not give SC basal',
                       'mannitol 20% 0.5--1 g/kg', '3% sodium chloride 2.5--5 mL/kg']:
            self.assertIn(anchor, text)
        for obsolete in ['30--60 min', 'pH <9.9', '3 mL/kg IV over 15 min', '60 mmol/L']:
            self.assertNotIn(obsolete, text)
        fluids = module('pediatric-iv-fluid-therapy')
        dka = next(line for line in fluids.splitlines() if '**DKA:**' in line)
        for anchor in ['10--20 mL/kg aliquots', 'first hour', 'reassessed after each bolus',
                       '17 mmol/L', 'ISPAD 2026', 'pediatric-dka']:
            self.assertIn(anchor, dka)
        self.assertNotIn('<=15 mmol/L', dka)
        self.assertNotIn('20 mL/kg 0.9% saline rapidly', dka)

    def test_dka_guide_source_identity_and_complementary_scope(self):
        guides = ROOT.parent / 'app' / 'src' / 'clinical-guides'
        paths = json.loads((guides / 'decisionPaths.json').read_bytes())
        links = json.loads((guides / 'evidenceLinks.json').read_bytes())
        key = 'pediatric-dka'
        registry = json.loads((ROOT / 'references/evidence-registry.json').read_bytes())['modules'][key]
        primary = 'https://doi.org/10.1159/hrp/adaag078'
        self.assertEqual(registry['primary_source_url'], primary)
        fields = json.loads((ROOT / 'references/module-field-evidence-20261130.json').read_bytes())
        row = next(r for r in fields['modules'] if r['module_id'] == key)
        self.assertEqual(paths[key]['pending'], len(row['pending_evidence_fields']))
        self.assertIn('RCH escalation advice', module(key))
        self.assertIn('main text does not specify these values', module(key))
        self.assertEqual(paths[key]['checked'], registry['last_checked'])
        self.assertEqual(paths[key]['reference'], primary)
        self.assertEqual(paths[key]['access'], 'owner_reference')
        review = registry['review_d5b']
        self.assertFalse(review['publisher_pdf_directly_checked'])
        self.assertFalse(review['runtime_allowed'])
        self.assertIn('Figure 4 and section 5.5 agree on pH <6.9', review['historical_review'])
        self.assertIn('OCR error', review['historical_review'])
        self.assertNotIn('Figure 4 discrepancy', review['historical_review'])
        self.assertIn('rch.org.au', paths[key]['extra'])
        for name in [key, 'pediatric-iv-fluid-therapy']:
            fields = {item[0]: item[1] for item in links[name]}
            self.assertEqual(len(fields), len(links[name]))
            for line in module(name).splitlines():
                if not line.startswith('- '):
                    continue
                if name != key and not line.startswith('- **DKA:**'):
                    continue
                if line.startswith(('- Scope:', '- Use pediatric_dka_calculator.py')):
                    continue
                link_id = hashlib.sha256((name + '\n' + line[2:]).encode()).hexdigest()[:14]
                # IMP-12 3L-D5: the UK position (NICE NG18) links to its own source, never to ISPAD.
                ng18 = line.startswith(('- **Other guideline position (not selected over ISPAD 2026 above): NICE NG18', '- **3L-DK'))
                expected = ('https://www.nice.org.uk/guidance/ng18/chapter/Recommendations' if ng18
                            else paths[key]['extra'] if line.startswith('- Retained from RCH') else primary)
                self.assertEqual(fields.get(link_id), expected, line[:60])

    def test_burn_arithmetic_is_an_initial_estimate_that_discounts_prior_fluid(self):
        # Independent worked case: 20kg,20% =>1200mL resuscitation,
        #600mL first phase,600mL second phase; maintenance1500mL/day.
        plan = burn_plan(20, 20, hours_since_burn=4, prior_iv_fluid_ml=0, age_months=72)
        self.assertEqual(plan['resuscitation_24h_ml'], 1200)
        self.assertEqual(plan['first_phase_rate_ml_h'], 150)
        self.assertEqual(plan['second_phase_rate_ml_h'], 37.5)
        self.assertEqual(plan['maintenance_ml_h'], 62.5)
        discounted = burn_plan(20, 20, hours_since_burn=4, prior_iv_fluid_ml=200, age_months=72)
        self.assertEqual(discounted['first_phase_rate_ml_h'], 100)
        text = module('pediatric-burns')
        self.assertNotIn('no prior-fluid input', text)
        self.assertIn('It requires the hours since the burn, the IV fluid already given and the age', text)
        self.assertIn('not an exactly equal calculation', text)
        self.assertNotEqual(plan['maintenance_ml_h'], 4 * 10 + 2 * 10)

    def test_sepsis_resources_and_adrenal_ecg_do_not_create_unsafe_wait_gates(self):
        text = module('pediatric-sepsis')
        self.assertIn('do not give bolus fluid for sepsis without hypotension', text)
        self.assertIn('not the initial target', text)
        # Owner decision 2026-12-23 (#209/8013672314): national rules live in the national adapter, not in the international core.
        self.assertNotIn('DGS 014/2018', text)
        self.assertIn('do not substitute, average or stack regimens from different sources', text)
        portugal = (ROOT / 'references/portugal-context.md').read_text()
        self.assertIn('DGS 014/2018', portugal)
        self.assertIn('must not be silently substituted, averaged or repeated', portugal)
        text = module('pediatric-adrenal-crisis')
        self.assertIn('do not wait for both K >7 and ECG changes', text)
        self.assertIn('not a blend with different BSPED age bands', text)


if __name__ == '__main__':
    unittest.main()
