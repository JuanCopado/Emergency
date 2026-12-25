import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

/**
 * Mounts a print sheet just before the browser prints (button or browser menu) and removes it afterwards.
 * Returns the time of printing while the sheet must be on the page, and the function for the print button.
 */
export function usePrintSheet(enabled: boolean): [Date | null, () => void] {
  const [printedAt, setPrintedAt] = useState<Date | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const before = () => flushSync(() => setPrintedAt(new Date()));
    const after = () => setPrintedAt(null);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => { window.removeEventListener('beforeprint', before); window.removeEventListener('afterprint', after); after(); };
  }, [enabled]);
  const print = useCallback(() => window.print(), []);
  return [enabled ? printedAt : null, print];
}
