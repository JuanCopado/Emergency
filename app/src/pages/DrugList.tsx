import { lazy, Suspense } from 'react';
import registryCopy from '../registry/copy.json';
import { useEffect, useMemo, useRef, useState } from 'react';
import { clearCaseHandoff, peekCaseHandoff } from '../lib/caseMemory';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { DrugCard } from '../components/DrugCard';
import { Icon } from '../components/Icon';
import { drugs } from '../data';
import { CATEGORIES } from '../data/schema';
import { filterDrugs, type DoseFilter } from '../lib/filter';
import { SearchEmptyState } from '../components/SearchEmptyState';
import { useClinicalUi } from '../i18n/useClinicalUi';
import homeCoverCopy from './homeCover.locales.json';

const Registry = lazy(async () => {
  const [module, { indexRows }, ...files] = await Promise.all([
    import('../registry/Registry'), import('../registry/registryRows'),
    import('../registry/es0.json'), import('../registry/es1.json'),
    import('../registry/es2.json'), import('../registry/pt.json'),
  ]);
  const rows = indexRows(files.flatMap(file => file.default));
  return { default: ({ query }: { query: string }) => <module.default query={query} rows={rows} /> };
});

export default function DrugList() {
  const { t, i18n } = useTranslation();
  const acuteLabel = (homeCoverCopy[i18n.resolvedLanguage as keyof typeof homeCoverCopy] ?? homeCoverCopy.en).acuteByIndication;
  const labels = registryCopy[i18n.resolvedLanguage as keyof typeof registryCopy] ?? registryCopy.en;
  const ui = useClinicalUi();
  const searchRef = useRef<HTMLInputElement>(null);
  const [params, setParams] = useSearchParams();
  const [browse, setBrowse] = useState(() => params.get('view') === 'registry');
  // The search text is the physician's own writing: it stays in memory, never in the address bar.
  const [q, setQ] = useState(() => peekCaseHandoff('drugs')?.query ?? '');
  useEffect(() => {
    clearCaseHandoff();
    if (params.has('q')) { const next = new URLSearchParams(params); next.delete('q'); setParams(next, { replace: true }); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const categoryParam = params.get('category') ?? 'all';
  const category = (CATEGORIES as readonly string[]).includes(categoryParam) ? categoryParam : 'all';
  const doseParam = params.get('dose');
  const dose: DoseFilter = doseParam === 'weight' || doseParam === 'fixed' ? doseParam : 'all';

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (!value || value === 'all') next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const results = useMemo(
    () => filterDrugs(drugs, { q, category, dose, localName: (d) => t(`drugNames.${d.id}`, { defaultValue: d.name }) }),
    [q, category, dose, t],
  );

  const catOptions = ['all', ...CATEGORIES];
  const doseOptions: DoseFilter[] = ['all', 'weight', 'fixed'];

  return (
    <div className="space-y-5">
      <header>
        <h1 className="catalog-title">{t('list.title')}</h1>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="chip aria-pressed:bg-primary aria-pressed:text-primary-fg" aria-pressed={browse} onClick={() => setBrowse(true)}>{labels[0]}</button>
          <button className="chip aria-pressed:bg-primary aria-pressed:text-primary-fg" aria-pressed={!browse} onClick={() => setBrowse(false)}>{t('list.subtitle')}</button>
        </div>
        <Link className="btn-ghost mt-3 inline-block" to="/acute-medications">{acuteLabel}</Link>
      </header>

      <div className="card space-y-4 p-4">
        <div role="search" className="relative">
          <label htmlFor="drug-search" className="sr-only">
            {t('search.label')}
          </label>
          <Icon name="search" className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            id="drug-search"
            ref={searchRef}
            type="search"
            className="input ps-10"
            value={q}
            placeholder={browse ? labels[1] : t('search.placeholder')}
            onChange={(e) => setQ(e.target.value)}
            autoComplete="off"
          />
        </div>
        {!browse && <>
        <fieldset>
          <legend className="section-title mb-2">{t('list.filterCategory')}</legend>
          <div className="flex flex-wrap gap-2">
            {catOptions.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => update('category', c)}
                className={`chip !min-h-[44px] ${category === c ? 'border-primary bg-primary text-primary-fg' : 'bg-surface text-fg hover:bg-surface-2'}`}
              >
                {c === 'all' ? t('common.all') : t(`categories.${c}`)}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="section-title mb-2">{t('list.filterDose')}</legend>
          <div className="flex flex-wrap gap-2">
            {doseOptions.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={dose === c}
                onClick={() => update('dose', c)}
                className={`chip !min-h-[44px] ${dose === c ? 'border-primary bg-primary text-primary-fg' : 'bg-surface text-fg hover:bg-surface-2'}`}
              >
                {c === 'all' ? t('common.all') : c === 'weight' ? t('drug.weightBased') : t('drug.fixedDose')}
              </button>
            ))}
          </div>
        </fieldset>
        </>}
      </div>

      {browse ? <Suspense fallback={<p role="status">…</p>}><Registry query={q} /></Suspense> : <>
      <p className="text-sm text-muted" aria-live="polite" data-testid="result-count">
        {t('list.results', { count: results.length })}
      </p>
      {results.length === 0 ? (
        <>
        <button className="btn-ghost" onClick={() => setBrowse(true)}>{labels[0]} · ES + PT</button>
        <SearchEmptyState
          heading={t('list.empty')}
          hint={ui('Prueba otro término o restablece la búsqueda y los filtros.')}
          resetLabel={ui('Restablecer búsqueda y filtros')}
          onReset={() => {
            const next = new URLSearchParams(params);
            ['q', 'category', 'dose'].forEach(key => next.delete(key));
            setQ('');
            setParams(next, { replace: true });
            searchRef.current?.focus();
          }}
        />
        </>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((d) => (
            <li key={d.id}>
              <DrugCard drug={d} />
            </li>
          ))}
        </ul>
      )}
      </>}
    </div>
  );
}
