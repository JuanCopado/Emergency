import { describe, expect, it } from 'vitest';
import { readPage, type OcrEngineRun } from './agreement';
import { blockers, confirm, confirmedText, initialReviews } from './review';

/**
 * Acceptance battery: a proposed pair that is not in the ground truth is a CRITICAL error and must never occur.
 * This verifies the safety rule on crafted engine disagreements; it is NOT a clinical validation and does not measure recall.
 */
const run = (id: string, text: string): OcrEngineRun => ({ id, version: 't', text });
const read = (a: string, b: string, language = 'es', page = 1) => readPage({ language, page, imageSha256: `img${page}`, labelEngine: run('tesseract', a), otherEngine: run('rapidocr', b) });
const proposed = (a: string, b: string, language = 'es') => read(a, b, language).fields.filter(f => f.status === 'proposed').map(f => `${f.label} ${f.value} ${f.unit ?? ''}`.trim());
const HEAD = 'LAB - SINT (NHC SX0001) - 2026-11-28 07:40\nAnalitica:\n';

describe('acceptance battery: zero critical errors', () => {
  it('decimal errors: a shifted or dropped separator is never proposed', () => {
    for (const wrong of ['Creatinina 105 mg/dL', 'Creatinina 10,5 mg/dL', 'Creatinina 1,5 mg/dL', 'Creatinina 1.05 mg/dL']) {
      expect(proposed(`${HEAD}Creatinina 1,05 mg/dL`, `${HEAD}${wrong}`)).toEqual([]);
    }
  });
  it('incompatible units: no conversion, no proposal', () => {
    for (const wrong of ['Glucosa 5,5 mg/dL', 'Glucosa 5,5 mmol/L']) expect(proposed(`${HEAD}Glucosa 99 mg/dL`, `${HEAD}${wrong}`)).toEqual([]);
    expect(proposed(`${HEAD}Glucosa 99 mg/dL`, `${HEAD}Glucosa 99 mg/dL`)).toEqual(['glucosa 99 mg/dL']);
  });
  it('contradictory identities block the whole document until the physician confirms on the image', () => {
    const a = `${HEAD}Hemoglobina 9,8 g/dL`;
    const b = a.replace('SX0001', 'SX0002');
    const reading = read(a, b);
    expect(reading.identity.verified).toBe(false);
    const reviews = initialReviews(reading).map(r => (r.state === 'pending' ? confirm(r, 'dr', 't') : r));
    expect(blockers(reading, reviews, { confirmed: false, reviewer: null, reviewedAt: null, confirmedImageSha256: null })).toContain('identity_unconfirmed');
  });
  it('scanned labs with a table layout: rows with a different number of figures are not aligned by position', () => {
    const a = `${HEAD}Hemoglobina 9,8 g/dL Leucocitos 11.200 /uL\nPlaquetas 188.000 /uL`;
    const b = `${HEAD}Hemoglobina 9,8 g/dL\nLeucocitos 11.200 /uL Plaquetas 118.000 /uL`;
    expect(proposed(a, b)).not.toContain('plaquetas 188.000 /uL');
    expect(proposed(a, b)).not.toContain('plaquetas 118.000 /uL');
  });
  it('multipage: each page is decided on its own and a rejected page contributes nothing', () => {
    const good = read(`${HEAD}Potasio 3,9 mmol/L`, `${HEAD}Potasio 3,9 mmol/L`, 'es', 1);
    const bad = read(`${HEAD}Potasio 3,9 mmol/L\nSodio 140 mmol/L\nUrea 40 mg/dL\nGlucosa 99 mg/dL`, 'xx 1 qq\n7 z 9', 'es', 2);
    expect(good.decision.status).toBe('accepted');
    expect(bad.decision.status).toBe('rejected');
    expect(bad.fields.filter(f => f.status === 'proposed')).toEqual([]);
    const reviews = initialReviews(bad);
    expect(blockers(bad, reviews, { confirmed: true, reviewer: 'dr', reviewedAt: 't', confirmedImageSha256: bad.imageSha256 })).toEqual(expect.arrayContaining([expect.stringContaining('page_rejected')]));
  });
  it('illegible fields never reach the note with a value and enter only when typed by the physician', () => {
    const reading = read(`${HEAD}Sodio 1## mmol/L`, `${HEAD}Sodio 1## mmol/L`);
    expect(reading.fields.filter(f => f.status === 'proposed')).toEqual([]);
    const reviews = initialReviews(reading).map(r => (r.state === 'pending' ? confirm(r, 'dr', 't') : r));
    expect(confirmedText(reading, reviews, { confirmed: true, reviewer: 'dr', reviewedAt: 't', confirmedImageSha256: reading.imageSha256 })).not.toMatch(/\b1\d\d\b/);
  });
  it('medication doses: a confused digit (0/O, 1/l) in a dose is not proposed', () => {
    const a = `${HEAD}Furosemida 40 mg\nHeparina 5000 UI`;
    expect(proposed(a, a.replace('40 mg', '4O mg'))).not.toContain('furosemida 40 mg');
    expect(proposed(a, a.replace('5000 UI', '500 UI'))).not.toContain('heparina 5000 UI');
  });
  it('multilingual: Arabic and Hindi propose nothing; ordered scripts need identical row counts and unit sequences', () => {
    expect(read('Hb 9,8 g/dL', 'Hb 9,8 g/dL', 'ar').decision).toMatchObject({ status: 'rejected', reason: 'unsupported_language' });
    expect(read('Hb 9,8 g/dL', 'Hb 9,8 g/dL', 'hi').decision).toMatchObject({ status: 'rejected', reason: 'unsupported_language' });
    const ru = 'Анализ:\nГемоглобин 98 g/L\nКалий 3,9 mmol/L';
    expect(proposed(ru, ru, 'ru').length).toBeGreaterThan(0);
    expect(proposed(ru, 'Анализ:\nГемоглобин 98 g/L', 'ru')).toEqual([]);
    expect(proposed(ru, ru.replace('mmol/L', 'mg/dL'), 'ru')).not.toContain(expect.stringContaining('3,9 mmol/L'));
  });
});
