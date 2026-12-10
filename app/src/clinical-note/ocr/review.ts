/**
 * Per-field physician confirmation for OCR proposals. Nothing read by OCR reaches the note until the physician confirms it
 * field by field (or edits it, keeping the OCR reading as provenance). Rejected and illegible fields never reach the note.
 * The text handed to the note engine is rebuilt ONLY from confirmed pairs: a row fragment that contains an unconfirmed or
 * illegible value is never copied.
 */
import type { ContinuationLink, OcrField, PageReading, PendingRow } from './agreement';

export type ReviewState = 'pending' | 'confirmed' | 'edited' | 'rejected';
export type FieldReview = {
  key: string; state: ReviewState;
  /** What the physician accepted; differs from the OCR reading only when `state` is `edited`. */
  value: string | null; unit: string | null;
  ocr: { value: string | null; unit: string | null };
  reviewer: string | null; reviewedAt: string | null;
};
export type IdentityReview = {
  /** Explicit confirmation, by the physician, of the identity written on the ORIGINAL image. Engine agreement never replaces it. */
  confirmed: boolean; reviewer: string | null; reviewedAt: string | null;
  /** SHA-256 of the page image the physician looked at: the confirmation is void for any other image. */
  confirmedImageSha256: string | null; /** The physician confirmed the page dates on the image although the engines did not both read them. */ dateConfirmed?: boolean };

export const fieldKey = (page: PageReading, field: OcrField, index: number): string => `${page.imageSha256}:${page.page}:${field.row}:${index}`;

export function initialReviews(page: PageReading): FieldReview[] {
  return page.fields.map((field, index) => ({ key: fieldKey(page, field, index), state: field.status === 'proposed' ? 'pending' : 'rejected', value: null, unit: null, ocr: { value: field.value, unit: field.unit }, reviewer: null, reviewedAt: null }));
}

const stamp = (review: FieldReview, state: ReviewState, reviewer: string, at: string, value: string | null, unit: string | null): FieldReview => ({ ...review, state, value, unit, reviewer, reviewedAt: at });
export const confirm = (review: FieldReview, reviewer: string, at: string): FieldReview => (review.ocr.value === null ? review : stamp(review, 'confirmed', reviewer, at, review.ocr.value, review.ocr.unit));
export const reject = (review: FieldReview, reviewer: string, at: string): FieldReview => stamp(review, 'rejected', reviewer, at, null, null);
/** An illegible field can only enter by being typed by the physician from the original image. */
export const edit = (review: FieldReview, value: string, unit: string, reviewer: string, at: string): FieldReview => stamp(review, 'edited', reviewer, at, value, unit);

/**
 * Reasons the page cannot be applied to the note yet. C47 FID06-v2: on an accepted page, every row kept for review (`pending`)
 * must also be marked reviewed on THIS image; a caller that does not pass the row reviews is blocked whenever there are rows.
 */
export function blockers(page: PageReading, reviews: readonly FieldReview[], identity: IdentityReview, pending: readonly PendingReview[] = []): string[] {
  const out: string[] = [];
  if (page.decision.status === 'rejected') out.push(`page_rejected:${page.decision.reason ?? ''}`);
  if (!identity.confirmed || identity.confirmedImageSha256 !== page.imageSha256) out.push('identity_unconfirmed');
  if (reviews.some(review => review.state === 'pending')) out.push('fields_pending');
  if (page.decision.status === 'accepted' && pendingUnreviewed(page, pending)) out.push('pending_rows_unreviewed');
  return out;
}

const foldText = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * C47 FID06-v2: the lines a reviewed accepted page hands over for the rows that did not become a field. Never a value:
 * - a cell with a unit and no figure (in either engine) is handed over as «ILEGIBLE - verificar original», with no figure;
 * - a «(cont.)» row is handed over literally only when both engines read it identically, with the pages it links; otherwise as
 *   pending verification on the original;
 * - any other row is named as not transcribed, to be verified on the original.
 */
/** Name a kept row is handed over under: the label before «(cont.)», the words before the unit of a figureless cell (dropping
 * one- and two-letter OCR noise such as «EE» read on an ink stain), or only the first word of any other row (its content is not copied). */
function pendingName(row: PendingRow): string {
  if (row.continuation) return row.label;
  const words = row.label.split(' ').filter(Boolean);
  if (row.valueMissing) {
    const unitAt = words.findIndex(word => /\//.test(word) || /^(?:mg|g|mmol|meq|ui|u|ng|pg|ug)$/.test(word));
    return (unitAt < 0 ? words : words.slice(0, unitAt)).filter(word => word.length > 2).join(' ');
  }
  return words[0] ?? '';
}

function pendingLines(page: PageReading, links: readonly ContinuationLink[]): string[] {
  const rows = page.pending ?? [];
  const labels = [...new Set(rows.map(pendingName))];
  const lines: string[] = [];
  for (const label of labels) {
    const same = rows.filter(row => pendingName(row) === label);
    const name = label || '?';
    const link = links.find(entry => entry.label === label && entry.pages.includes(page.page));
    const where = link ? ` [pág. ${link.pages.join('–')}]` : ` [pág. ${page.page}]`;
    if (same.some(row => row.valueMissing)) { lines.push(`${name} ILEGIBLE - verificar original${where}`); continue; }
    const continuation = same.filter(row => row.continuation);
    if (continuation.length) {
      const engines = new Set(continuation.map(row => row.engine));
      const texts = new Set(continuation.map(row => foldText(row.fragment)));
      lines.push(engines.size >= 2 && texts.size === 1 ? `${continuation[0]!.fragment}${where}` : `${name} (cont.) - verificar original${where}`);
      continue;
    }
    lines.push(`${name} - fila no transcrita, verificar original${where}`);
  }
  return lines;
}

/** The note text: one line per accepted pair, in page order. Empty while anything blocks. */
export function confirmedText(page: PageReading, reviews: readonly FieldReview[], identity: IdentityReview, pending: readonly PendingReview[] = [], links: readonly ContinuationLink[] = []): string {
  if (blockers(page, reviews, identity, pending).length) return '';
  const header = [...page.header.identityLines, ...page.header.datesVerified || identity.dateConfirmed ? page.header.dateLines : []];
  const body = page.fields.flatMap((field, index) => {
    const review = reviews[index];
    if (!review || (review.state !== 'confirmed' && review.state !== 'edited') || review.value === null) return [];
    // a pair whose row continues on the next page keeps that relation in the note
    const link = links.find(entry => entry.pages.includes(page.page) && entry.pages.length > 1 && entry.fragments.some(fragment => fragment.page === page.page && fragment.fragment === field.fragment));
    const continues = link ? ` (continúa en pág. ${link.pages.filter(number => number !== page.page).join('–')})` : '';
    return [`${field.label} ${review.value} ${review.unit ?? ''}`.trim() + continues];
  });
  const kept = pendingLines(page, links);
  const illegible = page.illegibleLabels.filter(label => !kept.some(line => line.startsWith(`${label} ILEGIBLE`))).map(label => `${label} ILEGIBLE - verificar original`);
  return [...header, ...body, ...illegible, ...kept].join('\n');
}

/**
 * C47 FID06-v2: each row kept from a rejected page must be marked as reviewed on the ORIGINAL image before the physician's own
 * transcription of that page can be applied. Marking a row reviewed never turns it into a value: the transcription is typed by the
 * physician, and the review is void for any other image.
 */
export type PendingReview = { key: string; reviewed: boolean; reviewer: string | null; reviewedAt: string | null; imageSha256: string | null };
export const pendingKey = (page: PageReading, row: PendingRow, index: number): string => `${page.imageSha256}:${page.page}:${row.engine}:${row.row}:${index}`;
export const initialPendingReviews = (page: PageReading): PendingReview[] =>
  (page.pending ?? []).map((row, index) => ({ key: pendingKey(page, row, index), reviewed: false, reviewer: null, reviewedAt: null, imageSha256: null }));
export const markPendingReviewed = (review: PendingReview, page: PageReading, reviewer: string, at: string): PendingReview =>
  ({ ...review, reviewed: true, reviewer, reviewedAt: at, imageSha256: page.imageSha256 });
export const unmarkPendingReviewed = (review: PendingReview): PendingReview => ({ ...review, reviewed: false, reviewer: null, reviewedAt: null, imageSha256: null });

/** Some kept row of the page is not marked reviewed on this very image (or the reviews do not match the rows). */
export function pendingUnreviewed(page: PageReading, pending: readonly PendingReview[]): boolean {
  const rows = page.pending ?? [];
  if (!rows.length) return false;
  return pending.length !== rows.length || rows.some((row, index) => {
    const review = pending[index];
    return !review || review.key !== pendingKey(page, row, index) || !review.reviewed || review.imageSha256 !== page.imageSha256;
  });
}

/** Reasons a page's own transcription cannot be applied yet. */
export function transcriptBlockers(page: PageReading, pending: readonly PendingReview[], identity: IdentityReview): string[] {
  const out: string[] = [];
  if (!identity.confirmed || identity.confirmedImageSha256 !== page.imageSha256) out.push('identity_unconfirmed');
  if (pendingUnreviewed(page, pending)) out.push('pending_rows_unreviewed');
  return out;
}
