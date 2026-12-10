/**
 * Local OCR acceptance by agreement of two independent engines (criterion adopted by the owner, 2026-12-01).
 * Pure functions: no engine, network or file access here. A value+unit pair is PROPOSED only when both engines produced
 * exactly the same value and unit on the same row, with the same analyte label and the same document context. Anything
 * else is «ilegible / revisar». Engine confidence is never an acceptance criterion; it is kept only as provenance and,
 * together with agreement, to reject a page as degraded. Nothing here changes a value, converts a unit or infers a label.
 * Every proposal still needs per-field physician confirmation (see review.ts) before it reaches the note.
 */
import { fold } from '../textStructuring';

export type OcrEngineRun = {
  id: string; version: string;
  /** Page text as read, one row per line. */
  text: string;
  /** Mean confidence per line (0..1) when the engine reports it; provenance only. */
  lineConf?: readonly number[];
};

/** Units recognised for acceptance. Anything outside this list is never proposed (it stays «ilegible / revisar»). */
export const OCR_UNITS = ['mg/dL', 'g/dL', 'mmol/L', 'mEq/L', 'ng/mL', 'ng/L', 'pg/mL', 'µg/L', 'ug/L', '/uL', '/µL', 'mg', 'mcg', 'UI', '%', 'mmHg', 'bpm', 'lpm', 'kg', 'mL', 'h', 'g/L', 'mg/L', 'mL/min'] as const;
const UNIT_ALT = [...OCR_UNITS].sort((a, b) => b.length - a.length).map(unit => unit.replace(/[/.%]/g, '\\$&')).join('|');
const PAIR = new RegExp(`(\\d+(?:[.,]\\d+)*)\\s*(${UNIT_ALT})(?![A-Za-z]|[/·][A-Za-zµμ0-9])`, 'g');

export type Pair = { value: string; unit: string; raw: string };
/** Analytes that are written without a unit by definition; accepted as a pair with an empty unit and only when the label is written right before the value. */
const UNITLESS = /(?<=\b(?:inr|ph)\b[\s.:=]*)(\d+[.,]\d+)(?![\d.,]*\s*[A-Za-z%/])/gi;
export type OcrRow = { index: number; raw: string; label: string; heading: string; pairs: Pair[] };

const normUnit = (unit: string) => unit.replace(/[µμ]/g, 'u');
/** Table separators are read as «|», «/», «I», «l» or «1» by OCR; a lone ghost character is never part of a label. */
const GHOST = new Set(['i', 'l', '1', '/', '|', '\\', '-', '%']);
const cleanLabel = (text: string) => fold(text).replace(/^\s*\d+\s*[.)-]\s*/, '').replace(/[^\p{L}\p{N}/% -]+/gu, ' ').split(/\s+/).filter(token => token && !GHOST.has(token)).join(' ');
/** A heading is a digit-free line that ends with a colon («Medicación activa:»); noisy lines never become context. */
const isHeading = (line: string) => /:\s*$/.test(line) && !/\d/.test(line) && line.length <= 60 && line.length >= 4;

export function parseRows(text: string): OcrRow[] {
  const rows: OcrRow[] = [];
  let heading = '';
  text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).forEach((raw, index) => {
    if (isHeading(raw)) heading = cleanLabel(raw);
    const pairs: Pair[] = [];
    let first = -1;
    PAIR.lastIndex = 0;
    for (let match = PAIR.exec(raw); match; match = PAIR.exec(raw)) {
      if (first < 0) first = match.index;
      pairs.push({ value: (match[1] ?? '').replace(/[.,]+$/, ''), unit: normUnit(match[2] ?? ''), raw: match[0] });
    }
    UNITLESS.lastIndex = 0;
    for (let match = UNITLESS.exec(raw); match; match = UNITLESS.exec(raw)) {
      if (pairs.some(pair => raw.indexOf(pair.raw) <= match.index && raw.indexOf(pair.raw) + pair.raw.length > match.index)) continue;
      if (first < 0 || match.index < first) first = match.index;
      pairs.push({ value: match[1] ?? '', unit: '', raw: match[0] });
    }
    pairs.sort((a, b) => raw.indexOf(a.raw) - raw.indexOf(b.raw));
    rows.push({ index, raw, label: pairs.length ? cleanLabel(raw.slice(0, first)) : cleanLabel(raw), heading, pairs });
  });
  return rows;
}

/**
 * One pair with its analyte anchor: the (up to four) words written just before it on the same line, after the previous pair.
 * Wrapped lines differ between engines, so alignment by label uses the anchor, never the physical line break.
 */
export type Cell = { heading: string; anchor: string; ordinal: number; pair: Pair; row: OcrRow };
export function toCells(rows: OcrRow[]): Cell[] {
  const seen = new Map<string, number>();
  const cells: Cell[] = [];
  for (const row of rows) {
    if (!row.pairs.length) continue;
    let from = 0;
    for (const pair of row.pairs) {
      const at = row.raw.indexOf(pair.raw, from);
      const before = row.raw.slice(from, at < 0 ? from : at);
      from = at < 0 ? from : at + pair.raw.length;
      const own = cleanLabel(before).split(' ').filter(Boolean).slice(-4).join(' ');
      // «100 mg/24 h»: the second pair has no words of its own and is anchored to the first one
      const previous = cells[cells.length - 1];
      const words = own || (previous && previous.row === row ? `${previous.anchor}>` : '');
      const key = `${words}`;
      const ordinal = seen.get(key) ?? 0; seen.set(key, ordinal + 1);
      cells.push({ heading: row.heading, anchor: words, ordinal, pair, row });
    }
  }
  return cells;
}

/** Languages whose analyte labels a given engine can read (Tesseract with the language pack + eng; RapidOCR default model is Latin/Chinese only). */
export type LabelCapability = 'label' | 'order';
const LATIN = new Set(['es', 'pt', 'en', 'fr', 'de', 'it', 'tr', 'id']);
/** Arabic and Hindi: no engine read digits reliably in the measurement; nothing is proposed until a new measurement. */
export const OCR_UNSUPPORTED = new Set(['ar', 'hi']);
export const alignmentFor = (language: string): LabelCapability => (LATIN.has(language) ? 'label' : 'order');

export type FieldStatus = 'proposed' | 'illegible';
export type IllegibleReason = 'no_counterpart' | 'row_mismatch' | 'pair_mismatch' | 'context_mismatch' | 'unsupported_language' | 'unit_sequence_mismatch' | 'rows_unaligned' | 'page_rejected';
export type OcrField = {
  status: FieldStatus; reason: IllegibleReason | null;
  label: string; heading: string; value: string | null; unit: string | null;
  /** The row as the label engine read it: the fragment shown next to the original image. */
  fragment: string; row: number;
  /** Another pair on the same row did not agree: show the row with a warning even though this pair matched exactly. */
  rowDisagreement: boolean;
  /** A date on the page was not read identically by both engines (only possible with `dateContext: 'flag'`). */
  dateUnverified: boolean;
  engines: { id: string; version: string; confidence: number | null; fragment: string }[];
};
/** Numeric text that either engine read but that was not proposed: the physician must look at the image for it. */
export type Unresolved = { engine: string; fragment: string };
/**
 * C47 FID06-v2: on a REJECTED page nothing is proposed (on an accepted page, the same applies to table rows that are not fields), but every row either engine read is kept, with its engine, version and
 * row, linked to the page image, until the physician reviews it on the original. Nothing here is a value: a row is never
 * merged, completed or turned into a field, and a figure read by one engine only stays one engine's reading.
 */
export type PendingRow = {
  engine: string; version: string; row: number; fragment: string;
  /** Words before the first figure (or before «(cont.)»), folded; used only to link rows, never to fill a field. */
  label: string;
  /** «(cont.)», «continuación»: the row continues a row of the previous page (see linkContinuations). */
  continuation: boolean;
  /** A unit is written with no figure before it (ink stain, cut cell): the cell stays illegible, never filled in. */
  valueMissing: boolean;
};
export type PageDecision = { status: 'accepted' | 'rejected'; reason: 'degraded' | 'empty' | 'unsupported_language' | null; rowAgreement: number; numericRows: number };
export type PageReading = {
  language: string; page: number; imageSha256: string;
  decision: PageDecision; fields: OcrField[];
  /** Identity lines must be read identically by both engines; otherwise the physician confirms identity on the image. */
  identity: { verified: boolean; tokens: string[]; mismatched: string[] };
  unresolved: Unresolved[];
  /** Analyte names that BOTH engines wrote before an unreadable figure: shown in the note as «ilegible - verificar original», never with a value. */
  illegibleLabels: string[];
  /** Lines of the label engine that carry identity and dates; used to rebuild the note text only after confirmation. */
  header: { identityLines: string[]; dateLines: string[]; datesVerified: boolean;
    /** C47 FID06-v2: repeated column headers («Parámetro … Resultado Unidad»), as either engine read them: page metadata, never a measurement. */
    tableLines?: string[] };
  /** C47 FID06-v2: rows kept for review on the image: every row of a rejected page; on an accepted page, the rows of the results table that did not become a field. */
  pending?: PendingRow[];
};

/** Row agreement under which a page is rejected as degraded. Calibrated on the tuning set, checked on the held-out one (see calibration test). */
export const DEGRADED_ROW_AGREEMENT = 0.25;
/** Synthetic-data banner printed on every test document: never a clinical fact nor an identity line. */
const BANNER = /^\W*documento\s+sint[eé]tico|datos\s+ficticios|no\s+es\s+un\s+paciente\s+real/i;
const IDENTITY_LINE = /\b(?:nhc|nh|utente|n[ºo°.]?\s*(?:proc|process)|paciente|doente|nac(?:imiento)?|nasc(?:imento)?|dob|f\.?\s*nac)\b/i;
const IDENTITY_TOKEN = /[A-Z0-9]{2,}(?:-[A-Z0-9]+)*|\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}/g;
/** Column header of a results table: names a result column, carries no figure. */
const TABLE_HEADER = /\b(?:par[aá]metro|prueba|determinaci[oó]n|analito|an[aá]lise|exame|test|analyte)\b.*\b(?:resultado|valor|result|value)\b/i;
const PAGE_LINE = /\bp[aá]g(?:ina)?\.?\s*\d+\s*(?:\/|de|of)\s*\d+/i;
const CONTINUATION = /\(\s*cont\.?\s*\)|\(\s*continued\s*\)|\bcontinuaci[oó]n\b|\bcontinua[cç][aã]o\b/i;
const SLASH_UNIT = /(?:^|[\s(])[mµμunp]?(?:g|mol|eq|ui|u|iu)\s*\/\s*(?:d?l|ml|l|h|min)(?=$|[\s)])/i;
const identityTokens = (text: string): string[] => text.split(/\r?\n/).filter(line => IDENTITY_LINE.test(line)).flatMap(line => line.match(IDENTITY_TOKEN) ?? []).filter(token => /\d/.test(token));

const confidenceOf = (run: OcrEngineRun, row: number): number | null => (run.lineConf && row < run.lineConf.length ? run.lineConf[row] ?? null : null);

export type ReadPageInput = {
  language: string; page: number; imageSha256: string; labelEngine: OcrEngineRun; otherEngine: OcrEngineRun;
  /**
   * `strict` (default, the rule as adopted): dates written on the page must be read identically by both engines or nothing is proposed.
   * `flag`: pairs are still proposed but carry `dateUnverified`, and the physician must confirm the date on the image. NOT adopted: it
   * needs an owner decision (see the result report).
   */
  dateContext?: 'strict' | 'flag';
  /** Page rejection threshold; defaults to DEGRADED_ROW_AGREEMENT. */
  minRowAgreement?: number;
};

/**
 * C47 FID06-v2: every row of either engine on a rejected page, except the synthetic banner, identity, page number, date-only lines
 * and repeated column headers (kept as page metadata). Read-only provenance for review on the image; nothing becomes a value.
 */
function pendingRowsOf(engines: readonly OcrEngineRun[]): { pending: PendingRow[]; tableLines: string[] } {
  const pending: PendingRow[] = [];
  const tableLines: string[] = [];
  for (const run of engines) {
    run.text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).forEach((raw, index) => {
      if (BANNER.test(raw) || IDENTITY_LINE.test(raw) || PAGE_LINE.test(raw)) return;
      const undated = raw.replace(/\d{4}-\d{2}-\d{2}|\d{1,2}:\d{2}/g, '');
      if (undated !== raw && !/\p{L}{3,}/u.test(undated.replace(/\b(?:muestra|sample|colheita|fecha|data|date|hora)\b/gi, ''))) return;
      if (TABLE_HEADER.test(raw) && !/\d/.test(raw)) { if (!tableLines.includes(raw)) tableLines.push(raw); return; }
      const continuation = CONTINUATION.test(raw);
      const head = continuation ? raw.split(CONTINUATION)[0] ?? '' : raw.split(/\d/)[0] ?? '';
      const label = cleanLabel(head.replace(/\(.*$/, ''));
      const valueMissing = !/\d/.test(undated) && (SLASH_UNIT.test(raw) || OCR_UNITS.some(unit => unit.includes('/') && raw.includes(unit)));
      pending.push({ engine: run.id, version: run.version, row: index, fragment: raw, label, continuation, valueMissing });
    });
  }
  return { pending, tableLines };
}

/** A cross-page link: a «(cont.)» row and the row of the previous page it continues, from both engines. Never merged into a value. */
export type ContinuationLink = {
  label: string; pages: number[]; imageSha256: string[];
  fragments: { page: number; engine: string; fragment: string }[];
  /** No row with that label was found on the previous page: the physician looks for it on the images. */
  previousNotFound: boolean;
};
export function linkContinuations(pages: readonly PageReading[]): ContinuationLink[] {
  const links: ContinuationLink[] = [];
  for (const current of pages) {
    const labels = [...new Set((current.pending ?? []).filter(row => row.continuation && row.label).map(row => row.label))];
    for (const label of labels) {
      const previous = pages.find(candidate => candidate.page === current.page - 1);
      const sameLabel = (fragment: string) => cleanLabel(fragment.replace(/\(.*$/, '').split(/\d/)[0] ?? '').startsWith(label);
      const before = previous ? [...(previous.pending ?? []).map(row => ({ engine: row.engine, fragment: row.fragment })), ...previous.fields.map(field => ({ engine: field.engines[0]?.id ?? '', fragment: field.fragment }))].filter(row => sameLabel(row.fragment)) : [];
      const own = (current.pending ?? []).filter(row => row.continuation && row.label === label);
      const fragments = [...before.map(row => ({ page: previous?.page ?? 0, ...row })), ...own.map(row => ({ page: current.page, engine: row.engine, fragment: row.fragment }))];
      const used = before.length && previous ? [previous, current] : [current];
      links.push({ label, pages: used.map(page => page.page), imageSha256: used.map(page => page.imageSha256), fragments, previousNotFound: !before.length });
    }
  }
  return links;
}

export function readPage(input: ReadPageInput): PageReading {
  const { language, page, imageSha256, labelEngine, otherEngine } = input;
  const dateMode = input.dateContext ?? 'strict';
  const reject = (reason: PageDecision['reason'], numericRows = 0): PageReading => ({ language, page, imageSha256, decision: { status: 'rejected', reason, rowAgreement: 0, numericRows }, fields: [], identity: { verified: false, tokens: [], mismatched: [] }, unresolved: [], illegibleLabels: [], header: { identityLines: [], dateLines: [], datesVerified: false } });
  if (OCR_UNSUPPORTED.has(language)) return reject('unsupported_language');
  const rowsA = parseRows(labelEngine.text);
  const rowsB = parseRows(otherEngine.text);
  const numericA = rowsA.filter(row => row.pairs.length);
  if (!labelEngine.text.trim() && !otherEngine.text.trim()) return reject('empty', 0);
  if (!labelEngine.text.trim() || !otherEngine.text.trim() || !numericA.length) {
    // C47 FID06-v2: still rejected and nothing proposed, but what the engines read is kept for review on the image.
    const kept = pendingRowsOf([labelEngine, otherEngine]);
    const tokensA = identityTokens(labelEngine.text);
    const tokensB = new Set(identityTokens(otherEngine.text));
    const mismatched = tokensA.filter(token => !tokensB.has(token));
    return { ...reject('empty', numericA.length),
      identity: { verified: false, tokens: tokensA, mismatched },
      header: { identityLines: rowsA.filter(row => IDENTITY_LINE.test(row.raw) && !BANNER.test(row.raw)).map(row => row.raw), dateLines: rowsA.filter(row => !IDENTITY_LINE.test(row.raw) && /\d{4}-\d{2}-\d{2}/.test(row.raw)).map(row => row.raw), datesVerified: false, tableLines: kept.tableLines },
      pending: kept.pending };
  }

  const mode = alignmentFor(language);
  const cellsA = toCells(rowsA);
  const cellsB = toCells(rowsB);
  const numericB = rowsB.filter(row => row.pairs.length);
  const matches: { a: Cell; b: Cell | null; reason: IllegibleReason | null }[] = [];
  const unitsOf = (row: OcrRow) => row.pairs.map(pair => pair.unit).join('|');
  if (mode === 'label') {
    // pair-level alignment by analyte anchor and heading: the same pair, with the same anchor words, under the same heading
    const index = new Map(cellsB.map(cell => [`${cell.anchor}#${cell.ordinal}`, cell] as const));
    for (const a of cellsA) {
      const b = a.anchor ? index.get(`${a.anchor}#${a.ordinal}`) ?? null : null;
      let reason: IllegibleReason | null = null;
      if (!b) reason = 'no_counterpart';
      else if (b.heading !== a.heading) reason = 'context_mismatch';
      else if (b.pair.value !== a.pair.value || b.pair.unit !== a.pair.unit) reason = 'pair_mismatch';
      matches.push({ a, b, reason });
    }
  } else {
    // scripts whose labels the second engine cannot read: rows are aligned by order and must agree in number and unit sequence
    const aligned = rowsA.filter(row => row.pairs.length).length === numericB.length && rowsA.filter(row => row.pairs.length).every((row, i) => unitsOf(row) === (numericB[i] ? unitsOf(numericB[i] as OcrRow) : ''));
    const rowsNumA = rowsA.filter(row => row.pairs.length);
    const byRow = new Map(rowsNumA.map((row, i) => [row, numericB[i] ?? null] as const));
    for (const a of cellsA) {
      const otherRow = aligned ? byRow.get(a.row) ?? null : null;
      const position = a.row.pairs.indexOf(a.pair);
      const b: Cell | null = otherRow ? { heading: otherRow.heading, anchor: a.anchor, ordinal: a.ordinal, pair: otherRow.pairs[position] ?? { value: '', unit: '', raw: '' }, row: otherRow } : null;
      let reason: IllegibleReason | null = null;
      if (!b) reason = aligned ? 'no_counterpart' : 'rows_unaligned';
      else if (otherRow && otherRow.pairs.length !== a.row.pairs.length) reason = 'row_mismatch';
      else if (b.pair.value !== a.pair.value || b.pair.unit !== a.pair.unit) reason = 'pair_mismatch';
      matches.push({ a, b, reason });
    }
  }

  // collection dates written on the page are document context: if the second engine does not read the same dates, nothing is proposed
  const dateOf = (text: string) => new Set(text.match(/\b\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2})?\b/g) ?? []);
  // a lost space («2026-11-2908:15») must not hide a date that was read correctly: compare without whitespace
  const squeezed = otherEngine.text.replace(/\s+/g, '');
  const contextOk = [...dateOf(labelEngine.text)].every(date => squeezed.includes(date.replace(/\s+/g, '')));
  const rowBad = new Set(matches.filter(match => match.reason).map(match => match.a.row));
  const fields: OcrField[] = matches.map(({ a, b, reason }) => {
    const bad = reason ?? (contextOk || dateMode === 'flag' ? null : 'context_mismatch');
    return {
      status: bad ? 'illegible' : 'proposed', reason: bad, label: a.anchor || a.row.label, heading: a.heading,
      value: bad ? null : a.pair.value, unit: bad ? null : a.pair.unit, fragment: a.row.raw, row: a.row.index,
      rowDisagreement: rowBad.has(a.row), dateUnverified: !contextOk,
      engines: [
        { id: labelEngine.id, version: labelEngine.version, confidence: confidenceOf(labelEngine, a.row.index), fragment: a.row.raw },
        { id: otherEngine.id, version: otherEngine.version, confidence: b ? confidenceOf(otherEngine, b.row.index) : null, fragment: b?.row.raw ?? '' },
      ],
    };
  });
  const rowAgreement = fields.length ? fields.filter(field => field.status === 'proposed').length / fields.length : 0;
  const tokensA = identityTokens(labelEngine.text);
  const tokensB = new Set(identityTokens(otherEngine.text));
  const mismatched = tokensA.filter(token => !tokensB.has(token));
  const identity = { verified: tokensA.length > 0 && mismatched.length === 0, tokens: tokensA, mismatched };
  const header = { identityLines: rowsA.filter(row => IDENTITY_LINE.test(row.raw) && !BANNER.test(row.raw)).map(row => row.raw), dateLines: rowsA.filter(row => !IDENTITY_LINE.test(row.raw) && /\d{4}-\d{2}-\d{2}/.test(row.raw)).map(row => row.raw), datesVerified: contextOk };
  const covered = new Set(fields.filter(field => field.status === 'proposed').map(field => field.label));
  const stripDates = (line: string) => line.replace(/\d{4}-\d{2}-\d{2}|\d{1,2}:\d{2}/g, '');
  const unresolved: Unresolved[] = [];
  for (const [engine, rows] of [[labelEngine.id, rowsA], [otherEngine.id, rowsB]] as const) {
    for (const row of rows) {
      if (!/\d/.test(stripDates(row.raw)) || IDENTITY_LINE.test(row.raw)) continue;
      const head = cleanLabel(row.raw.split(/\d/)[0] ?? '');
      if (head && [...covered].some(label => label === head || label.endsWith(head))) continue;
      unresolved.push({ engine, fragment: row.raw });
    }
  }
  const firstWord = (fragment: string) => (cleanLabel(fragment.split(/\d/)[0] ?? '').split(' ')[0] ?? '');
  const heads = (engine: string) => new Set(unresolved.filter(item => item.engine === engine).map(item => firstWord(item.fragment)).filter(word => word.length >= 3));
  const otherHeads = heads(otherEngine.id);
  const illegibleLabels = [...heads(labelEngine.id)].filter(word => otherHeads.has(word) && ![...covered].some(label => label.startsWith(word)));
  if (rowAgreement < (input.minRowAgreement ?? DEGRADED_ROW_AGREEMENT)) {
    const kept = pendingRowsOf([labelEngine, otherEngine]);
    return { language, page, imageSha256, decision: { status: 'rejected', reason: 'degraded', rowAgreement, numericRows: numericA.length }, fields: [], identity, unresolved, illegibleLabels, header: { ...header, tableLines: kept.tableLines }, pending: kept.pending };
  }
  // C47 FID06-v2 (accepted pages): rows of the results table that did not become a field («Beta (cont.) …», «Gamma ▒ mg/dL», a
  // qualitative row) are kept for review on the image exactly as on a rejected page. Nothing here is proposed as a value.
  const consumed = new Map<string, Set<string>>([[labelEngine.id, new Set(fields.map(field => String(field.row)))], [otherEngine.id, new Set(fields.map(field => field.engines[1]?.fragment ?? '').filter(Boolean))]]);
  const kept = pendingRowsOf([labelEngine, otherEngine]);
  const tableStart = (engine: string) => {
    const run = engine === labelEngine.id ? labelEngine : otherEngine;
    const lines = run.text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const first = lines.findIndex((line, index) => (TABLE_HEADER.test(line) && !/\d/.test(line)) || (engine === labelEngine.id ? consumed.get(engine)?.has(String(index)) : consumed.get(engine)?.has(line)));
    return first < 0 ? Number.POSITIVE_INFINITY : first;
  };
  const starts = new Map([[labelEngine.id, tableStart(labelEngine.id)], [otherEngine.id, tableStart(otherEngine.id)]]);
  const pending = kept.pending.filter(row => {
    const used = consumed.get(row.engine);
    if (used?.has(row.engine === labelEngine.id ? String(row.row) : row.fragment)) return false;
    return row.continuation || row.valueMissing || row.row >= (starts.get(row.engine) ?? Number.POSITIVE_INFINITY);
  });
  return { language, page, imageSha256, decision: { status: 'accepted', reason: null, rowAgreement, numericRows: numericA.length }, fields, identity, unresolved, illegibleLabels, header: { ...header, tableLines: kept.tableLines }, pending };
}
