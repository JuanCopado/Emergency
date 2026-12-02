import { describe, expect, it } from 'vitest';
import { readPage, type OcrEngineRun } from './agreement';
import { blockers, confirm, confirmedText, edit, initialReviews } from './review';

const run = (id: string, text: string, lineConf?: number[]): OcrEngineRun => ({ id, version: 't', text, lineConf });
const LAB = 'LABORATORIO - SINT-S01 (NHC SX0001) - Extraccion 2026-11-28 07:40\nAnalitica:\nCreatinina 1,62 mg/dL\nPotasio 5,1 mmol/L\nHemoglobina 10,9 g/dL';
const page = (a: string, b: string, language = 'es', extra = {}) => readPage({ language, page: 1, imageSha256: 'img', labelEngine: run('tesseract', a), otherEngine: run('rapidocr', b), ...extra });

describe('two-engine agreement', () => {
  it('proposes identical pairs and keeps provenance', () => {
    const reading = page(LAB, LAB);
    expect(reading.decision.status).toBe('accepted');
    expect(reading.fields.map(f => `${f.value} ${f.unit}`)).toEqual(['1,62 mg/dL', '5,1 mmol/L', '10,9 g/dL']);
    expect(reading.fields[0]?.engines.map(e => e.id)).toEqual(['tesseract', 'rapidocr']);
    expect(reading.identity.verified).toBe(true);
  });
  it('marks a decimal error as illegible instead of choosing one reading', () => {
    const reading = page(LAB, LAB.replace('1,62', '1,82'));
    const creat = reading.fields.find(f => f.label.includes('creatinina'));
    expect(creat).toMatchObject({ status: 'illegible', reason: 'pair_mismatch', value: null, unit: null });
    expect(reading.fields.filter(f => f.status === 'proposed')).toHaveLength(2);
  });
  it('does not convert units and treats a different unit as illegible', () => {
    const reading = page(LAB, LAB.replace('1,62 mg/dL', '1,62 g/dL'));
    expect(reading.fields.find(f => f.label.includes('creatinina'))?.status).toBe('illegible');
  });
  it('treats a pair that the second engine does not read as illegible', () => {
    const reading = page(LAB, LAB.replace('Potasio 5,1 mmol/L\n', ''));
    expect(reading.fields.find(f => f.label.includes('potasio'))).toMatchObject({ status: 'illegible', reason: 'no_counterpart' });
  });
  it('rejects the pair when the same value sits under a different heading', () => {
    const reading = page(LAB, LAB.replace('Analitica:', 'Gasometria:'));
    expect(reading.fields.every(f => f.status === 'illegible')).toBe(true);
  });
  it('strict date context: a date the second engine misreads blocks every proposal; flag mode keeps them marked', () => {
    const other = LAB.replace('2026-11-28', '2026-11-29');
    expect(page(LAB, other).fields.every(f => f.status === 'illegible')).toBe(true);
    const flagged = page(LAB, other, 'es', { dateContext: 'flag' });
    expect(flagged.fields.every(f => f.status === 'proposed' && f.dateUnverified)).toBe(true);
  });
  it('never accepts on confidence alone: a confident mismatch stays illegible', () => {
    const reading = readPage({ language: 'es', page: 1, imageSha256: 'i', labelEngine: run('t', LAB, [0.99, 0.99, 0.99, 0.99, 0.99]), otherEngine: run('r', LAB.replace('5,1', '6,1'), [0.99, 0.99, 0.99, 0.99, 0.99]) });
    expect(reading.fields.find(f => f.label.includes('potasio'))?.status).toBe('illegible');
  });
  it('flags unverified identity when the engines read the identifiers differently', () => {
    const reading = page(LAB, LAB.replace('SX0001', 'Sxoool'));
    expect(reading.identity.verified).toBe(false);
    expect(reading.identity.mismatched).toContain('SX0001');
  });
  it('rejects pages with no agreement and unsupported languages (ar, hi)', () => {
    const noisy = 'xx\nCreatinina 9 mg/dL\nPotasio 8 mmol/L';
    expect(page(LAB, noisy).decision).toMatchObject({ status: 'rejected', reason: 'degraded' });
    for (const language of ['ar', 'hi']) expect(page(LAB, LAB, language).decision).toMatchObject({ status: 'rejected', reason: 'unsupported_language' });
  });
  it('normalises the micro sign without converting any unit', () => {
    const a = 'Analitica:\nTroponina 12 µg/L'; const b = 'Analitica:\nTroponina 12 ug/L';
    expect(page(a, b).fields[0]).toMatchObject({ status: 'proposed', unit: 'ug/L' });
  });
});

describe('physician confirmation', () => {
  const reading = page(LAB, LAB.replace('1,62', '1,82'));
  const identity = { confirmed: true, reviewer: 'dr', reviewedAt: 't', confirmedImageSha256: reading.imageSha256 };
  it('blocks while fields are pending and rebuilds text only from confirmed pairs', () => {
    let reviews = initialReviews(reading);
    expect(blockers(reading, reviews, identity)).toContain('fields_pending');
    expect(confirmedText(reading, reviews, identity)).toBe('');
    reviews = reviews.map(review => (review.state === 'pending' ? confirm(review, 'dr', 't') : review));
    const text = confirmedText(reading, reviews, identity);
    expect(text).toContain('potasio 5,1 mmol/L');
    expect(text).not.toContain('1,82');
    expect(text).not.toContain('1,62');
  });
  it('an illegible field enters only when typed by the physician, keeping the OCR reading as provenance', () => {
    const reviews = initialReviews(reading).map(review => (review.state === 'pending' ? confirm(review, 'dr', 't') : review));
    const index = reading.fields.findIndex(f => f.status === 'illegible');
    reviews[index] = edit(reviews[index] as never, '1,62', 'mg/dL', 'dr', 't');
    expect(reviews[index]).toMatchObject({ state: 'edited', value: '1,62', ocr: { value: null } });
    expect(confirmedText(reading, reviews, identity)).toContain('1,62 mg/dL');
  });
  it('identity always needs the physician on the original image, even when both engines read the same identifiers', () => {
    const reviews = initialReviews(reading).map(review => (review.state === 'pending' ? confirm(review, 'dr', 't') : review));
    expect(reading.identity.verified).toBe(true);
    expect(blockers(reading, reviews, { confirmed: false, reviewer: null, reviewedAt: null, confirmedImageSha256: null })).toContain('identity_unconfirmed');
    expect(confirmedText(reading, reviews, { confirmed: false, reviewer: null, reviewedAt: null, confirmedImageSha256: null })).toBe('');
    expect(blockers(reading, reviews, identity)).toEqual([]);
  });
  it('an identity confirmation is void for a different image', () => {
    const reviews = initialReviews(reading).map(review => (review.state === 'pending' ? confirm(review, 'dr', 't') : review));
    expect(blockers(reading, reviews, { ...identity, confirmedImageSha256: 'another-image' })).toContain('identity_unconfirmed');
  });
  it('unverified identifiers also block until the physician confirms them on the image', () => {
    const odd = page(LAB, LAB.replace('SX0001', 'Sxoool'));
    const reviews = initialReviews(odd).map(review => (review.state === 'pending' ? confirm(review, 'dr', 't') : review));
    expect(blockers(odd, reviews, { confirmed: false, reviewer: null, reviewedAt: null, confirmedImageSha256: null })).toContain('identity_unconfirmed');
    expect(blockers(odd, reviews, { ...identity, confirmedImageSha256: odd.imageSha256 })).toEqual([]);
  });
});

describe('unresolved numeric text and lost spaces', () => {
  const A = 'Analitica:\nFecha extraccion: 2026-11-29 08:15\nHemoglobina 9,8 g/dL\nSodio 1## mmol/L\nINR 2,4';
  const B = 'Analitica:\nFecha.extraccion:2026-11-2908:15\nHemoglobina 9,8 g/dL\nSodio 1## mmo1/\nINR 2,4';
  it('never proposes the banner of synthetic documents as identity', () => {
    const banner = 'DOCUMENTO SINTETICO - DATOS FICTICIOS - NO ES UN PACIENTE REAL\nNHC SX0001\nAnalitica:\nHemoglobina 9,8 g/dL';
    const reading = page(banner, banner);
    expect(reading.header.identityLines).toEqual(['NHC SX0001']);
  });
  it('keeps a date read without spaces and surfaces rows without agreement for review', () => {
    const reading = page(A, B);
    expect(reading.fields.map(f => `${f.status}:${f.value ?? ''}`)).toEqual(['proposed:9,8', 'proposed:2,4']);
    expect(reading.fields.find(f => f.value === '2,4')).toMatchObject({ label: 'inr', unit: '' });
    expect(reading.unresolved.some(u => /Sodio/.test(u.fragment))).toBe(true);
  });
  it('keeps the full unit and never truncates an unlisted compound unit', () => {
    const crp = 'Analitica:\nPCR 210 mg/L';
    expect(page(crp, crp).fields[0]).toMatchObject({ value: '210', unit: 'mg/L', status: 'proposed' });
    const unlisted = 'Analitica:\nDosis 5 mg/kg';
    const reading = page(unlisted, unlisted);
    expect(reading.fields.some(f => f.unit === 'mg' && f.value === '5')).toBe(false);
  });
});
