import { createContext, useContext, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';
import { ToolSearch } from './ToolSearch';

/** Lets any screen open the global search without rendering a second search box. */
export const ToolSearchContext = createContext<{ open: () => void }>({ open: () => undefined });
// eslint-disable-next-line react-refresh/only-export-components
export const useToolSearchOpener = () => useContext(ToolSearchContext).open;

/** Global search overlay available from every screen. Esc and the backdrop close it; Tab stays inside. */
export function ToolSearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { onClose(); return; }
      if (event.key !== 'Tab' || !panel.current) return;
      const focusable = [...panel.current.querySelectorAll<HTMLElement>('input, button, [href], select, textarea')].filter(el => !el.hasAttribute('disabled'));
      const first = focusable[0]; const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/40 px-3 pt-16" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }} data-testid="tool-search-dialog">
      <div ref={panel} role="dialog" aria-modal="true" aria-label={t('search.tools')} className="mx-auto max-w-xl rounded-3xl border border-border bg-bg p-3 shadow-card">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1"><ToolSearch autoFocus onDone={onClose} /></div>
          <button type="button" onClick={onClose} className="btn-ghost min-h-11 min-w-11" aria-label={t('search.close')}><Icon name="x" size={18} /></button>
        </div>
      </div>
    </div>
  );
}
