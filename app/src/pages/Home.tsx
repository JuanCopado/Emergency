import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { setCaseHandoff } from '../lib/caseMemory';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon';
import { drugs } from '../data';
import { AVAILABLE_GROUPS, REFERENCE_GROUPS } from '../data/moduleGroups';
import { DraftBanner } from '../components/DraftBanner';
import { ClinicalMinimalIntro } from './ClinicalMinimalIntro';
import homeCoverCopy from './homeCover.locales.json';
import './clinical-minimal.css';
import { useTherapyCopy } from '../clinical-note/therapyCopy';
import { QuickAccess } from '../components/QuickAccess';

const GROUP_ICON: Record<string, IconName> = { vasoactive: 'heart', sedation: 'moon' };

export default function Home() {
  const { t, i18n } = useTranslation();
  const therapyCopy = useTherapyCopy();
  const cover = homeCoverCopy[i18n.resolvedLanguage as keyof typeof homeCoverCopy] ?? homeCoverCopy.en;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const clinicalMinimal = searchParams.get('design') === 'clinical-minimal';
  const [q, setQ] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const composing = useRef(false);
  const clearSearch = () => {
    setQ('');
    searchInput.current?.focus();
  };
  const onSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // IME uses Enter/Escape to confirm or cancel a candidate, not to navigate.
    if (composing.current || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) {
      if (e.key === 'Enter') e.preventDefault();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      clearSearch();
    }
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (composing.current) return;
    setCaseHandoff(q.trim() ? { target: 'drugs', query: q.trim() } : undefined);
    navigate('/drugs');
  };
  return (
    <div className={`space-y-8${clinicalMinimal ? ' clinical-minimal-preview' : ''}`}>
      <nav aria-label={t('home.clinicalShortcuts')} className="space-y-2">
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <Link to="/clinical-note" data-testid="quick-note" className="flex min-h-[104px] flex-col justify-between rounded-2xl bg-fg p-4 text-bg shadow-card transition hover:opacity-90">
            <span className="font-bold">{t('nav.clinicalNote')}</span>
            <span className="text-xs opacity-75">{cover.noteHint}</span>
          </Link>
          <Link to="/calculator" data-testid="quick-calculator" aria-label={t('home.openCalculator')} aria-describedby="quick-calculator-hint" className="flex min-h-[104px] flex-col justify-between rounded-2xl border border-border bg-surface-2 p-4 transition hover:border-primary">
            <span className="font-bold">{t('home.openCalculator')}</span>
            <span id="quick-calculator-hint" className="text-xs text-muted">{cover.calcHint}</span>
          </Link>
          <Link to="/drugs" data-testid="quick-drugs" className="flex min-h-[104px] flex-col justify-between rounded-2xl border border-border bg-surface-2 p-4 transition hover:border-primary">
            <span className="font-bold">{t('nav.drugs')}</span>
            <span className="text-xs text-muted">{cover.drugsHint}</span>
          </Link>
          <Link to="/scores" data-testid="quick-scores" className="flex min-h-[104px] flex-col justify-between rounded-2xl border-2 border-fg p-4 transition hover:border-primary">
            <span className="font-bold">{t('home.scores')}</span>
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">{cover.more}</span>
          <Link to="/clinical-note#treatment" className="btn-ghost">{therapyCopy.navigationTreatment}</Link>
          <Link to="/procedures" className="btn-ghost">{t('home.procedures')}</Link>
          <Link to="/pediatrics" className="btn-ghost">{t('home.pediatrics')}</Link>
          <Link to="/guides" className="btn-ghost">{t('home.guides')}</Link>
        </div>
      </nav>
      <QuickAccess />
      <section aria-labelledby="home-title" className="relative overflow-hidden rounded-3xl border border-border bg-surface p-5 shadow-card sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -end-24 -top-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -start-16 h-64 w-64 rounded-full bg-brand/10 blur-3xl" />
        <div className="relative">
          {clinicalMinimal ? <ClinicalMinimalIntro /> : <>
            <p className="section-title">{t('home.eyebrow')}</p>
            <h1 id="home-title" className="mt-2 text-2xl font-extrabold tracking-tight sm:text-4xl">
              {t('home.title')}
            </h1>
            <p className="mt-2 max-w-2xl text-muted sm:text-lg">{t('home.subtitle')}</p>
          </>}
          <p id="home-search-hint" className="mt-5 text-sm text-muted">{t('search.hint')}</p>
          <form role="search" aria-label={t('search.label')} onSubmit={onSubmit} className="mt-5 flex max-w-2xl gap-2">
            <label htmlFor="home-search" className="sr-only">
              {t('search.label')}
            </label>
            <div className="relative min-w-0 flex-1">
              <Icon name="search" className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                id="home-search"
                ref={searchInput}
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onCompositionStart={() => { composing.current = true; }}
                onCompositionEnd={() => { composing.current = false; }}
                onKeyDown={onSearchKeyDown}
                aria-describedby="home-search-hint"
                placeholder={t('search.placeholder')}
                className="input ps-10"
                autoComplete="off"
              />
            </div>
            {q.length > 0 && <button type="button" onClick={clearSearch} className="btn-ghost min-w-[44px]" aria-label={t('search.clear')}>
              <Icon name="x" size={18} />
            </button>}
            <button type="submit" className="btn-primary">
              {t('search.submit')}
            </button>
          </form>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to="/drugs" className="btn-ghost">
              <Icon name="pill" size={18} /> {t('home.browseDrugs', { count: drugs.length })}
            </Link>
            <Link to="/guides" className="btn-ghost">
              <Icon name="book" size={18} /> {t('home.guides')}
            </Link>
            <Link to="/clinical" className="btn-ghost">
              <Icon name="heart" size={18} /> {t('home.conditions')}
            </Link>
            <Link to="/pediatrics" className="btn-ghost">{t('home.outpatientPediatrics')}</Link>
            <Link to="/corticosteroids" className="btn-ghost">{t('home.corticosteroids')}</Link>
            <Link to="/insulin-uci" className="btn-ghost">{t('home.insulinSimulation')}</Link>
            <Link to="/blood-gas" className="btn-ghost">{t('home.bloodGasReview')}</Link>
            <Link to="/t06-lab" className="btn-ghost">{t('home.t06Lab')}</Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="flow-title" data-testid="shift-flow">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="flow-title" className="text-lg font-bold">{cover.flowTitle}</h2>
          <span className="text-xs text-muted">{cover.flowNote}</span>
        </div>
        <ol className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {([['fast', '/fast', 'partial'], ['note', '/clinical-note', 'available'], ['treatment', '/acute-medications', 'partial'], ['discharge', '/pediatrics', 'partial'], ['tests', '/clinical-note?tab=mcdt', 'partial']] as const).map(([key, to, status], index) => (
            <li key={key}>
              <Link to={to} data-testid={`flow-${key}`} className="flex h-full min-h-[88px] flex-col justify-between gap-2 rounded-2xl border border-border bg-surface p-3.5 transition hover:border-primary">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-bold"><span className="me-1.5 text-muted">{index + 1}</span>{cover[key][0]}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${status === 'available' ? 'bg-primary/15 text-primary' : 'bg-surface-2 text-muted'}`}>{status === 'available' ? cover.available : cover.partial}</span>
                </span>
                <span className="text-xs text-muted">{cover[key][1]}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <DraftBanner compact />

      <section aria-labelledby="cat-title">
        <h2 id="cat-title" className="mb-3 text-lg font-bold">
          {t('home.categories')}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {AVAILABLE_GROUPS.map((g) => {
            const count = drugs.filter((d) => d.category === g.category).length;
            const accent = g.category === 'vasoactive-inotrope' ? 'text-vaso bg-vaso/10' : 'text-sed bg-sed/10';
            return (
              <li key={g.id}>
                <Link
                  to={`/drugs?category=${g.category}`}
                  className="card group flex items-center gap-4 p-4 transition hover:border-primary/60 sm:p-5"
                  data-testid={`category-${g.id}`}
                >
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${accent}`}>
                    <Icon name={GROUP_ICON[g.key] ?? 'pill'} size={24} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{t(`groups.${g.key}.title`)}</span>
                    <span className="block text-sm text-muted">{t(`groups.${g.key}.desc`)}</span>
                    <span className="mt-1 block text-xs font-semibold text-primary">{t('home.drugCount', { count })}</span>
                  </span>
                  <Icon name="chevronRight" className="shrink-0 text-muted group-hover:text-primary" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="references-title">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 id="references-title" className="text-lg font-bold">
            {t('home.referenceGuides')}
          </h2>
          <span className="text-xs text-muted">{t('home.referenceScope')}</span>
        </div>
        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {REFERENCE_GROUPS.map((g) => (
            <li key={g.id}>
              <Link to={`/clinical?bundle=${encodeURIComponent(g.bundle)}`} data-testid={`reference-group-${g.id}`} className="flex min-h-[60px] items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 hover:border-primary">
              <span className="min-w-0">
                <span className="block font-semibold leading-snug text-fg/80">{t(`groups.${g.key}.title`)}</span>
                <span className="block text-xs text-muted">{t('home.referenceCount', { count: g.count })}</span>
              </span>
              <span className="shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-muted">
                {t('home.openReferences')}
              </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
