// C47 FID06-v2 · tabla partida entre dos páginas escaneadas, cabecera repetida y celda ilegible. Lecturas REALES de los dos
// motores sobre el corpus sintético de Work (ver __fixtures__/fid06-v2/PROVENANCE.md). Ningún umbral se relaja: una cifra
// leída por un solo motor nunca se propone. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
import { describe, it, expect } from 'vitest';
import readings from './__fixtures__/fid06-v2/readings_f5d7404b_codex.json';
import { parseSidecar } from './sidecarJson';
import { linkContinuations, readPage, type PageReading } from './agreement';
import { blockers, confirmedText, initialPendingReviews, initialReviews, markPendingReviewed, transcriptBlockers } from './review';

const raw = parseSidecar(JSON.stringify(readings));
const pages: PageReading[] = raw.pages.map(p => readPage({ language: 'es', page: p.page, imageSha256: p.imageSha256, labelEngine: p.tesseract, otherEngine: p.rapidocr }));
const [p1, p2] = pages as [PageReading, PageReading];
const confirmedOn = (page: PageReading) => ({ confirmed: true, reviewer: 'synthetic', reviewedAt: '2026-12-10', confirmedImageSha256: page.imageSha256, dateConfirmed: true });
const rows = (page: PageReading) => page.pending ?? [];

describe('FID06-v2 · lo leído en páginas rechazadas se conserva para revisión, sin proponer valores', () => {
  it('ambas páginas siguen rechazadas, sin campos y sin texto para la nota aunque se confirme la identidad', () => {
    for (const page of pages) {
      expect(page.decision).toMatchObject({ status: 'rejected', reason: 'empty' });
      expect(page.fields).toEqual([]);
      expect(confirmedText(page, initialReviews(page), confirmedOn(page))).toBe('');
      expect(blockers(page, initialReviews(page), confirmedOn(page))).toContain('page_rejected:empty');
    }
  });

  it('cada fila conserva motor, versión y número de fila, ligada a la imagen de SU página', () => {
    expect(new Set(pages.map(page => page.imageSha256)).size).toBe(2);
    expect(rows(p1)).toEqual(expect.arrayContaining([
      expect.objectContaining({ engine: 'tesseract', version: 'tesseract 5.5.4', fragment: 'Indicador Beta Corte de pagina' }),
      expect.objectContaining({ engine: 'rapidocr', version: '1.2.3', fragment: 'Indicador Beta 4,2 mmol/L Corte de pagina' }),
      expect.objectContaining({ engine: 'rapidocr', fragment: 'Indicador Alpha 12,4 u/L Estable' }),
    ]));
    const keys = initialPendingReviews(p1).map(review => review.key);
    expect(keys.every(key => key.startsWith(`${p1.imageSha256}:1:`))).toBe(true);
  });

  it('las cifras que leyó un solo motor (Alpha 12,4 u/L, Beta 4,2 mmol/L) quedan solo como lectura de ese motor', () => {
    const figures = pages.flatMap(page => rows(page)).filter(row => /\d/.test(row.fragment.replace(/\d{4}-\d{2}-\d{2}|\d{1,2}:\d{2}/g, '')));
    expect(figures.map(row => row.engine)).toEqual(['rapidocr', 'rapidocr']);
    expect(pages.flatMap(page => page.fields)).toEqual([]);
  });

  it('la cabecera repetida de la tabla es metadato de cada página, nunca una fila pendiente ni una medida', () => {
    for (const page of pages) {
      expect(page.header.tableLines).toEqual(['Parametro sintetico Resultado Unidad Comentario']);
      expect(rows(page).some(row => /parametro/i.test(row.fragment))).toBe(false);
    }
  });

  it('la identidad leída se conserva en la cabecera y queda sin verificar (los motores difieren: SINT-FIDO6/SINT-FID06)', () => {
    expect(p1.header.identityLines).toEqual(['Paciente: SINT-FIDO6 (NHC-SINT-F06) | Muestra: 2026-12-02 08:00']);
    expect(p1.identity).toMatchObject({ verified: false, mismatched: ['SINT-FIDO6'] });
  });

  it('Gamma: celda con unidad y sin cifra legible, asignada a la página 2 para revisión; nunca recibe valor', () => {
    const gamma = rows(p2).filter(row => /gamma/i.test(row.fragment));
    expect(gamma).toEqual([expect.objectContaining({ engine: 'rapidocr', valueMissing: true, fragment: 'Indicador Gamma mg/dL Mancha de tinta sobre cifra' })]);
    expect(rows(p1).some(row => /gamma/i.test(row.fragment))).toBe(false);
  });

  it('Delta cualitativo («Negativo») se conserva en la página 2 como fila pendiente, no como resultado propuesto', () => {
    expect(rows(p2)).toEqual(expect.arrayContaining([expect.objectContaining({ engine: 'rapidocr', fragment: 'Indicador Delta Negativo n/a Sin hallazgos', valueMissing: false })]));
  });

  it('Beta: UNA continuación entre páginas 1 y 2, con las dos imágenes y los fragmentos de ambos motores, sin fusionar valores', () => {
    const links = linkContinuations(pages);
    expect(links).toHaveLength(1);
    expect(links[0]).toMatchObject({ label: 'indicador beta', pages: [1, 2], imageSha256: [p1.imageSha256, p2.imageSha256], previousNotFound: false });
    expect(links[0]?.fragments).toEqual([
      { page: 1, engine: 'tesseract', fragment: 'Indicador Beta Corte de pagina' },
      { page: 1, engine: 'rapidocr', fragment: 'Indicador Beta 4,2 mmol/L Corte de pagina' },
      { page: 2, engine: 'rapidocr', fragment: 'Indicador Beta (cont.) Repetido en muestra nueva' },
    ]);
    expect(rows(p2).find(row => row.continuation)).toMatchObject({ label: 'indicador beta' });
  });

  it('una continuación sin fila previa se señala para buscarla en las imágenes', () => {
    expect(linkContinuations([p2])).toEqual([expect.objectContaining({ pages: [2], previousNotFound: true })]);
  });

  it('la transcripción del médico exige identidad y TODAS las filas revisadas sobre esa misma imagen', () => {
    const identity = confirmedOn(p2);
    const pending = initialPendingReviews(p2);
    expect(transcriptBlockers(p2, pending, identity)).toEqual(['pending_rows_unreviewed']);
    const someReviewed = pending.map((review, i) => (i === 0 ? markPendingReviewed(review, p2, 'synthetic', 't') : review));
    expect(transcriptBlockers(p2, someReviewed, identity)).toEqual(['pending_rows_unreviewed']);
    const onOtherImage = pending.map(review => markPendingReviewed(review, p1, 'synthetic', 't'));
    expect(transcriptBlockers(p2, onOtherImage, identity)).toEqual(['pending_rows_unreviewed']);
    const all = pending.map(review => markPendingReviewed(review, p2, 'synthetic', 't'));
    expect(transcriptBlockers(p2, all, identity)).toEqual([]);
    expect(transcriptBlockers(p2, all, { ...identity, confirmedImageSha256: p1.imageSha256 })).toEqual(['identity_unconfirmed']);
  });
});

describe('FID06-v2 · páginas aceptadas sin filas sobrantes y umbrales sin cambios', () => {
  const LAB = 'Paciente: JUAN PRUEBA\nNHC: SX0001\nFecha extraccion: 2026-11-29 08:15\nPotasio 5,1 mmol/L\nCreatinina 1,62 mg/dL';
  it('una página aceptada cuyas filas son todas campos no añade filas pendientes y propone solo lo que ambos motores leen igual', () => {
    const page = readPage({ language: 'es', page: 1, imageSha256: 'x', labelEngine: { id: 'tesseract', version: '5', text: LAB }, otherEngine: { id: 'rapidocr', version: '1', text: LAB } });
    expect(page.decision.status).toBe('accepted');
    expect(page.pending).toEqual([]);
    expect(page.fields.map(field => [field.value, field.unit])).toEqual([['5,1', 'mmol/L'], ['1,62', 'mg/dL']]);
  });
  it('dos textos vacíos siguen siendo un rechazo vacío sin filas', () => {
    const page = readPage({ language: 'es', page: 1, imageSha256: 'x', labelEngine: { id: 'tesseract', version: '5', text: '' }, otherEngine: { id: 'rapidocr', version: '1', text: ' ' } });
    expect(page).toMatchObject({ decision: { status: 'rejected', reason: 'empty' }, fields: [] });
    expect(page.pending).toBeUndefined();
  });
});
