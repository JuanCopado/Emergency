import { describe, expect, it, vi } from 'vitest';
import { contextSchema, defaultContext } from './reference-context';
import { countryOptions, hasNationalDirectoryEntry, isWorldCountry, suggestCountryFromTimeZone, WORLD_COUNTRY_CODES } from './world-countries';

describe('world countries as a declared context', () => {
  it('lists the 249 ISO 3166-1 codes once each and rejects anything else', () => {
    expect(WORLD_COUNTRY_CODES).toHaveLength(249);
    expect(new Set(WORLD_COUNTRY_CODES).size).toBe(249);
    for (const code of ['PT', 'JP', 'NZ', 'KE', 'AR']) expect(isWorldCountry(code)).toBe(true);
    for (const code of ['XX', 'UK', 'pt', '', 'PRT']) expect(isWorldCountry(code)).toBe(false);
  });
  it('accepts a country outside the reviewed directory as context and never as a protocol', () => {
    const parsed = contextSchema.parse({ ...defaultContext, mode: 'declared', countryCode: 'JP' });
    expect(parsed.countryCode).toBe('JP');
    expect(hasNationalDirectoryEntry('JP')).toBe(false);
    expect(hasNationalDirectoryEntry('PT')).toBe(true);
    expect(parsed).not.toHaveProperty('regimen');
    expect(contextSchema.safeParse({ ...defaultContext, mode: 'declared', countryCode: 'XX' }).success).toBe(false);
  });
  it('names the options in the interface language without giving any country priority', () => {
    const es = countryOptions('es');
    expect(es).toHaveLength(249);
    expect(es.map(option => option.name)).toEqual([...es.map(option => option.name)].sort((a, b) => a.localeCompare(b, 'es')));
    expect(es.find(option => option.code === 'PT')?.hasNationalDirectoryEntry).toBe(true);
    expect(es.find(option => option.code === 'JP')?.hasNationalDirectoryEntry).toBe(false);
    expect(countryOptions('zh').find(option => option.code === 'JP')?.name).toBe('日本');
  });
});

describe('country suggestion from the time zone', () => {
  const regions: Record<string, string[]> = { PT: ['Europe/Lisbon', 'Atlantic/Azores'], ES: ['Europe/Madrid', 'Atlantic/Canary'], JP: ['Asia/Tokyo'] };
  const regionsOf = (code: string) => regions[code] ?? [];
  const withDeviceZone = (timeZone: string, check: () => void) => {
    const options = Intl.DateTimeFormat().resolvedOptions();
    const resolved = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ ...options, timeZone });
    try { check(); } finally { resolved.mockRestore(); }
  };
  it('suggests the single country that owns the zone', () => {
    expect(suggestCountryFromTimeZone('Europe/Lisbon', regionsOf)).toBe('PT');
    expect(suggestCountryFromTimeZone('Atlantic/Canary', regionsOf)).toBe('ES');
    expect(suggestCountryFromTimeZone('Asia/Tokyo', regionsOf)).toBe('JP');
  });
  it('suggests nothing when the zone is missing, unknown or shared by several countries', () => {
    // undefined uses the device default; UTC has no match in this fixture.
    withDeviceZone('UTC', () => expect(suggestCountryFromTimeZone(undefined, regionsOf)).toBeNull());
    expect(suggestCountryFromTimeZone('', regionsOf)).toBeNull();
    expect(suggestCountryFromTimeZone('Mars/Olympus', regionsOf)).toBeNull();
    const shared: Record<string, string[]> = { PT: ['Europe/Shared'], ES: ['Europe/Shared'] };
    expect(suggestCountryFromTimeZone('Europe/Shared', code => shared[code] ?? [])).toBeNull();
  });
  it('uses the device zone default without overriding an explicit zone', () => {
    withDeviceZone('Atlantic/Azores', () => {
      expect(suggestCountryFromTimeZone(undefined, regionsOf)).toBe('PT');
      expect(suggestCountryFromTimeZone('Asia/Tokyo', regionsOf)).toBe('JP');
    });
  });
  it('does not depend on the language of the interface or of the browser', () => {
    const before = suggestCountryFromTimeZone('Europe/Lisbon', regionsOf);
    Object.defineProperty(navigator, 'language', { value: 'zh-CN', configurable: true });
    expect(suggestCountryFromTimeZone('Europe/Lisbon', regionsOf)).toBe(before);
  });
  it('works with the real runtime data and returns a code of the list or null', () => {
    const result = suggestCountryFromTimeZone('Europe/Lisbon');
    expect(result === null || isWorldCountry(result)).toBe(true);
  });
});

describe('reusable adapter tiers', () => {
  it('national directory countries keep their tier; other EU/EEA members get central authorisation only; the rest none', async () => {
    const { adapterTier } = await import('./world-countries');
    expect(adapterTier('PT')).toBe('national_product_sources');
    expect(adapterTier('ES')).toBe('national_product_sources');
    expect(adapterTier('DE')).toBe('national_directory');
    expect(adapterTier('US')).toBe('national_directory');
    expect(adapterTier('NL')).toBe('eea_central_authorisation');
    expect(adapterTier('NO')).toBe('eea_central_authorisation');
    expect(adapterTier('JP')).toBe('none');
    expect(adapterTier('IN')).toBe('none');
  });
  it('the tier never changes with the interface language', async () => {
    const { countryOptions } = await import('./world-countries');
    const byCode = (language: string) => countryOptions(language).map(c => [c.code, c.tier]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
    const es = byCode('es');
    const ja = byCode('ja');
    expect(ja).toEqual(es);
  });
});
