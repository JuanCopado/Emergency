import numericCopy from '../i18n/numericInput.json';

function numericText(index: number, language: string | undefined): string {
  const copy = numericCopy[(language ?? 'es').split('-')[0] as keyof typeof numericCopy] ?? numericCopy.en;
  return `${copy[index]} (${copy[4]})`;
}

/** Asks to write complete, or in its field, a figure of the text that is not read. */
export const unreadNumberText = (language: string | undefined): string => numericText(7, language);

/** Localised reason for a refused free-text number; null for any other error. Never contains the written text. */
export function narrativeNumberMessage(error: unknown, language: string | undefined): string | null {
  const code = error instanceof Error && error.name === 'ClinicalApiResponseError' ? (error as Error & { code?: unknown }).code : null;
  const index = code === 'NARRATIVE_NUMBER_UNRESOLVED' ? 7 : code === 'NARRATIVE_WEIGHT_RANGE' ? 6 : null;
  if (index === null) return null;
  return numericText(index, language);
}
