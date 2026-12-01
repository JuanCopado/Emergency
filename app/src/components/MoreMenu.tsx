import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { labelOf, TOOLS } from '../lib/toolCatalog';
import { Icon } from './Icon';
import { useFavoritesCopy } from './favoritesCopy';

/** Tools that already have their own slot in the primary navigation are not repeated in "More". */
export const PRIMARY_ROUTES = ['/calculator', '/clinical-note', '/drugs'] as const;

/**
 * "More" menu: every other tool in one place, on mobile (above the bottom bar) and on desktop (below the header).
 * It lists existing routes only. Esc, outside click and any navigation close it; focus returns to its button.
 */
export function MoreMenu({ placement }: { placement: 'above' | 'below' }) {
  const { t } = useTranslation();
  const routes = useFavoritesCopy().routes as Record<string, string>;
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const items = TOOLS.filter(tool => !(PRIMARY_ROUTES as readonly string[]).includes(tool.to));
  const active = items.some(tool => tool.to === pathname);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    const onPointer = (event: PointerEvent) => { if (box.current && !box.current.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onPointer); };
  }, [open]);

  const place = placement === 'above' ? 'fixed inset-x-2 bottom-[calc(64px+env(safe-area-inset-bottom))] max-h-[70vh]' : 'absolute end-0 top-full mt-2 w-80 max-h-[70vh]';
  return (
    <div ref={box} className={placement === 'below' ? 'relative' : undefined} data-testid={`more-menu-${placement}`}>
      <button ref={button} type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(value => !value)}
        className={placement === 'above'
          ? `flex min-h-[60px] w-full flex-col items-center justify-center gap-1 text-[10px] font-semibold sm:text-[11px] ${open || active ? 'text-primary' : 'text-muted'}`
          : `inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-semibold ${open || active ? 'bg-surface-2 text-fg' : 'text-muted hover:text-fg'}`}>
        <Icon name="more" size={placement === 'above' ? 22 : 18} />
        <span className="max-w-full break-words text-center leading-tight">{t('nav.more')}</span>
      </button>
      {open && (
        <div id={panelId} role="group" aria-label={t('nav.more')} className={`${place} z-40 overflow-auto rounded-2xl border border-border bg-surface p-2 shadow-card`} data-testid="more-menu-panel">
          <ul className="grid grid-cols-2 gap-1">
            {items.map(tool => (
              <li key={tool.to}>
                <Link to={tool.to} aria-current={pathname === tool.to ? 'page' : undefined}
                  className={`flex min-h-12 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold hover:bg-surface-2 ${pathname === tool.to ? 'text-primary' : ''}`}>
                  <Icon name={tool.icon} size={18} className="shrink-0 text-muted" />
                  <span className="min-w-0 break-words leading-tight">{labelOf(tool, routes, t)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
