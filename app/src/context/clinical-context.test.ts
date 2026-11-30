import { describe, expect, it } from 'vitest';
import { defaultContext, type ReferenceContext } from './reference-context';
import { describeContext, provenanceFromResult } from './clinical-context';

const declared = (countryCode: string): ReferenceContext => ({ ...defaultContext, mode: 'declared', countryCode });

describe('clinical context: language, country and provenance are independent', () => {
  it('never derives a country from the language', () => {
    for (const language of ['es', 'pt', 'en', 'zh']) {
      const view = describeContext(language, defaultContext);
      expect(view.country).toEqual({ code: null, declared: false });
      expect(view.language).toBe(language);
    }
  });
  it('keeps a declared country when the language changes, and the language when the country changes', () => {
    const pt = describeContext('pt', declared('BR'));
    const zh = describeContext('zh', declared('BR'));
    expect(pt.country.code).toBe('BR');
    expect(zh.country.code).toBe('BR');
    expect(describeContext('pt', declared('PT')).language).toBe('pt');
    expect(describeContext('pt', declared('BR')).language).toBe('pt');
  });
  it('treats international mode as no declared country even if a code is stored', () => {
    expect(describeContext('en', { ...defaultContext, countryCode: 'US' }).country).toEqual({ code: null, declared: false });
  });
  it('reads provenance only from the result and never invents it', () => {
    expect(provenanceFromResult({ source: { authority: 'Lim et al. Thorax 2003', url: 'https://thorax.bmj.com/content/58/5/377', version: 'CURB-65' } }))
      .toEqual({ origin: 'international-core', authority: 'Lim et al. Thorax 2003', version: 'CURB-65', url: 'https://thorax.bmj.com/content/58/5/377' });
    expect(provenanceFromResult({ source: { version: 'v' } })).toMatchObject({ authority: null, version: 'v', url: null });
    expect(provenanceFromResult({ source: { url: 'javascript:alert(1)' } })?.url).toBeNull();
    expect(provenanceFromResult({})).toEqual({ origin: 'unstated', authority: null, version: null, url: null });
    expect(provenanceFromResult(null)).toBeNull();
  });
});
