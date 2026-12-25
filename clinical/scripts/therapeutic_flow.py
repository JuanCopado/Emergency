"""Case orchestration over canonical therapeutic sources and signed note plans.

This module does not invent doses, approve a product, or replace the existing
therapy review/export gates. Missing clinical coverage is an explicit result.
"""
from copy import deepcopy
from clinical_numeric_input import structured_number,unambiguous_entry
import hashlib
import json
from pathlib import Path
import re
import unicodedata

import narrative_allow_list as allow
from infusion_calculator import fixed_dose_ml_h
from pediatric_numbers import positive,nonnegative,patient_weight,MIN_PATIENT_WEIGHT_KG,MAX_PATIENT_WEIGHT_KG
from therapeutic_flow_profiles import compile_profile, registry_revision,REGISTRY,coverage_status
from acute_medication_contracts import regimens
from therapeutic_source_events import read_events, review_revision


def revision():
    dependencies = [Path(__file__), *(Path(__file__).with_name(name) for name in ("narrative_allow_list.py",
        "therapeutic_flow_profiles.py", "infusion_calculator.py", "pediatric_numbers.py",
        "acute_medication_contracts.py", "therapeutic_source_events.py", "therapeutic_test_calculations.py", "therapeutic_coexistence.py"))]
    return hashlib.sha256(b"\0".join(p.read_bytes() for p in dependencies) + registry_revision().encode() + (Path(__file__).resolve().parents[1] / "references/coexistence-rules.json").read_bytes()).hexdigest()


# Stands for something written inside a number that no reader may skip: "7½", "5×10", "2 coma 5", "2;5", an invisible character.
_UNREADABLE = "\ufffd"


def _code_points(kinds, start, end=0x10000, skip=r"(?!)"):
    return re.escape("".join(letter for letter in map(chr, range(start, end)) if unicodedata.category(letter)[0] in kinds and not re.match(skip, letter)))


# A combining mark after a figure ("2\u03015" would fold to 25), and the signs of other scripts between two figures.
_BETWEEN_FIGURES = re.compile("(?<=[0-9\ufffd])[" + _code_points("M", 0x300) + "]+|(?<=[0-9])["
                              + _code_points("PS", 0x370, skip="[\u060c\u061b\u066b\u066c\u2000-\u2bff\u3001-\u3020\u30fb\ufe10-\ufe6f\uff00-\uffff]") + "]+(?=[0-9])")


def _belongs_to_word(text, start, end):
    before = text[max(0, start - 2):start]
    before = before[:-1] if before[-1:] in ("\u207a", "\u207b") else before
    count = re.search(r"(?<!\d)10$", text[max(0, start - 3):start], re.ASCII) and re.match(r"[ \u00a0\u202f]?/", text[end:end + 2])
    return (re.fullmatch(r"[\u00b2\u00b3\u00b9\u2070-\u209c]+", text[start:end]) is not None
            and (bool(count) or before != "" and unicodedata.category(before[-1])[0] in "LM"))


def _mark_unreadable(text):
    """Before any compatibility folding: "½", "²" or "①" is not the digit it folds to, unless it belongs to a word ("m²", "SpO₂")
    or to a count ("10⁹/L"), and an invisible character inside a number is not nothing. Mirror of markUnreadable in app/src/lib/closedMeasurements.ts."""
    if text.isascii():
        return text
    text = _BETWEEN_FIGURES.sub(lambda run: _UNREADABLE * len(run[0]), text)
    for kind in ("No", "Cf"):
        out, start = [], 0
        while start < len(text):
            end = start + 1
            if unicodedata.category(text[start]) == kind:
                while end < len(text) and unicodedata.category(text[end]) == kind:
                    end += 1
                before, after = text[start - 1:start] or " ", text[end:end + 1] or " "
                if kind == "No":
                    out.append(text[start:end] if _belongs_to_word(text, start, end) else _UNREADABLE * (end - start))
                elif re.fullmatch(r"[\d.,\ufffd]{2}", before + after, re.ASCII):
                    out.append(_UNREADABLE * (end - start))
                else:
                    out.append(" " * (end - start) if re.search(r"[\d\s\u00a0\u202f]", before + after, re.ASCII) else text[start:end])
            else:
                out.append(text[start])
            start = end
        text = "".join(out)
    return text


# "Peso 72 º 5 kg": the ordinal mark typed for a degree sign would fold to "72 o 5 kg", two weights.
_ORDINAL_BEFORE_WEIGHT = re.compile(r"(?<=\d)([ \t\u00a0]{0,3})[\u00ba\u00aa](?=[ \t\r\n\u00a0]{0,3}\d{1,6}(?:[.,]\d{1,6})?[ \t\u00a0]{0,3}(?:[kK][gG]|[kK]ilo|[qQ]uilo))")


def _normal(value):
    value = _ORDINAL_BEFORE_WEIGHT.sub("\\1\u00b0", value)
    text = unicodedata.normalize("NFKD", _mark_unreadable(value)).casefold()
    # "bajó" (fell) would read as "bajo" (low) without its accent. Mirror of foldAccents in app/src/lib/weightChange.ts.
    text = re.sub(r"(?<![^\W\d_])bajo\u0301(?![^\W\d_])", "bajado", text)
    return " ".join(_end_loss_lines("".join(c for c in text if not unicodedata.combining(c))).split())


def _negated(text, start):
    # Deliberately bounded recognition, not a claim of general clinical NLP.
    # If a supported entity occurs under an explicit nearby negation, it must
    # never become a positive dose/context input. Preserve original query.
    prefix = re.split(r"[,;.\n]|\bsino\b", text[:start])[-1]
    return re.search(r"\b(?:no|sin|sem|nao|not|without|niega|denies|deny)(?:\s+\w+){0,3}\s*$", prefix) is not None


class NarrativeNumberError(ValueError):
    """A free-text number that cannot be used; `code` is static and carries no query text."""

    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


# The whole written span before a unit is one token. Starting at its last digit
# group would turn "72 , 5 kg" into 5 kg and "1 000 mcg/min" into 0.
_DASHES = r"\-\u2212\u2010-\u2015\ufe63\u207b\uff0d"
_JOINERS = r".,'\u2019\u2018`\u00b7\u066b\u066c/"
_NUMBER_SPAN = r"(?:(?<![\w\ufffd])|(?<!\ufffd)(?=\ufffd))([\d+\s\ufffd" + _DASHES + _JOINERS + r"]*[\d\ufffd])\s*"
# U+2212 is a minus sign, so it is never dropped as list punctuation.
_LEADING_SEPARATOR = re.compile(r"^(?:\s+|[\-\u2010-\u2015" + _JOINERS + r"]+\s+)+")
# "peso - 5 kg" may be a loss of 5 kg.
_WEIGHT_WORD_BEFORE = re.compile(r"(?:peso|pesa|weight|weighs|perdida|perda|perdido|perdio|perdeu|loss|lost)\s*[:=]?\s*$")
# Same list contexts as isDetachedRemainder; a spaced sign elsewhere is unresolved.
_LIST_DASH_BEFORE = re.compile(r"(?:;|\b(?:varon|hombre|mujer|homem|mulher|male|female|patient|paciente|doente)|\d\s*(?:kg|anos|years?|yrs?|meses|months?))\s*$", re.ASCII)

# A measurement that is already complete ("TA 120/80", "FC 90", "DM2") cannot be
# the start of the weight, age or dose written after it, so the comma, dash or
# space between them only separates two entries. Mirror of
# app/src/lib/closedMeasurements.ts; both are held to the same case table.
_CLOSED_MEASUREMENTS = tuple(re.compile(pattern, re.ASCII) for pattern in (
    r"(?<![a-z0-9])((?:t\.?a\.?|p\.?a\.?|b\.?p\.?|rr|nibp|tension(?: arterial| arterielle)?|pressao(?: arterial)?|presion(?: arterial)?|pressione(?: arteriosa)?|blutdruck|blood pressure|血压|glasgow|gcs|ecg|eva|evn|nrs|vas|dolor|dor|pain)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,3}\/\d{1,3})(?![\d\/])([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d)",
    r"(?<![a-z0-9.,\/])((?:[4-9]\d|[12]\d\d)\/(?:[2-9]\d|1\d\d))(?![\d\/])([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d\d)",
    r"(?<![a-z0-9])((?:f\.?c\.?|f\.?r\.?|hr|rr|frecuencia (?:cardiaca|respiratoria)|frequencia (?:cardiaca|respiratoria)|heart rate|respiratory rate|sp?o[2\u2082]|sato[2\u2082]|sat|saturacion|saturacao|saturation|pam|map|tas|tad|sbp|dbp|glasgow|gcs|nyha|killip|news2?|qsofa|sofa|nihss|temp|t\u00aa|temperatura|temperature|fio2|creatinina|creatinine|hemoglobina|hemoglobin|hb|inr|apgar|t|pcr|crp|eva|evn|vas|habitacion|room|box|quarto)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,4})([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d)",
    r"(?<![a-z0-9])((?:f\.?c\.?|f\.?r\.?|hr|rr|frecuencia (?:cardiaca|respiratoria)|frequencia (?:cardiaca|respiratoria)|heart rate|respiratory rate|sp?o[2\u2082]|sato[2\u2082]|sat|saturacion|saturacao|saturation|pam|map|tas|tad|sbp|dbp|glasgow|gcs|nyha|killip|news2?|qsofa|sofa|nihss|temp|t\u00aa|temperatura|temperature|fio2|creatinina|creatinine|hemoglobina|hemoglobin|hb|inr|apgar|t|pcr|crp|eva|evn|vas)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,4}\.\d+)([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d)",
    r"(?<![a-z0-9])((?:(?:f\.?c\.?|f\.?r\.?|hr|rr|frecuencia (?:cardiaca|respiratoria)|frequencia (?:cardiaca|respiratoria)|heart rate|respiratory rate|sp?o[2\u2082]|sato[2\u2082]|sat|saturacion|saturacao|saturation|pam|map|tas|tad|sbp|dbp|glasgow|gcs|nyha|killip|news2?|qsofa|sofa|nihss|temp|t\u00aa|temperatura|temperature|fio2|creatinina|creatinine|hemoglobina|hemoglobin|hb|inr|apgar|t|pcr|crp|eva|evn|vas)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,4}[-\u2010-\u2015]\d{1,3}|(?:temp|t\u00aa|temperatura|temperature|fio2|creatinina|creatinine|hemoglobina|hemoglobin|hb|inr|apgar|t|pcr|crp|eva|evn|vas)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,4}[.,]\d{1,2}))([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+)(?=\d\d)",
    r"(?<![a-z0-9])((?:glucosa|glucose|glucemia|glicemia|lactato|lactate|potasio|potassio|potassium|sodio|sodium|na|k|urea|ureia)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,4})([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d{1,3}(?:\.\d+)?[ \t\r\n\f\v]*(?:kg(?![a-z0-9\/])|anos|years?|yrs?|meses|months?))",
    r"(?<![a-z0-9])((?:glucosa|glucose|glucemia|glicemia|lactato|lactate|potasio|potassio|potassium|sodio|sodium|na|k|urea|ureia)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,4}[.,]\d{1,2})([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+)(?=\d\d)(?=\d{1,3}(?:\.\d+)?[ \t\r\n\f\v]*(?:kg(?![a-z0-9\/])|anos|years?|yrs?|meses|months?))",
    r"(?<![a-z0-9])((?:glucosa|glucose|glucemia|glicemia|lactato|lactate|potasio|potassio|potassium|sodio|sodium|na|k|urea|ureia)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,4}\.\d+)([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d{1,3}(?:\.\d+)?[ \t\r\n\f\v]*(?:kg(?![a-z0-9\/])|anos|years?|yrs?|meses|months?))",
    r"(?<![a-z0-9])((?:imc|bmi)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,2}(?:[.,]\d{1,2})?)([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d\d)(?=\d{1,3}(?:\.\d+)?[ \t\r\n\f\v]*(?:kg(?![a-z0-9\/])|anos|years?|yrs?|meses|months?))",
    r"(?<![a-z0-9])((?:talla|altura|estatura|height)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{2,3})([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d)",
    r"(?<![a-z0-9])((?:talla|altura|estatura|height)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d[.,]\d{1,2})([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+)(?=\d\d)",
    r"(?<![a-z0-9])((?:edad|idade|age)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,3})([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d{1,3}(?:\.\d+)?[ \t\r\n\f\v]*kg(?![a-z0-9\/]))",
    r"(?<![a-z0-9])((?:(?:dm|diabetes(?: mellitus)?)[ \t\r\n\f\v]*(?:tipo|type)?[ \t\r\n\f\v]*[12]|covid[ \t\r\n\f\v]?-?[ \t\r\n\f\v]?19|h\d{1,2}n\d{1,2}|(?:tipo|type|grado|grau|grade|estadio|stage|clase|class)[ \t\r\n\f\v]\d|[clst]\d{1,2}|v[1-9]|vih[ \t\r\n\f\v]?[12]|hiv[ \t\r\n\f\v]?[12]|vh[bc][ \t\r\n\f\v]?\d|b12|c?o2|c?m[23]))([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d)",
    r"(?<![\d:])((?:[01]?\d|2[0-3]):[0-5]\d)([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d)",
    r"(?<![a-z0-9])(\d{1,3}(?:\.\d+)?[ \t\r\n\f\v]*(?:anos|years?|yrs?|meses|months?))([ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+)(?=\d)",
))
# "Peso 72,5 kg": right after the word for weight, a comma with one or two decimals and its unit has a single reading, so it is
# offered like "72.5" (owner request 23/12/2026). "72,500", "FC 90,72 kg" and every other comma stay refused.
_DECIMAL_COMMA_WEIGHT = re.compile(r"(?<![a-z0-9])((?:peso|pesa|weight|weighs)[ \t\r\n\f\v]*(?:(?:corporal|actual|atual|real|current)[ \t\r\n\f\v]*)?(?:[:=][ \t\r\n\f\v]*|(?:de|es|e|is|of)[ \t\r\n\f\v]+)?\d{1,3}),(?=\d{1,2}[ \t\r\n\f\v]*(?:kgs?|kilos?|quilos?|kilogramos?|quilogramas?)(?![a-z0-9]))", re.ASCII)
# "Talla y peso 170,72 kg" names two data and then writes two figures: that comma is a list, not a decimal.
_JOINED_LABEL_BEFORE = re.compile(r"(?<![a-z0-9])(?<!anos de )(?<!meses de )(?<!years of )(?<!months of )(?:talla|altura|estatura|height|edad(?: gestacional)?|idade(?: gestacional)?|age|t\.?a|p\.?a|b\.?p|t\.?a\.?s|t\.?a\.?d|p\.?a\.?s|p\.?a\.?d|p\.?a\.?m|f\.?c|f\.?r|h\.?r|r\.?r|(?:tension|presion|pressao)(?: arterial)?|blood pressure|(?:frecuencia|frequencia) (?:cardiaca|respiratoria)|(?:heart|respiratory) rate|pulso|pulse|s(?:p|a|at)?o2|sat|saturacion|saturacao|saturation|temp|temperatura|temperature|imc|bmi|glucemia|glicemia|glucosa|glucose|gcs|glasgow|eva|perimetro(?: cefalico| abdominal)?)(?![a-z0-9:])[ \t\r\n\f\v.,;&/+|\u2010-\u2015-]*(?:\([^()]{1,12}\)[ \t\r\n\f\v.,;&/+|\u2010-\u2015-]*)?(?:(?:y|e|o|u|ou|and|or|con|com|with|tambien|tambem|tb|ademas|also|el|la|lo|los|os|as|del|de|do|da|su|sus|seu|the|his|her)[ \t\r\n\f\v]+){0,4}$", re.ASCII)
# "peso 90/72, 50 kg" is a pair of weights, not a blood pressure.
_WEIGHT_PAIR_BEFORE = re.compile(r"(?:peso|pesa|weight|weighs)[^\d;]{0,40}$")


# Two figures joined by a sign or a word are one written expression: its last figure is never read alone. Group 1 ends the first
# figure, group 2 is what joins them. Not applied after a complete measurement ("FC 90;72 kg", "FC 90 → 72 kg").
_SPLIT_FIGURE = re.compile(r"(\d|(?<![a-z])(?:cero|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|zero|uma?|dois|duas|quatro|sete|oito|nove|dez|vinte|trinta|quarenta|cinquenta|sessenta|oitenta|cem|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|ciento|cento|doscient[oa]s|duzent[oa]s|hundred|mil|thousand))([ \t\r\n\f\v]+(?:(?:coma|punto|pto\.?|virgul[ae]?|virgola|ponto|comma|kom?ma|punkt|point|dot|decimal|\u0437\u0430\u043f\u044f\u0442\u0430\u044f|\u0442\u043e\u0447\u043a\u0430|\u0641\u0627\u0635\u0644\u0629|\u0926\u0936\u092e\u0932\u0935)(?:[ \t\r\n\f\v]+(?:cero|zero|null|nul))*|(?:con|com|with)(?=[ \t\r\n\f\v]+\d(?!\d))|x|por|times|vezes|mas|mais|plus|menos|minus)(?:[ \t\r\n\f\v]*[\/]?[ \t\r\n\f\v]*(?:o[ \t\r\n\f\v]+)?(?:menos|minus))?[ \t\r\n\f\v]+|(?<=\d)(?<![a-z]\d)(?<![a-z]\d\d)[ \t\r\n\f\v]+(?:con|com|with)(?=[ \t\r\n\f\v]+\d\d[ \t\r\n\f\v]{0,3}(?:anos|years?|yrs?|y\/o)(?![a-z0-9]))[ \t\r\n\f\v]+|(?<=\d)x(?=\d)|(?<=\d)e(?=[ \t\r\n\f\v])[ \t\r\n\f\v]+|(?<=\d)[%\u2030\u00b0\u00ba\u00aa)\]}\u2026]+(?=\d)|(?:(?<=[a-z]nta)|(?<=veinte)|(?<=vinte)|(?<=cien)|(?<=ciento)|(?<=cento)|(?<=cem)|(?<=ent[oa]s)|(?<=[a-z]nty)|(?<=[a-z]rty)|(?<=fifty)|(?<=sixty)|(?<=ighty)|(?<=inety)|(?<=hundred)|(?<=mil)|(?<=thousand))[ \t\r\n\f\v]+|[ \t\r\n\f\v]*(?:[*\u00d7\u2715\u2a2f\u00b1\u00f7=^<>&\\\u2044\u2190-\u2211\u2213-\u22ff\u27f0-\u27ff\u2794-\u27be]|-+>)(?:[ \t\r\n\f\v]*(?:[*\u00d7\u2715\u2a2f\u00b1\u00f7=^<>&\\\u2044\u2190-\u2211\u2213-\u22ff\u27f0-\u27ff\u2794-\u27be]|-+>))*[ \t\r\n\f\v]*|[.,:'\u2019\u2018\x60\u00b7\u066b\u066c\/\u2010-\u2015\u2212\ufe63\u207b\uff0d+~\u223c\u301c\-]*(?:[^a-zA-Z0-9_\s.,:'\u2019\u2018\x60\u00b7\u066b\u066c\/\u2010-\u2015\u2212\ufe63\u207b\uff0d+~\u223c\u301c\-%\u2030\u00b0\u00ba)\]}\u2026\u00aa\u0370-\u1fff\u3001-\ufffd]|[_\u060c\u061b\uff1b\u3001-\u3003\u3008-\u3020\u30fb\u70b9\u9ede\uc810])(?:[^a-zA-Z0-9\s%\u2030\u00b0\u00ba)\]}\u2026\u0370-\u1fff\u3001-\ufffd]|[_\u060c\u061b\uff1b\u3001-\u3003\u3008-\u3020\u30fb\u70b9\u9ede\uc810])*)(?=\d[\d.,]{0,12}\ufffd*[ \t\r\n\f\v]{0,3}(?:(?:(?:kgs?|kilos?|quilos?|kilogramos?|quilogramas?|kilograms?|anos|years?|yrs?|y\/o|yo|a|meses|mes|months?|mos?|mcg|[u\u00b5\u03bc]g|mg|ng|ui|u|units?|micrograms?|microgram[oa]s?)(?![a-z0-9])|\u516c\u65a4|\u5c81|\u4e2a\u6708)|,?[ \t\r\n\f\v]{1,3}(?:o|u|ou|or|oder|vs|versus|a|to|hasta|ate)(?![a-z])|[-\u2010-\u2015][ \t\r\n\f\v]*\d))", re.ASCII)
# "isoprenalina a 5 mcg/min" is one dose, "2 a 5", "2 hasta a 5" or "maximo a 5" are not. The "a" before a rate is accepted only
# right after the drug, the infusion or its volume, and with no other figure than complete data ("80 kg", "100 mL", "FC 40").
_RATE_START = re.compile(r"(?:^|(?<![a-z])(?:isoprenalin[ae]|isoproterenol|aleudrina|noradrenalin[ae]|norepinefrina|norepinephrine|adrenalin[ae]|epinefrina|epinephrine|vasopress?in[ae]?|argipress?in[ae]?|dopamin[ae]|dobutamin[ae]|milrinon[ae]|levosimendano?|fenilefrina|phenylephrine|angiotensina?(?: ii)?|(?:remi)?fentanil[oa]?|(?:remi)?fentanyl|morfina|morphine|hidromorfona|hydromorphone|propofol|dexmedetomidin[ae]|midazolam|[ck]etamin[ae]|nicardipin[aeo]|clevidipin[aeo]|labetalol|esmolol|landiolol|urapidilo?|nitroglicerina|nitroglycerine?|nitroprus?siato|nitroprusside|amiodaron[ae]|lidocain[ae]|procainamid[ae]|diltiazem|insulina?|heparina?|furosemid[ae]|ntg|gtn|tng|metaraminol|clonidin[ae]|remi|ntp|snp|nps|cafedrina|nitro|trinitrina|dinitrato|solinitrina|nad|verapamil[oa]?|nimodipin[oae]|salbutamol|terbutalin[ae]|aminofilin[ae]|teofilin[ae]|adenosin[ae]|hidralazin[ae]|fenoldopam|nora|norepi|dobuta|dopa|octreotid[ae]|somatostatina|terlipressina|terlipresina|tirofiban|eptifibatid[ae]|naloxon[ae]|cisatracuri[ou]m?|rocuroni[ou]m?|epoprostenol|treprostinil|(?:perfusion|infusion|perfusao|infusao)(?:[ \t\r\n\f\v]{1,3}(?:continu[ao]|iv|ev))?|continu[ao]|bomba|bic|iv|ev|ml|cc|ssf|sf|suero|soro|(?:suero|soro|salino) fisiologico|iniciar|empezar|comenzar|comecar)|(?<=\d)(?:ml|cc))[ \t\r\n\f\v]{0,3}[,:]?[ \t\r\n\f\v]{0,3}$", re.ASCII)
_RATE_FIGURE = re.compile(r"(?<![a-z0-9.,:\/\ufffd])(?!(?:\d:1|(?:19|20)\d\d)(?![\d.,:\/\ufffd]))(?:[\d\ufffd](?:[\d.,:\/\ufffd]{0,30}[\d\ufffd])?|(?:cero|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|zero|dois|duas|quatro|sete|oito|nove|dez|vinte|trinta|quarenta|cinquenta|sessenta|oitenta|cem|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|ciento|cento|doscient[oa]s|duzent[oa]s|hundred|mil|thousand)(?![a-z]))", re.ASCII)
_RATE_FIGURE_UNIT = re.compile(r"(?:[ \t\r\n\f\v]{0,3}(?:ml[ \t\r\n\f\v]{0,2}\/[ \t\r\n\f\v]{0,2}(?:h(?:ora)?|kg(?:\/h)?)|l(?:itros?)?|liters?|(?:mcg|[u\u00b5\u03bc]g)[ \t\r\n\f\v]{0,2}\/[ \t\r\n\f\v]{0,2}ml|min|minutos?|minutes?|mseg|ms|seg|dosis|doses?|amps?|episodios?|veces|times|grados?|ml|cc|mg|g|kgs?|kilos?|quilos?|kilogramos?|quilogramas?|anos?|years?|yrs?|meses|mes|months?|dias?|days?|horas?|hours?|h|%|mmhg|mm|cm|m2?|lpm|bpm|ppm|rpm|mmol|meq|viales?|ampollas?|ampolas?|(?:de[ \t\r\n\f\v]{1,3})?(?:ssf|sf|sg5?|g5|suero|soro)|\u5c81|\u516c\u65a4)(?![a-z0-9])(?![ \t\r\n\f\v]{0,3}(?:\/|por|per)[ \t\r\n\f\v]{0,3}(?:kg|min(?:uto)?|h(?:ora|r)?|d(?:ia|ay)?)(?![a-z]))|\.?(?:[oa\u00ba\u00aa]|er|do|to)(?![a-z0-9]))", re.ASCII)
# The drug the rate belongs to: a loose figure between both ("2 komma 5") leaves the rate unread.
_RATE_DRUG = re.compile(r"(?<![a-z])(?:isoprenalin[ae]|isoproterenol|aleudrina|noradrenalin[ae]|norepinefrina|norepinephrine|adrenalin[ae]|epinefrina|epinephrine|vasopress?in[ae]?|argipress?in[ae]?|dopamin[ae]|dobutamin[ae]|milrinon[ae]|levosimendano?|fenilefrina|phenylephrine|angiotensina?(?: ii)?|(?:remi)?fentanil[oa]?|(?:remi)?fentanyl|morfina|morphine|hidromorfona|hydromorphone|propofol|dexmedetomidin[ae]|midazolam|[ck]etamin[ae]|nicardipin[aeo]|clevidipin[aeo]|labetalol|esmolol|landiolol|urapidilo?|nitroglicerina|nitroglycerine?|nitroprus?siato|nitroprusside|amiodaron[ae]|lidocain[ae]|procainamid[ae]|diltiazem|insulina?|heparina?|furosemid[ae]|ntg|gtn|tng|metaraminol|clonidin[ae]|remi|ntp|snp|nps|cafedrina|nitro|trinitrina|dinitrato|solinitrina|nad|verapamil[oa]?|nimodipin[oae]|salbutamol|terbutalin[ae]|aminofilin[ae]|teofilin[ae]|adenosin[ae]|hidralazin[ae]|fenoldopam|nora|norepi|dobuta|dopa|octreotid[ae]|somatostatina|terlipressina|terlipresina|tirofiban|eptifibatid[ae]|naloxon[ae]|cisatracuri[ou]m?|rocuroni[ou]m?|epoprostenol|treprostinil)(?![a-z])", re.ASCII)
_RATE_OF = re.compile(r"[ \t\r\n\f\v]{0,3}(?:de|of|da|do|di)[ \t\r\n\f\v]{1,3}(?:(?:la|the)[ \t\r\n\f\v]{1,3})?(?:(?:perfusion|infusion|perfusao|infusao)[ \t\r\n\f\v]{1,3}(?:de|of)[ \t\r\n\f\v]{1,3})?", re.ASCII)
_RATE_ASKED = re.compile(r"[ \t\r\n\f\v]{0,3}(?:isoprenalin[ae]|isoproterenol|aleudrina)(?![a-z])", re.ASCII)
# Whose rate it is: a word that is not of this list, near the rate, may be another drug.
_RATE_OTHER_WORD = re.compile(r"(?<![a-z0-9])(?:(?!(?:al|la|el|los|las|lo|de|del|en|con|sin|por|para|que|si|se|es|ha|tras|hace|desde|hasta|durante|cada|como|mas|menos|ya|the|of|at|to|for|in|on|with|and|after|before|by|is|com|sem|apos|do|dos|das|iniciar|inicio|inicia|iniciamos|iniciando|iniciada|empezar|empezamos|empiezo|empieza|comenzar|comenzamos|comienzo|comienza|comecar|poner|pongo|pone|ponemos|pautar|pauta|pautamos|pauto|pautada|administrar|administro|administra|administramos|dar|damos|doy|mantener|mantenemos|mantengo|mantiene|continuar|continuamos|subir|subo|sube|subimos|aumentar|aumentamos|bajar|bajo|bajamos|reducir|reducimos|titular|ajustar|ajustamos|ajustada|programar|programada|infundir|pasa|pasar|pasando|pasamos|recibe|lleva|indicar|indicada|start|started|starting|begin|run|running|give|given|increase|decrease|maintain|continue|set|administrado|administrada|ahora|diluido|glucosada|ampolas|habitual|minima|minimo|baja|alta|recomendada|habituales|decide|colocar|hay|as|escalon|dm|hta|diabetes|diabetico|diabetica|hipertenso|hipertensa|hipertension|fumador|fumadora|exfumador|obeso|obesa|epoc|irc|iam|icc|fa|alergia|alergico|alergica|alergias|betalactamicos|clorhidrato|box|glasgow|sato|spo|creatinina|lactato|troponina|potasio|sodio|glucemia|hemoglobina|comenzada|iniciado|comenzado|pautado|requiriendo|precisando|soporte|mareo|mareado|mareada|disnea|dolor|toracico|actualmente|hoy|luego|inicial|inicialmente|initial|dosis|dose|ritmo|rate|velocidad|velocidade|perfusion|infusion|perfusao|infusao|continua|continuo|bomba|bic|iv|ev|intravenosa|intravenoso|vvp|cvc|via|central|periferica|entrada|mantenimiento|base|linea|grado|bav|bloqueo|av|completo|completa|complete|heart|block|bradicardia|bradycardia|sintomatica|sintomatico|extrema|grave|severa|sinusal|refractaria|refractario|sincope|sincopes|shock|cardiogenico|hipotension|torsades|marcapasos|pacemaker|transitorio|transcutaneo|pcr|asistolia|mobitz|tipo|uci|ucic|monitorizar|monitorizacion|hemodinamica|objetivo|respuesta|responde|mejoria|paciente|varon|mujer|hombre|male|female|patient|anos|ano|meses|years|year|old|kg|kilos|peso|pesa|edad|fc|ta|tas|tad|pa|pam|lpm|hr|bp|spo2|sat|fr|temp|ecg|qrs|qt|qtc|pr|ms|seg|min|minutos|minuto|hora|horas|dias|dia|ml|mg|mcg|ug|cc|amp|ampollas|ampolla|viales|vial|atropina|episodio|episodios|vez|veces|tres|suero|fisiologico|salino|glucosado|ssf|sf|sg|cristaloides|crystalloids|litros|sc|imc|bmi|actual|buena|bien|tolerada|sigue|seguir|seguimos|responder|estable|solucion|diluida|diluir|concentracion|total|volumen|isoprenalina|isoprenaline|isoproterenol|aleudrina|deja|dejar|precisa|necesita|requiere|tolera|propongo|prescribo|indico|titulada|aumenta|puente|definitivo|definitiva|tv|polimorfa|torsade|pointes|sindrome|brugada|curso|ayer|urgencias|traida|samu|razon|un|momento|forma|monitorizado|monitorizada|vigilando|vigilar|arritmias|pendiente|drip|gtt|currently|commenced|bridge|pacing|em|torsion|bolo|oxigeno|este|mientras|(?:una|this)(?![ \t\r\n\f\v]{1,3}(?:perf|inf|bomb|via))|(?:primer|segundo|tercer)(?=[ \t\r\n\f\v]{1,3}grado)|vigilancia|comenzando|vital)(?![a-z]))[a-z\u0370-\u1fff\u3041-\ud7a3]{2,}|n[.\/-][ \t\r\n\f\v]?a(?![a-z])\.?|(?:t[34]|b\d{1,2})(?![a-z\d]))", re.ASCII)
_RATE_STOP = re.compile(r"(?:y|e|and|si|if|tras|after|luego|then|sin|without|mas|plus|isoprenalin[ae]|isoproterenol|aleudrina)(?![a-z])", re.ASCII)
_RATE_ADJACENT = re.compile(r"[ \t\r\n\f\v]{0,3}(?:(?:iv|ev|en[ \t\r\n\f\v]{1,3}(?:perfusion|bomba)(?:[ \t\r\n\f\v]{1,3}continua)?)[ \t\r\n\f\v]{1,3})?(?:(?:de|of|da|do|di)[ \t\r\n\f\v]{1,3}(?:(?:la|the)[ \t\r\n\f\v]{1,3})?)?(?:(?:perfusion|infusion|perfusao|infusao)[ \t\r\n\f\v]{1,3}(?:de|of)[ \t\r\n\f\v]{1,3})?(?:isoprenalin[ae]|isoproterenol|aleudrina)(?![a-z])", re.ASCII)
_RATE_PAIR = re.compile("(?:" + _RATE_DRUG.pattern + "|" + _RATE_OTHER_WORD.pattern + r")[ \t\r\n\f\v]{0,3}(?:(?:y|e|and)[ \t\r\n\f\v]{1,3}|[+&\/][ \t\r\n\f\v]{0,3})$", re.ASCII)
_RATE_LINK = re.compile(r"(?<![a-z])(?:y|e|and|con|com|with|mas|plus)(?![a-z])|\+|(?:vez de|lugar de|tras|after|instead of)[ \t\r\n\f\v]{0,3}$", re.ASCII)
_RATE_ROUTE = ("bomba", "via", "central", "periferica", "cvc", "vvp", "linea", "luz", "perfusion", "infusion", "pump", "line")
_RATE_NEXT = re.compile(r"[ \t\r\n\f\v]{0,3}\(?(?:(?!(?:y|e|and|con|com|with)(?![a-z]))[a-z]{1,12}[ \t\r\n\f\v]{1,3}){0,3}" + _RATE_DRUG.pattern, re.ASCII)
_RATE_LAST = re.compile(r"\s*[,;.]\s*(?:" + _RATE_DRUG.pattern + r")\s*(?:[,;.]|$)", re.ASCII)
# "2. Marcapasos", "Plan: 1) UCI": the number of a list item.
_LIST_NUMBER = re.compile(r"(?:^|[.:;,-])[ \t\r\n\f\v]{0,3}\d{1,2}(?:\)|\.-?)[ \t\r\n\f\v]{1,3}(?=[a-z])", re.ASCII)
# A rate this reader does not know ("2 gammas", "2 microg/min"), and the hour ("5 mcg/min a las 10").
_RATE_UNKNOWN = re.compile(r"\d[ \t\r\n\f\v]{0,3}(?:gammas?|gamas?|(?:mic|micro|microg|mcgrs?|mcgs)[ \t\r\n\f\v]{0,3}(?:\/|por|per)[ \t\r\n\f\v]{0,3}min)(?![a-z])", re.ASCII)
_RATE_HOUR = re.compile(r"(?:(?<![a-z])(?:(?:a|desde|hasta|sobre)[ \t\r\n\f\v]{1,3}las?|as)[ \t\r\n\f\v]{1,3}|(?<![a-z])(?:bav|qtc?|qrs|pr|mp|vvi|ddd|cama|dia|day|troponina|k|na|hb|cr|creatinina|fevi|killip|nyha|grado|estadio|tipo)[ \t\r\n\f\v]{0,3}[:=]?[ \t\r\n\f\v]{1,3}|[a-z][ \t\r\n\f\v]{0,3}[<>\u2264\u2265]=?[ \t\r\n\f\v]{0,3}$)", re.ASCII)
# Atropine and the salts are ordinary words ("tras 3 dosis de atropina, 5 mcg/min") unless the rate is written as theirs.
_RATE_SUBSTANCE = re.compile(r"(?<![a-z])(?:atropin[ae]|potasi[ou]|potassium|sodi[ou]m?|bicarbonat[oe]|calci[ou]m?|magnesi[ou]m?)(?![a-z])", re.ASCII)
_RATE_SUBSTANCE_FIRST = re.compile(r"^[^a-z0-9]*(?:atropin[ae]|potasi[ou]|potassium|sodi[ou]m?|bicarbonat[oe]|calci[ou]m?|magnesi[ou]m?)(?![a-z])", re.ASCII)
_RATE_SUBSTANCE_AFTER = re.compile(r"[ \t\r\n\f\v]{0,3}\(?(?:(?:iv|ev|por|en|via|by|la|el|una|bomba|pump|perfusion|infusion|perfusao|infusao|continua|linea|line|central|periferica|cvc|vvp|luz|distal|proximal|medial)[ \t\r\n\f\v]{1,3}){0,6}(?:(?:de|del|of|da|do)[ \t\r\n\f\v]{1,3}(?:(?:la|el|the)[ \t\r\n\f\v]{1,3})?(?:(?:atropin[ae]|potasi[ou]|potassium|sodi[ou]m?|bicarbonat[oe]|calci[ou]m?|magnesi[ou]m?)|suero|soro|salin[oae]|fisiologico|glucosado|cristaloides|crystalloids|oxigeno|oxigenio|oxygen|marcapasos|marcapasso|pacemaker)|(?:atropin[ae]|potasi[ou]|potassium|sodi[ou]m?|bicarbonat[oe]|calci[ou]m?|magnesi[ou]m?))(?![a-z])", re.ASCII)
# "5 mcg/min. Si no responde 10": the rate that follows is another one, also in the next sentence.
_RATE_FLUID = re.compile(r"(?<![a-z])(?:suero|soro|salin[oae]|fisiologico|glucosado|cristaloides|crystalloids|oxigeno|oxigenio|oxygen|marcapasos|marcapasso|pacemaker)(?![a-z])", re.ASCII)
_RATE_ESCALATION = re.compile(r"(?<![a-z])(?:(?:si|if|se|caso|quando|cuando|when)[ \t\r\n\f\v]{1,3}(?:(?:de|que|bradicardia|bradycardia)[ \t\r\n\f\v]{1,3})?(?:no|not|nao|sin|sem|without|persist[a-z]{0,3}|sigue|continua|falta|falla|falha|fracasa|fails?|precisa|necesita|insuficiente)|no[ \t\r\n\f\v]{1,3}response|sin[ \t\r\n\f\v]{1,3}(?:respuesta|mejoria)|sem[ \t\r\n\f\v]{1,3}resposta|sub(?:ir(?:l[ao])?|iendo|[eo]|imos)|aument(?:ar(?:l[ao])?|ando|[ao]|amos)|incrementar|increas(?:e|ing)|titrate|titular|baj(?:ar(?:l[ao])?|ando|[ao]|amos)|pas(?:ar(?:l[ao])?|ando|[ao]|amos)|cambi(?:ar(?:l[ao])?|ando|[ao]|amos)|ajust(?:ar(?:l[ao])?|ando|[ao]|amos)|redu(?:cir(?:l[ao])?|ciendo|ce|zco|zir|zindo|cing)|dismin(?:uir(?:l[ao])?|uyendo|uye)|diminu(?:ir|indo)|descender|passar|passando|baixar|baixando|decreas(?:e|ing)|lower(?:ing)?|change|luego|despues|posteriormente|depois|then|afterwards|later|mas[ \t\r\n\f\v]{1,3}tarde|(?:a|tras|en|after|in)[ \t\r\n\f\v]{1,3}(?:(?:las?|los|the)[ \t\r\n\f\v]{1,3})?(?:hora|\d{1,2}[ \t\r\n\f\v]{0,3}(?:h(?:oras?|ours?)?|min(?:utos?|utes?)?))|(?<=[;,.\n][ \t\r\n\f\v])(?=\d{1,3}(?:[.,]\d{1,2})?[ \t\r\n\f\v]{0,3}(?:\.?$|[;,][ \t\r\n\f\v]|(?:si|if|se|cuando|quando|when|despues|luego|depois|then|later|after|tras|a|en)(?![a-z])))|maxim[oa]|maximum|max)(?![a-z])", re.ASCII)
# The other option or the end of a range, written after the unit: "60 anos o 65", "5 mcg/min a 10".
_ALTERNATIVE_AFTER = re.compile(r"[ \t\r\n\f\v]{0,3}(?:de (?:edad|peso)|of age|de idade)?[ \t\r\n\f\v]{0,3}\([ \t\r\n\f\v]{0,3}\d{1,3}(?:[.,]\d{1,3})?[ \t\r\n\f\v]{0,3}\)|[ \t\r\n\f\v]{0,3}(?:de (?:edad|peso)|of age|de idade)?[ \t\r\n\f\v]{0,10},?[ \t\r\n\f\v]{0,3}\(?(?:o|u|ou|or)[ \t\r\n\f\v]{1,10}(?:cero|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|zero|dois|duas|quatro|sete|oito|nove|dez|vinte|trinta|quarenta|cinquenta|sessenta|oitenta|cem|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|ciento|cento|doscient[oa]s|duzent[oa]s|hundred|mil|thousand)(?:[ \t\r\n\f\v]{1,3}(?:y|e)[ \t\r\n\f\v]{1,3}(?:cero|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|zero|dois|duas|quatro|sete|oito|nove|dez|vinte|trinta|quarenta|cinquenta|sessenta|oitenta|cem|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|ciento|cento|doscient[oa]s|duzent[oa]s|hundred|mil|thousand))?[ \t\r\n\f\v]{0,3}(?:$|[;,.)\n]|anos|kg|mcg)|[ \t\r\n\f\v]{0,3}(?:de (?:edad|peso)|of age|de idade)?[ \t\r\n\f\v]{0,10},?[ \t\r\n\f\v]{0,3}\(?(?:o|u|ou|or|oder|vs\.?|versus|a|to|hasta|ate)[ \t\r\n\f\v]{1,10}(?:(?:bien|casi|mejor|mas bien|quizas?|tal vez|talvez|incluso|maybe|perhaps|cerca de|about|unos|unas|uns|umas)[ \t\r\n\f\v]{1,10})?\d[\d.,]{0,12}(?![\d.,:\/\ufffd]|[ \t\r\n\f\v]{0,3}(?:(?:mcg|[u\u00b5\u03bc]g|ng|ui|u|l|micro[a-z]{1,12}|unidades|units|min|minutos?|minutes?|seg|km|metros?|met(?:er|re)s?|pisos?|lbs?|libras?|pounds?|am|pm|semanas?|weeks?|ml|cc|mg|g|kgs?|anos?|years?|yrs?|meses|mes|months?|dias?|days?|horas?|hours?|h|%|mmhg|mm|cm|m2?|lpm|bpm|ppm|rpm|mmol|meq|viales?|ampollas?|ampolas?|(?:de[ \t\r\n\f\v]{1,3})?(?:ssf|sf|sg5?|g5|suero|soro)|\u5c81|\u516c\u65a4)(?![a-z])|[\/\u00b0\u00ba\u00aa]))|[ \t\r\n\f\v]{0,10}(?:y|e|and)[ \t\r\n\f\v]{1,3}(?:medi[oa]|mei[oa]|pico|cuarto|a half|half)(?![a-z])|(?:(?<=anos)|(?<=years))[ \t\r\n\f\v]{0,3}(?:[-=]{0,2}>|\u2192|[-\u2013\/]|(?:y|e|and)(?![a-z]))[ \t\r\n\f\v]{0,3}[1-9]\d(?!\d|[.,:\/]\d|[ \t\r\n\f\v]{0,3}(?:[a-z%\u00b0\u00ba]))|(?<=kg)[ \t\r\n\f\v]{0,3},?[ \t\r\n\f\v]{0,3}(?:(?:y|e|con|com|and)[ \t\r\n\f\v]{1,3})?\d{2,3}[ \t\r\n\f\v]{0,3}g(?:r|ramos?)?(?![a-z0-9\/]|[ \t\r\n\f\v]{1,3}(?:de|of|/))", re.ASCII)
# "hace 2 anos", "2 anos de evolucion": a time, not the age of the patient.
_DURATION_BEFORE = re.compile(r"(?:(?<![a-z])(?:hace|ha|faz|desde|durante|por|tras|apos|cada|en|em|in|for|since|during|every|within|after|(?:en|de|em|in|over|durante|during)[ \t\r\n\f\v]{1,3}(?:los|the)|ultimos|proximos|pasados|last|past|next)[ \t\r\n\f\v]{1,3}(?:(?:que|de|ya|ja|mas|mais|menos|casi|quase|unos|uns|cerca|aproximadamente|aprox\.?|alrededor|al|los|os|the|ultimos|proximos|pasados|last|past|next|about|almost|nearly|around|over|more|less|than|at|least|some)[ \t\r\n\f\v]{1,3}){0,4}(?:\d{1,3}(?:[.,]\d)?[ \t\r\n\f\v]{0,3}(?:o|u|ou|or|a|to|y|e|and|[-\u2013\/])[ \t\r\n\f\v]{0,3})?)$", re.ASCII)
_DURATION_AFTER = re.compile(r"[ \t\r\n\f\v]{0,3}(?:de[ \t\r\n\f\v]{1,3}(?:evolucion|evolucao|duracion|duracao|seguimiento|seguimento|antiguedad|tratamiento|tratamento)|of[ \t\r\n\f\v]{1,3}(?:evolution|duration|follow-up|treatment)|atras|antes|despues|depois|previos|ago|earlier|later|before|after|history)(?![a-z])", re.ASCII)
_RATE_AT = re.compile(r"(?<![a-z])a\s*$")


def _closed(match):
    pressure = re.fullmatch(r"(\d+)/(\d+)", match[1])
    if (re.fullmatch(r"\d+(?:/\d+|:\d+)", match[1]) and _WEIGHT_PAIR_BEFORE.search(match.string[max(0, match.start() - 60):match.start()])) or pressure and (int(pressure[1]) - int(pressure[2]) < 10
                     or _WEIGHT_PAIR_BEFORE.search(match.string[max(0, match.start() - 60):match.start()])):
        return match[0]
    return match[1] + ";".ljust(len(match[2]))


def _datum_pending(before):
    """"Creatinina y peso 1,72 kg": a datum named before the weight has no figure yet, so the comma may separate two entries."""
    joined = allow.WEIGHT_JOINED.search(before)
    if joined and allow.WEIGHT_SETTLED.search(re.split(r"[,.:;\n](?!\d)", before[:joined.start()])[-1]) is None:
        return True
    names = list(allow.WEIGHT_PENDING.finditer(before))
    return any(allow.WEIGHT_SETTLED.search(before[name.end():names[i + 1].start() if i + 1 < len(names) else len(before)]) is None for i, name in enumerate(names))


def _decimal_comma(match):
    joined = _JOINED_LABEL_BEFORE.search(match.string[max(0, match.start() - 60):match.start()])
    return match[0] if joined or _datum_pending(match.string[max(0, match.start() - 160):match.start()]) else match[1] + "."


def _close(text):
    for pattern in _CLOSED_MEASUREMENTS:
        text = pattern.sub(_closed, text)
    return text


def _ends_measurement(before, after):
    """The figure that closes `before` ends a complete measurement: what follows is then another datum, as after ", "."""
    before = before[-60:]
    return _close(before + ", " + after)[len(before)] == ";"


def _split(match):
    whole = _ends_measurement(match.string[:match.end(1)], match.string[match.end():match.end() + 40])
    return match[0] if whole else match[1] + _UNREADABLE * len(match[2])


def separate_measurements(text):
    """Same length as `text`: the separator after a complete measurement becomes ";", the decimal comma of a weight becomes "." and
    whatever makes a figure unreadable becomes U+FFFD."""
    text = _SPLIT_FIGURE.sub(_split, _mark_unreadable(text).replace("\u00a0", " ").replace("\u202f", " "))
    return _DECIMAL_COMMA_WEIGHT.sub(_decimal_comma, _close(text))


_DETACHED_BEFORE = re.compile(r"(?:[\d\ufffd][\s.,:'\u2019\u2018\x60\u00b7\u066b\u066c/\u2010-\u2015\u2212\ufe63\u207b\uff0d+~\u223c\u301c\ufffd\uff0c\uff0e-]*|[+\u2212\uff0b\uff0d\ufe63\u207b]\s*|\b(?:a|hasta|ate|to|y|e|and|entre|between)\s*|\b(?:y|e|entre)\s+l?[oa]s\s+|(?<!fc )(?<!hr )(?<!talla )(?<![a-z\d.,\/])\d{1,3}(?:[.,]\d{1,3})?\s+(?:(?:a|hasta|ate|to)\s+(?:l?[oa]s|un[oa]s|about|casi)|quizas?|tal vez|talvez|casi|aprox(?:imadamente|\.)?|posiblemente|probablemente|mejor|mas bien|maybe|perhaps)\s+|\b(?:peso|pesa|weight|weighs)\s*[:=]?\s*(?:(?:actual|estimado|aproximado|aprox\.?|de|es)\s+){0,2}\d{1,3}\s+(?:con|com|with)\s*|\d(?:hasta|ate|to|e|and)\s*)$", re.ASCII)

# "72 o 80 kg", seen from the 80: the unit is written once for both, so the first figure is an alternative and never dropped.
_ALTERNATIVE_BEFORE = re.compile(r"(?<![a-z0-9.,\/])([a-z0-9.,\/]{0,20}\ufffd[\d.,\ufffd]{0,12}|(?:peso|pesa|weight|weighs|edad|idade|age|dosis|dose)?\d(?:[\d.,\/]{0,12}\d|[.\/])?|(?:cero|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|zero|dois|duas|quatro|sete|oito|nove|dez|vinte|trinta|quarenta|cinquenta|sessenta|oitenta|cem|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|ciento|cento|doscient[oa]s|duzent[oa]s|hundred|mil|thousand))(?:\s{0,10},?\s{1,10}(?:o|u|ou|or|oder|vs\.?|versus)\s{1,10}(?:(?:bien|casi|mejor|mas bien|quizas?|tal vez|talvez|acaso|incluso|maybe|perhaps|cerca de|about|unos|unas|uns|umas)\s{1,10})?|\s{0,10}\u6216\u8005?\s{0,10})$", re.ASCII)


# A change of weight ("ha perdido 5 kg") is not the patient's weight. Mirror of app/src/lib/weightChange.ts: the
# patterns are the same strings (a test compares them), so edit both together.
_WEIGHT_CHANGE_PATTERNS = {
    # "ha perdido unos", "perdida de peso involuntaria de", "weight loss of"
    "CHANGE_BEFORE": r"(?<![a-z])(?:(?:perdidas?|perdas?|adelgazamiento|emagrecimento|ganancias?|ganhos?|aumentos?|incrementos?|bajadas?|baja(?=\s+(?:de\s|ponderal))|(?<![a-z] )baja|descensos?|disminucion|diminuicao|reduccion|reducao|loss|gain|decrease|increase|reduction|pertes?|amaigrissement|prise|baisse|augmentation|diminution|perdit[ae]|calo|dimagrimento|riduzione|verlust|abnahme|zunahme|gewichts(?:verlust|abnahme|zunahme))(?:(?:(?:\s+(?:de|del|of|di|do|en|em|in|su))*\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?))?(?:\s+(?:(?:(?:no|nao|non)\s+|un)?(?:intencionad[ao]|intencional|intentional|voluntari[ao]|cuantificad[ao]|quantificad[ao])|involuntari[ao]|reciente|recente|recent|rapid[ao]|progresiv[ao]|progressiv[ao]|progressive|significativ[ao]|significant|importante?|estimad[ao]|referid[ao]|total|ponderale?|corporal|y|e|and)){0,4}(?:\s+(?:en|em|in|over|during|durante|desde|nos|no|dans|im)(?:\s+(?:el|la|los|las|os|as|o|a|the|ultim[oa]s?|past|last|pasad[oa]s?|passad[oa]s?|unos|unas|uns))*(?:\s+(?:\d{1,2}|una?|uno|uma?|dos|dois|duas|tres|cuatro|quatro|one|two|three|pocos|pocas|poucos|few|varios|varias))?\s+(?:mes|meses|semanas?|dias?|anos?|months?|weeks?|days?|years?))?\s*(?:[:=]\s*[\u2022\u2023\u25aa\u25cf\u25e6\u00b7*>]?|[(])?\s*|(?:(?:perdid[oa]s?|perdi|perdio|perdiendo|perder|pierde|perdeu|perdendo|adelgaz(?:o|ad[oa]|ando|ar)|emagrec(?:i|eu|id[oa]|endo|er)|ganado|gano|ganando|ganar|ganhou|ganhado|ganhando|ganhar|engord(?:o|ou|ad[oa]|ando|ar)|aument(?:ou|ado|ando|ar)|bajado|bajando|bajar|baixou|baixado|disminuido|disminuyo|diminuiu|diminuido|reducido|reduzido|subido|subio|subiu|cogido|lost|lose|losing|gained|gaining|dropped|shed|perdu|perdue|perd|maigri|grossi|pris|perso|persi|dimagrit[oa]|ingrassat[oa]|calat[oa]|verloren|verlor|abgenommen|zugenommen|descendid[oa]|descendio|(?<=peso )(?:baja|cae|cayo|desciende|disminuye|sube|aumenta))|(?<!peso )(?<!sodio )(?<!potasio )(?<!calcio )(?<!magnesio )(?<!fosforo )(?<!hierro )(?<!riesgo )(?<!nivel )(?<!volumen )(?<!pulso )(?<!dolor )(?<!abdominal )(?<!abdomen )(?<!lumbar )bajo)(?:\s+(?:en|em|in|over|during|durante|desde|nos|no|dans|im)(?:\s+(?:el|la|los|las|os|as|o|a|the|ultim[oa]s?|past|last|pasad[oa]s?|passad[oa]s?|unos|unas|uns))*(?:\s+(?:\d{1,2}|una?|uno|uma?|dos|dois|duas|tres|cuatro|quatro|one|two|three|pocos|pocas|poucos|few|varios|varias))?\s+(?:mes|meses|semanas?|dias?|anos?|months?|weeks?|days?|years?))?\s*(?:[:=]\s*[\u2022\u2023\u25aa\u25cf\u25e6\u00b7*>]?|[(])?\s*|(?:(?:perdid[oa]s?|perdi|perdio|perdiendo|perder|pierde|perdeu|perdendo|adelgaz(?:o|ad[oa]|ando|ar)|emagrec(?:i|eu|id[oa]|endo|er)|ganado|gano|ganando|ganar|ganhou|ganhado|ganhando|ganhar|engord(?:o|ou|ad[oa]|ando|ar)|aument(?:ou|ado|ando|ar)|bajado|bajando|bajar|baixou|baixado|disminuido|disminuyo|diminuiu|diminuido|reducido|reduzido|subido|subio|subiu|cogido|lost|lose|losing|gained|gaining|dropped|shed|perdu|perdue|perd|maigri|grossi|pris|perso|persi|dimagrit[oa]|ingrassat[oa]|calat[oa]|verloren|verlor|abgenommen|zugenommen|descendid[oa]|descendio|(?<=peso )(?:baja|cae|cayo|desciende|disminuye|sube|aumenta))(?:(?:\s+(?:de|del|of|di|do|en|em|in|su))*\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?)|(?<!peso )(?<!sodio )(?<!potasio )(?<!calcio )(?<!magnesio )(?<!fosforo )(?<!hierro )(?<!riesgo )(?<!nivel )(?<!volumen )(?<!pulso )(?<!dolor )(?<!abdominal )(?<!abdomen )(?<!lumbar )bajo\s+de\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?)(?:\s+(?:(?:(?:no|nao|non)\s+|un)?(?:intencionad[ao]|intencional|intentional|voluntari[ao]|cuantificad[ao]|quantificad[ao])|involuntari[ao]|reciente|recente|recent|rapid[ao]|progresiv[ao]|progressiv[ao]|progressive|significativ[ao]|significant|importante?|estimad[ao]|referid[ao]|total|ponderale?|corporal|y|e|and)){0,4}(?:\s+(?:en|em|in|over|during|durante|desde|nos|no|dans|im)(?:\s+(?:el|la|los|las|os|as|o|a|the|ultim[oa]s?|past|last|pasad[oa]s?|passad[oa]s?|unos|unas|uns))*(?:\s+(?:\d{1,2}|una?|uno|uma?|dos|dois|duas|tres|cuatro|quatro|one|two|three|pocos|pocas|poucos|few|varios|varias))?\s+(?:mes|meses|semanas?|dias?|anos?|months?|weeks?|days?|years?))?(?:\s*(?:[:=]\s*[\u2022\u2023\u25aa\u25cf\u25e6\u00b7*>]?|[(])\s*|\s+(?=(?:(?:de|del|of|di|von|um|en|por|al|menos|mas|mais|more|less|than|que|at|least|over|una?|uns?|unos|unas|umas|otros|outros|cerca|casi|quase|aproximadamente|aprox\.?|approximately|approx\.?|about|around|some|nearly|almost|roughly|alrededor|environ|pres|circa|quasi|etwa|ca\.?|ungefahr|rund|lo)\s+|[~\u2248<>\u2264\u2265]\s*))))(?:(?:de|del|of|di|von|um|en|por|al|menos|mas|mais|more|less|than|que|at|least|over|una?|uns?|unos|unas|umas|otros|outros|cerca|casi|quase|aproximadamente|aprox\.?|approximately|approx\.?|about|around|some|nearly|almost|roughly|alrededor|environ|pres|circa|quasi|etwa|ca\.?|ungefahr|rund|lo)\s+|[~\u2248<>\u2264\u2265]\s*){0,5}$",
    # "perdida de 5 a", "perdida de 5 o"; group 1: the first figure has its own unit; group 2: "from ... to"
    "CHANGE_RANGE_BEFORE": r"(?<![a-z])(?:(?:perdidas?|perdas?|adelgazamiento|emagrecimento|ganancias?|ganhos?|aumentos?|incrementos?|bajadas?|baja(?=\s+(?:de\s|ponderal))|(?<![a-z] )baja|descensos?|disminucion|diminuicao|reduccion|reducao|loss|gain|decrease|increase|reduction|pertes?|amaigrissement|prise|baisse|augmentation|diminution|perdit[ae]|calo|dimagrimento|riduzione|verlust|abnahme|zunahme|gewichts(?:verlust|abnahme|zunahme))(?:(?:(?:\s+(?:de|del|of|di|do|en|em|in|su))*\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?))?(?:\s+(?:(?:(?:no|nao|non)\s+|un)?(?:intencionad[ao]|intencional|intentional|voluntari[ao]|cuantificad[ao]|quantificad[ao])|involuntari[ao]|reciente|recente|recent|rapid[ao]|progresiv[ao]|progressiv[ao]|progressive|significativ[ao]|significant|importante?|estimad[ao]|referid[ao]|total|ponderale?|corporal|y|e|and)){0,4}(?:\s+(?:en|em|in|over|during|durante|desde|nos|no|dans|im)(?:\s+(?:el|la|los|las|os|as|o|a|the|ultim[oa]s?|past|last|pasad[oa]s?|passad[oa]s?|unos|unas|uns))*(?:\s+(?:\d{1,2}|una?|uno|uma?|dos|dois|duas|tres|cuatro|quatro|one|two|three|pocos|pocas|poucos|few|varios|varias))?\s+(?:mes|meses|semanas?|dias?|anos?|months?|weeks?|days?|years?))?\s*(?:[:=]\s*[\u2022\u2023\u25aa\u25cf\u25e6\u00b7*>]?|[(])?\s*|(?:(?:perdid[oa]s?|perdi|perdio|perdiendo|perder|pierde|perdeu|perdendo|adelgaz(?:o|ad[oa]|ando|ar)|emagrec(?:i|eu|id[oa]|endo|er)|ganado|gano|ganando|ganar|ganhou|ganhado|ganhando|ganhar|engord(?:o|ou|ad[oa]|ando|ar)|aument(?:ou|ado|ando|ar)|bajado|bajando|bajar|baixou|baixado|disminuido|disminuyo|diminuiu|diminuido|reducido|reduzido|subido|subio|subiu|cogido|lost|lose|losing|gained|gaining|dropped|shed|perdu|perdue|perd|maigri|grossi|pris|perso|persi|dimagrit[oa]|ingrassat[oa]|calat[oa]|verloren|verlor|abgenommen|zugenommen|descendid[oa]|descendio|(?<=peso )(?:baja|cae|cayo|desciende|disminuye|sube|aumenta))|(?<!peso )(?<!sodio )(?<!potasio )(?<!calcio )(?<!magnesio )(?<!fosforo )(?<!hierro )(?<!riesgo )(?<!nivel )(?<!volumen )(?<!pulso )(?<!dolor )(?<!abdominal )(?<!abdomen )(?<!lumbar )bajo)(?:\s+(?:en|em|in|over|during|durante|desde|nos|no|dans|im)(?:\s+(?:el|la|los|las|os|as|o|a|the|ultim[oa]s?|past|last|pasad[oa]s?|passad[oa]s?|unos|unas|uns))*(?:\s+(?:\d{1,2}|una?|uno|uma?|dos|dois|duas|tres|cuatro|quatro|one|two|three|pocos|pocas|poucos|few|varios|varias))?\s+(?:mes|meses|semanas?|dias?|anos?|months?|weeks?|days?|years?))?\s*(?:[:=]\s*[\u2022\u2023\u25aa\u25cf\u25e6\u00b7*>]?|[(])?\s*|(?:(?:perdid[oa]s?|perdi|perdio|perdiendo|perder|pierde|perdeu|perdendo|adelgaz(?:o|ad[oa]|ando|ar)|emagrec(?:i|eu|id[oa]|endo|er)|ganado|gano|ganando|ganar|ganhou|ganhado|ganhando|ganhar|engord(?:o|ou|ad[oa]|ando|ar)|aument(?:ou|ado|ando|ar)|bajado|bajando|bajar|baixou|baixado|disminuido|disminuyo|diminuiu|diminuido|reducido|reduzido|subido|subio|subiu|cogido|lost|lose|losing|gained|gaining|dropped|shed|perdu|perdue|perd|maigri|grossi|pris|perso|persi|dimagrit[oa]|ingrassat[oa]|calat[oa]|verloren|verlor|abgenommen|zugenommen|descendid[oa]|descendio|(?<=peso )(?:baja|cae|cayo|desciende|disminuye|sube|aumenta))(?:(?:\s+(?:de|del|of|di|do|en|em|in|su))*\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?)|(?<!peso )(?<!sodio )(?<!potasio )(?<!calcio )(?<!magnesio )(?<!fosforo )(?<!hierro )(?<!riesgo )(?<!nivel )(?<!volumen )(?<!pulso )(?<!dolor )(?<!abdominal )(?<!abdomen )(?<!lumbar )bajo\s+de\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?)(?:\s+(?:(?:(?:no|nao|non)\s+|un)?(?:intencionad[ao]|intencional|intentional|voluntari[ao]|cuantificad[ao]|quantificad[ao])|involuntari[ao]|reciente|recente|recent|rapid[ao]|progresiv[ao]|progressiv[ao]|progressive|significativ[ao]|significant|importante?|estimad[ao]|referid[ao]|total|ponderale?|corporal|y|e|and)){0,4}(?:\s+(?:en|em|in|over|during|durante|desde|nos|no|dans|im)(?:\s+(?:el|la|los|las|os|as|o|a|the|ultim[oa]s?|past|last|pasad[oa]s?|passad[oa]s?|unos|unas|uns))*(?:\s+(?:\d{1,2}|una?|uno|uma?|dos|dois|duas|tres|cuatro|quatro|one|two|three|pocos|pocas|poucos|few|varios|varias))?\s+(?:mes|meses|semanas?|dias?|anos?|months?|weeks?|days?|years?))?(?:\s*(?:[:=]\s*[\u2022\u2023\u25aa\u25cf\u25e6\u00b7*>]?|[(])\s*|\s+(?=(?:(?:de|del|of|di|von|um|en|por|al|menos|mas|mais|more|less|than|que|at|least|over|una?|uns?|unos|unas|umas|otros|outros|cerca|casi|quase|aproximadamente|aprox\.?|approximately|approx\.?|about|around|some|nearly|almost|roughly|alrededor|environ|pres|circa|quasi|etwa|ca\.?|ungefahr|rund|lo)\s+|[~\u2248<>\u2264\u2265]\s*))))(?:(?:de|del|of|di|von|um|en|por|al|menos|mas|mais|more|less|than|que|at|least|over|una?|uns?|unos|unas|umas|otros|outros|cerca|casi|quase|aproximadamente|aprox\.?|approximately|approx\.?|about|around|some|nearly|almost|roughly|alrededor|environ|pres|circa|quasi|etwa|ca\.?|ungefahr|rund|lo)\s+|[~\u2248<>\u2264\u2265]\s*){0,5}\d{1,3}(?:[.,]\d+)?(\s*(?:kg|kilos?|quilos?|kilogramos?|quilogramas?))?\s*(?:((?:a|to|hasta|ate|auf|\u2192|->))|-|\u2013|/|o|u|ou|or|y|e|and|et|und)\s*$",
    # "perdida de peso, (", "ha adelgazado -", "ha perdido peso", "ha bajado hasta": the figure may be the change or the current weight
    "UNCLEAR_BEFORE": r"(?<![a-z])(?:(?:(?:perdidas?|perdas?|adelgazamiento|emagrecimento|ganancias?|ganhos?|aumentos?|incrementos?|bajadas?|baja(?=\s+(?:de\s|ponderal))|(?<![a-z] )baja|descensos?|disminucion|diminuicao|reduccion|reducao|loss|gain|decrease|increase|reduction|pertes?|amaigrissement|prise|baisse|augmentation|diminution|perdit[ae]|calo|dimagrimento|riduzione|verlust|abnahme|zunahme|gewichts(?:verlust|abnahme|zunahme))(?:\s+ponderale?|(?:(?:\s+(?:de|del|of|di|do|en|em|in|su))*\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?))|weight\s+(?:loss|gain)|gewichts(?:verlust|abnahme|zunahme)|adelgazamiento|emagrecimento|amaigrissement|dimagrimento|adelgaz(?:o|ad[oa]|ando|ar)|emagrec(?:i|eu|id[oa]|endo|er)|engord(?:o|ou|ad[oa]|ando|ar)|maigri|grossi|dimagrit[oa]|ingrassat[oa]|abgenommen|zugenommen|(?:(?:perdid[oa]s?|perdi|perdio|perdiendo|perder|pierde|perdeu|perdendo|adelgaz(?:o|ad[oa]|ando|ar)|emagrec(?:i|eu|id[oa]|endo|er)|ganado|gano|ganando|ganar|ganhou|ganhado|ganhando|ganhar|engord(?:o|ou|ad[oa]|ando|ar)|aument(?:ou|ado|ando|ar)|bajado|bajando|bajar|baixou|baixado|disminuido|disminuyo|diminuiu|diminuido|reducido|reduzido|subido|subio|subiu|cogido|lost|lose|losing|gained|gaining|dropped|shed|perdu|perdue|perd|maigri|grossi|pris|perso|persi|dimagrit[oa]|ingrassat[oa]|calat[oa]|verloren|verlor|abgenommen|zugenommen|descendid[oa]|descendio|(?<=peso )(?:baja|cae|cayo|desciende|disminuye|sube|aumenta))(?:(?:\s+(?:de|del|of|di|do|en|em|in|su))*\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?)|(?<!peso )(?<!sodio )(?<!potasio )(?<!calcio )(?<!magnesio )(?<!fosforo )(?<!hierro )(?<!riesgo )(?<!nivel )(?<!volumen )(?<!pulso )(?<!dolor )(?<!abdominal )(?<!abdomen )(?<!lumbar )bajo\s+de\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?))(?:\s+(?:(?:(?:no|nao|non)\s+|un)?(?:intencionad[ao]|intencional|intentional|voluntari[ao]|cuantificad[ao]|quantificad[ao])|involuntari[ao]|reciente|recente|recent|rapid[ao]|progresiv[ao]|progressiv[ao]|progressive|significativ[ao]|significant|importante?|estimad[ao]|referid[ao]|total|ponderale?|corporal|y|e|and)){0,4}(?:\s+(?:en|em|in|over|during|durante|desde|nos|no|dans|im)(?:\s+(?:el|la|los|las|os|as|o|a|the|ultim[oa]s?|past|last|pasad[oa]s?|passad[oa]s?|unos|unas|uns))*(?:\s+(?:\d{1,2}|una?|uno|uma?|dos|dois|duas|tres|cuatro|quatro|one|two|three|pocos|pocas|poucos|few|varios|varias))?\s+(?:mes|meses|semanas?|dias?|anos?|months?|weeks?|days?|years?))?(?:\s*[,.;]|\s*[-\u2010-\u2015\u2022\u2023\u25aa\u25cf\u25e6\u00b7*>])(?:\s*[-\u2010-\u2015\u2022\u2023\u25aa\u25cf\u25e6\u00b7*>])?(?:\s+(?:(?:(?:no|nao|non)\s+|un)?(?:intencionad[ao]|intencional|intentional|voluntari[ao]|cuantificad[ao]|quantificad[ao])|involuntari[ao]|reciente|recente|recent|rapid[ao]|progresiv[ao]|progressiv[ao]|progressive|significativ[ao]|significant|importante?|estimad[ao]|referid[ao]|total|ponderale?|corporal|y|e|and)){0,4}(?:\s+(?:en|em|in|over|during|durante|desde|nos|no|dans|im)(?:\s+(?:el|la|los|las|os|as|o|a|the|ultim[oa]s?|past|last|pasad[oa]s?|passad[oa]s?|unos|unas|uns))*(?:\s+(?:\d{1,2}|una?|uno|uma?|dos|dois|duas|tres|cuatro|quatro|one|two|three|pocos|pocas|poucos|few|varios|varias))?\s+(?:mes|meses|semanas?|dias?|anos?|months?|weeks?|days?|years?))?\s*[:=(]?\s*(?:(?:de|del|of|di|von|um|en|por|al|menos|mas|mais|more|less|than|que|at|least|over|una?|uns?|unos|unas|umas|otros|outros|cerca|casi|quase|aproximadamente|aprox\.?|approximately|approx\.?|about|around|some|nearly|almost|roughly|alrededor|environ|pres|circa|quasi|etwa|ca\.?|ungefahr|rund|lo)\s+|[~\u2248<>\u2264\u2265]\s*){0,5}|(?:(?:perdid[oa]s?|perdi|perdio|perdiendo|perder|pierde|perdeu|perdendo|adelgaz(?:o|ad[oa]|ando|ar)|emagrec(?:i|eu|id[oa]|endo|er)|ganado|gano|ganando|ganar|ganhou|ganhado|ganhando|ganhar|engord(?:o|ou|ad[oa]|ando|ar)|aument(?:ou|ado|ando|ar)|bajado|bajando|bajar|baixou|baixado|disminuido|disminuyo|diminuiu|diminuido|reducido|reduzido|subido|subio|subiu|cogido|lost|lose|losing|gained|gaining|dropped|shed|perdu|perdue|perd|maigri|grossi|pris|perso|persi|dimagrit[oa]|ingrassat[oa]|calat[oa]|verloren|verlor|abgenommen|zugenommen|descendid[oa]|descendio|(?<=peso )(?:baja|cae|cayo|desciende|disminuye|sube|aumenta))(?:(?:\s+(?:de|del|of|di|do|en|em|in|su))*\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?)|(?<!peso )(?<!sodio )(?<!potasio )(?<!calcio )(?<!magnesio )(?<!fosforo )(?<!hierro )(?<!riesgo )(?<!nivel )(?<!volumen )(?<!pulso )(?<!dolor )(?<!abdominal )(?<!abdomen )(?<!lumbar )bajo\s+de\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?)(?:\s+(?:(?:(?:no|nao|non)\s+|un)?(?:intencionad[ao]|intencional|intentional|voluntari[ao]|cuantificad[ao]|quantificad[ao])|involuntari[ao]|reciente|recente|recent|rapid[ao]|progresiv[ao]|progressiv[ao]|progressive|significativ[ao]|significant|importante?|estimad[ao]|referid[ao]|total|ponderale?|corporal|y|e|and)){0,4}(?:\s+(?:en|em|in|over|during|durante|desde|nos|no|dans|im)(?:\s+(?:el|la|los|las|os|as|o|a|the|ultim[oa]s?|past|last|pasad[oa]s?|passad[oa]s?|unos|unas|uns))*(?:\s+(?:\d{1,2}|una?|uno|uma?|dos|dois|duas|tres|cuatro|quatro|one|two|three|pocos|pocas|poucos|few|varios|varias))?\s+(?:mes|meses|semanas?|dias?|anos?|months?|weeks?|days?|years?))?\s+|(?:(?:perdidas?|perdas?|adelgazamiento|emagrecimento|ganancias?|ganhos?|aumentos?|incrementos?|bajadas?|baja(?=\s+(?:de\s|ponderal))|(?<![a-z] )baja|descensos?|disminucion|diminuicao|reduccion|reducao|loss|gain|decrease|increase|reduction|pertes?|amaigrissement|prise|baisse|augmentation|diminution|perdit[ae]|calo|dimagrimento|riduzione|verlust|abnahme|zunahme|gewichts(?:verlust|abnahme|zunahme))|(?:perdid[oa]s?|perdi|perdio|perdiendo|perder|pierde|perdeu|perdendo|adelgaz(?:o|ad[oa]|ando|ar)|emagrec(?:i|eu|id[oa]|endo|er)|ganado|gano|ganando|ganar|ganhou|ganhado|ganhando|ganhar|engord(?:o|ou|ad[oa]|ando|ar)|aument(?:ou|ado|ando|ar)|bajado|bajando|bajar|baixou|baixado|disminuido|disminuyo|diminuiu|diminuido|reducido|reduzido|subido|subio|subiu|cogido|lost|lose|losing|gained|gaining|dropped|shed|perdu|perdue|perd|maigri|grossi|pris|perso|persi|dimagrit[oa]|ingrassat[oa]|calat[oa]|verloren|verlor|abgenommen|zugenommen|descendid[oa]|descendio|(?<=peso )(?:baja|cae|cayo|desciende|disminuye|sube|aumenta))|(?<!peso )(?<!sodio )(?<!potasio )(?<!calcio )(?<!magnesio )(?<!fosforo )(?<!hierro )(?<!riesgo )(?<!nivel )(?<!volumen )(?<!pulso )(?<!dolor )(?<!abdominal )(?<!abdomen )(?<!lumbar )bajo)(?:(?:(?:\s+(?:de|del|of|di|do|en|em|in|su))*\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?))?(?:\s+(?:(?:(?:no|nao|non)\s+|un)?(?:intencionad[ao]|intencional|intentional|voluntari[ao]|cuantificad[ao]|quantificad[ao])|involuntari[ao]|reciente|recente|recent|rapid[ao]|progresiv[ao]|progressiv[ao]|progressive|significativ[ao]|significant|importante?|estimad[ao]|referid[ao]|total|ponderale?|corporal|y|e|and)){0,4}(?:\s+(?:en|em|in|over|during|durante|desde|nos|no|dans|im)(?:\s+(?:el|la|los|las|os|as|o|a|the|ultim[oa]s?|past|last|pasad[oa]s?|passad[oa]s?|unos|unas|uns))*(?:\s+(?:\d{1,2}|una?|uno|uma?|dos|dois|duas|tres|cuatro|quatro|one|two|three|pocos|pocas|poucos|few|varios|varias))?\s+(?:mes|meses|semanas?|dias?|anos?|months?|weeks?|days?|years?))?\s+(?:(?:de|del|of|di|von|um|en|por|al|menos|mas|mais|more|less|than|que|at|least|over|una?|uns?|unos|unas|umas|otros|outros|cerca|casi|quase|aproximadamente|aprox\.?|approximately|approx\.?|about|around|some|nearly|almost|roughly|alrededor|environ|pres|circa|quasi|etwa|ca\.?|ungefahr|rund|lo)\s+|[~\u2248<>\u2264\u2265]\s*){0,3}(?:hasta|ate|up\s+to|fino\s+a|bis|jusqu'a)\s+)$",
    # "gasto bajo 72 kg": low, not fell
    "LOW_BEFORE": r"(?<![a-z])(?:(?<!buen )(?<!mejor )(?<!mayor )(?<!alto )(?:gasto(?:\s+(?:cardiaco|urinario|sistolico))?|debito|fibrinogeno|hematocrito|glasgow|filtrado(?:\s+glomerular)?|tono|imc)|muy|demasiado|tan)\s+bajo\s*[:=(]?\s*(?:\d{1,3}(?:[.,]\d+)?\s*(?:(?:kg|kilos?|quilos?|kilogramos?|quilogramas?)\s*)?(?:(?:a|to|hasta|ate|auf|\u2192|->)|-|\u2013|/|o|u|y|e)\s*)?$",
    # "peso bajo 5 kg", "dolor abdominal bajo 5 kg": without the accent it may be either; "de peso bajo 45 kg" is low
    "LOW_OR_FELL_BEFORE": r"(?<![a-z])(?:(?<!de )peso|sodio|potasio|calcio|magnesio|fosforo|hierro|riesgo|nivel|volumen|pulso|dolor|abdominal|abdomen|lumbar)\s+bajo\s+(?!de\s+$)(?:(?:de|del|of|di|von|um|en|por|al|menos|mas|mais|more|less|than|que|at|least|over|una?|uns?|unos|unas|umas|otros|outros|cerca|casi|quase|aproximadamente|aprox\.?|approximately|approx\.?|about|around|some|nearly|almost|roughly|alrededor|environ|pres|circa|quasi|etwa|ca\.?|ungefahr|rund|lo)\s+|[~\u2248<>\u2264\u2265]\s*){0,5}$",
    # "gasto bajo 5 kg en un mes": fell, typed without its accent
    "IN_TIME_AFTER": r"^\s+(?:en|durante)(?:\s+(?:el|la|los|las|ultim[oa]s?|pasad[oa]s?))*(?:\s+(?:\d{1,2}|un[ao]?|unos|unas|dos|tres|cuatro|cinco|seis|pocos|pocas|varios|varias))?\s+(?:mes|meses|semanas?|dias?|anos?)(?![a-z])",
    # "perdida de peso" closing its line, with a weight on the next one: the line break is read as a comma
    "LOSS_AT_LINE_END": r"(?<![a-z])(?:(?:perdidas?|perdas?|adelgazamiento|emagrecimento|ganancias?|ganhos?|aumentos?|incrementos?|bajadas?|baja(?=\s+(?:de\s|ponderal))|(?<![a-z] )baja|descensos?|disminucion|diminuicao|reduccion|reducao|loss|gain|decrease|increase|reduction|pertes?|amaigrissement|prise|baisse|augmentation|diminution|perdit[ae]|calo|dimagrimento|riduzione|verlust|abnahme|zunahme|gewichts(?:verlust|abnahme|zunahme))(?:\s+ponderale?|(?:(?:\s+(?:de|del|of|di|do|en|em|in|su))*\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?))|weight\s+(?:loss|gain)|gewichts(?:verlust|abnahme|zunahme)|adelgazamiento|emagrecimento|amaigrissement|dimagrimento|adelgaz(?:o|ad[oa]|ando|ar)|emagrec(?:i|eu|id[oa]|endo|er)|engord(?:o|ou|ad[oa]|ando|ar)|maigri|grossi|dimagrit[oa]|ingrassat[oa]|abgenommen|zugenommen|(?:(?:perdid[oa]s?|perdi|perdio|perdiendo|perder|pierde|perdeu|perdendo|adelgaz(?:o|ad[oa]|ando|ar)|emagrec(?:i|eu|id[oa]|endo|er)|ganado|gano|ganando|ganar|ganhou|ganhado|ganhando|ganhar|engord(?:o|ou|ad[oa]|ando|ar)|aument(?:ou|ado|ando|ar)|bajado|bajando|bajar|baixou|baixado|disminuido|disminuyo|diminuiu|diminuido|reducido|reduzido|subido|subio|subiu|cogido|lost|lose|losing|gained|gaining|dropped|shed|perdu|perdue|perd|maigri|grossi|pris|perso|persi|dimagrit[oa]|ingrassat[oa]|calat[oa]|verloren|verlor|abgenommen|zugenommen|descendid[oa]|descendio|(?<=peso )(?:baja|cae|cayo|desciende|disminuye|sube|aumenta))(?:(?:\s+(?:de|del|of|di|do|en|em|in|su))*\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?)|(?<!peso )(?<!sodio )(?<!potasio )(?<!calcio )(?<!magnesio )(?<!fosforo )(?<!hierro )(?<!riesgo )(?<!nivel )(?<!volumen )(?<!pulso )(?<!dolor )(?<!abdominal )(?<!abdomen )(?<!lumbar )bajo\s+de\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?))(?:\s+(?:(?:(?:no|nao|non)\s+|un)?(?:intencionad[ao]|intencional|intentional|voluntari[ao]|cuantificad[ao]|quantificad[ao])|involuntari[ao]|reciente|recente|recent|rapid[ao]|progresiv[ao]|progressiv[ao]|progressive|significativ[ao]|significant|importante?|estimad[ao]|referid[ao]|total|ponderale?|corporal|y|e|and)){0,4}(?:\s+(?:en|em|in|over|during|durante|desde|nos|no|dans|im)(?:\s+(?:el|la|los|las|os|as|o|a|the|ultim[oa]s?|past|last|pasad[oa]s?|passad[oa]s?|unos|unas|uns))*(?:\s+(?:\d{1,2}|una?|uno|uma?|dos|dois|duas|tres|cuatro|quatro|one|two|three|pocos|pocas|poucos|few|varios|varias))?\s+(?:mes|meses|semanas?|dias?|anos?|months?|weeks?|days?|years?))?(?=[^\S\n]*\n\s*(?!(?:de|del|of|di|von|en|em|in|im|durante|during|over)\s)[^\n\d]{0,30}\d[^\n]{0,20}?(?:kg|kilos?|quilos?|kilogramos?|quilogramas?)(?![a-z]))",
    # the mark of a list item: "ha perdido", line break, "- unos 5 kg"
    "LIST_MARK": r"[\u2022\u2023\u25aa\u25cf\u25e6\u00b7*]\s*|(?<!-)>\s*|(?<=\s)[-\u2010-\u2015]\s+",
    # "sin perdida de peso,"
    "NOT_LOST_BEFORE": r"(?<![a-z])(?:no|sin|sem|nao|not|without|niega|nega|denies|deny|sans|senza|ohne)(?:\s+[a-z]+){0,3}\s+(?:(?:perdidas?|perdas?|adelgazamiento|emagrecimento|ganancias?|ganhos?|aumentos?|incrementos?|bajadas?|baja(?=\s+(?:de\s|ponderal))|(?<![a-z] )baja|descensos?|disminucion|diminuicao|reduccion|reducao|loss|gain|decrease|increase|reduction|pertes?|amaigrissement|prise|baisse|augmentation|diminution|perdit[ae]|calo|dimagrimento|riduzione|verlust|abnahme|zunahme|gewichts(?:verlust|abnahme|zunahme))(?:\s+ponderale?|(?:(?:\s+(?:de|del|of|di|do|en|em|in|su))*\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?))|weight\s+(?:loss|gain)|gewichts(?:verlust|abnahme|zunahme)|adelgazamiento|emagrecimento|amaigrissement|dimagrimento|adelgaz(?:o|ad[oa]|ando|ar)|emagrec(?:i|eu|id[oa]|endo|er)|engord(?:o|ou|ad[oa]|ando|ar)|maigri|grossi|dimagrit[oa]|ingrassat[oa]|abgenommen|zugenommen|(?:(?:perdid[oa]s?|perdi|perdio|perdiendo|perder|pierde|perdeu|perdendo|adelgaz(?:o|ad[oa]|ando|ar)|emagrec(?:i|eu|id[oa]|endo|er)|ganado|gano|ganando|ganar|ganhou|ganhado|ganhando|ganhar|engord(?:o|ou|ad[oa]|ando|ar)|aument(?:ou|ado|ando|ar)|bajado|bajando|bajar|baixou|baixado|disminuido|disminuyo|diminuiu|diminuido|reducido|reduzido|subido|subio|subiu|cogido|lost|lose|losing|gained|gaining|dropped|shed|perdu|perdue|perd|maigri|grossi|pris|perso|persi|dimagrit[oa]|ingrassat[oa]|calat[oa]|verloren|verlor|abgenommen|zugenommen|descendid[oa]|descendio|(?<=peso )(?:baja|cae|cayo|desciende|disminuye|sube|aumenta))(?:(?:\s+(?:de|del|of|di|do|en|em|in|su))*\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?)|(?<!peso )(?<!sodio )(?<!potasio )(?<!calcio )(?<!magnesio )(?<!fosforo )(?<!hierro )(?<!riesgo )(?<!nivel )(?<!volumen )(?<!pulso )(?<!dolor )(?<!abdominal )(?<!abdomen )(?<!lumbar )bajo\s+de\s+(?:peso|weight|poids|gewicht)(?:\s+(?:corporal|corporel))?))[^\d]*$",
    # "77 a 72 kg", seen from the 77
    "TO_AFTER": r"^\s*(?:a|to|hasta|ate|auf|\u2192|->)\s*\d",
    # the same, when both figures were read together
    "TO_INSIDE": r"\d\s*(?:(?:kg|kilos?|quilos?|kilogramos?|quilogramas?)\s*)?(?:a|to|hasta|ate|auf|\u2192|->)\s*\d",
    # "5 kg de perdida", "5 kg menos que", "5 kg weight loss"
    "CHANGE_AFTER": r"^\s*(?:de\s+(?:perdida|perda|ganancia|ganho|bajada|adelgazamiento|emagrecimento)(?![a-z])|(?:weight\s+)?(?:loss|gain)(?![a-z])(?!\s+of(?!\s+weight))(?!\s*:?\s*\d)|(?:de\s+peso\s+)?(?:perdidos|ganados|ganhos|persi)(?![a-z])(?!\s+\d)|que\s+(?:ha|han|he)\s+(?:perdido|ganado)(?=\s*(?:[.,;)]|$)|\s+(?:en|desde|durante)\s(?![^.,;]*\d\s*(?:kg|kilos?|g)(?![a-z])))|(?:por\s+(?:debajo|encima)|abaixo|acima|under|below|above)\s+(?:(?:de|del|do|su|seu|the|his|her|their)\s+)*(?:peso|weight|usual|habitual|baseline)|(?:de\s+peso\s+)?menos(?:\s+(?:que|desde|en|de\s+peso)(?![a-z])|\s*(?:[.,;)]|$))|mas\s+que(?![a-z])|a\s+menos(?![a-z])|(?:de|en)\s+moins(?![a-z])|in\s+meno(?![a-z])(?!\s+di)|(?:an\s+gewicht\s+)?(?:abgenommen|zugenommen|verloren)(?![a-z])|(?:lighter|heavier|weniger)(?![a-z]))",
    "CHANGE_BEFORE_ZH": r"(?:\u4e0b\u964d|\u51cf\u8f7b|\u51cf\u5c11|\u51cf\u91cd|\u589e\u52a0|\u589e\u91cd|\u7626|\u80d6)\u4e86?(?:\u5927?\u7ea6)?\s*$",
    # "la madre pesa", "bolsa de dialisis de", "hace dos anos pesaba", "no pesa:", inside the clause of the figure
    "OTHER_BEFORE": r"(?<![a-z])(?<!de )(?<!of )(?<!con )(?<!com )(?<!con su )(?<!com a )(?<!with )(?<!with his )(?<!with her )(?:madre|padre|mae|pai|mother|father|mom|mum|dad|parents?|hermano|hermana|irmao|irma|brother|sister|abuelo|abuela|avo|grandmother|grandfather|esposo|esposa|marido|wife|husband|spouse|pareja|partner|companheiro|companheira|tio|tia|primo|prima|cuidador|cuidadora|caregiver|acompanante|acompanhante|donante|doador|doadora|donor|conyuge)(?![a-z])(?:(?!.*(?<![a-z])(?:(?:paciente|doente|utente|patient|nino|nina|crianca|bebe|menino|menina|lactante|lactente|recien\s+nacid[oa]|rn|newborn|infant|child|boy|girl|baby|hijo|hija|filho|filha|son|daughter|varon|hombre|mujer|homem|mulher)(?![a-z])|(?:refier|relat|inform|dice|diz|says|states|report|cuenta|comenta|indica|conta)))|\s+(?:del?|do|da|of)(?:\s+(?:la|el|the|o|a))?\s+(?:paciente|doente|utente|patient|nino|nina|crianca|bebe|menino|menina|lactante|lactente|recien\s+nacid[oa]|rn|newborn|infant|child|boy|girl|baby|hijo|hija|filho|filha|son|daughter|varon|hombre|mujer|homem|mulher)(?![a-z])(?!.*(?<![a-z])(?:(?:paciente|doente|utente|patient|nino|nina|crianca|bebe|menino|menina|lactante|lactente|recien\s+nacid[oa]|rn|newborn|infant|child|boy|girl|baby|hijo|hija|filho|filha|son|daughter|varon|hombre|mujer|homem|mulher)(?![a-z])|(?:refier|relat|inform|dice|diz|says|states|report|cuenta|comenta|indica|conta))))|(?<![a-z])(?:bolsa|bag|saco|bomba|pump|maquina|machine|camilla|maca|stretcher|cama|bed|silla|cadeira|wheelchair|chair|equipo|equipamento|equipment|device|dispositivo|aparato|aparelho|botella|garrafa|bottle|cilindro|cylinder|bombona|mochila|backpack|maleta|carga|load|objeto|object|tumor|masa|massa|feto|fetus)(?![a-z])(?:\s+(?!(?:paciente|doente|utente|patient|nino|nina|crianca|bebe|menino|menina|lactante|lactente|recien\s+nacid[oa]|rn|newborn|infant|child|boy|girl|baby|hijo|hija|filho|filha|son|daughter|varon|hombre|mujer|homem|mulher)(?![a-z]))[a-z]+){0,3}?\s*(?:\s(?:de|of|pesa|pesan|weighs?)\s*[:=]?|[:=])\s*$|(?<![a-z])(?:pesaba|pesava|used\s+to\s+weigh|(?:hace|ha)\s+(?:\d+|una?|uno|uma?|unos|unas|dos|dois|duas|tres|cuatro|quatro|cinco|seis|varios|varias|algunos|alguns|algumas|pocos|poucos|one|two|three|four|five|six|several|few)\s+(?:dias?|semanas?|mes|meses|anos?|days?|weeks?|months?|years?)\s+(?:[a-z]+\s+){0,3}(?:peso|pesou|pesa)|(?:last|past)\s+(?:year|month|week)\s+(?:[a-z]+\s+){0,3}weigh(?:ed|t|s)?|(?:el\s+ano|el\s+mes|no\s+ano|no\s+mes)\s+pass?ado\s+(?:[a-z]+\s+){0,3}(?:peso|pesou|pesa)|peso\s+(?:previo|anterior)|(?:previous|prior)\s+(?:body\s+)?weight)(?![a-z])(?!.*(?<![a-z])(?:actual|atual|current|ahora|agora|hoy|hoje|now|today))|(?<![a-z])(?:(?:no|nao|not|nunca|never)\s+(?:se\s+)?(?:pesa|pesou|weighs?)|(?:doesn|didn)['\u2019]?t\s+weigh)(?![a-z])[\s:=]*$",
    # "65 kg (madre)", "74 kg two years ago"
    "OTHER_AFTER": r"^\s*\(?\s*(?:(?:de\s+)?(?:la|el|a|o|the|su|sua|his|her)\s+)?(?:madre|padre|mae|pai|mother|father|mom|mum|dad|parents?|hermano|hermana|irmao|irma|brother|sister|abuelo|abuela|avo|grandmother|grandfather|esposo|esposa|marido|wife|husband|spouse|pareja|partner|companheiro|companheira|tio|tia|primo|prima|cuidador|cuidadora|caregiver|acompanante|acompanhante|donante|doador|doadora|donor|conyuge)(?![a-z])|^\s*\(?\s*(?:hace|ha)\s+(?:\d+|una?|uno|uma?|unos|unas|dos|dois|duas|tres|cuatro|quatro|cinco|seis|varios|varias|algunos|alguns|algumas|pocos|poucos|one|two|three|four|five|six|several|few)\s+(?:dias?|semanas?|mes|meses|anos?|days?|weeks?|months?|years?)\s*(?:\)|$)|^\s*\(?\s*(?:\d+|una?|uno|uma?|unos|unas|dos|dois|duas|tres|cuatro|quatro|cinco|seis|varios|varias|algunos|alguns|algumas|pocos|poucos|one|two|three|four|five|six|several|few)\s+(?:days?|weeks?|months?|years?)\s+ago(?![a-z])|^\s*\(?\s*(?:last|past)\s+(?:year|month|week)(?![a-z])|^\s*\(?\s*(?:el|no)\s+(?:ano|mes)\s+pass?ado(?![a-z])",
    # "madre, peso": the label alone does not say whose weight it is
    "OTHER_LABELLED": r"^\s*(?:(?:la|el|a|o|the|su|sua|his|her)\s+)?(?:madre|padre|mae|pai|mother|father|mom|mum|dad|parents?|hermano|hermana|irmao|irma|brother|sister|abuelo|abuela|avo|grandmother|grandfather|esposo|esposa|marido|wife|husband|spouse|pareja|partner|companheiro|companheira|tio|tia|primo|prima|cuidador|cuidadora|caregiver|acompanante|acompanhante|donante|doador|doadora|donor|conyuge)(?![a-z])(?!.*(?<![a-z])(?:(?:paciente|doente|utente|patient|nino|nina|crianca|bebe|menino|menina|lactante|lactente|recien\s+nacid[oa]|rn|newborn|infant|child|boy|girl|baby|hijo|hija|filho|filha|son|daughter|varon|hombre|mujer|homem|mulher)(?![a-z])|(?:refier|relat|inform|dice|diz|says|states|report|cuenta|comenta|indica|conta)))\D*$",
}
_WEIGHT_CHANGE = {name: re.compile(source) for name, source in _WEIGHT_CHANGE_PATTERNS.items()}

_CLAUSE_END = re.compile(r"[;\n]|[.,](?!\d)")
_AFTER_WEIGHT = re.compile(r"\d\s*(?:kg|kilos?|quilos?)(?![a-z])((?:(?!\d\s*(?:kg|kilos?|quilos?)(?![a-z])).)*(?<![a-z])(?:peso|weight|paciente|patient|doente)(?![a-z])(?:(?!\d\s*(?:kg|kilos?|quilos?)(?![a-z])).)*)$")
_LABEL_ONLY = re.compile(r"^\s*(?:peso|pesa|weight|weighs)\s*[:=]?\s*$")


def _end_loss_lines(folded):
    """"perdida de peso", line break, "72 kg" may be the loss or the weight, like "perdida de peso, 72 kg": the comma keeps the
    end of the line once line breaks become spaces. The line of someone else keeps its figure."""
    def end(match):
        clause = _CLAUSE_END.split(folded[max(0, match.start() - 160):match.start()])[-1]
        return match[0] if _WEIGHT_CHANGE["OTHER_BEFORE"].search(clause) else match[0] + ","
    return _WEIGHT_CHANGE["LOSS_AT_LINE_END"].sub(end, folded)


def _weight_change(text, start, end):
    """"change": a loss, a gain, or a weight of someone or something else, of the past or denied. "unclear": it may be either, so it must not be used."""
    before, after, found = text[max(0, start - 160):start], text[end:end + 60], _WEIGHT_CHANGE
    clauses = _CLAUSE_END.split(before)
    # "madre: 64 kg peso 71 kg", with the line break already lost: a new label starts after a finished weight.
    after_weight = _AFTER_WEIGHT.search(clauses[-1])
    if after_weight:
        clauses = [after_weight[1]]
    if (found["OTHER_BEFORE"].search(clauses[-1]) or found["OTHER_AFTER"].search(_CLAUSE_END.split(after)[0])
            or _LABEL_ONLY.search(clauses[-1]) and len(clauses) > 1 and found["OTHER_LABELLED"].search(clauses[-2])):
        return "change"
    low = found["LOW_BEFORE"].search(before)
    if low or found["LOW_OR_FELL_BEFORE"].search(before):
        if found["CHANGE_AFTER"].search(after) or found["IN_TIME_AFTER"].search(after):
            return "change"
        return None if low else "unclear"
    span = found["CHANGE_RANGE_BEFORE"].search(before)
    if span:
        return "unclear" if span[1] or span[2] else "change"
    denied = found["NOT_LOST_BEFORE"].search(before)
    if not denied and (found["CHANGE_BEFORE"].search(before) or found["CHANGE_BEFORE_ZH"].search(before)):
        return "unclear" if found["TO_AFTER"].search(after) or found["TO_INSIDE"].search(text[start:end]) else "change"
    if not denied and found["UNCLEAR_BEFORE"].search(before):
        return "unclear"
    # "ha perdido", line break, "• 5 kg": the mark starts another item, so the figure may be the loss or the weight.
    unlisted = found["LIST_MARK"].sub(" ", before)
    if not denied and unlisted != before and not found["LOW_BEFORE"].search(unlisted) and found["CHANGE_BEFORE"].search(unlisted):
        return "unclear"
    return "change" if found["CHANGE_AFTER"].search(after) else None


def _detached(before, unit):
    """The figure is only the tail of a longer number, or the end of a range. "a 5 mcg/min" is a dose only where nothing else fits."""
    if unit != "mcg/min":
        return _DETACHED_BEFORE.search(before) is not None
    at = _RATE_AT.search(before)
    if at is None and _DETACHED_BEFORE.search(before) or at and _RATE_START.search(before[:at.start()]) is None:
        return True
    before = before[:at.start()] if at else before
    drugs = [match.end() for match in _RATE_DRUG.finditer(before)]
    # "FC 35, isoprenalina a 5 mcg/min": what is written before the drug is not a dose, unless "de 2 isoprenalina a 5".
    named = drugs and not (at and before[drugs[-1]:].strip(" \t\r\n\f\v,:") == "")
    before = before[drugs[-1]:] if named else re.split(r"[;,\n]|\.\s+(?=[a-z])", before.rstrip(" \t\r\n\f\v,:"))[-1] if drugs or not at else before
    return _loose_figure(before)


def _loose_figure(text):
    """A figure that is neither other data ("30 mL/h", "FC 40") nor an hour: next to a rate, it may be another rate."""
    return any(
        _RATE_FIGURE_UNIT.match(text, figure.end()) is None and _RATE_HOUR.search(text[:figure.start()]) is None
        and not _ends_measurement(text[:figure.end()], "40 kg")
        for figure in reversed(list(_RATE_FIGURE.finditer(text))))


def _second_rate(text, start, end):
    """"2 mcg/min y si no responde 10", "isoprenalina 2, subir isoprenalina a 10 mcg/min": two rates are written, none is chosen."""
    if _RATE_UNKNOWN.search(text):
        return True
    before = list(_RATE_DRUG.finditer(text, 0, start))
    again = [drug for drug in before if drug[0][:5] == before[-1][0][:5]]
    if len(again) > 1 and _loose_figure(text[again[0].end():again[-1].start()]):
        return True
    # The next sentences too, where the text itself announces another rate.
    for step in _RATE_ESCALATION.finditer(text, end):
        if _loose_figure(re.split(r"[;\n]|\.\s", text[step.end():step.end() + 80])[0]):
            return True
    of = _RATE_OF.match(text, end)
    after = [drug for drug in _RATE_DRUG.finditer(text, end) if drug.start() != (of.end() if of else end)]
    rest = _LIST_NUMBER.sub(", ", re.sub(r"\.{2,}|\u2026", " ", text[end:after[0].start() if after else len(text)]))
    return _loose_figure(re.split(r"[;,\n]|\.\s", rest)[0])


def _last_words(text):
    """The part of the text next to the rate: the last one between commas or stops that has a word."""
    text = re.sub(r"(?<![a-z0-9])(?:n[./-]\s?a(?![a-z])\.?|t[34](?![a-z0-9]);?)", "noradrenalina ", text)  # "N.A. " and "T4;1 mg" are not two parts
    text = re.sub(r"(?<![a-z0-9])b\d{1,2}(?![a-z0-9]);?", "cianocobalamina ", text)
    parts = re.split(r"[;,\n]|\.\s", text)
    return next((part for part in reversed(parts) if re.search("[a-z]{2}", part)), "")


def _named_after(text, linked):
    """"10 mcg/min iv de nitroglicerina", "isoprenalina con 10 mcg/min dopamina": the name after the rate is of another drug."""
    rest = re.split(r"[;,\n]|\.\s", text)[0]
    owner, soft, last = linked, False, ""
    for word in re.finditer("[a-z\u0370-\ud7a3]+", rest):
        reason = word[0] in ("por", "by", "para", "for", "hasta", "until")
        if _RATE_STOP.match(rest, word.start()) or not linked and (reason or word[0] in ("con", "com", "with")):
            return False
        if re.fullmatch("(?:primer|segund|ultim)[ao]?|first|second", word[0]):
            return True
        if _RATE_DRUG.match(rest, word.start()):
            return True
        if word[0] not in ("otra", "otro", "other") and _RATE_OTHER_WORD.match(rest, word.start()):
            if owner or not linked:
                return owner
            soft, last = True, word[0]
            continue
        # "por bloqueo de rama" is a reason; "por la bomba de clonidina" is another drug.
        owner = not reason and (owner or word[0] in ("de", "del", "of", "do", "di") and (not soft or last in _RATE_ROUTE))
        soft, last = soft or reason, word[0]
    return False


def _substance_rate(before, after, own):
    """"atropina 10 mcg/min; isoprenalina", "isoprenalina con 10 mcg/min de atropina". before: from the last isoprenaline, if any."""
    if _RATE_SUBSTANCE_AFTER.match(after):
        return True
    adjacent = not own and _RATE_ADJACENT.match(after) is not None and re.match(r"\s*\n", after) is None
    if adjacent and _RATE_OF.match(after):
        return False
    # "isoprenalina 1 mg en suero a 5 mcg/min" is one preparation; "suero a 10 mcg/min; isoprenalina" is not.
    parts = re.split(r"[;,\n]|\.\s", before)
    fluid = _RATE_FLUID.search(parts[-1])
    return (_RATE_SUBSTANCE.search(parts[-1]) is not None
            or not adjacent and fluid is not None and (not own or len(parts) > 1 and re.search("[a-z0-9]", parts[-1][:fluid.start()]) is None)
            or not adjacent and _RATE_SUBSTANCE_FIRST.search(_last_words(before)) is not None)


def _other_drug_rate(text, start, end):
    """"nitroglicerina 10 mcg/min, iniciar isoprenalina": a rate is the one of isoprenaline only where the text says so."""
    asked = [drug for drug in _RATE_DRUG.finditer(text) if _RATE_ASKED.match(drug[0])]
    if not asked:
        return False
    before, after = text[:start], text[end:]
    own = [drug.end() for drug in asked if drug.end() <= start]
    if _substance_rate(before[own[-1]:] if own else before, after, bool(own)):
        return True
    if not own:
        if _RATE_ADJACENT.match(after) and _RATE_OF.match(after) and re.match(r"\s*\n", after) is None:
            return _RATE_OTHER_WORD.search(_last_words(before)) is not None and _RATE_DRUG.search(_last_words(before)) is not None
        return (_RATE_ADJACENT.match(after.lstrip(" \t\r\n\f\v,;.")) is None or _RATE_DRUG.search(before) is not None
                or _RATE_OTHER_WORD.search(before if re.match(r"\s*[,;.\n]", after) else _last_words(before)) is not None)
    between = before[own[-1]:]
    separated = re.search(r"[;,\n]|\.\s", between) is not None
    return (_RATE_DRUG.search(between) is not None or _RATE_PAIR.search(before[:asked[len(own) - 1].start()]) is not None
            or _RATE_OTHER_WORD.search(between) is not None or _named_after(after, separated or _RATE_LINK.search(between) is not None)
            or separated and (_RATE_NEXT.match(after) is not None or _RATE_LAST.match(after) is not None))


def _not_a_datum(text, start, end, unit):
    """The figure says something else: a change of weight ("unclear" when it may be either), or the years that something has lasted."""
    if unit == "kg":
        return _weight_change(text, start, end)
    lasted = unit == "years" and not re.match(r"\s*old\b", text[end:]) and (_DURATION_BEFORE.search(text[max(0, start - 90):start]) or _DURATION_AFTER.match(text, end))
    return "change" if lasted else None


def _alternatives(text, start, unit):
    """The figures that share the unit of the one at `start`: 72 in "72 o 80 kg"."""
    limits = {"minimum": MIN_PATIENT_WEIGHT_KG, "maximum": MAX_PATIENT_WEIGHT_KG} if unit == "kg" else {}
    found = set()
    while match := _ALTERNATIVE_BEFORE.search(text, max(0, start - 90), start):
        start = match.start(1)
        entry = None if _detached(text[:start], unit) else unambiguous_entry(match[1], unit)
        if entry is None:
            raise NarrativeNumberError("NARRATIVE_NUMBER_UNRESOLVED",
                                       "free-text number requires explicit numeric reconciliation; "
                                       "supported weight range 1–180 kg")
        try:
            found.add(structured_number(entry, unit=unit, **limits))
        except ValueError:
            raise NarrativeNumberError("NARRATIVE_WEIGHT_RANGE",
                                       "weight_kg must be between 1 and 180 kg inclusive") from None
    return found


def _number_values(text, unit_pattern, unit, written=None):
    """The figures written with a unit. None among them: a weight whose sentence is not simple and known, so none is offered."""
    values = set()
    for match in re.finditer(_NUMBER_SPAN + unit_pattern, text):
        separator = _LEADING_SEPARATOR.match(match[1])
        raw = match[1][separator.end():] if separator else match[1]
        start = match.start(1) + (separator.end() if separator else 0)
        if _negated(text, start):
            continue
        change = _not_a_datum(text, start, match.end(), unit)
        if change == "change":
            continue
        # ",5 kg" glued to a word may be a decimal remainder, never a whole 5.
        glued = start > 0 and re.match("[" + _DASHES + _JOINERS + "]", text[start - 1]) and text[start - 1] != "/"
        # "peso72, 5 kg": the digits glued to the word still belong to this number.
        partial = (glued or _detached(text[:start], unit) or _ALTERNATIVE_AFTER.match(text, match.end())
                   or unit == "mcg/min" and (_other_drug_rate(text, start, match.end()) or _second_rate(text, start, match.end())))
        loss = unit == "kg" and separator and re.search("[" + _DASHES + "]", separator[0]) and _WEIGHT_WORD_BEFORE.search(text[:match.start(1)])
        signed = separator and re.search("[" + _DASHES + "]", separator[0]) and not _LIST_DASH_BEFORE.search(text[:match.start(1)])
        entry = None if partial or loss or signed or change else unambiguous_entry(raw, unit)
        if entry is None:
            raise NarrativeNumberError("NARRATIVE_NUMBER_UNRESOLVED",
                                       "free-text number requires explicit numeric reconciliation; "
                                       "supported weight range 1–180 kg")
        if unit == "kg":
            try:
                value = structured_number(entry, unit=unit, minimum=MIN_PATIENT_WEIGHT_KG, maximum=MAX_PATIENT_WEIGHT_KG)
            except ValueError:
                raise NarrativeNumberError("NARRATIVE_WEIGHT_RANGE",
                                           "weight_kg must be between 1 and 180 kg inclusive") from None
        else:
            value = structured_number(entry, unit=unit)
        unread = written is not None and _weight_unclear(text, written, start, match.end())
        values |= {None} if unread else {value} | _alternatives(text, start, unit)
    return values


def _number_entity(text, unit_pattern, unit, written=None):
    values = _number_values(text, unit_pattern, unit, written)
    if None in values:
        return None, True
    return (next(iter(values)) if len(values) == 1 else None), len(values) > 1


# "28 kg/m2" and "28 kg m2" are a body-mass index, not a weight; "72 kg / 80 kg" are two weights.
_WEIGHT_UNIT = r"kg\b(?!\s*(?:/(?!\s*\d[\d.,]*\s*kg\b(?!\s*/))|[.*\u00b7]?\s*m\s?[-\u2212]?\s?2))"


_PER_MINUTE = r"(?:mcg|[uμ]g|micrograms?|microgramos?)\s*/\s*min\b"
# "5 mcg/min/kg", "5 mcg/min por kg": the same request as "5 mcg/kg/min", never a fixed rate.
_PER_WEIGHT = r"\s{0,3}(?:(?:/|[.*x\u00b7]|por|per|y|e|and)\s{0,3})?(?:(?:cada|de)\s{1,3})?(?:kgs?|kilos?|quilos?|kilograms?|kilogramos?|quilogramas?)\b"


# "microgramos por minuto" is the whole unit in words, as in app/src/lib/fastSpoken.ts; "mcg por min" is not completed.
_SPOKEN_RATE = re.compile(r"microgram[a-z]{0,4}\s{1,3}(?:por|per)\s{1,3}min[a-z]{0,5}", re.ASCII)
_YEAR_OLD = re.compile(r"(?<=\d)-(?=(?:year|yr)s?-old(?![a-z]))", re.ASCII)


def _readable(query):
    # "Tª" is a temperature; without its ordinal mark it would read as "TA".
    return _YEAR_OLD.sub(" ", _SPOKEN_RATE.sub("mcg/min", _normal(re.sub(r"\b[Tt]ª", "temp ", query))))


_SENTENCE_END = re.compile(r"[;\n\u3002\uff1b]|\.(?=\s|$)")
_HOUR_BEFORE = re.compile("(?:" + _RATE_HOUR.pattern + ")$", re.ASCII)


def _unexplained_figure(text):
    """A figure, in digits or in words, without a unit, a label or a place in a complete measurement."""
    return any(
        _RATE_FIGURE_UNIT.match(text, figure.end()) is None and allow.DOSE_EXPLAINED.match(text[figure.end():figure.end() + 40]) is None
        and _HOUR_BEFORE.search(text[max(0, figure.start() - 40):figure.start()]) is None
        and allow.DOSE_LABEL.search(text[max(0, figure.start() - 40):figure.start()]) is None
        and not _ends_measurement(text[:figure.end()], "40 kg")
        for figure in allow.FIGURE.finditer(text))


def _dose_unclear(text, numbers):
    """Isoprenaline is named and what is written about its dose is not one plain figure with every nearby word known.

    text: as written; numbers: the same with its complete measurements closed. Mirror of isDoseUnclear in narrativeAllowList.ts.
    """
    if all(_negated(text, name.start()) for name in allow.DOSE_NAME.finditer(text)):
        return False
    def marked(source):
        # "# " stands for each rate that is read; the number of a list item is not a figure.
        return allow.DOSE_LIST.sub("; ", allow.DOSE_READ.sub(" # ", allow.DOSE_PER_WEIGHT.sub(" ", source)))
    rest = marked(numbers)
    if allow.DOSE_UNREAD.search(rest) or _unexplained_figure(rest):
        return True
    if "#" not in rest:
        return allow.DOSE_FLOW.search(rest) is not None
    if allow.DOSE_CHANGE.search(rest):
        return True
    for sentence in _SENTENCE_END.split(allow.DOSE_ION.sub(" ", marked(text))):
        words = re.findall(r"[^\W\d_]+", sentence)
        if "#" in sentence and (allow.DOSE_FLOW.search(sentence) or allow.DOSE_DATE.search(sentence) or allow.DOSE_NAME.search(sentence) is None or not all(allow.DOSE_WORD.match(word) for word in words)):
            return True
    return False


_LETTERS = re.compile(r"[^\W\d_]+")


def _weight_word(word):
    """Chinese is known word by word here: the vocabulary of the age takes any."""
    return allow.WEIGHT_WORD.match(word) or allow.DOSE_WORD.match(word) or word.isascii() and allow.AGE_WORD.match(word)


def _weight_masked(text):
    """The figures that say something else are taken out: weights become "#", dates, hours, rates and list numbers disappear."""
    text = allow.WEIGHT_DATE.sub(lambda date: " " * len(date[0]), allow.WEIGHT_READ.sub(" # ", text))
    return allow.DOSE_LIST.sub("; ", allow.DOSE_READ.sub(" # ", allow.DOSE_PER_WEIGHT.sub(" ", text)))


def _weight_figure(text, figure):
    """A figure in words, or in digits without a unit, a name or a place in a complete measurement."""
    before, after = text[max(0, figure.start() - 60):figure.start()], text[figure.end():figure.end() + 40]
    return not re.match("[0-9]", figure[0]) or not (
        allow.WEIGHT_UNIT.match(after) or allow.WEIGHT_LABEL.search(before) or _RATE_FIGURE_UNIT.match(after) and not re.match("[ ]{0,3}%[ ]{0,3}#", after)
        or allow.DOSE_LABEL.search(before) or _HOUR_BEFORE.search(before) or _ends_measurement(text[:figure.end()], "40 kg"))


def _weight_unclear(numbers, written, start, end):
    """The weight is offered only from a simple sentence with every word, sign and figure known (owner decision of 24/12/2026).

    written: as written; numbers: the same with its complete measurements closed. Mirror of isWeightUnclear in narrativeAllowList.ts.
    """
    ends = [match.end() for match in _SENTENCE_END.finditer(written) if match.end() <= start]
    opens, closing = ends[-1] if ends else 0, _SENTENCE_END.search(written, end)
    closes = closing.start() if closing else len(written)
    if start - opens > 240 or closes - end > 240 or allow.WEIGHT_ODD_BEFORE.search(numbers[opens:start]) or allow.WEIGHT_ODD_AFTER.match(numbers[end:closes]):
        return True
    sentence, earlier = _weight_masked(numbers[opens:closes]), _weight_masked(numbers[max(0, opens - 240):opens])
    if allow.WEIGHT_NAMED.search(earlier + sentence) or allow.WEIGHT_ODD_SIGN.search(sentence) or any(_weight_figure(sentence, figure) for figure in allow.WEIGHT_FIGURE.finditer(sentence)):
        return True
    comma = "," in written[start:end]
    if comma and _datum_pending(written[max(0, start - 160):start]):
        return True
    # "Peso 72; 5 kg", "Peso setenta y; 5 kg", "Ferritina. Peso 1,72 kg": the sentence before may hold the start of this figure, or its own name.
    last = re.split(r"[;\n\u3002\uff1b]|\.(?=\s)", re.sub(r"[^\w\ufffd#]+$", "", earlier))[-1]
    alone = not re.search(r"\w", numbers[opens:start])
    # A figure that is the whole sentence answers for everything written shortly before it: "Paciente de 72. FC 90. 5 kg".
    near = re.sub(r"^.*?(?:[;\n]|\.\s)", "", earlier, count=1, flags=re.S) if opens > 240 else earlier
    if any(_weight_figure(near, figure) for figure in allow.WEIGHT_FIGURE.finditer(near)) if alone else any(figure.end() == len(last) and _weight_figure(last, figure) for figure in allow.WEIGHT_FIGURE.finditer(last)):
        return True
    if allow.WEIGHT_LEFT.search(last):
        return True
    title = _LETTERS.findall(re.split(r"[0-9#,:]", last)[-1]) if comma else []
    return not all(_weight_word(word) for word in _LETTERS.findall(sentence) + (title if len(title) < 4 else []))


_YEARS = re.compile(r"(?<![a-z0-9.,])(?:\d{1,3}(?:[.,]\d{1,3})?)\s*(?:anos|years?|yrs?|\u5c81)(?![a-z])", re.ASCII)


def _known_clause(before):
    """Every word written between separators just before a bare «N years» is known: «dialysis, 5 years» is not an age."""
    return all(allow.AGE_WORD.match(word) for word in re.findall(r"[^\W\d_]+", allow.AGE_CLAUSE.search(before)[0]))


def _age_unclear(text, start, end):
    """The years are the age only after a known subject or alone, and before a known continuation. Mirror of isAgeUnclear in narrativeAllowList.ts."""
    before, after = text[max(0, start - 90):start], text[end:end + 60]
    if allow.AGE_KIN.search(before) or allow.AGE_FIGURE.search(before):
        return True
    mark = allow.AGE_MARK.match(after)
    rest = after[mark.end():] if mark else after
    ends, goes_on = allow.AGE_END.match(rest) is not None, allow.AGE_THEN.match(rest) is not None
    if allow.AGE_SUBJECT.search(before):
        lasting = mark is None and allow.AGE_LASTING.search(before) and allow.AGE_LASTED.match(rest)
        return bool(lasting) or not (ends or goes_on)
    alone = allow.AGE_BARE.search(before) and (mark or _known_clause(before)) or mark and allow.AGE_FOR.search(before)
    return not alone or allow.AGE_CHRONIC.search(before) is not None or not (ends or mark is not None and goes_on)


def _written_ages(numbers):
    """Every mention of years that may be the age: (years or None when it cannot be read as such)."""
    mentions = []
    for match in _YEARS.finditer(numbers):
        if not _negated(numbers, match.start()) and _not_a_datum(numbers, match.start(), match.end(), "years") is None:
            mentions.append(None if _age_unclear(numbers, match.start(), match.end()) else match)
    return mentions


def written_weights(query):
    """Every weight the text gives for the patient, both ends of an alternative included. None: one that cannot be read, so it is not offered."""
    text = _readable(query)
    return _number_values(separate_measurements(text), _WEIGHT_UNIT, "kg", text)


def recognize(query):
    """Explicit finite vocabulary: never fall back from unknown drug to another."""
    if not isinstance(query, str) or len(query) > 2000:
        raise ValueError("query must be a bounded string")
    # Only a complete measurement closes a figure, including across a line break.
    text = _readable(query)
    numbers = separate_measurements(text)
    age_years, age_conflict = _number_entity(numbers, r"(?:anos|years?|yrs?|岁)\b", "years")
    weight_kg, weight_conflict = _number_entity(numbers, _WEIGHT_UNIT, "kg", text)
    if age_years is not None and not 0 <= age_years <= 130:
        raise ValueError("age outside supported range")
    if None in _written_ages(numbers):
        age_years, age_conflict = None, True
    if weight_kg is not None:
        patient_weight("weight_kg", weight_kg)
    drug_patterns = {"isoprenaline":r"\b(?:isoprenalina|isoprenaline|isoproterenol|aleudrina)\b",
                     "adrenaline":r"\b(?:adrenalina|adrenaline|epinephrine)\b",
                     "noradrenaline":r"\b(?:noradrenalina|noradrenaline|norepinephrine)\b"}
    catalog=regimens()
    for row in catalog:
        name=_normal(row["drug"])
        if name not in {"adrenalina","adrenaline","epinephrine"}:
            drug_patterns.setdefault(name,r"\b"+re.escape(name)+r"\b")
    drugs = [name for name,pattern in drug_patterns.items() if any(not _negated(text,m.start()) for m in re.finditer(pattern,text))]
    drug = drugs[0] if len(drugs)==1 else None
    ambiguities = [name for name,conflict in (("age",age_conflict),("weight",weight_conflict),("drug",len(drugs)>1)) if conflict]
    diagnosis = None
    def present(pattern):
        return any(not _negated(text,m.start()) for m in re.finditer(pattern,text))
    if present(r"\b(?:bav completo|bloqueo av completo|complete (?:av|heart) block)\b"):
        diagnosis = {"label": "Complete AV block", "module_id": "adult-arrhythmias"}
    elif present(r"\b(?:eap|edema agudo (?:de )?pulmon|pulmonary edema|acute heart failure)\b"):
        diagnosis = {"label": "Acute pulmonary edema", "module_id": "acute-heart-failure"}
    elif present(r"\b(?:stemi|iam (?:con )?elevacion|iamcest)\b"):
        diagnosis = {"label": "ST-elevation myocardial infarction", "module_id": "acute-coronary-syndrome"}
    drug_request = bool(re.search(r"\b(?:perfusion|infusion|dose|dosis)\b", text))
    weighted_pattern=_PER_MINUTE+_PER_WEIGHT+r"|(?:\d{1,12}(?:[.,]\d{1,12})?\s{0,3})?(?:mcg|[uμ]g|micrograms?|microgramos?)\s{0,3}(?:/|per\s|por\s)\s{0,3}(?:kg|kilos?|kilograms?|kilogramos?)\b|(?:dosis\s{1,3})?(?:por\s{1,3}peso|basada\s{1,3}en\s{1,3}peso|weight[- ]based)"
    weight_based=any(not _negated(text,m.start()) for m in re.finditer(weighted_pattern,text))
    requested_dose,dose_conflict=_number_entity(numbers,_PER_MINUTE+"(?!"+_PER_WEIGHT+")","mcg/min")
    if dose_conflict or "isoprenaline" in drugs and _dose_unclear(text, numbers):
        requested_dose=None
        ambiguities.append("dose")
    return {"query": query, "drug": drug, "age_years": age_years,
            "weight_kg": weight_kg, "diagnosis": diagnosis,
            "ambiguities": ambiguities,
            "supported_flow":drug=="isoprenaline",
            "matched_contracts":[r["id"] for r in catalog if _normal(r["drug"]) == drug or (drug=="adrenaline" and _normal(r["drug"])=="adrenalina")],
            "weight_based_request":weight_based,"requested_dose_mcg_min":requested_dose,
            "presentation_reference":"https://cima.aemps.es/cima/dochtml/ft/47131/FT_47131.html" if re.search(r"\baleudrina\b",text) else None,
            "unknown_drug_request": drug_request and drug is None}


def _alert_kind(code, state):
    """contraindication, precaution, interaction or insufficient_data; a clear result carries no kind."""
    if state == "not_evaluable":
        return "insufficient_data"
    if state == "clear_within_coverage":
        return "none"
    if code.startswith("CONTRA"):
        return "contraindication"
    if code.startswith(("INTER", "EXACT_MEDICATION_DUPLICATE", "DUP")):
        return "interaction"
    return "precaution"


def _alert(code, state, message, action, *, severity="REVIEW", affected="plan", sources=None):
    return {"code": code, "state": state, "kind": _alert_kind(code, state), "severity": severity, "affected": affected,
            "message": message, "action": action, "source_refs": sources or []}


def _source_updates(module_id):
    """Read documented states, not an invented periodic monitoring service."""
    registry=Path(__file__).resolve().parents[1]/"references/evidence-registry.json"
    evidence=json.loads(registry.read_text(encoding="utf8"))["modules"].get(module_id,{})
    result=[]
    if evidence.get("stored_version"):
        result.append({"state":"incorporated","module_id":module_id,
            "message":"Stored canonical bibliography: "+str(evidence["stored_version"])+
                "; last documented check: "+str(evidence.get("last_checked") or "not available")+
                ". This is the recorded incorporated source scope, not a new full-text reading or clinical release."})
    result.extend(read_events(module_id)["events"])
    result.append({"state": "monitor_not_available", "module_id": module_id,
             "message": "No live periodic source monitor is connected to this request. A newly detected publication is not silently incorporated; canonical content hashes are rechecked at validation."})
    return result


def test_context(note):
    """Reuse the existing accepted-report model; do not reparse numbers/units.

    A recorded acceptance is not a cryptographic attestation of the final note.
    Editing an accepted report removes this projection's recorded-acceptance
    state unless its existing accepted-field record is updated through review.
    """
    result = []
    fields = ("official_report", "ai_interpretation", "findings", "impression", "limitations")
    for bucket,reports in note.get("complementary_tests", {}).items():
        for index,report in enumerate(reports):
            receipt = report.get("acceptance_provenance") or {}
            current = {k:deepcopy(report.get(k, [] if k=="limitations" else None)) for k in fields}
            recorded = receipt.get("accepted") == current and bool(receipt.get("prepared_integrity_token"))
            from therapeutic_test_calculations import trusted_calculation
            calculation=trusted_calculation(report)
            result.append({"bucket": bucket, "index": index, "kind": report.get("kind", ""),
                "source_reference": report.get("source_reference"), "time_label": report.get("time_label"),
                "provenance": report.get("provenance", ""), "content": current,
                "review_state": "recorded_calculation" if calculation else ("recorded_acceptance" if recorded else "pending_review"),
                "numeric_extraction": "not_performed", "final_note_attestation": False})
    return result


def _infusion(proposed, canonical_text, dose=5):
    """Reuse admitted dimensional engine; preparation is explicitly provided.

    Confirmation records the physician's review of that case/product; it is
    never represented as product authorization or a stock/compatibility lookup.
    """
    if proposed is None:
        return None
    required = {"drug", "amount_mg", "final_volume_ml", "diluent", "product_reference", "product_verified", "compatibility_verified"}
    if not isinstance(proposed, dict) or set(proposed) != required or proposed["drug"] != "isoprenaline":
        raise ValueError("invalid infusion preparation")
    for key in ("product_verified", "compatibility_verified"):
        if type(proposed[key]) is not bool:
            raise ValueError("preparation confirmation must be boolean")
    for key in ("diluent", "product_reference"):
        if not isinstance(proposed[key], str) or not 0 < len(proposed[key].strip()) <= 500:
            raise ValueError("preparation requires diluent and product source")
    amount = positive("amount_mg", proposed["amount_mg"])
    volume = positive("final_volume_ml", proposed["final_volume_ml"])
    concentration = positive("concentration_mcg_ml", amount * 1000 / volume)
    if not proposed["product_verified"] or not proposed["compatibility_verified"]:
        return None
    if "isoprenaline starting at 5 micrograms/min" not in canonical_text:
        raise ValueError("canonical initial isoprenaline dose changed; reconcile source")
    dose=nonnegative("dose_mcg_min",dose)
    rate = fixed_dose_ml_h(dose * 60, concentration)
    return {"drug": "isoprenaline", "dose_mcg_min": dose, "concentration_mcg_ml": concentration,
            "rate_ml_h": rate, "preparation": deepcopy(proposed), "weight_required": False,
            "scope": "Canonical initial reference plus physician-confirmed preparation; not autonomous administration clearance."}


def _isoprenaline_decision():
    decision=json.loads(REGISTRY.read_text(encoding="utf8"))["owner_decisions"]["OWNER-ISOPRENALINE-FIXED-20261129"]
    scope=decision["scope"]
    if decision["disposition"]!="ACCEPTED_WITH_OWNER_CORRECTION_NOT_A_YES_TO_OLD_2MG_500ML_PROPOSAL" or scope["weight_based_isoprenaline_regimen_in_Emergency"] is not False or scope["dose_unit"]!="microgram/min":
        raise ValueError("fixed-dose owner scope is not incorporated")
    return decision


def _dose_confirmation(entities,facts):
    """The isoprenaline dose the physician still has to confirm, read from the text or the fixed initial one; None once a dose is sent as
    a structured fact. Owner decision of 24/12/2026: no dose, rate or preparation is returned before."""
    selected=facts.get("infusion_proposal",{})
    if entities["drug"]!="isoprenaline" or not isinstance(selected,dict) or "dose_mcg_min" in selected:
        return None
    read=entities["requested_dose_mcg_min"]
    value=_isoprenaline_decision()["scope"]["initial_dose"] if read is None else read
    message=(f"The request states no isoprenaline dose that can be read. {value:g} micrograms/min is the fixed initial dose of Emergency, not read from the text. "
             "It is not used until the physician confirms it." if read is None else
             f"The request states {value:g} micrograms/min. A dose read from the text is not used until the physician confirms it.")
    return {"blocked":True,"issues":[{"code":"FLOW_DOSE_CONFIRMATION_REQUIRED","severity":"REVIEW","message":message}],"plan":None,
            "flow":{"recognized":entities,"completeness":"missing_data",
                    "dose_to_confirm":{"value":value,"unit":"microgram/min","origin":"emergency_initial" if read is None else "request_text"}}}


def _isoprenaline_proposal(facts,entities):
    decision=_isoprenaline_decision()
    scope=decision["scope"]
    selected=facts.get("infusion_proposal",{})
    if not isinstance(selected,dict) or set(selected)-{"amount_mg","base_amount_mg","concentration_multiplier","final_volume_ml","dose_mcg_min"}:
        raise ValueError("invalid fixed infusion proposal")
    preparation=facts.get("infusion_preparation") or {}
    factor=selected.get("concentration_multiplier",1)
    if type(factor) not in (int,float) or factor not in (1,2,4):raise ValueError("concentration multiplier must be 1, 2 or 4")
    if factor!=1 and "base_amount_mg" not in selected:raise ValueError("a concentration multiplier requires an explicit base amount")
    base=positive("base_amount_mg",selected.get("base_amount_mg",selected.get("amount_mg",preparation.get("amount_mg",scope["usual_total_amount_mg"]))))
    amount=positive("amount_mg",base*factor)
    if "base_amount_mg" in selected and "amount_mg" in selected and selected["amount_mg"]!=amount:
        raise ValueError("effective amount does not match base amount and multiplier")
    volume=selected.get("final_volume_ml",preparation.get("final_volume_ml"))
    if volume is not None:volume=positive("final_volume_ml",volume)
    dose=nonnegative("dose_mcg_min",selected.get("dose_mcg_min"))
    if entities.get("requested_dose_mcg_min") is not None and entities["requested_dose_mcg_min"]!=dose:
        raise ValueError("query dose conflicts with selected fixed dose")
    if preparation and (amount!=preparation.get("amount_mg") or volume!=preparation.get("final_volume_ml")):
        raise ValueError("proposed and operational preparations disagree")
    volumes=list(scope["final_volume_options_mL"])
    if volume is not None and volume not in volumes:volumes.append(volume)
    options=[]
    for final_volume in volumes:
        concentration=positive("concentration_mcg_ml",amount*1000/final_volume)
        options.append({"final_volume_ml":final_volume,"concentration_mcg_ml":concentration,
                        "rate_ml_h":fixed_dose_ml_h(dose*60,concentration),
                        "base_concentration_mcg_ml":positive("base_concentration_mcg_ml",base*1000/final_volume),
                        "base_rate_ml_h":fixed_dose_ml_h(dose*60,positive("base_concentration_mcg_ml",base*1000/final_volume))})
    return {"drug":"isoprenaline","dose_unit":"microgram/min","initial_dose_mcg_min":scope["initial_dose"],
        "dose_mcg_min":dose,"base_amount_mg":base,"concentration_multiplier":factor,"amount_mg":amount,"selected_final_volume_ml":volume,"options":options,
        "weight_required":False,"stock_assumed":False,"operational_preparation_confirmed":False,
        "ampoule_message":"Five ampoules only for a verified 0.2 mg per ampoule presentation. Do not infer interchangeable salts, dose bases or stock.",
        "owner_decision":{"id":decision["id"],"version":decision["version"],"path":"clinical/references/therapeutic-flow-projections.json#owner_decisions","record_digest":_digest_decision(decision)}}


def _digest_decision(value):
    return hashlib.sha256(json.dumps(value,sort_keys=True,ensure_ascii=False,separators=(",",":"),allow_nan=False).encode()).hexdigest()


def evaluate_alerts(note, plan, facts):
    sources = plan["source_refs"]
    allergies = note.get("history", {}).get("allergies", [])
    medications = note.get("history", {}).get("chronic_medications", [])
    alerts = []
    # An empty list is not a documented negative history.
    alerts.append(_alert("ALLERGY_COVERAGE", "not_evaluable",
        "No automatic class/cross-reactivity allergy rule is implemented for this selected regimen.",
        "Review known allergies and each proposed medicine; empty history is not a negative finding.", sources=sources))
    alerts.append(_alert("INTERACTION_COVERAGE", "not_evaluable",
        "The complete medication-interaction set is not evaluated by this flow.",
        "Reconcile concomitant medicines and obtain an appropriate interaction review.", sources=sources))
    # Exact duplicate entries are data reconciliation, not a claim to detect all
    # pharmacological duplications or all aliases of an active ingredient.
    names = [_normal(m.get("name", "")) for m in medications if isinstance(m.get("name"), str)]
    duplicates = sorted({n for n in names if n and names.count(n) > 1})
    duplicate_state = "detected" if duplicates else ("not_evaluable" if facts.get("medication_status", "unknown") == "unknown" else "clear_within_coverage")
    alerts.append(_alert("EXACT_MEDICATION_DUPLICATE", duplicate_state,
        "Repeated exact medication names in the documented list: " + ", ".join(duplicates) if duplicates else "No repeated exact medication names in the supplied list; the medication history is unknown unless explicitly reviewed, and therapeutic duplication and aliases remain unevaluated.",
        "Reconcile duplicate records; do not stop medicines automatically.", sources=sources))
    if allergies:
        alerts.append(_alert("ALLERGIES_DOCUMENTED", "detected", "Allergy entries are present; this flow does not clear them against every proposed medicine.",
                             "Review the documented substance, reaction and uncertainty.", sources=sources))
    if facts.get("coexisting_diagnoses"):
        alerts.append(_alert("COEXISTING_RECONCILIATION_REQUIRED", "not_evaluable",
            "Additional established diagnoses require a reconciled plan; their separate reference regimens have not been added together.",
            "Reconcile priorities, current treatments and conflicts before validating a combined plan.", sources=sources))
    if plan["diagnosis"]["module_id"] == "acute-heart-failure":
        alerts.append(_alert("AHF_PHENOTYPE_REQUIRED", "not_evaluable",
            "Choice of nitrate, diuresis and positive pressure depends on blood pressure, perfusion, congestion and preload-dependent conditions.",
            "Review BP/perfusion, critical aortic stenosis, right-ventricular infarction and obstructive shock before selection.", sources=sources))
    if plan["diagnosis"]["module_id"] == "acute-coronary-syndrome":
        alerts.append(_alert("ACS_REPERFUSION_SELECTION", "not_evaluable",
            "Antiplatelet, anticoagulant and fibrinolysis selection is not resolved by a generic ACS diagnosis.",
            "Confirm reperfusion strategy, bleeding risk, current antithrombotics and contraindications.", sources=sources))
    return alerts


def _numeric_infusion_facts(facts):
    checked, provenance = deepcopy(facts), {}
    units={'amount_mg':'mg','base_amount_mg':'mg','final_volume_ml':'mL','dose_mcg_min':'mcg/min'}
    for section in ('infusion_preparation','infusion_proposal'):
        values=checked.get(section)
        if not isinstance(values,dict):
            continue
        for field,unit in units.items():
            value=values.get(field)
            if isinstance(value,str):
                raise ValueError('infusion numeric text requires structured decimal')
            if isinstance(value,dict):
                values[field]=structured_number(value,unit=unit,minimum=0,exclusive_minimum=field!='dose_mcg_min')
                provenance[section+'.'+field]=deepcopy(value)
    return checked,provenance


def _attach_numeric_provenance(plan,flow,numeric_provenance):
    if numeric_provenance:
        flow['numeric_provenance']=numeric_provenance
        plan['sections']['medications'] += ' Numeric representations: '+'; '.join(k+' = '+v['whole']+('.'+v['fraction'] if v['fraction'] else '')+' '+v['unit']+' (original '+v['origin'].get('raw','decimal control')+')' for k,v in numeric_provenance.items())


def _seal_medication_text(proposal,plan):
    """Digest of the complete text: validation compares it with the one that carries the numeric representations."""
    from therapeutic_plan_workflow import _digest
    if proposal:
        proposal["medication_text_digest"]=_digest(plan["sections"]["medications"])


def _unsettled_issues(entities, note, context, query):
    """What the request leaves unclear and the physician has not already settled."""
    pending = set(entities["ambiguities"])
    # A weight written in the request is a candidate. Only the weight the clinician confirmed, carried in the context,
    # is used; that confirmation also settles which one applies when the text names several, but only between those.
    # A weight written in a sentence that is not simple is not read: the one typed by the physician settles it.
    if "weight" in pending and isinstance(context, dict) and context.get("weight_kg") is not None:
        written = written_weights(query)
        if context["weight_kg"] in tuple(written) or written == {None}:
            pending.discard("weight")
    unread = "weight" in pending and None in written_weights(query)
    # Years that are not clearly the age are settled by the age typed in the note, never against another age that is.
    age = (note.get("encounter") or {}).get("age") or {}
    if "age" in pending and (age.get("years") is not None or age.get("months") is not None):
        ages = _written_ages(separate_measurements(_readable(query)))
        if ages and all(mention is None for mention in ages):
            pending.discard("age")
    issues = []
    if "dose" in pending and entities["drug"] == "isoprenaline":
        pending.discard("dose")
        issues.append({"code": "FLOW_DOSE_REWRITE_REQUIRED", "severity": "REVIEW", "message": "The dose written for isoprenaline is not understood, so no dose is proposed. Write the dose as a single figure in micrograms/min and calculate again."})
    if unread:
        pending.discard("weight")
        issues.append({"code": "FLOW_WEIGHT_REWRITE_REQUIRED", "severity": "REVIEW", "message": "The weight written in the text is not clearly understood, so none is offered. Write the weight as a single figure in kg, or enter it in its field."})
    if pending:
        issues.append({"code": "FLOW_ENTITIES_AMBIGUOUS", "severity": "REVIEW", "message": "Clarify conflicting age, weight or medicine entities before using this request."})
    return issues


def generate(payload):
    from therapeutic_plan_workflow import suggest, _sign, _metadata, _digest
    from clinical_note_support import validate_for_analysis
    if not isinstance(payload, dict) or not isinstance(payload.get("note"), dict):
        raise ValueError("flow requires a structured note")
    note = deepcopy(payload.get("note") or {})
    intent = payload.get("intent")
    context = payload.get("context")
    facts = payload.get("facts", {})
    if not isinstance(facts, dict) or set(facts) - {"allergy_status", "medication_status", "coexisting_diagnoses", "infusion_preparation", "infusion_proposal", "parameters"}:
        raise ValueError("invalid facts")
    facts,numeric_provenance=_numeric_infusion_facts(facts)
    for field in ("allergy_status", "medication_status"):
        if not isinstance(facts.get(field, "unknown"), str) or facts.get(field, "unknown") not in {"unknown", "reviewed_none", "documented"}:
            raise ValueError("invalid confirmed/unknown fact state")
    coexist = facts.get("coexisting_diagnoses", [])
    if not isinstance(coexist, list) or len(coexist) > 20 or any(not isinstance(v, str) or not 0 < len(v) <= 200 for v in coexist):
        raise ValueError("invalid coexisting diagnoses")
    parameters=facts.get("parameters",{})
    if not isinstance(parameters,dict) or len(parameters)>50:
        raise ValueError("invalid clinical parameter map")
    for key,fact in parameters.items():
        if not re.fullmatch(r"[a-z][a-z0-9_]{0,79}",key) or not isinstance(fact,dict) or set(fact)!={"state","value","unit","source"}:
            raise ValueError("invalid clinical parameter")
        if fact["state"] not in ("confirmed","unknown") or (fact["state"]=="unknown" and fact["value"] is not None):
            raise ValueError("unknown parameter is not a confirmed value")
        if type(fact["value"]) not in (str,int,float,bool,type(None)) or (isinstance(fact["value"],str) and len(fact["value"])>500):
            raise ValueError("invalid clinical parameter value")
        for name in ("unit","source"):
            if fact[name] is not None and (not isinstance(fact[name],str) or len(fact[name])>500):
                raise ValueError("invalid clinical parameter provenance")
        if fact["state"]=="confirmed" and (fact["value"] is None or not fact["source"]):
            raise ValueError("confirmed parameter requires value and provenance")
    if not isinstance(intent, dict) or set(intent) - {"query", "diagnosis", "diagnosis_status", "diagnosis_origin"}:
        raise ValueError("invalid flow intent")
    if (not isinstance(intent.get("diagnosis_status","hypothesis"),str) or intent.get("diagnosis_status","hypothesis") not in {"established","hypothesis"}
            or not isinstance(intent.get("diagnosis_origin","direct"),str) or intent.get("diagnosis_origin","direct") not in {"direct","episode"}):
        raise ValueError("invalid explicit diagnosis confirmation")
    entities = recognize(intent.get("query", ""))
    note_issues = validate_for_analysis(note)
    if any(i.get("severity") == "STOP" for i in note_issues):
        return {"blocked": True, "issues": note_issues, "plan": None,
                "flow": {"recognized": entities, "completeness": "missing_data"}}
    unsettled = _unsettled_issues(entities, note, context, intent.get("query", ""))
    if unsettled:
        return {"blocked": True, "issues": unsettled, "plan": None, "flow": {"recognized": entities, "completeness": "missing_data"}}
    if entities["drug"]=="isoprenaline" and entities["weight_based_request"]:
        return {"blocked":True,"issues":[{"code":"ISOPRENALINE_FIXED_ONLY","severity":"REVIEW","message":"Emergency uses fixed micrograms/min for isoprenaline, initially 5 micrograms/min. A weight-based request is not applied; age is never used as weight."}],"plan":None,"flow":{"recognized":entities,"completeness":"reference"}}
    if entities["drug"] and not entities["supported_flow"]:
        return {"blocked":True,"issues":[{"code":"FLOW_KNOWN_DRUG_NOT_CONNECTED","severity":"REVIEW",
            "message":"The medicine is recognized, but this FAST therapeutic route is not connected to its indication-specific contract. Existing matched contracts are identified separately; none has been automatically substituted or applied to this indication."}],
            "plan":None,"flow":{"recognized":entities,"completeness":"partial_coverage"}}
    diagnosis = intent.get("diagnosis")
    if diagnosis is None and entities["diagnosis"]:
        # Parsing is not physician confirmation. A FAST reference may show the
        # requested condition, but must remain a reference until established.
        diagnosis = {**entities["diagnosis"], "status": intent.get("diagnosis_status","hypothesis"), "origin": intent.get("diagnosis_origin","direct")}
    if (not isinstance(diagnosis, dict) or set(diagnosis) != {"label", "module_id", "status", "origin"}
            or not isinstance(diagnosis["label"], str) or not 0 < len(diagnosis["label"].strip()) <= 200
            or not isinstance(diagnosis["module_id"], str) or not re.fullmatch(r"[a-z0-9][a-z0-9:-]{0,100}", diagnosis["module_id"])
            or not isinstance(diagnosis["status"], str) or not isinstance(diagnosis["origin"], str)
            or diagnosis["status"] not in {"established", "hypothesis"}
            or diagnosis["origin"] not in {"direct", "episode"}):
        return {"blocked": True, "issues": [{"code": "FLOW_DIAGNOSIS_REQUIRED", "severity": "REVIEW", "message": "Establish or select the intended diagnosis; an unrecognized drug is not substituted."}], "plan": None, "flow": {"recognized": entities, "completeness": "reference"}}
    if entities["unknown_drug_request"]:
        return {"blocked": True, "issues": [{"code": "FLOW_DRUG_UNRECOGNIZED", "severity": "REVIEW", "message": "The requested drug has no recognized flow contract; no alternative medicine was selected."}], "plan": None, "flow": {"recognized": entities, "completeness": "partial_coverage"}}
    if ("diagnosis_status" in intent and intent["diagnosis_status"]!=diagnosis["status"]) or ("diagnosis_origin" in intent and intent["diagnosis_origin"]!=diagnosis["origin"]):
        raise ValueError("explicit diagnosis confirmation conflicts with selection")
    if entities["diagnosis"] and entities["diagnosis"]["module_id"] != diagnosis["module_id"]:
        raise ValueError("query diagnosis conflicts with selected diagnosis")
    # An age written in the request is a candidate too: it is compared with the episode, never written into the note.
    existing_age = note.get("encounter", {}).get("age", {})
    if entities["age_years"] is not None and (existing_age.get("years") not in (None, entities["age_years"]) or existing_age.get("months") is not None):
        raise ValueError("query age conflicts with episode age")
    if not isinstance(context, dict):
        raise ValueError("invalid context")
    context = deepcopy(context)
    if entities["weight_kg"] is not None:
        if context.get("weight_kg") not in (None, entities["weight_kg"]):
            raise ValueError("query weight conflicts with verified weight")
    selection = {"label": diagnosis["label"], "module_id": diagnosis["module_id"], "selection": "manual"}
    result = suggest({"note": note, "selection": selection, "context": context})
    if result["blocked"]:
        return {**result, "flow": {"recognized": entities, "completeness": "missing_data"}}
    plan = result["plan"]
    profile = compile_profile(diagnosis["module_id"], plan["population"], parameters, diagnosis["label"])
    if entities["drug"]=="isoprenaline" and (not profile or diagnosis["module_id"]!="adult-arrhythmias" or plan["population"]!="adult"):
        return {"blocked":True,"issues":[{"code":"ISOPRENALINE_INDICATION_NOT_COVERED","severity":"REVIEW","message":"The fixed isoprenaline proposal is scoped to the adult bradycardia/complete AV-block pathway; it is not substituted for a different selected diagnosis."}],"plan":None,"flow":{"recognized":entities,"completeness":"partial_coverage"}}
    selected = profile["sections"] if profile else plan["sections"]
    if any(selected.values()):
        plan["sections"] = selected
    missing = deepcopy(profile["missing"]) if profile else [{"code": "CLINICAL_PROFILE_INCOMPLETE", "field": "coverage", "message": "No explicit complete source-bound component profile is incorporated for this case."}]
    unconfirmed=_dose_confirmation(entities,facts)
    if unconfirmed:
        return unconfirmed
    proposal=_isoprenaline_proposal(facts,entities) if entities["drug"]=="isoprenaline" else None
    infusion=_infusion(facts.get("infusion_preparation"),plan["reference_text"],proposal["dose_mcg_min"]) if proposal else None
    completeness=profile["completeness"] if profile else "partial_coverage"
    if proposal:
        # The owner-admitted fixed operation resolves these components only
        # for the selected isoprenaline scope, never for every arrhythmia.
        coverage=deepcopy(profile["coverage"])
        for key in ("medication_selection","medication_dose_unit_route","medication_frequency_duration_or_stop","preparation_administration"):
            coverage[key]={"state":"source_bound","reason":"Fixed adult isoprenaline initial-infusion proposal; canonical bridge-to-pacing scope and recorded owner decision apply.","source_entries":["p4","p5"],"owner_decision":proposal["owner_decision"]["id"]}
        completeness,missing=coverage_status(coverage,[],{})
        volume=proposal["selected_final_volume_ml"]
        if volume is None:
            completeness="missing_data"
            missing.append({"code":"ISOPRENALINE_FINAL_VOLUME_REQUIRED","field":"final_volume_ml","message":"Choose the FINAL infusion volume; the proposed amount and fixed dose are already supplied, and weight is not needed."})
        selected=next((o for o in proposal["options"] if o["final_volume_ml"]==volume),None)
        rate_text=(f"Selected FINAL volume {volume:g} mL; concentration {selected['concentration_mcg_ml']:g} micrograms/mL; rate {selected['rate_ml_h']:g} mL/h." if selected else
            "Choose a FINAL volume: "+"; ".join(f"{o['final_volume_ml']:g} mL -> {o['rate_ml_h']:g} mL/h" for o in proposal["options"])+". No volume is inferred as universally preferred.")
        plan["sections"]["medications"]=("Isoprenaline IV infusion. Canonical/owner initial FIXED reference: 5 micrograms/min. "
            f"Current {'initial proposal' if proposal['dose_mcg_min']==5 else 'physician-selected fixed target'}: {proposal['dose_mcg_min']:g} micrograms/min. "
            f"Proposed total labelled amount {proposal['amount_mg']:g} mg (base {proposal['base_amount_mg']:g} mg x concentration factor {proposal['concentration_multiplier']:g}; usual owner base 1 mg, editable). "+rate_text+
            " Dose is independent of weight. Bridge in the bradycardia pathway while arranging pacing; no new automatic titration interval, target or maximum has been invented. "+
            proposal["ampoule_message"]+" Verify actual product/dose basis, diluent, compatibility, route and monitoring before administration.")
        if infusion:
            proposal["operational_preparation_confirmed"]=True
            plan["sections"]["medications"]+=f" Physician-confirmed case preparation: {infusion['preparation']['diluent']}; product reference {infusion['preparation']['product_reference']}."
    flow = {"diagnosis": diagnosis, "recognized": entities, "facts": facts, "flow_revision": revision(),
            "source_review_revision": review_revision(diagnosis["module_id"]),
            "completeness": "reference" if diagnosis["status"] == "hypothesis" else completeness,
            "missing": missing, "alerts": evaluate_alerts(note, plan, facts),
            "source_updates": _source_updates(diagnosis["module_id"]), "tests": test_context(note)}
    from therapeutic_coexistence import reconciliation
    coexistence=reconciliation(facts)
    if coexistence:
        flow["reconciliation"]=coexistence
    if any(t["review_state"] == "pending_review" for t in flow["tests"]):
        flow["alerts"].append(_alert("TESTS_PENDING_REVIEW", "not_evaluable",
            "One or more reports lack a matching recorded acceptance; their text has not been converted into numeric calculation inputs.",
            "Review original, source, units and time/sample before using a dependent result.", sources=plan["source_refs"]))
    if infusion:
        flow["infusion"] = infusion
    if proposal:
        flow["scope"]="adult_fixed_isoprenaline_initial_infusion_proposal"
        flow["infusion_proposal"]=proposal
        flow["alerts"].append(_alert("ISOPRENALINE_PRODUCT_REVIEW","not_evaluable",
            "The amount/volume is a proposed labelled preparation, not proof of local stock, interchangeable salts, or automated compatibility/contraindication clearance.",
            "Review the actual presentation, amount basis, diluent, line, monitoring and relevant patient risks. Physician validation applies to this version only.",sources=plan["source_refs"]))
    if missing and flow["completeness"] == "complete_for_scope":
        flow["completeness"] = "missing_data"
    _attach_numeric_provenance(plan,flow,numeric_provenance)
    _seal_medication_text(proposal,plan)
    plan["flow"] = flow
    plan["suggested_content_digest"] = _digest(plan["sections"])
    plan["generation_token"] = _sign("therapy-draft-v1", _metadata(plan))
    proposed = deepcopy(note)
    proposed["therapeutic_plan"] = plan
    issues = validate_for_analysis(proposed)
    if any(i.get("severity") == "STOP" for i in issues):
        return {"blocked": True, "issues": issues, "plan": None, "flow": {"recognized": entities, "completeness": "missing_data"}}
    return {**result, "plan": plan, "flow": flow, "context_note": note}


def preview(payload):
    """Render the same canonical note sections as PDF/Word; no export override."""
    from clinical_note_support import validate_for_analysis
    from therapeutic_plan_workflow import _check_draft, export_findings
    from clinical_note_exporter import note_to_sections
    note=payload.get("note")
    if not isinstance(note,dict):
        raise ValueError("preview requires a structured note")
    issues=validate_for_analysis(note)
    if any(i.get("severity")=="STOP" for i in issues):
        return {"blocked":True,"reviewed":False,"issues":issues,"sections":[],"text":""}
    draft_issues=_check_draft(note)
    if any(i["code"] in {"THERAPY_REQUIRED","THERAPY_DRAFT_INVALID"} for i in draft_issues):
        return {"blocked":True,"reviewed":False,"issues":draft_issues,"sections":[],"text":""}
    review_issues=export_findings(note)
    sections=note_to_sections(note)
    return {"blocked":False,"reviewed":not review_issues,"issues":issues+review_issues,
            "current_source_updates":_source_updates(note["therapeutic_plan"]["diagnosis"]["module_id"]),
            "sections":[{"title":title,"lines":lines} for title,lines in sections],
            "text":"\n\n".join(title+"\n"+"\n".join(lines) for title,lines in sections)}
