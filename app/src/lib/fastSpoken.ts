/**
 * Dictation often returns units spelled out ("70 quilos", "microgramas por quilo por minuto"). This maps only exact
 * spelled-out equivalents of units the resolver already understands onto their symbols, in ES/PT/EN/ZH. It never
 * infers a value, converts between units or guesses a unit that was not spoken; anything else is left untouched.
 * The input is the text already lower-cased without accents.
 */
const PER = String.raw`\s{1,3}(?:por|per)\s{1,3}`;
const KILO = String.raw`(?:kilo|quilo|kilogram|quilogram)\p{L}{0,5}`;
const RULES: [RegExp, string][] = [
  [new RegExp(String.raw`microgram\p{L}{0,4}${PER}${KILO}${PER}min\p{L}{0,5}`, 'gu'), 'mcg/kg/min'],
  [new RegExp(String.raw`microgram\p{L}{0,4}${PER}min\p{L}{0,5}`, 'gu'), 'mcg/min'],
  [new RegExp(String.raw`(?:mili|milli)gram\p{L}{0,4}${PER}${KILO}${PER}(?:hora|hour)\p{L}{0,2}`, 'gu'), 'mg/kg/h'],
  [new RegExp(String.raw`(?:mili|milli)gram\p{L}{0,4}${PER}(?:hora|hour)\p{L}{0,2}`, 'gu'), 'mg/h'],
  [/微克\s{0,2}\/?\s{0,2}公斤\s{0,2}\/?\s{0,2}(?:分钟|分)/gu, 'mcg/kg/min'],
  [/微克\s{0,2}\/\s{0,2}(?:分钟|分)/gu, 'mcg/min'],
  [/毫克\s{0,2}\/\s{0,2}公斤\s{0,2}\/\s{0,2}(?:小时|时)/gu, 'mg/kg/h'],
  [/毫克\s{0,2}\/\s{0,2}(?:小时|时)/gu, 'mg/h'],
  [new RegExp(String.raw`(?<![\p{L}\p{N}.,])(\d{1,3}(?:[.,]\d+)?)\s{0,3}(?:kilo|quilo|kilogram|quilogram)\p{L}{0,5}(?![\p{L}\p{N}])`, 'gu'), '$1 kg'],
];

export function spokenUnits(text: string): string {
  return RULES.reduce((current, [pattern, replacement]) => current.replace(pattern, replacement), text);
}
