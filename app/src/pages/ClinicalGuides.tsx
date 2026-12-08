import { AuditGuide } from '../clinical-guides/AuditGuide';
import {infectionTerms} from '../clinical-guides/Empiric';
import {guideReview,imageGuideTitle} from '../clinical-guides/guideReview';
import frenchTitles from '../clinical-guides/titles.fr.json';
import frenchControls from '../clinical-guides/guideControls.fr.json';
import decisionPaths from '../clinical-guides/decisionPaths.json';
import { hasFlow, urgent } from '../clinical-guides/flowRegistry';
import { useTranslation } from 'react-i18next';
import { GuideReader } from '../clinical-guides/GuideReader';
import titles from '../clinical-guides/titles.json';
function nameOf(g: CanonicalGuide, lang:string) {
  const imageTitle=imageGuideTitle(g.id,lang);
  if(imageTitle)return imageTitle;
  const reviewCopy=guideReview(g.id,lang);
  if(reviewCopy) return reviewCopy.title;
  if(lang==='fr') return frenchTitles[g.id as keyof typeof frenchTitles];
  return titles[g.id as keyof typeof titles]?.[['es','pt'].indexOf(lang)] ?? g.title;
}
import { EvidenceStatusPill as StatusPill } from '../components/EvidenceStatusPill';
import { CatalogEmptyState } from '../components/CatalogEmptyState';
import { useClinicalUi } from '../i18n/useClinicalUi';
import { useReferencesChrome } from './referencesChrome';
import CountryReferences from '../components/CountryReferences';
import { useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { HTML_LANG, copyFor, coveredLang } from '../direct-access/copy';
import { clinicalGuides, getClinicalGuide } from '../clinical-guides/guides';
import { canonicalGuides, getCanonicalGuide, type CanonicalGuide } from '../clinical-guides/canonical';
import { Icon } from '../components/Icon';
import { ResuscitationCircuits, ResuscitationShortcut } from '../components/ResuscitationCircuits';
import { ChestPainCircuits } from '../components/ChestPainCircuits';
import { IvAntihypertensiveReference } from '../components/IvAntihypertensiveReference';

type GuideStatus = 'green' | 'yellow' | 'red';

export default function ClinicalGuides() {
  const { id } = useParams();
  const { i18n } = useTranslation();
  const lang = i18n.resolvedLanguage ?? 'en';
  const fr = lang==='fr';
  const shortcuts:Record<string,string[]> = {
    'vf-pvt':['Fibrillation ventriculaire / tachycardie ventriculaire sans pouls','Arrêt cardiaque avec rythme défibrillable'],
    'asystole-pea':['Asystolie / activité électrique sans pouls','Arrêt cardiaque avec rythme non défibrillable'],
    coma:['Coma et troubles de la conscience','Évaluation et priorités initiales']
  };
  const pt = lang === 'pt';
  const es = lang === 'es';
  const tr = (spanish:string, portuguese:string, english:string) => fr ? frenchControls[spanish as keyof typeof frenchControls] : pt ? portuguese : es ? spanish : english;
  const quickPt:Record<string,[string,string]>={
    'vf-pvt':['FV / TV sem pulso','Paragem cardíaca com ritmo desfibrilhável'],
    'asystole-pea':['Assistolia / AESP','Paragem cardíaca com ritmo não desfibrilhável'],
    coma:['Coma e alteração da consciência','Avaliação inicial e prioridades na urgência']
  };
  const ui = useClinicalUi();
  const baseChrome = useReferencesChrome().guides;
  const chrome = fr ? {eyebrow:'Bibliothèque',title:'Guides cliniques',intro:'{{count}} modules · traductions en cours de révision',quick:'Accès rapide'} : baseChrome;
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<'all' | 'algorithm' | 'guide' | 'procedure'>('all');
  const quickGuide = useMemo(() => (id ? getClinicalGuide(id) : undefined), [id]);
  const canonicalGuide = useMemo(() => (id ? getCanonicalGuide(quickGuide?.sourceModule ?? id) : undefined), [id, quickGuide]);
  const sheetRef = useRef<HTMLDivElement>(null);

  const filteredCanonical = useMemo(() => {
    const q = query.trim().toLowerCase();
    return canonicalGuides.filter((guide) => {
      const matchesFormat = formatFilter === 'all' || guide.format === formatFilter;
      const matchesQuery = !q || [guide.id, guide.id==='empiric-antibiotics'?infectionTerms:'', nameOf(guide,lang), guide.title, guide.bundle, guide.body].some((value) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(q.normalize('NFD').replace(/[\u0300-\u036f]/g,'')));
      return matchesFormat && matchesQuery;
    });
  }, [query, formatFilter, lang]);

  const printGuide = () => window.print();

  const openFullscreen = async () => {
    const el = sheetRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    await el.requestFullscreen();
  };

  if (!id) {
    return (
      <div className="space-y-8">
        <div>
          <p className="section-title">{chrome.eyebrow}</p>
          <h1 className="catalog-title mt-2">{chrome.title}</h1>
          <p className="mt-2 max-w-3xl text-muted">
            {chrome.intro.replace('{{count}}', String(canonicalGuides.length))}
          </p>
        </div>

        <section>
          <h2 className="mb-3 text-xl font-bold">{chrome.quick}</h2>
          <p className="mb-3 text-sm text-muted">{fr?'La recherche et le filtre concernent tous les modules cliniques.':ui('La búsqueda y el filtro se aplican a «Todos los módulos clínicos».')}</p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {clinicalGuides.map((g) => (
              <Link key={g.id} to={`/guides/${g.id}`} className="card p-5 transition hover:border-primary/60">
                <div className="flex items-start justify-between gap-3">
                  <Icon name="book" className="text-primary" />
                  <StatusPill status={g.status} />
                </div>
                <h3 className="mt-4 text-xl font-bold">{fr?shortcuts[g.id]?.[0]:pt?quickPt[g.id]?.[0]??g.title:g.title}</h3>
                <p className="mt-1 text-sm text-muted">{fr?shortcuts[g.id]?.[1]:pt?quickPt[g.id]?.[1]??g.subtitle:g.subtitle}</p>
                <p className="mt-4 text-xs text-muted">{tr('Fuente','Fonte','Source')} · {fr?frenchTitles[g.sourceModule as keyof typeof frenchTitles]:titles[g.sourceModule as keyof typeof titles]?.[['es','pt'].indexOf(lang)]??g.sourceModule}</p>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">{tr('Todos los módulos clínicos','Todos os módulos clínicos','All clinical modules')}</h2>
              <p role="status" aria-live="polite" aria-atomic="true" className="text-sm text-muted">{ui('{{count}} de {{total}} módulos', { count: filteredCanonical.length, total: canonicalGuides.length })}</p>
            </div>
            <div className="flex w-full max-w-2xl flex-col gap-2 sm:flex-row">
              <label className="min-w-0 sm:w-52">
                <span className="sr-only">{tr('Filtrar formato','Filtrar formato','Filter format')}</span>
                <select className="input" value={formatFilter} onChange={(event) => setFormatFilter(event.target.value as typeof formatFilter)}>
                  <option value="all">{tr('Todos los formatos','Todos os formatos','All formats')}</option>
                  <option value="algorithm">{tr('Algoritmo 1 página','Algoritmo de 1 página','Single-page algorithm')}</option>
                  <option value="guide">{tr('Guía 2–4 páginas','Guia de 2–4 páginas','2–4 page guide')}</option>
                  <option value="procedure">{tr('Procedimiento ilustrado','Procedimento ilustrado','Illustrated procedure')}</option>
                </select>
              </label>
              <label className="min-w-0 flex-1">
                <span className="sr-only">{tr('Buscar guía clínica','Pesquisar guia clínico','Search clinical guides')}</span>
                <input
                  ref={searchRef}
                  className="input"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={tr('Buscar: sepsis, coma, hiperpotasemia, pediatría…','Pesquisar sépsis, coma, hipercaliemia…','Search sepsis, coma, hyperkalemia…')}
                />
              </label>
            </div>
          </div>
          {filteredCanonical.length === 0 && <CatalogEmptyState resetFilters onReset={() => { setQuery(''); setFormatFilter('all'); searchRef.current?.focus(); }} />}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filteredCanonical.map((guide) => (
              <Link key={guide.id} to={`/guides/${guide.id}`} className="card p-4 transition hover:border-primary/60">
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block break-words font-bold">{nameOf(guide,lang)}</span>
                    {!es&&!pt&&!fr&&<span className="sr-only">{guide.id}</span>}
                    <span className="mt-2 inline-flex rounded-full bg-surface-2 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-muted">
                      {guide.format === 'algorithm' ? tr('Algoritmo','Algoritmo','Algorithm') : guide.format === 'procedure' ? tr('Procedimiento','Procedimento','Procedure') : tr('Guía','Guia','Guide')}
                    </span>
                  </span>
                  <StatusPill status={guide.status} />
                </div>
                {!es&&!pt&&!fr&&<p className="sr-only">{guide.bundle}</p>}
              </Link>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (!quickGuide && !canonicalGuide) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">{tr('Guía no encontrada','Guia não encontrado','Guide not found')}</h1>
        <Link to="/guides" className="btn-ghost">{tr('Volver a guías','Voltar aos guias','Back to guides')}</Link>
      </div>
    );
  }

  const path=import.meta.env.DEV && (lang==='pt'||lang==='es') && canonicalGuide ? decisionPaths[canonicalGuide.id as keyof typeof decisionPaths] : undefined;
  const auditLabels:Record<string,string>={"es": "Auditoría lingüística", "pt": "Auditoria linguística", "en": "Language review", "fr": "Révision linguistique", "it": "Revisione linguistica", "de": "Sprachprüfung", "ru": "Проверка перевода", "zh": "翻译审核", "ja": "翻訳の確認", "ko": "번역 검토", "ar": "مراجعة الترجمة", "hi": "अनुवाद समीक्षा", "tr": "Çeviri incelemesi", "id": "Tinjauan terjemahan"};
  const reviewCopy=guideReview(canonicalGuide?.id,lang);
  const auditEnabled=import.meta.env.DEV && !!document.querySelector('meta[name="emergency-local-review"][content="synthetic-only"]');
  if(auditEnabled && canonicalGuide && new URLSearchParams(window.location.search).get('audit')==='1'){
    return <AuditGuide key={lang} lang={lang} id={canonicalGuide.id}/>;
  }
  const diagram = canonicalGuide && (fr||canonicalGuide.id==='sedoanalgesia'||hasFlow(canonicalGuide.id,lang)||urgent(canonicalGuide.id)||!!path);
  const title = fr && quickGuide ? shortcuts[quickGuide.id]?.[0] : pt && quickGuide ? ({'vf-pvt':'FV / TV sem pulso','asystole-pea':'Assistolia / AESP','coma':'Coma e alteração da consciência'}[quickGuide.id] ?? quickGuide.title) : quickGuide?.title ?? (canonicalGuide ? nameOf(canonicalGuide,lang) : id);
  const subtitle = fr ? 'Repères cliniques · simulation' : diagram ? tr('Consulta rápida · algoritmo visual','Consulta rápida · algoritmo visual','Quick guide') : quickGuide?.subtitle ?? tr('Guía clínica exportable','Guia clínico para exportação','Printable clinical guide');
  const status = (quickGuide?.status ?? canonicalGuide?.status ?? 'yellow') as GuideStatus;
  const sourceModule = quickGuide?.sourceModule ?? canonicalGuide?.id ?? id;
  const sourcePath = quickGuide?.sourcePath ?? canonicalGuide?.sourcePath ?? '';
  const reviewedAt = path?.checked ?? (fr?undefined:quickGuide?.reviewedAt) ?? tr('según repositorio actual','conforme o repositório atual','current repository');
  const format = quickGuide ? 'algorithm' : (canonicalGuide?.format ?? 'guide');
  const formatLabel = fr ? 'Fiche de révision' : diagram ? tr('Algoritmo visual','Algoritmo visual','Flowchart') : quickGuide ? tr('Algoritmo rápido + módulo completo','Algoritmo rápido e módulo completo','Quick algorithm and full module') : format === 'algorithm' ? tr('Algoritmo','Algoritmo','Algorithm') : format === 'procedure' ? tr('Procedimiento','Procedimento','Procedure') : tr('Guía clínica','Guia clínico','Clinical guide');

  return (
    <div className="guide-page space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <BackToDirectAccess lang={lang} />
          <Link to="/guides" className="btn-ghost">{reviewCopy?.back??tr('← Guías','← Guias','← Guides')}</Link>
        </div>
        <div className="flex flex-wrap gap-2">
        {auditEnabled && canonicalGuide && auditLabels[lang] &&
          <Link className="btn-ghost" data-testid="audit-inline" to={`/guides/${canonicalGuide.id}?reviewLang=${lang}&audit=1`}>{auditLabels[lang]} · PDF</Link>}
        {canonicalGuide?.id === 'arrhythmias-cardiac-arrest' && <ResuscitationShortcut />}
          {import.meta.env.DEV && canonicalGuide && auditLabels[lang] && window.location.hostname==='127.0.0.1' &&
            <a className="btn-ghost" target="_blank" rel="noopener noreferrer" href={`http://127.0.0.1:5192/?view=single#${lang}/${canonicalGuide.id}`}>{auditLabels[lang]} ↗</a>}
          <button type="button" className="btn-ghost" onClick={openFullscreen}>{reviewCopy?.fullscreen??tr('Pantalla completa','Ecrã inteiro','Full screen')}</button>
          <button type="button" className="btn-primary" onClick={printGuide}>{reviewCopy?.print??tr('Imprimir / guardar PDF','Imprimir / guardar PDF','Print / save PDF')}</button>
        </div>
      </div>

      <div ref={sheetRef} className={`clinical-guide-sheet guide-format-${format} rounded-2xl border border-border bg-white p-5 text-slate-950 shadow-card sm:p-7`}>
        {reviewCopy?<header className="border-b-4 border-sky-700 pb-4"><h1 className="text-3xl font-black">{reviewCopy.title}</h1><p>{reviewCopy.warning}</p></header>:<header className="border-b-4 border-sky-700 pb-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-700">{tr('Emergency · guía clínica','Emergency · guia clínico','Emergency · clinical guide')}</p>
              <h1 className="mt-1 text-3xl font-black tracking-tight">{title}</h1>
              <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
            </div>
            <span className="rounded-lg border px-3 py-1 text-sm font-bold">{tr('Estado de la fuente','Estado da fonte','Source status')} · {status==='green'?tr('Verde','Verde','Green'):status==='yellow'?tr('Amarillo','Amarelo','Yellow'):tr('Rojo','Vermelho','Red')}</span>
          </div>
          <div className="mt-3 grid gap-1 text-xs text-slate-600 sm:grid-cols-2">
            <p hidden><strong>{tr('Módulo fuente:','Módulo de origem:','Source module:')}</strong> {sourceModule}</p>
            <p><strong>{tr('Revisión:','Revisão:','Review:')}</strong> {reviewedAt}</p>
            <p><strong>{tr('Formato:','Formato:','Format:')}</strong> {formatLabel}</p>
          </div>
        </header>}

        {import.meta.env.DEV&&canonicalGuide&&['es','pt'].includes(lang)&&id!=='asystole-pea'&&<nav className="no-print flex flex-wrap gap-2 py-2" data-testid="guide-actions">
          <Link className="btn-ghost" to={'/acute-medications?guide='+canonicalGuide.id}>{lang==='pt'?'Abrir em farmacologia aguda':'Abrir en farmacología aguda'}</Link>
          {['sepsis-shock','soft-tissue-infections','cns-infection','acute-abdomen','emergency-infectious-diseases'].includes(canonicalGuide.id)&&<Link className="btn-ghost" to="/guides/empiric-antibiotics">{lang==='pt'?'Antibióticos por foco':'Antibióticos por foco'}</Link>}
        </nav>}
        {quickGuide && !diagram ? (
          <>
            <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {quickGuide.steps.map((step) => (
                <article key={step.title} className="break-inside-avoid rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <h2 className="text-sm font-extrabold text-sky-800">{step.title}</h2>
                  <p className="mt-1 text-sm leading-snug text-slate-800">{step.body}</p>
                </article>
              ))}
            </section>
            <section className="mt-5 grid gap-4 md:grid-cols-2">
              <div className="break-inside-avoid rounded-xl border-2 border-red-300 bg-red-50 p-4">
                <h2 className="font-extrabold text-red-800">{tr('STOP · puntos de alerta','Pontos de alerta','Warning signs')}</h2>
                <ul className="mt-2 list-disc space-y-1 ps-5 text-sm text-red-950">
                  {quickGuide.stopPoints.map((point) => <li key={point}>{point}</li>)}
                </ul>
              </div>
              <div className="break-inside-avoid rounded-xl border-2 border-emerald-300 bg-emerald-50 p-4">
                <h2 className="font-extrabold text-emerald-800">{tr('Confirmación','Confirmação','Confirmation')}</h2>
                <ul className="mt-2 list-disc space-y-1 ps-5 text-sm text-emerald-950">
                  {quickGuide.confirmation.map((point) => <li key={point}>{point}</li>)}
                </ul>
              </div>
            </section>
          </>
        ) : null}


        {canonicalGuide ? <GuideReader hideEnergy={id==='asystole-pea'} guide={canonicalGuide} lang={lang} /> : null}
        <CountryReferences key={id} moduleId={id} />
        {canonicalGuide?.id === 'arrhythmias-cardiac-arrest' ? <ResuscitationCircuits base="/guides" /> : null}
        {canonicalGuide && <ChestPainCircuits moduleId={canonicalGuide.id} base="/guides" />}
        {canonicalGuide && <IvAntihypertensiveReference moduleId={canonicalGuide.id} />}

        <footer className="mt-5 border-t border-slate-300 pt-3 text-[10px] leading-relaxed text-slate-600">
          {quickGuide && !diagram ? <p><strong>{tr('Referencias:','Referências:','References:')}</strong> {quickGuide.references.join(' · ')}</p> : null}
          <p><span hidden>{sourcePath}</span>{reviewCopy?.warning??tr('El PDF no sustituye la revisión médica local.','O PDF não substitui a revisão médica local.','The PDF requires local medical review.')}</p>
        </footer>
      </div>
    </div>
  );
}

/** Return link to the direct-access search (#209), restoring its query and filters, in the language the search was shown in. */
function BackToDirectAccess({ lang }: { lang: string }) {
  const state = useLocation().state as { directAccess?: unknown; ui?: unknown; directAccessQuery?: unknown; directAccessChoice?: unknown } | null;
  const target = typeof state?.directAccess === 'string' && state.directAccess.startsWith('/direct-access') ? state.directAccess : null;
  if (!target) return null;
  const uiLang = coveredLang(typeof state?.ui === 'string' ? state.ui : '') ?? coveredLang(lang) ?? 'es';
  // The query and an explicit language choice go back in history state only (never in the URL).
  const back = { directAccessQuery: typeof state?.directAccessQuery === 'string' ? state.directAccessQuery : '', directAccessChoice: state?.directAccessChoice ?? null };
  return <Link to={target} state={back} className="btn-ghost" lang={HTML_LANG[uiLang]} data-testid="guide-back-direct-access">{copyFor(uiLang)('backToSearch')}</Link>;
}
