import { parseDecimal } from './format';

export type NumericInputReason = 'comma' | 'letters' | 'negative' | 'zero' | 'format';

/**
 * Why a typed number was not accepted. The decimal policy is unchanged (dot only, no thousands separators);
 * this only explains the rejection instead of leaving a generic message.
 */
export function numericInputReason(text: string): NumericInputReason | null {
  const value = text.trim();
  if (!value) return null;
  if (/^\d+,\d*$|^,\d+$/.test(value)) return 'comma';
  if (/^-\s*\d/.test(value)) return 'negative';
  if (/[a-zA-Zµμ%/]/.test(value)) return 'letters';
  const parsed = parseDecimal(value);
  if (parsed === null) return 'format';
  if (parsed <= 0) return 'zero';
  return null;
}
