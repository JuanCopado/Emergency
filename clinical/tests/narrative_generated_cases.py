"""Fixed-seed grammar, shared with the browser test through the real Python reader."""
import json
import sys
from pathlib import Path

# Also runs as a script from the app tests, where PYTHONPATH is not set.
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from therapeutic_flow import NarrativeNumberError, recognize, separate_measurements, _normal

SEED = 302289


def generated_cases():
    state = SEED
    prefixes = ['TA 120/80', 'FC 90', 'Hb 12.5', 'SpO₂ 96', 'APGAR 9', 'Na 140']
    separators = [', ', ' - ', '\n', ' ', '\u00a0']
    units = [('kg', 'weight'), ('años', 'age'), ('mcg/min', 'dose'), ('mg/kg/min', 'dose')]
    forms = ['5', '72', '7, 2', '7\n2', '− 5', '7 hasta 12', 'between 7 and 12', '7⁻12', '7 . 2']
    rows = []
    for index in range(480):
        def pick(items):
            nonlocal state
            state = (1664525 * state + 1013904223) & 0xffffffff
            return items[state % len(items)]
        prefix, separator, form, (unit, field) = pick(prefixes), pick(separators), pick(forms), pick(units)
        expected = float(form) if form in ['5', '72'] and not (prefix == 'Na 140' and field == 'dose') else None
        rows.append({'id': index, 'text': prefix + separator + form + ' ' + unit, 'field': field, 'unit': unit, 'expected': expected})
    return rows


def outcomes():
    results = []
    for case in generated_cases():
        try:
            r = recognize(case['text'])
            result = [r['weight_kg'], r['age_years'], r['requested_dose_mcg_min']]
            error = None
        except NarrativeNumberError as caught:
            result, error = [None, None, None], caught.code
        results.append({**case, 'server': result, 'error': error,
                        'separated': separate_measurements(_normal(case['text']))})
    return results


if __name__ == '__main__':
    print(json.dumps(outcomes(), ensure_ascii=True))
