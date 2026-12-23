// A measurement that is already complete ("TA 120/80", "FC 90", "DM2") cannot be the start of the weight, age or
// dose written after it, so the comma, dash or space between them only separates two entries. Expects normalised
// text (normalizeFast). Mirror of _CLOSED_MEASUREMENTS in clinical/scripts/therapeutic_flow.py; both are held to
// clinical/tests/fixtures/narrative-measurement-cases.json.
export const CLOSED_MEASUREMENTS = [
  String.raw`(?<![a-z0-9])((?:t\.?a\.?|p\.?a\.?|b\.?p\.?|rr|nibp|tension(?: arterial| arterielle)?|pressao(?: arterial)?|presion(?: arterial)?|pressione(?: arteriosa)?|blutdruck|blood pressure|血压|glasgow|gcs|ecg|eva|evn|nrs|vas|dolor|dor|pain)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,3}\/\d{1,3})(?![\d\/])([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d)`,
  String.raw`(?<![a-z0-9.,\/])((?:[4-9]\d|[12]\d\d)\/(?:[2-9]\d|1\d\d))(?![\d\/])([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d\d)`,
  String.raw`(?<![a-z0-9])((?:f\.?c\.?|f\.?r\.?|hr|rr|frecuencia (?:cardiaca|respiratoria)|frequencia (?:cardiaca|respiratoria)|heart rate|respiratory rate|sp?o[2\u2082]|sato[2\u2082]|sat|saturacion|saturacao|saturation|pam|map|tas|tad|sbp|dbp|glasgow|gcs|nyha|killip|news2?|qsofa|sofa|nihss|temp|t\u00aa|temperatura|temperature|fio2|creatinina|creatinine|hemoglobina|hemoglobin|hb|inr|apgar|t|pcr|crp|eva|evn|vas|habitacion|room|box|quarto)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,4})([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d)`,
  String.raw`(?<![a-z0-9])((?:f\.?c\.?|f\.?r\.?|hr|rr|frecuencia (?:cardiaca|respiratoria)|frequencia (?:cardiaca|respiratoria)|heart rate|respiratory rate|sp?o[2\u2082]|sato[2\u2082]|sat|saturacion|saturacao|saturation|pam|map|tas|tad|sbp|dbp|glasgow|gcs|nyha|killip|news2?|qsofa|sofa|nihss|temp|t\u00aa|temperatura|temperature|fio2|creatinina|creatinine|hemoglobina|hemoglobin|hb|inr|apgar|t|pcr|crp|eva|evn|vas)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,4}\.\d+)([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d)`,
  String.raw`(?<![a-z0-9])((?:(?:f\.?c\.?|f\.?r\.?|hr|rr|frecuencia (?:cardiaca|respiratoria)|frequencia (?:cardiaca|respiratoria)|heart rate|respiratory rate|sp?o[2\u2082]|sato[2\u2082]|sat|saturacion|saturacao|saturation|pam|map|tas|tad|sbp|dbp|glasgow|gcs|nyha|killip|news2?|qsofa|sofa|nihss|temp|t\u00aa|temperatura|temperature|fio2|creatinina|creatinine|hemoglobina|hemoglobin|hb|inr|apgar|t|pcr|crp|eva|evn|vas)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,4}[-\u2010-\u2015]\d{1,3}|(?:temp|t\u00aa|temperatura|temperature|fio2|creatinina|creatinine|hemoglobina|hemoglobin|hb|inr|apgar|t|pcr|crp|eva|evn|vas)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,4}[.,]\d{1,2}))([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+)(?=\d\d)`,
  String.raw`(?<![a-z0-9])((?:glucosa|glucose|glucemia|glicemia|lactato|lactate|potasio|potassio|potassium|sodio|sodium|na|k|urea|ureia)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,4})([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d{1,3}(?:\.\d+)?[ \t\r\n\f\v]*(?:kg(?![a-z0-9\/])|anos|years?|yrs?|meses|months?))`,
  String.raw`(?<![a-z0-9])((?:glucosa|glucose|glucemia|glicemia|lactato|lactate|potasio|potassio|potassium|sodio|sodium|na|k|urea|ureia)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,4}[.,]\d{1,2})([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+)(?=\d\d)(?=\d{1,3}(?:\.\d+)?[ \t\r\n\f\v]*(?:kg(?![a-z0-9\/])|anos|years?|yrs?|meses|months?))`,
  String.raw`(?<![a-z0-9])((?:glucosa|glucose|glucemia|glicemia|lactato|lactate|potasio|potassio|potassium|sodio|sodium|na|k|urea|ureia)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,4}\.\d+)([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d{1,3}(?:\.\d+)?[ \t\r\n\f\v]*(?:kg(?![a-z0-9\/])|anos|years?|yrs?|meses|months?))`,
  String.raw`(?<![a-z0-9])((?:imc|bmi)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,2}(?:[.,]\d{1,2})?)([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d\d)(?=\d{1,3}(?:\.\d+)?[ \t\r\n\f\v]*(?:kg(?![a-z0-9\/])|anos|years?|yrs?|meses|months?))`,
  String.raw`(?<![a-z0-9])((?:talla|altura|estatura|height)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{2,3})([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d)`,
  String.raw`(?<![a-z0-9])((?:talla|altura|estatura|height)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d[.,]\d{1,2})([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+)(?=\d\d)`,
  String.raw`(?<![a-z0-9])((?:edad|idade|age)[ \t\r\n\f\v]*(?:[:=][ \t\r\n\f\v]*|(?:de|em|en|a|of|at)[ \t\r\n\f\v]+)?\d{1,3})([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d{1,3}(?:\.\d+)?[ \t\r\n\f\v]*kg(?![a-z0-9\/]))`,
  String.raw`(?<![a-z0-9])((?:(?:dm|diabetes(?: mellitus)?)[ \t\r\n\f\v]*(?:tipo|type)?[ \t\r\n\f\v]*[12]|covid[ \t\r\n\f\v]?-?[ \t\r\n\f\v]?19|h\d{1,2}n\d{1,2}|(?:tipo|type|grado|grau|grade|estadio|stage|clase|class)[ \t\r\n\f\v]\d|[clst]\d{1,2}|v[1-9]|vih[ \t\r\n\f\v]?[12]|hiv[ \t\r\n\f\v]?[12]|vh[bc][ \t\r\n\f\v]?\d|b12|c?o2|c?m[23]))([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d)`,
  String.raw`(?<![\d:])((?:[01]?\d|2[0-3]):[0-5]\d)([ \t\r\n\f\v]*[.,][ \t\r\n\f\v]+|[ \t\r\n\f\v]+[.,][ \t\r\n\f\v]*|[ \t\r\n\f\v]+[-\u2010-\u2015][ \t\r\n\f\v]+|[ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+|[ \t\r\n\f\v]+)(?=\d)`,
  String.raw`(?<![a-z0-9])(\d{1,3}(?:\.\d+)?[ \t\r\n\f\v]*(?:anos|years?|yrs?|meses|months?))([ \t\r\n\f\v]+(?:y|e|and)[ \t\r\n\f\v]+)(?=\d)`,
];
const COMPILED = CLOSED_MEASUREMENTS.map(source => new RegExp(source, 'gu'));
/** Remainder guard, mirrored character for character by the Python service. Applied after complete measurements close. */
export const DETACHED_REMAINDER = String.raw`(?:\d[\s.,:'\u2019\u2018\x60\u00b7\u066b\u066c/\u2010-\u2015\u2212\ufe63\u207b\uff0d+~\u223c\u301c-]*|[+\u2212\uff0b\uff0d\ufe63\u207b]\s*|\b(?:a|hasta|ate|to|y|e|and|entre|between)\s*)$`;
export const LIST_DASH_CONTEXT = String.raw`(?:;|\b(?:varon|hombre|mujer|homem|mulher|male|female|patient|paciente|doente)|\d\s*(?:kg|anos|years?|yrs?|meses|months?))\s*$`;
/** "72 o 80 kg", seen from the 80: the unit is written once for both, so the first figure is an alternative and never dropped. */
export const ALTERNATIVE_FIGURE = String.raw`(?<![a-z0-9.,\/])(\d{1,6}(?:[.,]\d{1,6})?)(?:\s{0,10},?\s{1,10}(?:o|u|ou|or|oder|vs\.?|versus)\s{1,10}(?:(?:quizas?|tal vez|talvez|acaso|incluso|maybe|perhaps|cerca de|about|unos|unas|uns|umas)\s{1,10})?|\s{0,10}\u6216\u8005?\s{0,10})$`;
/** "Peso 72,5 kg": right after the word for weight, a comma with one or two decimals and its unit has a single reading, so it is
 * offered like "72.5" (owner request 23/12/2026). "72,500", "FC 90,72 kg" and every other comma stay refused. */
export const DECIMAL_COMMA_WEIGHT = String.raw`(?<![a-z0-9])((?:peso|pesa|weight|weighs)[ \t\r\n\f\v]*(?:(?:corporal|actual|atual|real|current)[ \t\r\n\f\v]*)?(?:[:=][ \t\r\n\f\v]*|(?:de|es|e|is|of)[ \t\r\n\f\v]+)?\d{1,3}),(?=\d{1,2}[ \t\r\n\f\v]*(?:kgs?|kilos?|quilos?|kilogramos?|quilogramas?)(?![a-z0-9]))`;
const DECIMAL_COMMA = new RegExp(DECIMAL_COMMA_WEIGHT, 'gu');
/** "Talla y peso 170,72 kg" names two data and then writes two figures: that comma is a list, not a decimal. */
export const JOINED_LABEL_BEFORE = String.raw`(?<![a-z0-9])(?<!anos de )(?<!meses de )(?<!years of )(?<!months of )(?:talla|altura|estatura|height|edad(?: gestacional)?|idade(?: gestacional)?|age|t\.?a|p\.?a|b\.?p|t\.?a\.?s|t\.?a\.?d|p\.?a\.?s|p\.?a\.?d|p\.?a\.?m|f\.?c|f\.?r|h\.?r|r\.?r|(?:tension|presion|pressao)(?: arterial)?|blood pressure|(?:frecuencia|frequencia) (?:cardiaca|respiratoria)|(?:heart|respiratory) rate|pulso|pulse|s(?:p|a|at)?o2|sat|saturacion|saturacao|saturation|temp|temperatura|temperature|imc|bmi|glucemia|glicemia|glucosa|glucose|gcs|glasgow|eva|perimetro(?: cefalico| abdominal)?)(?![a-z0-9:])[ \t\r\n\f\v.,;&/+|\u2010-\u2015-]*(?:\([^()]{1,12}\)[ \t\r\n\f\v.,;&/+|\u2010-\u2015-]*)?(?:(?:y|e|and)[ \t\r\n\f\v]+)?$`;
const JOINED_LABEL = new RegExp(JOINED_LABEL_BEFORE, 'u');
/** "peso 90/72, 50 kg" is a pair of weights, not a blood pressure. */
const WEIGHT_PAIR_BEFORE = /(?:peso|pesa|weight|weighs)[^\d;]{0,40}$/u;

function isPressure(measurement: string, before: string): boolean {
  const pressure = /^(\d+)\/(\d+)$/.exec(measurement);
  return !(/^\d+(?:\/\d+|:\d+)$/.test(measurement) && WEIGHT_PAIR_BEFORE.test(before)) && (!pressure || Number(pressure[1]) - Number(pressure[2]) >= 10);
}

/** Same length as `text`: the separator after a complete measurement becomes ";" and the decimal comma of a weight becomes ".". */
export function separateMeasurements(text: string): string {
  text = text.replace(/[\u00a0\u202f]/g, ' ');
  return COMPILED.reduce((current, pattern) => current.replace(pattern, (whole: string, measurement: string, separator: string, offset: number) =>
    isPressure(measurement, current.slice(Math.max(0, offset - 60), offset)) ? measurement + ';'.padEnd(separator.length) : whole), text).replace(DECIMAL_COMMA, (whole: string, figure: string, offset: number, all: string) =>
    JOINED_LABEL.test(all.slice(Math.max(0, offset - 60), offset)) ? whole : figure + '.');
}

/** Line breaks are whitespace until a complete measurement closes them. */
export function endFiguresAtLineBreaks(text: string): string { return text; }

/** Both separations over text that must keep its offsets: folded to lower case without accents, one character for one. */
export function separateMeasurementsInPlace(text: string): string {
  return separateMeasurements(endFiguresAtLineBreaks(text).replace(/\p{L}/gu, letter => {
    const plain = letter.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    return plain.length === letter.length ? plain : letter;
  }));
}
