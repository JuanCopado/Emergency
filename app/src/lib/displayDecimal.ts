import { useSyncExternalStore } from 'react';
import { loadContext, referenceChanged } from '../context/reference-context';
import { formatCanonicalNumber, formatNumber } from './format';

function subscribe(notify: () => void) {
  window.addEventListener('storage', notify);
  window.addEventListener(referenceChanged, notify);
  return () => {
    window.removeEventListener('storage', notify);
    window.removeEventListener(referenceChanged, notify);
  };
}
const currentCountry = () => loadContext().value.countryCode;
export function useDisplayCountry() {
  return useSyncExternalStore(subscribe, currentCountry, () => null);
}

// CLDR 48, numbers.symbols-numberSystem-latn.decimal. Only unambiguous
// territories plus owner policy #209/7891883715 (continental Europe incl. CH, South America, Central America incl. CR).
const comma = new Set('AD AL AM AO AR AT AX AZ BA BE BG BL BN BO BQ BR BY CD CF CG CH CI CL CO CV CZ DE DK DZ EC EE ES FI FO FR GA GF GL GP GQ GR GY HR HT HU IS IT KG KZ LA LB LI LT LU LV LY MC MD ME MF MK MQ MZ NC NL NO PE PF PL PM PT PY RE RO RS RU SE SI SJ SK SM SR ST TJ TL TM TN UA UY VA VE WF YT'.split(' '));
const point = new Set('AG AI AS AU BB BD BH BM BS BT BW BZ CC CK CN CR CU CX DM DO EG EH ER ET FJ FK FM GB GD GG GI GS GT GU HK HN IE IL IM IN IO JE JM JO JP KE KH KI KN KP KR KW KY LC LK LS MH MM MN MP MS MT MV MW MX MY NF NI NP NR NU NZ PA PG PN PR PS PW QA SA SB SD SG SH SO SS SV TC TH TK TO TT TV TW TZ UG UM US VC VG VI WS YE ZM ZW'.split(' '));
const commaLanguages = new Set('es pt fr de it ru tr id'.split(' '));

export function displaySeparator(locale: string, country: string | null): '.' | ',' {
  if (country === null) return commaLanguages.has(locale.toLowerCase().split(/[-_]/)[0] ?? '') ? ',' : '.';
  if (comma.has(country)) return ',';
  if (point.has(country)) return '.';
  return '.'; // Owner-approved provisional point for the other 51 territories.
}

// Only call on the output of a numeric formatter. Never on user input,
// quotations, identifiers, machine payloads or precomposed clinical text.
export function displayDigits(digits: string, locale: string, country = loadContext().value.countryCode): string {
  return displaySeparator(locale, country) === ',' ? digits.replace('.', ',') : digits;
}

export function displayValue(value: number, locale: string): string {
  return displayDigits(formatCanonicalNumber(value, locale), locale);
}

export function displayNumber(value: number, locale: string, precision: number): string {
  const formatted = formatNumber(value, locale, precision);
  return value > 0 && formatted === '0' ? displayValue(computedMagnitude(value), locale) : displayDigits(formatted,locale);
}

export function documentDisplay(locale: string, format: string) {
  if (format === 'json') return {};
  const separator = displaySeparator(locale, loadContext().value.countryCode);
  return separator === ',' ? { display_decimal: separator } : {};
}

// Only shorten a computed magnitude when the short decimal is within one
// relative machine epsilon. Never round a clinical operand or reuse this output.
export function computedMagnitude(value: number): number {
  if (value >= 1e-6 && value < 1e9 && String(value).length >= 16) {
    const candidate = Number(value.toPrecision(12));
    if (Math.abs(candidate - value) <= Number.EPSILON * value) return candidate;
  }
  return value;
}
