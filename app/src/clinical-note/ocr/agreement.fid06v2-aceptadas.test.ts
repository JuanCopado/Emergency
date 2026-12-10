/**
 * C47 FID06-v2 · páginas ACEPTADAS del control independiente de Codex (lecturas reales de Tesseract 5.5.4 y RapidOCR 1.2.3,
 * `__fixtures__/fid06-v2/readings_control_5cf3ac03_codex.json`). En 5cf3ac03, tras confirmar identidad y los tres valores, el texto
 * transferido perdía la continuación de Beta («Repetido en muestra nueva»), su relación entre páginas y Gamma ilegible, y nada
 * obligaba a revisarlos. Datos ficticios. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
 */
import { describe, expect, it } from 'vitest';
import { linkContinuations, readPage, type PageReading } from './agreement';
import { blockers, confirm, confirmedText, initialPendingReviews, initialReviews, markPendingReviewed, transcriptBlockers, unmarkPendingReviewed, type IdentityReview } from './review';
import { parseSidecar, type RawPage } from './sidecarJson';
import control from './__fixtures__/fid06-v2/readings_control_5cf3ac03_codex.json';

const RAW = parseSidecar(JSON.stringify(control));
const read = (raw: RawPage, other = raw.rapidocr) => readPage({ language: 'es', page: raw.page, imageSha256: raw.imageSha256, labelEngine: raw.tesseract, otherEngine: other });
const identityOf = (page: PageReading): IdentityReview => ({ confirmed: true, reviewer: 'sintético', reviewedAt: '2026-12-10', confirmedImageSha256: page.imageSha256 });
const confirmedAll = (page: PageReading) => initialReviews(page).map(review => confirm(review, 'sintético', '2026-12-10'));
const reviewedAll = (page: PageReading) => initialPendingReviews(page).map(review => markPendingReviewed(review, page, 'sintético', '2026-12-10'));

describe('FID06-v2 control · páginas aceptadas: nada leído se pierde en silencio', () => {
  const pages = RAW.pages.map(raw => read(raw));
  const links = linkContinuations(pages);
  const [p1, p2] = pages as [PageReading, PageReading];

  it('las dos páginas siguen aceptadas y solo se proponen los tres valores que ambos motores leen igual', () => {
    expect(pages.map(page => page.decision.status)).toEqual(['accepted', 'accepted']);
    expect(pages.flatMap(page => page.fields.filter(field => field.status === 'proposed').map(field => [field.label, field.value, field.unit])))
      .toEqual([['alpha', '12,4', 'mg/L'], ['beta', '4,2', 'mmol/L'], ['epsilon', '15', 'mg/L']]);
    expect(pages.flatMap(page => page.fields).some(field => /gamma|delta/.test(field.label))).toBe(false);
  });

  it('la página 2 conserva, por motor, la continuación de Beta, Gamma sin cifra y Delta; la página 1 no añade filas', () => {
    expect(p1.pending).toEqual([]);
    const rows = (p2.pending ?? []).map(row => [row.engine, row.fragment, row.continuation, row.valueMissing]);
    expect(rows).toEqual([
      ['tesseract', 'Beta (cont.) Repetido en muestra nueva', true, false],
      ['tesseract', 'Gamma EE mg/dL', false, true],
      ['tesseract', 'Delta Negativo n/a Sin hallazgos', false, false],
      ['rapidocr', 'Beta (cont.) Repetido en muestra nueva', true, false],
      ['rapidocr', 'Gamma mg/dL', false, true],
      ['rapidocr', 'Delta Negativo n/a Sin hallazgos', false, false],
    ]);
  });

  it('Beta queda enlazada entre las dos páginas con sus fragmentos y los hashes de ambas imágenes', () => {
    expect(links).toHaveLength(1);
    expect(links[0]).toMatchObject({ label: 'beta', pages: [1, 2], imageSha256: [p1.imageSha256, p2.imageSha256], previousNotFound: false });
    expect(new Set(links[0]!.imageSha256).size).toBe(2);
    expect(links[0]!.fragments).toEqual([
      { page: 1, engine: 'tesseract', fragment: 'Beta 4,2 mmol/L' },
      { page: 2, engine: 'tesseract', fragment: 'Beta (cont.) Repetido en muestra nueva' },
      { page: 2, engine: 'rapidocr', fragment: 'Beta (cont.) Repetido en muestra nueva' },
    ]);
  });

  it('confirmar identidad y los tres valores ya no basta: la página 2 queda bloqueada hasta revisar cada fila en su imagen', () => {
    expect(blockers(p1, confirmedAll(p1), identityOf(p1), [])).toEqual([]);
    expect(blockers(p2, confirmedAll(p2), identityOf(p2), initialPendingReviews(p2))).toEqual(['pending_rows_unreviewed']);
    // un llamador que no pasa las revisiones de filas también queda bloqueado (no se puede omitir por API)
    expect(blockers(p2, confirmedAll(p2), identityOf(p2))).toEqual(['pending_rows_unreviewed']);
    expect(confirmedText(p2, confirmedAll(p2), identityOf(p2), [], links)).toBe('');
    const partial = reviewedAll(p2).map((review, index) => (index === 1 ? unmarkPendingReviewed(review) : review));
    expect(blockers(p2, confirmedAll(p2), identityOf(p2), partial)).toEqual(['pending_rows_unreviewed']);
  });

  it('la revisión es nula para otra imagen o para filas que no son las leídas (invalidación al cambiar la evidencia)', () => {
    const otherImage = reviewedAll(p2).map(review => ({ ...review, imageSha256: 'f'.repeat(64) }));
    expect(blockers(p2, confirmedAll(p2), identityOf(p2), otherImage)).toEqual(['pending_rows_unreviewed']);
    const reread = read({ ...RAW.pages[1]!, imageSha256: 'e'.repeat(64) });
    expect(blockers(reread, confirmedAll(reread), identityOf(reread), reviewedAll(p2))).toEqual(['pending_rows_unreviewed']);
    expect(transcriptBlockers(reread, reviewedAll(p2), identityOf(reread))).toEqual(['pending_rows_unreviewed']);
  });

  it('tras revisar todo, la transferencia conserva Beta con su comentario y su relación, Gamma ilegible sin cifra y Delta pendiente', () => {
    const text1 = confirmedText(p1, confirmedAll(p1), identityOf(p1), [], links);
    const text2 = confirmedText(p2, confirmedAll(p2), identityOf(p2), reviewedAll(p2), links);
    expect(text1.split('\n')).toEqual(['Muestra: 2026-12-02 08:00', 'alpha 12,4 mg/L', 'beta 4,2 mmol/L (continúa en pág. 2)']);
    expect(text2.split('\n')).toEqual([
      'Muestra: 2026-12-02 08:00',
      'epsilon 15 mg/L',
      'Beta (cont.) Repetido en muestra nueva [pág. 1–2]',
      'gamma ILEGIBLE - verificar original [pág. 2]',
      'delta - fila no transcrita, verificar original [pág. 2]',
    ]);
    const gamma = text2.split('\n').find(line => /gamma/i.test(line)) ?? '';
    expect(gamma.replace(/\[pág\. \d+\]/, '')).not.toMatch(/\d/);
    expect(gamma).not.toMatch(/EE/);
    // el valor cualitativo no se transfiere como dato: solo se nombra la fila para verificar en el original
    expect(text2).not.toMatch(/negativo|sin hallazgos/i);
  });
});

describe('FID06-v2 control · abstención y discrepancias', () => {
  it('si los motores discrepan en la continuación, se transfiere como pendiente de verificar y no literalmente', () => {
    const raw = RAW.pages[1]!;
    const other = { ...raw.rapidocr, text: raw.rapidocr.text.replace('Repetido en muestra nueva', 'Repetido en muestra nuova') };
    const pages = [read(RAW.pages[0]!), read(raw, other)];
    const p2 = pages[1]!;
    const text = confirmedText(p2, confirmedAll(p2), identityOf(p2), reviewedAll(p2), linkContinuations(pages));
    expect(text).toMatch(/^beta \(cont\.\) - verificar original \[pág\. 1–2\]$/m);
    expect(text).not.toMatch(/repetido/i);
  });

  it('si los motores discrepan en la única cifra, no se propone nada y la página se rechaza conservando ambas lecturas', () => {
    const raw = RAW.pages[1]!;
    const other = { ...raw.rapidocr, text: raw.rapidocr.text.replace('Epsilon 15 mg/L', 'Epsilon 16 mg/L') };
    const page = read(raw, other);
    expect(page.decision).toMatchObject({ status: 'rejected', reason: 'degraded', rowAgreement: 0 });
    expect(page.fields).toEqual([]);
    expect((page.pending ?? []).filter(row => /epsilon/i.test(row.fragment)).map(row => [row.engine, row.fragment])).toEqual([['tesseract', 'Epsilon 15 mg/L Control'], ['rapidocr', 'Epsilon 16 mg/L Control']]);
  });
  it('documento mixto (pág. 1 aceptada, pág. 2 rechazada): Beta sigue enlazada, la pág. 1 lo declara y la pág. 2 exige revisar sus filas', () => {
    const raw = RAW.pages[1]!;
    const other = { ...raw.rapidocr, text: raw.rapidocr.text.replace('Epsilon 15 mg/L', 'Epsilon 16 mg/L') };
    const pages = [read(RAW.pages[0]!), read(raw, other)];
    const [p1, p2] = pages as [PageReading, PageReading];
    const links = linkContinuations(pages);
    expect([p1.decision.status, p2.decision.status]).toEqual(['accepted', 'rejected']);
    expect(links).toEqual([expect.objectContaining({ label: 'beta', pages: [1, 2], imageSha256: [p1.imageSha256, p2.imageSha256], previousNotFound: false })]);
    expect(confirmedText(p1, confirmedAll(p1), identityOf(p1), [], links)).toMatch(/^beta 4,2 mmol\/L \(continúa en pág\. 2\)$/m);
    expect((p2.pending ?? []).filter(row => row.continuation || row.valueMissing).map(row => [row.engine, row.fragment])).toEqual([
      ['tesseract', 'Beta (cont.) Repetido en muestra nueva'], ['tesseract', 'Gamma EE mg/dL'], ['rapidocr', 'Beta (cont.) Repetido en muestra nueva'], ['rapidocr', 'Gamma mg/dL']]);
    expect(blockers(p2, [], identityOf(p2), reviewedAll(p2))).toContain('page_rejected:degraded');
    expect(transcriptBlockers(p2, initialPendingReviews(p2), identityOf(p2))).toEqual(['pending_rows_unreviewed']);
    expect(transcriptBlockers(p2, reviewedAll(p2), identityOf(p2))).toEqual([]);
  });
  it('con una cifra discrepante en página aceptada, ese campo queda ilegible y sin valor y su fila no se duplica como pendiente', () => {
    const raw = RAW.pages[0]!;
    const other = { ...raw.rapidocr, text: raw.rapidocr.text.replace('Alpha 12,4', 'Alpha 12,9') };
    const page = read(raw, other);
    expect(page.decision.status).toBe('accepted');
    expect(page.fields.map(field => [field.label, field.status, field.value, field.reason])).toEqual([['alpha', 'illegible', null, 'pair_mismatch'], ['beta', 'proposed', '4,2', null]]);
    expect(page.pending).toEqual([]);
    expect(initialReviews(page).map(review => review.state)).toEqual(['rejected', 'pending']);
  });
});
