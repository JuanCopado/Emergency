import type { ContinuationLink, PageReading } from './agreement';
import type { FieldReview, IdentityReview, PendingReview } from './review';
import type { RawPage } from './sidecarJson';

/** An OCR reading being reviewed: pages, the physician's reviews and the pages already handed to the integration. */
export type OcrLoaded = { name: string; pages: PageReading[]; readings?: RawPage[]; reviews: FieldReview[][]; identity: IdentityReview[]; dateConfirmed: boolean[]; consumed: string[];
  /** C47 FID06-v2: per-row review, on the image, of what was read but is not a field; and cross-page continuations. */
  pendingReviews: PendingReview[][]; links: ContinuationLink[] };

/**
 * C47 FID06-v2 · B1: the reading under review lives in the episode's in-memory draft, not in the panel, so closing and
 * reopening the integration after applying some pages keeps the remaining pages, their original images and their
 * pending rows reviewable. Same scope as the rest of the draft: no browser storage, gone with the page or a new case.
 * Changing the input language discards the reading.
 */
export type OcrSession = { language: string; loaded: OcrLoaded | null; images: Record<string, Blob> };
