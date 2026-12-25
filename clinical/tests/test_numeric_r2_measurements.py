"""Independent annex plus fixed-seed whole-number properties. Synthetic only."""
import json
from pathlib import Path
import re
import time
import unittest

import narrative_allow_list
from therapeutic_flow import recognize, NarrativeNumberError, _CLOSED_MEASUREMENTS, _DETACHED_BEFORE, _LIST_DASH_BEFORE, _ALTERNATIVE_BEFORE, _RATE_START, _RATE_FIGURE, _RATE_FIGURE_UNIT, _RATE_DRUG, _RATE_OF, _RATE_ASKED, _RATE_UNKNOWN, _RATE_SUBSTANCE, _RATE_SUBSTANCE_FIRST, _RATE_SUBSTANCE_AFTER, _RATE_ESCALATION, _RATE_FLUID, _RATE_HOUR, _LIST_NUMBER, _RATE_OTHER_WORD, _RATE_STOP, _RATE_LINK, _RATE_ADJACENT, _ALTERNATIVE_AFTER, _DURATION_BEFORE, _DURATION_AFTER, _SPLIT_FIGURE, separate_measurements
from narrative_generated_cases import outcomes

ROOT = Path(__file__).resolve().parents[2]
TABLE = json.loads((Path(__file__).parent / 'fixtures/narrative-measurement-cases.json').read_text(encoding='utf-8'))


class RoundTwoMeasurements(unittest.TestCase):
    def test_all_288_independent_annex_inputs(self):
        for case in TABLE['audit']:
            with self.subTest(n=case['n'], text=case['text']):
                # The annex is kept as delivered. n 253, «DM2, 80 años»: years written after a chronic condition are not offered as
                # the age since the owner contract of 24/12/2026 (allow-list).
                expected = {**case['expected_server'], 'age': None} if case['n'] == 253 else case['expected_server']
                if expected['error']:
                    with self.assertRaises(NarrativeNumberError):
                        recognize(case['text'])
                else:
                    got = recognize(case['text'])
                    self.assertEqual([got['weight_kg'], got['age_years'], got['requested_dose_mcg_min']],
                                     [expected['weight'], expected['age'], expected['dose']])

    def test_seeded_grammar_reads_the_written_figure_or_none(self):
        started = time.perf_counter()
        for case in outcomes():
            # The server does not expose mg/kg/min: its dose projection is intentionally absent.
            index = {'weight': 0, 'age': 1, 'dose': 2}[case['field']]
            expected = None if case['unit'] == 'mg/kg/min' else case['expected']
            with self.subTest(case=case['id'], text=case['text']):
                self.assertEqual(case['server'][index], expected)
        self.assertLess(time.perf_counter() - started, 20)

    def test_a_rate_written_for_another_drug_is_never_of_isoprenaline(self):
        table = json.loads((Path(__file__).parent / 'fixtures/other-drug-rate-cases.json').read_text(encoding='utf-8'))
        texts = [phrase.format(d=drug, n=rate) for drug in table['drugs'] for phrase in table['phrases'] for rate in table['rates']]
        read = []
        for text in texts + [phrase.format(d=drug) for drug in table['drugs'] for phrase in table['after']]:
            try:
                facts = recognize(text)
            except NarrativeNumberError:
                continue
            if facts['requested_dose_mcg_min'] is not None and not {'dose', 'drug'} & set(facts['ambiguities']):
                read.append(text)
        self.assertEqual(read, [])

    def test_patterns_and_remainder_guards_are_identical_and_ascii(self):
        source = (ROOT / 'app/src/lib/closedMeasurements.ts').read_text(encoding='utf-8')
        self.assertEqual(re.findall(r'String\.raw`(.+)`,', source), [p.pattern for p in _CLOSED_MEASUREMENTS])
        for name, pattern in [('DETACHED_REMAINDER', _DETACHED_BEFORE), ('LIST_DASH_CONTEXT', _LIST_DASH_BEFORE), ('ALTERNATIVE_FIGURE', _ALTERNATIVE_BEFORE),
                              ('SPLIT_FIGURE', _SPLIT_FIGURE), ('RATE_START', _RATE_START), ('RATE_FIGURE', _RATE_FIGURE), ('RATE_FIGURE_UNIT', _RATE_FIGURE_UNIT),
                              ('RATE_DRUG', _RATE_DRUG), ('RATE_OF', _RATE_OF), ('RATE_ASKED', _RATE_ASKED), ('RATE_UNKNOWN', _RATE_UNKNOWN),
                              ('RATE_HOUR', _RATE_HOUR), ('RATE_OTHER_WORD', _RATE_OTHER_WORD), ('RATE_STOP', _RATE_STOP), ('RATE_LINK', _RATE_LINK), ('LIST_NUMBER', _LIST_NUMBER),
                              ('RATE_ADJACENT', _RATE_ADJACENT), ('RATE_SUBSTANCE', _RATE_SUBSTANCE), ('RATE_SUBSTANCE_FIRST', _RATE_SUBSTANCE_FIRST), ('RATE_SUBSTANCE_AFTER', _RATE_SUBSTANCE_AFTER), ('RATE_ESCALATION', _RATE_ESCALATION), ('RATE_FLUID', _RATE_FLUID), ('ALTERNATIVE_AFTER', _ALTERNATIVE_AFTER), ('DURATION_BEFORE', _DURATION_BEFORE), ('DURATION_AFTER', _DURATION_AFTER)]:
            self.assertEqual(re.search('export const ' + name + r' = String.raw`(.+)`;', source)[1], pattern.pattern)
            self.assertTrue(pattern.flags & re.ASCII)
        listed = (ROOT / 'app/src/lib/narrativeAllowPatterns.ts').read_text(encoding='utf-8')
        mirrored = re.findall('export const ([A-Z_]+) = String.raw`(.+)`;', listed)
        self.assertEqual({name: source for name, source in mirrored}, {name: p.pattern for name, p in vars(narrative_allow_list).items() if isinstance(p, re.Pattern)})
        self.assertGreater(len(mirrored), 20)
        self.assertTrue(all(getattr(narrative_allow_list, name).flags & re.ASCII for name, _ in mirrored))
        self.assertTrue(all(p.flags & re.ASCII for p in _CLOSED_MEASUREMENTS))
        for blank in [' ', '\u00a0', '\u202f', '\n']:
            self.assertIn(';', separate_measurements('fc 90' + blank + '72 kg'))

    def test_hostile_2000_character_inputs_under_one_second(self):
        for text in ['9' * 2000, ' ' * 2000, ('fc 9, ' * 334)[:2000], ('1 - ' * 500), ('70 hasta ' * 223)[:2000],
                     '5×' * 1000, '5 × ' * 500, '5 coma ' * 285, '5;' * 1000, '5' + ';' * 1999, '5' + ' ' * 1998 + '×', '½' * 2000, '5\u200b' * 1000, ('5 mcg a ' * 250), '5' + '-' * 1999, 'fc 90;' * 333,
                     '72 \u00ba ' * 500, '5\uff0e' * 1000, 'peso una' + ' ,' * 990, 'un ' * 660 + '5 kg', ('fc 90, ' * 290)[:1980] + 'peso 7,5 kg', 'peso' + ' ' * 1980 + '7,5 kg']:
            started = time.perf_counter()
            try:
                recognize(text)
            except ValueError:
                pass
            self.assertLess(time.perf_counter() - started, 1)


if __name__ == '__main__':
    unittest.main()
