import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { setCaseHandoff } from '../lib/caseMemory';
import { drugs } from '../data';
import { filterDrugs } from '../lib/filter';
import { labelOf, searchTools } from '../lib/toolCatalog';
import { Icon, type IconName } from './Icon';
import { useFavoritesCopy } from './favoritesCopy';

type Result = { id: string; to: string; label: string; icon: IconName; kind: 'tool' | 'drug' };
const MAX_TOOLS = 6;
const MAX_DRUGS = 6;

/**
 * One search box for the whole application: clinical tools first, then drug sheets. It only navigates to routes and
 * sheets that already exist; it never computes, interprets or stores anything. Combobox with keyboard support and
 * IME-safe Enter/Escape.
 */
export function ToolSearch({ autoFocus = false, onDone }: { autoFocus?: boolean; onDone?: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const routes = useFavoritesCopy().routes as Record<string, string>;
  const [q, setQ] = useState('');
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const composing = useRef(false);
  const uid = useId();
  const listId = `${uid}-list`;

  const results = useMemo<Result[]>(() => {
    if (!q.trim()) return [];
    const tools = searchTools(q, tool => labelOf(tool, routes, t)).slice(0, MAX_TOOLS)
      .map(match => ({ id: `tool-${match.tool.to}`, to: match.tool.to, label: match.label, icon: match.tool.icon, kind: 'tool' as const }));
    const found = filterDrugs(drugs, { q, category: 'all', dose: 'all', localName: d => t(`drugNames.${d.id}`, { defaultValue: d.name }) }).slice(0, MAX_DRUGS)
      .map(d => ({ id: `drug-${d.id}`, to: `/drugs/${d.id}`, label: t(`drugNames.${d.id}`, { defaultValue: d.name }), icon: 'pill' as IconName, kind: 'drug' as const }));
    return [...tools, ...found];
  }, [q, routes, t]);

  useEffect(() => { if (autoFocus) input.current?.focus(); }, [autoFocus]);
  useEffect(() => setActive(-1), [q]);

  const go = (to: string) => { setQ(''); onDone?.(); navigate(to); };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // IME uses Enter/Escape/arrows to confirm or cancel a candidate, not to navigate.
    if (composing.current || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) { if (e.key === 'Enter') e.preventDefault(); return; }
    if (e.key === 'ArrowDown' && results.length) { e.preventDefault(); setActive(i => (i + 1) % results.length); }
    else if (e.key === 'ArrowUp' && results.length) { e.preventDefault(); setActive(i => (i <= 0 ? results.length - 1 : i - 1)); }
    else if (e.key === 'Escape') { e.preventDefault(); if (q) setQ(''); else onDone?.(); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = results[active] ?? (results.length === 1 ? results[0] : undefined);
      if (chosen) go(chosen.to);
      else if (q.trim()) { setCaseHandoff({ target: 'drugs', query: q.trim() }); go('/drugs'); }
    }
  };

  return (
    <div className="relative" data-testid="tool-search">
      <div role="search" aria-label={t('search.tools')} className="relative">
        <label htmlFor={`${uid}-input`} className="sr-only">{t('search.tools')}</label>
        <Icon name="search" className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          id={`${uid}-input`}
          ref={input}
          type="search"
          role="combobox"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 && results[active] ? `${uid}-${results[active].id}` : undefined}
          value={q}
          onChange={e => setQ(e.target.value)}
          onCompositionStart={() => { composing.current = true; }}
          onCompositionEnd={() => { composing.current = false; }}
          onKeyDown={onKeyDown}
          placeholder={t('search.toolsPlaceholder')}
          autoComplete="off"
          enterKeyHint="search"
          className="input ps-10"
          data-testid="tool-search-input"
        />
      </div>
      <p role="status" aria-live="polite" className="sr-only">{q.trim() ? (results.length ? t('search.toolsStatus', { count: results.length }) : t('search.toolsEmpty')) : ''}</p>
      {q.trim() && results.length === 0 && <div className="mt-2 text-sm text-muted" data-testid="tool-search-empty">
        <p>{t('search.toolsEmpty')}</p>
        <button type="button" className="btn-ghost mt-1 min-h-11 underline" onClick={() => go('/acute-medications')} data-testid="tool-search-acute">{t('search.toolsAcuteHint')}</button>
      </div>}
      <ul id={listId} role="listbox" aria-label={t('search.tools')} hidden={results.length === 0} className="mt-2 max-h-[60vh] divide-y divide-border overflow-auto rounded-2xl border border-border bg-surface shadow-card" data-testid="tool-search-results">
        {results.map((r, i) => (
          <li key={r.id} id={`${uid}-${r.id}`} role="option" aria-selected={i === active} data-kind={r.kind}
            onMouseDown={e => e.preventDefault()} onClick={() => go(r.to)}
            className={`flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 text-sm font-semibold ${i === active ? 'bg-surface-2 text-primary' : ''}`}>
            <Icon name={r.icon} size={18} className="shrink-0 text-muted" />
            <span className="min-w-0 break-words">{r.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
