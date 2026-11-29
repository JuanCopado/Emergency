import { describe, expect, it } from 'vitest';
import { matchFastFamilies, FAST_FAMILIES } from './fastFamilies';

const ids = (q: string) => matchFastFamilies(q).map(f => f.id);

describe('FAST families', () => {
  it('recognises reference-only families by clinical term, with accents and plurals of the whole word only', () => {
    expect(ids('hiperpotasemia grave')).toEqual(['FAM-03-ELECTROLYTES']);
    expect(ids('Tétanos en herida sucia')).toEqual(['FAM-06-SEPSIS-SSTI-TETANUS']);
    expect(ids('crisis hipertensiva con labetalol')).toEqual(['FAM-05-HYPERTENSIVE-IV']);
    expect(ids('hipertensivax')).toEqual([]);
  });
  it('recognises the draft families only to block them', () => {
    expect(matchFastFamilies('EAP con disnea').map(f => f.status)).toEqual(['blocked_draft']);
    expect(matchFastFamilies('IAMCEST anterior').map(f => f.status)).toEqual(['blocked_draft']);
  });
  it('never matches a negated term', () => {
    expect(ids('sin sepsis')).toEqual([]);
    expect(ids('no intoxicación')).toEqual([]);
  });
  it('keeps both drafts out of any contract status', () => {
    expect(FAST_FAMILIES.filter(f => f.status === 'contract')).toEqual([]);
    expect(FAST_FAMILIES.filter(f => f.id.startsWith('FAM-09') || f.id.startsWith('FAM-10')).every(f => f.status === 'blocked_draft')).toBe(true);
  });
});
