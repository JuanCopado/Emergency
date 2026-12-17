import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { setCaseHandoff } from '../lib/caseMemory';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon';
import { drugs } from '../data';
import { AVAILABLE_GROUPS, REFERENCE_GROUPS } from '../data/moduleGroups';
import { useToolSearchOpener } from '../components/toolSearchContext';
import { ClinicalMinimalIntro } from './ClinicalMinimalIntro';
import homeCoverCopy from './homeCover.locales.json';
import './clinical-minimal.css';
import { useTherapyCopy } from '../clinical-note/therapyCopy';
import { QuickAccess } from '../components/QuickAccess';
import { useTheme } from '../design-system/themes';
import { HomeCover } from '../design-system/compositions/HomeCover';

const GROUP_ICON: Record<string, IconName> = { vasoactive: 'heart', sedation: 'moon' };

/** Care tasks in the order of use on a shift. Labels reuse existing translations. */
const TASKS: { to: string; testId: string; icon: IconName; tone: 'primary' | 'dark' | 'plain' }[] = [
  { to: '/calculator', testId: 'quick-calculator', icon: 'drip', tone: 'primary' },
  { to: '/clinical-note', testId: 'quick-note', icon: 'note', tone: 'dark' },
  { to: '/drugs', testId: 'quick-drugs', icon: 'pill', tone: 'plain' },
  { to: '/procedures', testId: 'quick-procedures', icon: 'syringe', tone: 'plain' },
  { to: '/pediatrics', testId: 'quick-pediatrics', icon: 'baby', tone: 'plain' },
  { to: '/scores', testId: 'quick-scores', icon: 'chart', tone: 'plain' },
  { to: '/guides', testId: 'quick-guides', icon: 'book', tone: 'plain' },
];
const TONE = { primary: 'bg-primary text-primary-fg', dark: 'bg-fg text-bg', plain: 'border border-border bg-surface-2 hover:border-primary' } as const;

export default function Home() {
  const { t, i18n } = useTranslation();
  const therapyCopy = useTherapyCopy();
  const cover = homeCoverCopy[i18n.resolvedLanguage as keyof typeof homeCoverCopy] ?? homeCoverCopy.en;
  const navigate = useNavigate();
  const openSearch = useToolSearchOpener();
  const theme = useTheme();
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
    <div className={`ux-home space-y-8${clinicalMinimal ? ' clinical-minimal-preview' : ''}`}>
      <button type="button" onClick={openSearch} data-testid="home-global-search" aria-haspopup="dialog"
        className="ux-search flex min-h-12 w-full items-center gap-3 rounded-2xl border border-border bg-surface px-4 text-start text-muted shadow-card transition hover:border-primary">
        <Icon name="search" className="shrink-0" />
        <span className="min-w-0 flex-1 break-words">{t('search.tools')}</span>
        <kbd aria-hidden="true" className="ux-kbd hidden rounded-md border border-border px-1.5 text-xs sm:inline">/</kbd>
      </button>
      <nav aria-label={t('home.clinicalShortcuts')} className="ux-tasks-block space-y-3">
        <div>
          <h2 className="text-lg font-bold">{t('home.tasksTitle')}</h2>
          <p className="ux-aux text-xs text-muted">{t('home.tasksHint')}</p>
        </div>
        <ul className="ux-tasks grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {TASKS.map(task => {
            const label = task.to === '/calculator' ? t('home.openCalculator') : task.to === '/clinical-note' ? t('nav.clinicalNote') : task.to === '/drugs' ? t('nav.drugs')
              : task.to === '/procedures' ? t('home.procedures') : task.to === '/pediatrics' ? t('home.pediatrics') : task.to === '/scores' ? t('home.scores') : t('home.guides');
            const hint = task.to === '/calculator' ? cover.calcHint : task.to === '/clinical-note' ? cover.noteHint : task.to === '/drugs' ? cover.drugsHint : null;
            return (
              <li key={task.to}>
                <Link to={task.to} data-testid={task.testId} aria-label={task.to === '/calculator' ? label : undefined} aria-describedby={task.to === '/calculator' ? 'quick-calculator-hint' : undefined}
                  className={`ux-task ux-task--${task.tone} flex h-full min-h-[96px] flex-col justify-between gap-2 rounded-2xl p-3.5 shadow-card transition hover:opacity-95 ${TONE[task.tone]}`}>
                  <span className="ux-task-icon"><Icon name={task.icon} size={24} /></span>
                  <span className="ux-task-text min-w-0">
                    <span className="ux-task-label block break-words font-bold leading-snug">{label}</span>
                    {hint && <span id={task.to === '/calculator' ? 'quick-calculator-hint' : undefined} className="ux-task-hint mt-0.5 block text-xs opacity-80">{hint}</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="ux-more flex flex-wrap items-center gap-2">
          <span className="ux-more-label text-xs font-semibold uppercase tracking-wide text-muted">{cover.more}</span>
          <Link to="/clinical-note#treatment" className="ux-chip btn-ghost">{therapyCopy.navigationTreatment}</Link>
          {import.meta.env.DEV && <Link to="/treatment-plans" className="ux-chip btn-ghost" data-testid="home-treatment-plans">{cover.adultPlans}</Link>}
          <Link to="/corticosteroids" className="ux-chip btn-ghost">{t('home.corticosteroids')}</Link>
          <Link to="/insulin-uci" className="ux-chip btn-ghost">{t('home.insulinSimulation')}</Link>
          <Link to="/blood-gas" className="ux-chip btn-ghost">{t('home.bloodGasReview')}</Link>
          <Link to="/clinical" className="ux-chip btn-ghost">{t('home.conditions')}</Link>
        </div>
      </nav>
      <QuickAccess />
      <section aria-labelledby="home-title" className="ux-intro rounded-2xl border border-border bg-surface p-4 sm:p-6">
        <div className={clinicalMinimal ? undefined : 'ux-intro-grid'}>
          <div className="ux-intro-head">
          {clinicalMinimal ? <ClinicalMinimalIntro /> : <>
            <p className="section-title">{t('home.eyebrow')}</p>
            <h1 id="home-title" className="mt-1 text-xl font-extrabold tracking-tight sm:text-3xl">
              {t('home.title')}
            </h1>
            <p className="ux-intro-sub mt-1 max-w-2xl text-sm text-muted sm:text-base">{t('home.subtitle')}</p>
          </>}
          </div>
          <div className="ux-intro-search">
          <p id="home-search-hint" className="mt-5 text-sm text-muted">{t('search.hint')}</p>
          <form role="search" aria-label={t('search.label')} onSubmit={onSubmit} className="ux-drugsearch mt-5 flex max-w-2xl gap-2">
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
          <div className="ux-intro-links mt-4 flex flex-wrap gap-2">
            <Link to="/drugs" className="btn-ghost">
              <Icon name="pill" size={18} /> {t('home.browseDrugs', { count: drugs.length })}
            </Link>
            {import.meta.env.VITE_INDIVIDUAL_INSTALLATION !== '1' && <Link to="/t06-lab" className="btn-ghost">{t('home.t06Lab')}</Link>}
          </div>
          </div>
        </div>
      </section>
      <HomeCover theme={theme} motto={cover.agentsMotto} labels={[t('home.openCalculator'), t('nav.clinicalNote'), t('nav.drugs'), t('home.scores'), t('home.guides'), t('home.procedures')]} />

      <section aria-labelledby="flow-title" data-testid="shift-flow" className="ux-flow-block">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="flow-title" className="text-lg font-bold">{cover.flowTitle}</h2>
          <span className="ux-aux text-xs text-muted">{cover.flowNote}</span>
        </div>
        <ol className="ux-flow grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {([['fast', '/fast', 'partial'], ['note', '/clinical-note', 'available'], ['treatment', '/acute-medications', 'partial'], ['discharge', '/pediatrics', 'partial'], ['tests', '/clinical-note?tab=mcdt', 'partial']] as const).map(([key, to, status], index) => (
            <li key={key}>
              <Link to={to} data-testid={`flow-${key}`} className="ux-step flex h-full min-h-[88px] flex-col justify-between gap-2 rounded-2xl border border-border bg-surface p-3.5 transition hover:border-primary">
                <span className="ux-step-head flex items-center justify-between gap-2">
                  <span className="ux-step-title font-bold"><span className="ux-step-num me-1.5 text-muted">{index + 1}</span>{cover[key][0]}</span>
                  <span data-status={status} className={`ux-status shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${status === 'available' ? 'bg-primary/15 text-primary' : 'bg-surface-2 text-muted'}`}><span className="ux-status-dot" aria-hidden="true" />{status === 'available' ? cover.available : cover.partial}</span>
                </span>
                <span className="ux-step-desc text-xs text-muted">{cover[key][1]}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="cat-title" className="ux-cats">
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
                  className="ux-cat card group flex items-center gap-4 p-4 transition hover:border-primary/60 sm:p-5"
                  data-testid={`category-${g.id}`}
                >
                  <span className={`ux-cat-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${accent}`}>
                    <Icon name={GROUP_ICON[g.key] ?? 'pill'} size={24} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{t(`groups.${g.key}.title`)}</span>
                    <span className="block text-sm text-muted">{t(`groups.${g.key}.desc`)}</span>
                    <span className="ux-cat-count mt-1 block text-xs font-semibold text-primary">{t('home.drugCount', { count })}</span>
                  </span>
                  <Icon name="chevronRight" className="ux-chev shrink-0 text-muted group-hover:text-primary" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="references-title" className="ux-refs">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 id="references-title" className="text-lg font-bold">
            {t('home.referenceGuides')}
          </h2>
          <span className="ux-aux text-xs text-muted">{t('home.referenceScope')}</span>
        </div>
        <ul className="ux-ref-list grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {REFERENCE_GROUPS.map((g) => (
            <li key={g.id}>
              <Link to={`/clinical?bundle=${encodeURIComponent(g.bundle)}`} data-testid={`reference-group-${g.id}`} className="ux-ref flex min-h-[60px] items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 hover:border-primary">
              <span className="min-w-0">
                <span className="ux-ref-title block font-semibold leading-snug text-fg/80">{t(`groups.${g.key}.title`)}</span>
                <span className="ux-ref-count block text-xs text-muted">{t('home.referenceCount', { count: g.count })}</span>
              </span>
              <span className="ux-ref-open shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-muted">
                {t('home.openReferences')}
                {theme.managed && <Icon name="chevronRight" size={16} className="ux-chev" />}
              </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
