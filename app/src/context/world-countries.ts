// ISO 3166-1 alpha-2 codes. A country is a declared context, never a protocol: the list carries no clinical content and gives no country priority.
// Only the countries of the territorial matrix have a reviewed national directory entry; every other code is valid and reads as "no verified national adapter".
import directory from '../../../clinical/references/international-country-topic-matrix.json';

export const WORLD_COUNTRY_CODES: readonly string[] = [
  'AD', 'AE', 'AF', 'AG', 'AI', 'AL', 'AM', 'AO', 'AQ', 'AR', 'AS', 'AT',
  'AU', 'AW', 'AX', 'AZ', 'BA', 'BB', 'BD', 'BE', 'BF', 'BG', 'BH', 'BI',
  'BJ', 'BL', 'BM', 'BN', 'BO', 'BQ', 'BR', 'BS', 'BT', 'BV', 'BW', 'BY',
  'BZ', 'CA', 'CC', 'CD', 'CF', 'CG', 'CH', 'CI', 'CK', 'CL', 'CM', 'CN',
  'CO', 'CR', 'CU', 'CV', 'CW', 'CX', 'CY', 'CZ', 'DE', 'DJ', 'DK', 'DM',
  'DO', 'DZ', 'EC', 'EE', 'EG', 'EH', 'ER', 'ES', 'ET', 'FI', 'FJ', 'FK',
  'FM', 'FO', 'FR', 'GA', 'GB', 'GD', 'GE', 'GF', 'GG', 'GH', 'GI', 'GL',
  'GM', 'GN', 'GP', 'GQ', 'GR', 'GS', 'GT', 'GU', 'GW', 'GY', 'HK', 'HM',
  'HN', 'HR', 'HT', 'HU', 'ID', 'IE', 'IL', 'IM', 'IN', 'IO', 'IQ', 'IR',
  'IS', 'IT', 'JE', 'JM', 'JO', 'JP', 'KE', 'KG', 'KH', 'KI', 'KM', 'KN',
  'KP', 'KR', 'KW', 'KY', 'KZ', 'LA', 'LB', 'LC', 'LI', 'LK', 'LR', 'LS',
  'LT', 'LU', 'LV', 'LY', 'MA', 'MC', 'MD', 'ME', 'MF', 'MG', 'MH', 'MK',
  'ML', 'MM', 'MN', 'MO', 'MP', 'MQ', 'MR', 'MS', 'MT', 'MU', 'MV', 'MW',
  'MX', 'MY', 'MZ', 'NA', 'NC', 'NE', 'NF', 'NG', 'NI', 'NL', 'NO', 'NP',
  'NR', 'NU', 'NZ', 'OM', 'PA', 'PE', 'PF', 'PG', 'PH', 'PK', 'PL', 'PM',
  'PN', 'PR', 'PS', 'PT', 'PW', 'PY', 'QA', 'RE', 'RO', 'RS', 'RU', 'RW',
  'SA', 'SB', 'SC', 'SD', 'SE', 'SG', 'SH', 'SI', 'SJ', 'SK', 'SL', 'SM',
  'SN', 'SO', 'SR', 'SS', 'ST', 'SV', 'SX', 'SY', 'SZ', 'TC', 'TD', 'TF',
  'TG', 'TH', 'TJ', 'TK', 'TL', 'TM', 'TN', 'TO', 'TR', 'TT', 'TV', 'TW',
  'TZ', 'UA', 'UG', 'UM', 'US', 'UY', 'UZ', 'VA', 'VC', 'VE', 'VG', 'VI',
  'VN', 'VU', 'WF', 'WS', 'YE', 'YT', 'ZA', 'ZM', 'ZW',
];
const WORLD = new Set(WORLD_COUNTRY_CODES);
const MATRIX = new Set(directory.countries.map(country => country.code));

export const isWorldCountry = (code: string): boolean => WORLD.has(code);
export const hasNationalDirectoryEntry = (code: string): boolean => MATRIX.has(code);

// Tiers come from the adapter contracts in clinical/references/national-adapters (one file per country or union): adding a contract
// file there changes the tier with no code change here. Product information is never borrowed from another country (INTL-06).
const contracts = Object.values(import.meta.glob<{ country: string; status: string; sources?: string[]; members?: string[] }>('../../../clinical/references/national-adapters/*.json', { eager: true, import: 'default' }));
const PRODUCT_COUNTRIES = new Set(contracts.filter(c => c.status === 'verified_national_sources_listed' && (c.sources?.length ?? 0) > 0).map(c => c.country));
const CENTRAL = new Set(contracts.filter(c => c.status === 'eea_central_authorisation').flatMap(c => c.members ?? []));
export type AdapterTier = 'national_product_sources' | 'national_directory' | 'eea_central_authorisation' | 'none';
export const adapterTier = (code: string): AdapterTier =>
  PRODUCT_COUNTRIES.has(code) ? 'national_product_sources' : MATRIX.has(code) ? 'national_directory' : CENTRAL.has(code) ? 'eea_central_authorisation' : 'none';

export function countryOptions(language: string): { code: string; name: string; hasNationalDirectoryEntry: boolean; tier: AdapterTier }[] {
  const names = new Intl.DisplayNames([language], { type: 'region' });
  return WORLD_COUNTRY_CODES.map(code => ({ code, name: names.of(code) ?? code, hasNationalDirectoryEntry: MATRIX.has(code), tier: adapterTier(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, language));
}

/**
 * Country suggested by the device time zone, to be confirmed by the physician; null when the signal is missing or ambiguous.
 * The interface language and the browser locale are never used: they say nothing about where the physician practises.
 */
export function suggestCountryFromTimeZone(timeZone: string | undefined = Intl.DateTimeFormat().resolvedOptions().timeZone,
  regionsOf: (code: string) => string[] = zonesOf): string | null {
  if (!timeZone) return null;
  const matches = WORLD_COUNTRY_CODES.filter(code => regionsOf(code).includes(timeZone));
  return matches.length === 1 ? (matches[0] ?? null) : null;
}

function zonesOf(code: string): string[] {
  try {
    const locale = new Intl.Locale('und', { region: code }) as Intl.Locale & { getTimeZones?: () => string[]; timeZones?: string[] };
    return locale.getTimeZones?.() ?? locale.timeZones ?? [];
  } catch { return []; }
}
