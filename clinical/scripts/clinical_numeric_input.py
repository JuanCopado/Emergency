"""NUM-01 D structured decimal transport. No coercion of unstructured text.

Adapters supply the current field's unit and clinical contract, not the client.
Source documents and their literal quotations never pass through this service.
"""
import math
import re
from decimal import Decimal, InvalidOperation


SCHEMA = 'clinical-decimal/v1'
AMBIGUOUS = re.compile(r'[1-9][0-9]{0,2}\.[0-9]{3}', re.ASCII)


def _canonical(text):
    if not isinstance(text, str) or not re.fullmatch(r'-?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)', text, re.ASCII):
        raise ValueError('invalid decimal digits')
    negative = text.startswith('-')
    text = text.removeprefix('-')
    whole, _, fraction = text.partition('.')
    whole = whole.lstrip('0') or '0'
    fraction = fraction.rstrip('0')
    canonical = whole + ('.' + fraction if fraction else '')
    return ('-' if negative and canonical != '0' else '') + canonical


def _decimal_parts(value, unit, signed):
    if not isinstance(value, dict) or set(value) != {'schema', 'whole', 'fraction', 'unit', 'origin'}:
        raise ValueError('structured decimal object required')
    if value['schema'] != SCHEMA or value['unit'] != unit:
        raise ValueError('decimal schema or unit mismatch')
    whole, fraction = value['whole'], value['fraction']
    if (not isinstance(whole, str) or not re.fullmatch(r'-?(?:0|[1-9][0-9]*)', whole, re.ASCII)
            or not isinstance(fraction, str) or not re.fullmatch(r'[0-9]*', fraction, re.ASCII)):
        raise ValueError('invalid decimal parts')
    text = whole + ('.' + fraction if fraction else '')
    if whole.startswith('-') and not signed:
        raise ValueError('signed quantity not allowed')
    if _canonical(text) != text:
        raise ValueError('noncanonical decimal parts')
    return text, fraction



def _validate_origin(origin, text):
    if not isinstance(origin, dict):
        raise ValueError('decimal provenance required')
    if origin == {'kind': 'decimal_control'}:
        pass
    elif set(origin) == {'kind', 'raw'} and origin['kind'] == 'validated_text':
        raw = origin['raw']
        if not isinstance(raw, str) or AMBIGUOUS.fullmatch(raw.removeprefix('-')) or _canonical(raw) != text:
            raise ValueError('invalid unambiguous original')
    elif set(origin) == {'kind', 'raw', 'interpretation'} and origin['kind'] == 'explicit_choice':
        raw = origin['raw']
        if not isinstance(raw, str) or not AMBIGUOUS.fullmatch(raw):
            raise ValueError('invalid ambiguous original')
        if origin['interpretation'] == 'decimal':
            expected = _canonical(raw)
        elif origin['interpretation'] == 'integer':
            expected = _canonical(raw.replace('.', ''))
        else:
            raise ValueError('explicit interpretation required')
        if text != expected:
            raise ValueError('chosen quantity differs from original')
    else:
        raise ValueError('invalid decimal provenance')



def _engine_number(text, minimum, maximum, exclusive_minimum, exclusive_maximum, integer):
    try:
        exact = Decimal(text)
        low = Decimal(str(minimum)) if minimum is not None else None
        high = Decimal(str(maximum)) if maximum is not None else None
        if low is not None and (exact < low or (exclusive_minimum and exact == low)):
            raise ValueError('below decimal boundary')
        if high is not None and (exact > high or (exclusive_maximum and exact == high)):
            raise ValueError('above decimal boundary')
        number = float(exact)
    except (InvalidOperation, OverflowError):
        raise ValueError('invalid decimal magnitude') from None
    if not math.isfinite(number) or (number == 0 and exact != 0):
        raise ValueError('nonfinite or underflowed decimal')
    if integer and abs(number) > 9007199254740991:
        raise ValueError('integer cannot round-trip to client')
    return int(number) if integer else number



def structured_number(value, *, unit, minimum=None, maximum=None, integer=False,
                      exclusive_minimum=False, exclusive_maximum=False, precision=None, signed=False):
    """Revalidate every part before conversion to the existing engine number."""
    text, fraction = _decimal_parts(value, unit, signed)
    _validate_origin(value['origin'], text)
    if integer and fraction:
        raise ValueError('integer required')
    if precision is not None and len(fraction) > precision:
        raise ValueError('decimal precision exceeded')
    return _engine_number(text, minimum, maximum, exclusive_minimum, exclusive_maximum, integer)


def unambiguous_entry(raw, unit):
    """Source token evidence, not an interpretation or source authentication."""
    if not isinstance(raw, str) or AMBIGUOUS.fullmatch(raw):
        return None
    try:
        whole, _, fraction = _canonical(raw).partition('.')
        entry = dict(schema=SCHEMA, whole=whole, fraction=fraction, unit=unit,
                     origin=dict(kind='validated_text', raw=raw))
        structured_number(entry, unit=unit)
        return entry
    except (ValueError, TypeError):
        return None
