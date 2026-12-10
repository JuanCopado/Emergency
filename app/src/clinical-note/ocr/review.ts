/**
 * Per-field physician confirmation for OCR proposals. Nothing read by OCR reaches the note until the physician confirms it
 * field by field (or edits it, keeping the OCR reading as provenance). Rejected and illegible fields never reach the note.
 * The text handed to the note engine is rebuilt ONLY from confirmed pairs: a row fragment that contains an unconfirmed or
 * illegible value is never copied.
 */
import type { OcrField, PageReading, PendingRow } from './agreement';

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

/** Reasons the page cannot be applied to the note yet. */
export function blockers(page: PageReading, reviews: readonly FieldReview[], identity: IdentityReview): string[] {
  const out: string[] = [];
  if (page.decision.status === 'rejected') out.push(`page_rejected:${page.decision.reason ?? ''}`);
  if (!identity.confirmed || identity.confirmedImageSha256 !== page.imageSha256) out.push('identity_unconfirmed');
  if (reviews.some(review => review.state === 'pending')) out.push('fields_pending');
  return out;
}

/** The note text: one line per accepted pair, in page order. Empty while anything blocks. */
export function confirmedText(page: PageReading, reviews: readonly FieldReview[], identity: IdentityReview): string {
  if (blockers(page, reviews, identity).length) return '';
  const header = [...page.header.identityLines, ...page.header.datesVerified || identity.dateConfirmed ? page.header.dateLines : []];
  const body = page.fields.flatMap((field, index) => {
    const review = reviews[index];
    if (!review || (review.state !== 'confirmed' && review.state !== 'edited') || review.value === null) return [];
    return [`${field.label} ${review.value} ${review.unit ?? ''}`.trim()];
  });
  const illegible = page.illegibleLabels.map(label => `${label} ILEGIBLE - verificar original`);
  return [...header, ...body, ...illegible].join('\n');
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

/** Reasons a rejected page's transcription cannot be applied yet. */
export function transcriptBlockers(page: PageReading, pending: readonly PendingReview[], identity: IdentityReview): string[] {
  const out: string[] = [];
  if (!identity.confirmed || identity.confirmedImageSha256 !== page.imageSha256) out.push('identity_unconfirmed');
  const expected = (page.pending ?? []).length;
  if (pending.length !== expected || pending.some(review => !review.reviewed || review.imageSha256 !== page.imageSha256)) out.push('pending_rows_unreviewed');
  return out;
}
