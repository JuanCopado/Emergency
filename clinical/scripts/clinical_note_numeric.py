"""Revalidate numeric representations against effective note/context fields."""
import math
import re
import json
from pathlib import Path
from clinical_numeric_input import structured_number


def provenance_matches(provenance, values, units):
    if not isinstance(provenance, dict) or set(provenance)-set(units):
        return False
    try:
        for field, entry in provenance.items():
            weight = field == 'weight_kg'
            number = structured_number(entry, unit=units[field], minimum=1 if weight else 3 if field=='gcs' else None,
                                       maximum=180 if weight else 15 if field=='gcs' else None,integer=field=='gcs')
            effective = values.get(field)
            if field == 'gcs' and isinstance(effective, str):
                if effective != entry['whole']+('.'+entry['fraction'] if entry['fraction'] else ''):
                    return False
            elif type(effective) not in (int, float) or effective != number:
                return False
    except (ValueError, TypeError, KeyError):
        return False
    return True


def valid_therapy_context(context):
    if (not isinstance(context, dict) or set(context)-{'numeric_provenance'} != {'weight_kg','allergies_reviewed'}
            or type(context.get('allergies_reviewed')) is not bool):
        return False
    weight = context['weight_kg']
    return ((weight is None or type(weight) in (int,float) and math.isfinite(weight) and 1 <= weight <= 180)
            and provenance_matches(context.get('numeric_provenance', {}),context,{'weight_kg':'kg'}))


def numeric_note_issues(note):
    encounter = note.get('encounter', {})
    rows = [(encounter,encounter.get('age',{}),{'years':'years','months':'months'})]
    units = {'hr':'bpm','rr':'breaths/min','spo2':'%','temperature_c':'°C','gcs':''}
    rows.extend((row,row,units) for row in note.get('exam',{}).get('vitals',[]))
    issues=[{'severity':'STOP','code':'NUMERIC_PROVENANCE_MISMATCH',
             'message':'Numeric representation, unit and effective value require reconciliation.'}
            for owner,values,contract in rows
            if owner.get('numeric_review_pending') is True or not provenance_matches(owner.get('numeric_provenance',{}),values,contract)]
    issues.extend({'severity':'STOP','code':'NUMERIC_GCS_INVALID','message':'GCS requires an explicitly resolved integer from 3 to 15.'}
                  for row in note.get('exam',{}).get('vitals',[])
                  if row.get('gcs') is not None and not re.fullmatch(r'(?:[3-9]|1[0-5])',str(row['gcs'])))
    return issues



def numeric_trace(owner, values, units, language=None):
    """Human-readable source representation, after matching the effective fields."""
    provenance=owner.get('numeric_provenance',{})
    if not provenance_matches(provenance,values,units):
        raise ValueError('Numeric provenance mismatch at document rendering')
    copy=None
    if language:
        labels=json.loads((Path(__file__).resolve().parents[1]/'qa'/'numeric-provenance-labels.json').read_text(encoding='utf-8'))
        copy=labels.get(language.split('-')[0])
        if not copy:
            raise ValueError('Numeric provenance language is not supported')
    lines=[copy['title']+' · '+copy['pending']] if copy and provenance else []
    for field,entry in provenance.items():
        effective=entry['whole']+('.'+entry['fraction'] if entry['fraction'] else '')
        raw=entry['origin'].get('raw',effective)
        label=' · '+copy['fields'][field] if copy and field in copy['fields'] else ''
        lines.append(f"{field}: {raw} → {effective} {entry['unit']}"+label)
    return lines
