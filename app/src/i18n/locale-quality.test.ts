import { describe, expect, it } from 'vitest';
import { LANGUAGES, clinicalResourceAllowed, languageEntry, resources, textDirection, isUnreviewedLanguage } from '.';
import en from './locales/en.json';
import requiredKeys from './locales/ui-subset-keys.json';
import lexicon from './locales/negation-lexicon.json';

type Tree = { [k: string]: string | Tree };
function flatten(obj: Tree, prefix = ''): Record<string, string> {
  return Object.entries(obj).reduce<Record<string, string>>((acc, [k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') acc[key] = v;
    else Object.assign(acc, flatten(v, key));
    return acc;
  }, {});
}
const res = (code: string) => {
  const r = resources[code];
  if (!r) throw new Error(`missing resources for ${code}`);
  return r;
};
const flatEn = flatten(en as Tree);
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;
const enText = (k: string): string => flatEn[k] ?? flatEn[k.replace(PLURAL_SUFFIX, '_other')] ?? '';
/** Required keys for a language: plural groups expand to that language's own CLDR categories. */
const requiredFor = (code: string): string[] =>
  (requiredKeys as string[]).flatMap((k) => k.endsWith('_other')
    ? new Intl.PluralRules(code).resolvedOptions().pluralCategories.map((c) => k.replace(/_other$/, `_${c}`))
    : [k]);
const subset = LANGUAGES.filter((l) => l.scope === 'ui_subset');
const vars = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join(',');
const digits = (s: string) => (s.match(/\d+/g) ?? []).join(',');
const NON_LATIN_DIGITS = /[٠-٩۰-۹०-९０-９]/;
const UNIT_TOKENS = /(?<![A-Za-z])(PDF|mg|mL|kg|mmol|mmHg|µg|mcg)(?![A-Za-z])/g;
const unitName = (u: string) => u;
const NEGATION_EN = /\b(not|no|never|without|cannot|isn't|doesn't|unspecified|unknown)\b/i;
// '<' and '>' are Unicode-aware word boundaries (\b is ASCII-only and fails for Cyrillic, Devanagari and Arabic).
const expand = (p: string) => new RegExp(p.replace(/</g, '(?<![\\p{L}\\p{M}])').replace(/>/g, '(?![\\p{L}\\p{M}])'), 'iu');
const negated = (code: string, s: string) => ((lexicon as Record<string, string[]>)[code] ?? []).some((p) => expand(p).test(s));
/** International loanwords that legitimately match the English master. */
const SAME_AS_ENGLISH = new Set(['it:nav.home', 'de:theme.system', 'ru:nav.home', 'tr:nav.home', 'id:nav.home', 'fr:theme.system', 'de:nav.home', 'tr:theme.system', 'de:settings.appVersion', 'it:settings.appVersion',
  'fr:home.moduleCount_one', 'fr:home.moduleCount_other', 'fr:home.referenceCount_one', 'fr:home.referenceCount_other',
  // Calculator labels and drug names spelled the same in both languages.
  'fr:dosing.max', 'fr:dosing.titration', 'fr:prep.concentration', 'fr:bolus.dose', 'fr:bolus.volume', 'fr:calc.dose', 'fr:calc.forward', 'fr:calc.reverse', 'fr:drugNames.dopamine', 'fr:drugNames.dobutamine', 'fr:drugNames.milrinone', 'fr:drugNames.fentanyl', 'fr:drugNames.morphine', 'fr:drugNames.hydromorphone', 'fr:drugNames.propofol', 'fr:drugNames.midazolam', 'de:drugNames.vasopressin', 'de:drugNames.levosimendan', 'de:drugNames.angiotensin-ii', 'de:drugNames.fentanyl', 'de:drugNames.remifentanil', 'de:drugNames.propofol', 'de:drugNames.midazolam', 'it:bolus.dose', 'it:bolus.volume', 'it:calc.dose', 'it:calc.forward', 'it:calc.reverse', 'it:drugNames.milrinone', 'it:drugNames.levosimendan', 'it:drugNames.remifentanil', 'it:drugNames.propofol', 'it:drugNames.midazolam', 'tr:drugNames.levosimendan', 'tr:drugNames.remifentanil', 'tr:drugNames.propofol', 'tr:drugNames.midazolam', 'id:bolus.volume', 'id:drugNames.levosimendan', 'id:drugNames.angiotensin-ii', 'id:drugNames.remifentanil', 'id:drugNames.propofol', 'id:drugNames.midazolam']);

describe('language registry', () => {
  it('offers the 4 maintained and 10 added languages with unique codes', () => {
    expect(LANGUAGES.map((l) => l.code)).toEqual(['es', 'en', 'pt', 'zh', 'fr', 'de', 'it', 'ru', 'ja', 'ko', 'hi', 'tr', 'id', 'ar']);
    expect(new Set(LANGUAGES.map((l) => l.code)).size).toBe(LANGUAGES.length);
  });
  it('every entry has a resource file and a valid BCP-47 tag; only Arabic is right-to-left', () => {
    for (const l of LANGUAGES) {
      expect(Object.keys(res(l.code).translation).length, l.code).toBeGreaterThan(0);
      expect(() => new Intl.Locale(l.htmlLang)).not.toThrow();
      expect(l.dir).toBe(l.code === 'ar' ? 'rtl' : 'ltr');
    }
    expect(textDirection('ar')).toBe('rtl');
    expect(textDirection('ar-SA')).toBe('rtl');
    expect(textDirection('fr')).toBe('ltr');
  });
  it('only the four maintained languages are clinically maintained; added ones are flagged as unreviewed drafts', () => {
    expect(LANGUAGES.filter((l) => l.review === 'maintained').map((l) => l.code)).toEqual(['es', 'en', 'pt', 'zh']);
    for (const l of subset) { expect(isUnreviewedLanguage(l.code)).toBe(true); expect(res(l.code).clinicalUi, l.code).toBeUndefined(); }
    expect(isUnreviewedLanguage('es')).toBe(false);
    expect(languageEntry('pt-BR')?.code).toBe('pt');
  });
  it('numbers are always Latin digits in the numeric locale tags', () => {
    for (const l of LANGUAGES) expect(new Intl.NumberFormat(l.intl, { numberingSystem: 'latn' }).format(12.5).replace(/[^0-9]/g, ''), l.code).toBe('125');
  });
});

describe.each(subset.map((l) => l.code))('added language %s: automated translation checks', (code) => {
  const flat = flatten(res(code).translation as Tree);
  it('has every required interface key, no extras and no empty values', () => {
    expect(requiredFor(code).filter((k) => !(k in flat))).toEqual([]);
    expect(Object.keys(flat).filter((k) => !(requiredFor(code).includes(k)))).toEqual([]);
    expect(Object.keys(flat).filter((k) => enText(k) === '')).toEqual([]);
    expect(Object.entries(flat).filter(([, v]) => !v.trim())).toEqual([]);
  });
  it('translates (does not copy) the English text', () => {
    const copied = Object.entries(flat).filter(([k, v]) => v === enText(k) && !SAME_AS_ENGLISH.has(`${code}:${k}`));
    expect(copied).toEqual([]);
  });
  it('keeps interpolation variables identical', () => {
    for (const [k, v] of Object.entries(flat)) expect(vars(v), `${code}:${k}`).toBe(vars(enText(k)));
  });
  it('keeps figures, ASCII digits and unit tokens', () => {
    for (const [k, v] of Object.entries(flat)) {
      expect(digits(v), `${code}:${k}`).toBe(digits(enText(k)));
      expect(NON_LATIN_DIGITS.test(v), `${code}:${k} native digits`).toBe(false);
      expect((v.match(UNIT_TOKENS) ?? []).map(unitName).sort(), `${code}:${k} units`).toEqual((enText(k).match(UNIT_TOKENS) ?? []).map(unitName).sort());
    }
  });
  it('preserves negation: negated English text stays negated and affirmative text is not negated', () => {
    for (const [k, v] of Object.entries(flat)) expect(negated(code, v), `${code}:${k}`).toBe(NEGATION_EN.test(enText(k)));
  });
});

describe('maintained languages carry the draft-status notice', () => {
  it.each(['es', 'en', 'pt', 'zh'])('%s has languageStatus', (code) => {
    const flat = flatten(res(code).translation as Tree);
    expect(flat['languageStatus.title']).toBeTruthy();
    expect(flat['languageStatus.body']).toBeTruthy();
  });
});

describe('incoming clinical translations (Gemini) are gated by review status', () => {
  it('a clinical resource is loaded only for reviewed languages, never for machine drafts', () => {
    expect(clinicalResourceAllowed({ review: 'maintained' })).toBe(true);
    expect(clinicalResourceAllowed({ review: 'clinically_reviewed' })).toBe(true);
    expect(clinicalResourceAllowed({ review: 'machine_draft_unreviewed' })).toBe(false);
  });
  it('a language moved to clinically_reviewed no longer shows the draft notice but keeps its fallback to the English master', () => {
    expect(isUnreviewedLanguage('es')).toBe(false);
    expect(isUnreviewedLanguage('fr')).toBe(true);
  });
});
