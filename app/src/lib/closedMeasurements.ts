// A measurement that is already complete ("TA 120/80", "FC 90", "DM2") cannot be the start of the weight, age or
// dose written after it, so the comma, dash or space between them only separates two entries. Expects normalised
// text (normalizeFast). Mirror of _CLOSED_MEASUREMENTS in clinical/scripts/therapeutic_flow.py; both are held to
// clinical/tests/fixtures/narrative-measurement-cases.json.
export const CLOSED_MEASUREMENTS = [
  // labelled pressure or scale
  String.raw`(?<![a-z0-9])((?:t\.?a\.?|p\.?a\.?|b\.?p\.?|rr|nibp|tension(?: arterial| arterielle)?|pressao(?: arterial)?|presion(?: arterial)?|pressione(?: arteriosa)?|blutdruck|blood pressure|血压|glasgow|gcs|ecg|eva|evn|nrs|vas|dolor|dor|pain)\s*(?:[:=]\s*|(?:de|em|en|a|of|at)\s+)?\d{1,3}\/\d{1,3})(?![\d\/])(\s*[.,]\s*|\s+[-\u2010-\u2015]\s+|\s+)(?=\d)`,
  // pressure without a label; see the pressure check below
  String.raw`(?<![a-z0-9.,\/])((?:[4-9]\d|[12]\d\d)\/(?:[2-9]\d|1\d\d))(?![\d\/])(\s*[.,]\s+|\s+[.,]\s*|\s+[-\u2010-\u2015]\s+|\s+)(?=\d\d)`,
  // whole labelled value
  String.raw`(?<![a-z0-9])((?:f\.?c\.?|f\.?r\.?|hr|rr|frecuencia (?:cardiaca|respiratoria)|frequencia (?:cardiaca|respiratoria)|heart rate|respiratory rate|sp?o2|sato2|sat|saturacion|saturacao|saturation|pam|map|tas|tad|sbp|dbp|glasgow|gcs|nyha|killip|news2?|qsofa|sofa|nihss|temp|t\u00aa|temperatura|temperature|fio2|glucemia|glicemia|creatinina|creatinine|hemoglobina|hemoglobin|hb|inr)\s*(?:[:=]\s*|(?:de|em|en|a|of|at)\s+)?\d{1,4})(\s*[.,]\s+|\s+[.,]\s*|\s+[-\u2010-\u2015]\s+|\s+)(?=\d)`,
  // range or decimal value: "Hb 12,72, 5 kg" stays unread, so two digits must follow
  String.raw`(?<![a-z0-9])((?:(?:f\.?c\.?|f\.?r\.?|hr|rr|frecuencia (?:cardiaca|respiratoria)|frequencia (?:cardiaca|respiratoria)|heart rate|respiratory rate|sp?o2|sato2|sat|saturacion|saturacao|saturation|pam|map|tas|tad|sbp|dbp|glasgow|gcs|nyha|killip|news2?|qsofa|sofa|nihss|temp|t\u00aa|temperatura|temperature|fio2|glucemia|glicemia|creatinina|creatinine|hemoglobina|hemoglobin|hb|inr)\s*(?:[:=]\s*|(?:de|em|en|a|of|at)\s+)?\d{1,4}[-\u2010-\u2015]\d{1,3}|(?:temp|t\u00aa|temperatura|temperature|fio2|glucemia|glicemia|creatinina|creatinine|hemoglobina|hemoglobin|hb|inr)\s*(?:[:=]\s*|(?:de|em|en|a|of|at)\s+)?\d{1,4}[.,]\d{1,2}))(\s*[.,]\s+|\s+[.,]\s*|\s+[-\u2010-\u2015]\s+|\s+)(?=\d\d)`,
  // analytes that are also infused: "glucosa 2, 5 mg/kg/min" may be 2.5
  String.raw`(?<![a-z0-9])((?:glucosa|glucose|lactato|lactate|potasio|potassio|potassium|sodio|sodium)\s*(?:[:=]\s*|(?:de|em|en|a|of|at)\s+)?\d{1,4})(\s*[.,]\s+|\s+[.,]\s*|\s+[-\u2010-\u2015]\s+|\s+)(?=\d{1,3}(?:\.\d+)?\s*(?:kg(?![a-z0-9\/])|anos|years?|yrs?|meses|months?))`,
  // the same with decimals
  String.raw`(?<![a-z0-9])((?:glucosa|glucose|lactato|lactate|potasio|potassio|potassium|sodio|sodium)\s*(?:[:=]\s*|(?:de|em|en|a|of|at)\s+)?\d{1,4}[.,]\d{1,2})(\s*[.,]\s+|\s+[.,]\s*|\s+[-\u2010-\u2015]\s+|\s+)(?=\d\d)(?=\d{1,3}(?:\.\d+)?\s*(?:kg(?![a-z0-9\/])|anos|years?|yrs?|meses|months?))`,
  // body-mass index shares kg: "IMC 28, 5 kg m2" is 28.5
  String.raw`(?<![a-z0-9])((?:imc|bmi)\s*(?:[:=]\s*|(?:de|em|en|a|of|at)\s+)?\d{1,2}(?:[.,]\d{1,2})?)(\s*[.,]\s+|\s+[.,]\s*|\s+[-\u2010-\u2015]\s+|\s+)(?=\d\d)(?=\d{1,3}(?:\.\d+)?\s*(?:kg(?![a-z0-9\/])|anos|years?|yrs?|meses|months?))`,
  // height
  String.raw`(?<![a-z0-9])((?:talla|altura|estatura|height)\s*(?:[:=]\s*|(?:de|em|en|a|of|at)\s+)?\d{2,3})(\s*[.,]\s+|\s+[.,]\s*|\s+[-\u2010-\u2015]\s+|\s+)(?=\d)`,
  // height in metres
  String.raw`(?<![a-z0-9])((?:talla|altura|estatura|height)\s*(?:[:=]\s*|(?:de|em|en|a|of|at)\s+)?\d[.,]\d{1,2})(\s*[.,]\s+|\s+[.,]\s*|\s+[-\u2010-\u2015]\s+|\s+)(?=\d\d)`,
  // age, only before kg
  String.raw`(?<![a-z0-9])((?:edad|idade|age)\s*(?:[:=]\s*|(?:de|em|en|a|of|at)\s+)?\d{1,3})(\s*[.,]\s+|\s+[.,]\s*|\s+[-\u2010-\u2015]\s+|\s+)(?=\d{1,3}(?:\.\d+)?\s*kg(?![a-z0-9\/]))`,
  // names that end in a figure
  String.raw`(?<![a-z0-9])((?:(?:dm|diabetes(?: mellitus)?)\s*(?:tipo|type)?\s*[12]|covid\s?-?\s?19|h\d{1,2}n\d{1,2}|(?:tipo|type|grado|grau|grade|estadio|stage|clase|class)\s\d|[clst]\d{1,2}|v[1-9]|vih\s?[12]|hiv\s?[12]|vh[bc]\s?\d|b12|c?o2|c?m[23]))(\s*[.,]\s+|\s+[.,]\s*|\s+[-\u2010-\u2015]\s+|\s+)(?=\d)`,
  // clock time
  String.raw`(?<![\d:])((?:[01]?\d|2[0-3]):[0-5]\d)(\s*[.,]\s+|\s+[.,]\s*|\s+[-\u2010-\u2015]\s+|\s+)(?=\d)`,
];
const COMPILED = CLOSED_MEASUREMENTS.map(source => new RegExp(source, 'gu'));
/** "peso 90/72, 50 kg" is a pair of weights, not a blood pressure. */
const WEIGHT_PAIR_BEFORE = /(?:peso|pesa|weight|weighs)[^\d;]{0,40}$/u;

function isPressure(measurement: string, before: string): boolean {
  const pressure = /^(\d+)\/(\d+)$/.exec(measurement);
  return !pressure || (Number(pressure[1]) - Number(pressure[2]) >= 10 && !WEIGHT_PAIR_BEFORE.test(before));
}

/** Same length as `text`: only the separator after a complete measurement becomes ";". */
export function separateMeasurements(text: string): string {
  return COMPILED.reduce((current, pattern) => current.replace(pattern, (whole: string, measurement: string, separator: string, offset: number) =>
    isPressure(measurement, current.slice(Math.max(0, offset - 60), offset)) ? measurement + ';'.padEnd(separator.length) : whole), text);
}

/** A line break after a figure ends it: "TA 120/80\n72 kg" are two entries. Same length as `text`. */
export function endFiguresAtLineBreaks(text: string): string {
  return text.replace(/(\d)([ \t]*[\r\n]+)(?=\s*[-+\u2212\u2010-\u2015.,'\u2019\u2018`\u00b7\u066b\u066c/]?\s*\d)/g,
    (_whole, digit: string, gap: string) => digit + ';'.padEnd(gap.length));
}

/** Both separations over text that must keep its offsets: folded to lower case without accents, one character for one. */
export function separateMeasurementsInPlace(text: string): string {
  return separateMeasurements(endFiguresAtLineBreaks(text).replace(/\p{L}/gu, letter => {
    const plain = letter.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    return plain.length === letter.length ? plain : letter;
  }));
}
