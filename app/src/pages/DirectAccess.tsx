import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { searchDirect, type DirectEntry, type PopulationFilter } from '../direct-access/catalog';
import { COVERED_LANGS, HTML_LANG, UI_PARAM, baseLang, copyFor, copyTable, coveredLang, languageLabel, type Copy, type CoveredLang } from '../direct-access/copy';
import guideLanguageCopy from '../clinical-guides/guideLanguageCopy.json';

const MAX_RESULTS = 30;

/**
 * Direct access by condition, syndrome or symptom (#209). It only navigates to plans, guides and procedure sheets
 * that already exist. The interface follows the active language in es, pt-PT and en; any other locale gets an
 * explicit language choice (never a silent fallback). Plan and procedure content stays in its source language.
 */
export default function DirectAccess({ plansAvailable = import.meta.env.DEV }: { plansAvailable?: boolean }) {
  const { i18n } = useTranslation();
  const active = baseLang(i18n.resolvedLanguage ?? i18n.language);
  // A choice made under an uncovered locale belongs to that locale: switching to another uncovered locale asks again.
  const [chosen, setChosen] = useState<{ locale: string; lang: CoveredLang } | null>(null);
  const lang = coveredLang(active) ?? (chosen?.locale === active ? chosen.lang : null);
  if (!lang) return <LanguageChoice active={active} onChoose={choice => setChosen({ locale: active, lang: choice })} onSwitch={code => void i18n.changeLanguage(code)} />;
  return <DirectAccessBody lang={lang} fallbackFrom={coveredLang(active) ? null : active} plansAvailable={plansAvailable} onReset={() => setChosen(null)} />;
}

function LanguageChoice({ active, onChoose, onSwitch }: { active: string; onChoose: (lang: CoveredLang) => void; onSwitch: (code: string) => void }) {
  const switchCopy = (guideLanguageCopy as Record<string, { switchTo: string }>)[active]?.switchTo;
  const labelOf = languageLabel;
  return <div className="mx-auto max-w-5xl space-y-4 pb-8" data-testid="direct-access-language-choice">
    <h1 className="text-2xl font-bold">{COVERED_LANGS.map((code, index) =>
      <span key={code} lang={HTML_LANG[code]}>{index > 0 && ' · '}{copyTable[code].title}</span>)}</h1>
    <p className="rounded-xl border border-warn p-3 font-semibold">CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false</p>
    <p data-testid="direct-access-language-uncovered">{labelOf(active)} → {COVERED_LANGS.map(labelOf).join(' · ')}</p>
    <ul className="flex flex-wrap gap-2" aria-label={COVERED_LANGS.map(code => copyTable[code].viewIn).join(' / ')}>
      {COVERED_LANGS.map(code => <li key={code}><button type="button" lang={HTML_LANG[code]} className="btn-primary min-h-11"
        data-testid={`direct-access-view-${code}`} onClick={() => onChoose(code)}>{copyTable[code].viewIn}</button></li>)}
    </ul>
    {switchCopy && <ul className="flex flex-wrap gap-2">
      {COVERED_LANGS.map(code => <li key={code}><button type="button" className="btn-ghost min-h-11" data-testid={`direct-access-switch-${code}`}
        onClick={() => onSwitch(code)}>{switchCopy.replace('{{language}}', labelOf(code))}</button></li>)}
    </ul>}
  </div>;
}

function DirectAccessBody({ lang, fallbackFrom, plansAvailable, onReset }: { lang: CoveredLang; fallbackFrom: string | null; plansAvailable: boolean; onReset: () => void }) {
  const t = copyFor(lang);
  const uid = useId();
  const [query, setQuery] = useState('');
  const [population, setPopulation] = useState<PopulationFilter>('todos');
  const results = useMemo(() => searchDirect(query, population), [query, population]);
  const shown = results.slice(0, MAX_RESULTS);
  const short = query.trim().length < 2;
  const status = short ? t('statusShort') : results.length === 0 ? t('statusNone') : results.length > MAX_RESULTS
    ? t('statusTruncated', { count: results.length, shown: MAX_RESULTS }) : results.length === 1 ? t('statusOne') : t('statusMany', { count: results.length });
  return <div className="mx-auto max-w-5xl space-y-5 pb-8" data-testid="direct-access" lang={HTML_LANG[lang]} data-lang={lang}>
    {fallbackFrom && <p role="note" className="rounded-xl border border-border p-3 text-sm" data-testid="direct-access-language-fallback">
      {languageLabel(fallbackFrom)} → <span lang={HTML_LANG[lang]}>{languageLabel(lang)}</span> · <button type="button" className="underline"
        aria-label={COVERED_LANGS.map(code => copyTable[code].viewIn).join(' / ')} onClick={onReset} data-testid="direct-access-language-change">
        {COVERED_LANGS.map(code => code.toUpperCase()).join(' · ')}</button></p>}
    <header className="space-y-2">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      <p>{t('intro')}</p>
      <p className="rounded-xl border border-warn p-3 font-semibold" data-testid="direct-access-governance">{t('governance')}</p>
      <p><Link to="/clinical-note" className="underline" data-testid="direct-access-free-history">{t('freeHistory')}</Link> {t('freeHistoryNote')}</p>
    </header>
    <section className="card space-y-3 p-4" role="search" aria-label={t('searchRegion')}>
      <label htmlFor={`${uid}-q`} className="block font-semibold">{t('searchLabel')}</label>
      <input id={`${uid}-q`} type="search" className="input" value={query} autoComplete="off" enterKeyHint="search"
        placeholder={t('placeholder')} onChange={event => setQuery(event.target.value)} data-testid="direct-access-input" />
      <fieldset className="flex flex-wrap gap-3"><legend className="sr-only">{t('population')}</legend>
        {(['todos', 'adulto', 'pediatrico'] as const).map(value => <label key={value} className="flex min-h-11 items-center gap-2">
          <input type="radio" name={`${uid}-pop`} value={value} checked={population === value} onChange={() => setPopulation(value)} />
          {value === 'todos' ? t('popAll') : value === 'adulto' ? t('popAdult') : t('popPaediatric')}</label>)}
      </fieldset>
      <p role="status" aria-live="polite" className="text-sm text-muted" data-testid="direct-access-status">{status}</p>
    </section>
    {!short && results.length === 0 && <section className="card space-y-2 p-4" data-testid="direct-access-empty">
      <p>{t('emptyBody')}</p>
      <p><Link to="/guides" className="underline">{t('emptyGuides')}</Link> · <Link to="/clinical-note" className="underline">{t('emptyHistory')}</Link></p>
    </section>}
    <ul className="space-y-3" aria-label={t('results')} data-testid="direct-access-results">
      {shown.map(entry => <li key={`${entry.type}-${entry.id}`} className="card space-y-1 p-4" data-type={entry.type} data-id={entry.id}>
        <ResultBody entry={entry} lang={lang} t={t} plansAvailable={plansAvailable} carryChoice={fallbackFrom !== null} />
      </li>)}
    </ul>
  </div>;
}

function ResultBody({ entry, lang, t, plansAvailable, carryChoice }: { entry: DirectEntry; lang: CoveredLang; t: Copy; plansAvailable: boolean; carryChoice: boolean }) {
  // Plan and procedure titles are clinical source content in Spanish: shown untranslated and tagged as such.
  const sourceLang = lang === 'es' ? undefined : 'es';
  if (entry.type === 'plan') return <>
    <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('planCategory')} · {t(`pop_${entry.population}`)}</p>
    {plansAvailable
      ? <Link to={`/treatment-plans?plan=${encodeURIComponent(entry.id)}${carryChoice ? `&${UI_PARAM}=${lang}` : ''}`} lang={sourceLang} className="text-lg font-bold underline" data-testid={`direct-plan-${entry.id}`}>{entry.title}</Link>
      : <p lang={sourceLang} className="text-lg font-bold" data-testid={`direct-plan-${entry.id}`}>{entry.title}</p>}
    <p className="text-sm" data-testid={`direct-plan-status-${entry.id}`}>{t('planStatus')} · {entry.clinicalStatus} · runtime_allowed=false.</p>
    {lang !== 'es' && <p className="text-sm" data-testid={`direct-plan-language-${entry.id}`}>{t('planLanguage')}</p>}
    <p className="text-sm text-muted">{t('planHistoryBlock')}</p>
    {!plansAvailable && <p className="text-sm font-semibold" role="note" data-testid={`direct-plan-unavailable-${entry.id}`}>{t('planUnavailable')}</p>}
    {entry.moduleId
      ? <p className="text-sm"><Link to={`/guides/${entry.moduleId}`} className="underline">{t('relatedGuide')}</Link></p>
      : <p className="text-sm text-muted">{t('noModule')}</p>}
  </>;
  if (entry.type === 'guide') return <>
    <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t(`kind_${entry.kind}`)} · {t(`pop_${entry.population}`)} · {t(`review_${entry.reviewStatus}`)}</p>
    <Link to={`/guides/${entry.id}`} className="text-lg font-bold underline" data-testid={`direct-guide-${entry.id}`}>{entry.titles[lang]}</Link>
    <p className="text-sm">{entry.planKeys.length === 0 ? t('guideOnly') : entry.planKeys.length === 1 ? t('guidePlansOne') : t('guidePlansMany', { count: entry.planKeys.length })}</p>
  </>;
  return <>
    <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('procedureCategory')} · <span lang={sourceLang}>{entry.family}</span></p>
    <Link to={`/procedures/${entry.id}`} lang={sourceLang} className="text-lg font-bold underline" data-testid={`direct-procedure-${entry.id}`}>{entry.title}</Link>
  </>;
}
