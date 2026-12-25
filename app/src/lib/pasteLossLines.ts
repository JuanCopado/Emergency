import type { ClipboardEvent } from 'react';
import { keepLossLines } from './weightChange';

/** For a one-line box: «pérdida de peso⏎72 kg» goes in as «pérdida de peso, 72 kg», because the browser would leave only a
 * space and the figure would read as the loss. Any other paste is left to the browser. */
export function pasteLossLines(event: ClipboardEvent<HTMLInputElement>, onValue: (value: string) => void): void {
  const pasted = event.clipboardData.getData('text').replace(/\r\n?/g, '\n'), kept = keepLossLines(pasted);
  if (kept === pasted) return;
  const box = event.currentTarget, start = box.selectionStart ?? box.value.length, end = box.selectionEnd ?? start;
  const room = box.maxLength < 0 ? Infinity : box.maxLength - box.value.length + end - start;
  event.preventDefault();
  box.setRangeText(kept.replace(/\s*\n\s*/g, ' ').slice(0, room), start, end, 'end');
  onValue(box.value);
}
