import base64
import io
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
import zipfile
from xml.etree import ElementTree
from copy import deepcopy
from pypdf import PdfReader

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from pediatric_catalog import build_catalog
from pediatric_outpatient_api import calculate_request
from pediatric_outpatient_calculator import ZERO_ROUNDED_VOLUME_ERROR
from pediatric_result_exporter import export_request

CASES=json.loads((ROOT/'qa/V1.44_PEDIATRIC_EXPORT_CASES.json').read_text(encoding='utf-8'))['cases']

def request(case):
    return {**deepcopy(case['calculation']), 'source_revision':build_catalog()['source_revision']}

def norm(s): return ''.join(s.split())

class PediatricExportTests(unittest.TestCase):
    def test_display_precision_keeps_raw_snapshot_and_non_artifacts(self):
        from pediatric_result_exporter import _human_result
        snapshot = {'result': dict(dose_mg=2.6999999999999997, volume_per_dose=dict(exact_ml=6.749999999999999),
                                   estimated_total_course_ml=6.749999999999999, other=2.6999999999999997)}
        original = deepcopy(snapshot)
        self.assertEqual(_human_result(snapshot), dict(dose_mg=2.7, volume_per_dose=dict(exact_ml=6.75),
                                                      estimated_total_course_ml=6.75, other=2.6999999999999997))
        self.assertEqual(snapshot, original)
        for value in [0, 1e-12, 0.0625, 1.2345678901234567, 2.699999999999998, 1.00000000000123]:
            self.assertEqual(_human_result({'result': {'dose_mg': value}})['dose_mg'], value)

    def test_human_decimal_never_rewrites_quotes_or_rounds(self):
        from pediatric_result_exporter import _print_sections
        sections = [('Datos utilizados', []), ('Resultado canónico', []), ('Fuente', ['1.25'])]
        values = dict(inputs={'x': 0.5}, result={'x': [2.6999999999999997, '1.25']})
        original = deepcopy(values)
        result = list(_print_sections(sections, values, ','))
        self.assertEqual(result[0][1], ['x: 0,5'])
        self.assertEqual(result[1][1], ['x[0]: 2,6999999999999997', 'x[1]: 1.25'])
        self.assertEqual(result[2], sections[2])
        self.assertEqual(original, values)
        with self.assertRaises(ValueError):
            list(_print_sections(sections, values, ';'))

    def test_consecutive_band_fields_print_as_one_block_without_editing_the_snapshot(self):
        from pediatric_result_exporter import _print_sections
        rows = ["bands[0].a: A", "bands[0].b: B", "bands[1].a: C", "label: bands[1].b: D"]
        original = deepcopy(rows)
        [(title, blocks)] = _print_sections([("Title", rows)])
        self.assertEqual(title, "Title")
        self.assertEqual(blocks, ["\n".join(rows[:2]), *rows[2:]])
        self.assertEqual(rows, original)

    def test_clindamycin_warning_keeps_english_original_with_local_translation_notice(self):
        body = dict(regimen_id='clindamycin-mrsa-skin', source_revision=build_catalog()['source_revision'],
                    patient=dict(age_months=60, actual_weight_kg=20, allergies=[], active_medications=[],
                                 known_renal_impairment=False, known_hepatic_impairment=False))
        result = calculate_request(body)
        alert = next(a for a in result['safety']['alerts'] if a['code'] == 'PRODUCT_CONCENTRATION_REQUIRED')
        self.assertIn('no selected product concentration', alert['message'])
        for fmt in ('json', 'pdf', 'docx'):
            with self.subTest(fmt=fmt):
                data = base64.b64decode(export_request(dict(format=fmt, calculation=body,
                                                            expected_result=result['result']))['content_base64'])
                if fmt == 'json':
                    text = ' '.join(dict(json.loads(data)['sections'])['Alertas y revisión'])
                elif fmt == 'pdf':
                    text = ' '.join(p.extract_text() for p in PdfReader(io.BytesIO(data)).pages)
                else:
                    with zipfile.ZipFile(io.BytesIO(data)) as archive:
                        text = ' '.join(ElementTree.fromstring(archive.read('word/document.xml')).itertext())
                notice = norm('Alertas originales en inglés [en]. Traducción clínica pendiente.')
                section = norm(text).split(norm('Alertas y revisión'))[-1].split(norm('Datos utilizados'))[0]
                self.assertIn(notice, section)
                self.assertIn(norm(alert['message']), section)
                self.assertLess(section.index(notice), section.index(norm(alert['message'])))

    def test_new_sheet_edit_is_detected_in_catalog_and_report_without_extending_acceptance(self):
        from pediatric_catalog import REGISTRY, serialize_catalog
        from pediatric_result_exporter import build_report
        original = REGISTRY.read_bytes()
        for name in ('paracetamol-pain-fever-home', 'cetirizine-urticaria-ge1y'):
            registry = json.loads(original)
            entry = next(row for row in registry['entries'] if row['id'] == name)
            entry['source'] += ' (synthetic revision)'
            with self.subTest(name=name), patch('pediatric_catalog.REGISTRY') as source:
                source.read_text.return_value = json.dumps(registry)
                decision, = json.loads(serialize_catalog())['reference_decisions']
                self.assertEqual(decision['count'], 39)
                report = build_report({'regimen_id': name, 'patient': {}}, {'medication_safety': {}})
                with self.subTest(output='report'):
                    self.assertIn('Ficha modificada tras la revisión: ' + name, ' '.join(report['sections'][1][1]))
                with self.subTest(output='catalog'):
                    self.assertIn(name, decision['changed_after_review'])
                    self.assertEqual(len(decision['changed_after_review']), 4)
                entry['source'] = entry['source'].removesuffix(' (synthetic revision)')
                source.read_text.return_value = json.dumps(registry, sort_keys=True)
                restored, = json.loads(serialize_catalog())['reference_decisions']
                self.assertNotIn(name, restored['changed_after_review'])

    def test_sheet_notice_is_bound_to_the_selected_id(self):
        from pediatric_result_exporter import build_report
        for name, changed in [('tmp-smx-mrsa-skin', True), ('lactulose-constipation-1mo18y', True),
                              ('macrogol3350-electrolytes-disimpaction-5to11', True),
                              ('azithromycin-pertussis-ge6mo', False), ('fexofenadine-allergic-rhinitis', False)]:
            with self.subTest(name=name):
                report = build_report({'regimen_id': name, 'patient': {}}, {'medication_safety': {}})
                limits = ' '.join(report['sections'][1][1])
                self.assertIn('87f6aeb1', limits)
                self.assertIn('cambios del motor', limits)
                self.assertEqual(f'Ficha modificada tras la revisión: {name}' in limits, changed)

    def test_positive_volume_rounding_to_zero_blocks_calculation_and_all_exports(self):
        body = request(next(case for case in CASES if case['id'] == 'paracetamol'))
        last_result = calculate_request(body)['result']
        # Keep the entered weight in the accepted domain. Synthetic external
        # concentrations exercise the rounding guard independently of that gate.
        body['patient'].update(age_months=6, actual_weight_kg=1, ideal_weight_kg=1)
        body['product']['external_concentration_verified'] = True
        for concentration in (1500, 5000, 1e300):
            body['product']['concentration_mg_per_ml'] = concentration
            with self.subTest(concentration=concentration):
                with self.assertRaises(ValueError) as caught:
                    calculate_request(body)
                self.assertEqual(str(caught.exception), ZERO_ROUNDED_VOLUME_ERROR)
            for fmt in ('json', 'pdf', 'docx'):
                with self.subTest(concentration=concentration, fmt=fmt):
                    with self.assertRaises(ValueError) as caught:
                        export_request({'format': fmt, 'calculation': body, 'expected_result': last_result})
                    self.assertEqual(str(caught.exception), ZERO_ROUNDED_VOLUME_ERROR)

        body['product']['concentration_mg_per_ml'] = 240
        volume = calculate_request(body)['result']['volume_per_dose']
        self.assertEqual(volume['exact_ml'], 0.0625)
        self.assertNotIn('rounded_0_1_ml', volume)
        self.assertIn('exceeds', volume['warning'])

    def test_all_three_formats_preserve_all_canonical_fields_and_alerts(self):
        for case in CASES:
            with self.subTest(case=case['id']):
                body=request(case);computed=calculate_request(body);result=computed['result'];report=computed['export_report']
                for key,want in case['expected'].items():
                    got=result
                    for part in key.split('.'):got=got[part]
                    self.assertAlmostEqual(got,want)
                self.assertEqual(report['snapshot']['inputs'],case['calculation'])
                self.assertEqual(report['snapshot']['result'],result)
                self.assertEqual(report['snapshot']['safety'],computed['safety'])
                self.assertEqual(report['snapshot']['clinical_status'],'CLINICALLY_PENDING')
                # Export the current evidence state without treating GREEN as
                # clinical release; the independent CLINICALLY_PENDING check stays.
                registry=json.loads((ROOT/'references/evidence-registry.json').read_text(encoding='utf-8'))
                self.assertEqual(report['snapshot']['evidence_status'],
                                 registry['modules']['pediatric-outpatient-medications']['status'])
                for fmt in ('json','pdf','docx'):
                    data=base64.b64decode(export_request({'format':fmt,'calculation':body,'expected_result':result})['content_base64'])
                    if fmt=='json':self.assertEqual(json.loads(data),report);continue
                    if fmt=='pdf':
                        pdf=PdfReader(io.BytesIO(data));self.assertGreater(len(pdf.pages),1)
                        text='\n'.join(p.extract_text() for p in pdf.pages)
                    else:
                        with zipfile.ZipFile(io.BytesIO(data)) as z:
                            xml=ElementTree.fromstring(z.read('word/document.xml'))
                            text='\n'.join(x.text or '' for x in xml.iter('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}t'))
                    for heading,paragraphs in report['sections']:
                        expected_display = {
                            'dose_mg: 2.6999999999999997': 'dose_mg: 2.7',
                            'volume_per_dose.exact_ml: 6.749999999999999': 'volume_per_dose.exact_ml: 6.75',
                            'estimated_total_course_ml: 6.749999999999999': 'estimated_total_course_ml: 6.75',
                        } if heading == 'Resultado canónico' else {}
                        for line in [heading, *paragraphs]:
                            self.assertIn(norm(expected_display.get(line, line)), norm(text))
                            if line in expected_display:
                                self.assertNotIn(norm(line), norm(text))

    def test_profile_change_requires_recalculation_even_below_both_caps(self):
        body = request(next(case for case in CASES if case['id'] == 'queensland'))
        body['patient']['actual_weight_kg'] = 22
        result = calculate_request(body)['result']
        body['patient']['mrsa_profile'] = 'rch-2026'
        self.assertEqual(result['dose_mg'], calculate_request(body)['result']['dose_mg'])
        for fmt in ('json', 'pdf', 'docx'):
            with self.assertRaisesRegex(ValueError, 'Calculation changed'):
                export_request({'format':fmt, 'calculation':body, 'expected_result':result})

    def test_rejects_stop_boundary_stale_tampered_and_unknown_format(self):
        body=request(CASES[0]);result=calculate_request(body)['result']
        good={'format':'json','calculation':body,'expected_result':result}
        variants=[]
        bad=deepcopy(good);bad['expected_result']['dose_mg']=1;variants.append(bad)
        bad=deepcopy(good);bad['calculation']['source_revision']='old';variants.append(bad)
        bad=deepcopy(good);bad['calculation']['patient'].pop('home_analgesia_antipyresis_appropriate');variants.append(bad)
        bad=deepcopy(good);bad['format']='html';variants.append(bad)
        bad=deepcopy(good);bad['calculation']=request(CASES[2]);bad['calculation']['patient']['actual_weight_kg']=40;variants.append(bad)
        for bad in variants:
            with self.subTest(bad=bad):
                with self.assertRaises(ValueError):export_request(bad)

    def test_missing_values_are_not_filled_in(self):
        report=calculate_request(request(CASES[2]))['export_report']
        self.assertNotIn('product',report['snapshot']['inputs'])
        self.assertNotIn('concentration_mg_per_ml',report['snapshot']['result'])
        self.assertNotIn('ideal_weight_kg',report['snapshot']['inputs']['patient'])

if __name__=='__main__': unittest.main()
