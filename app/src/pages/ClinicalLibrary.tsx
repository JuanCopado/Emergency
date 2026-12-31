import {infectionTerms} from '../clinical-guides/Empiric';
import {guideReview,imageGuideTitle} from '../clinical-guides/guideReview';
import {levelLabel} from '../clinical-guides/levelLabel';
import { EvidenceStatusPill as StatusPill } from '../components/EvidenceStatusPill';
import { CatalogEmptyState } from '../components/CatalogEmptyState';
import { useClinicalUi } from '../i18n/useClinicalUi';
import { useReferencesChrome } from './referencesChrome';
import CountryReferences from '../components/CountryReferences';
import { useTranslation } from 'react-i18next';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { canonicalGuides, getCanonicalGuide, type CanonicalGuide } from '../clinical-guides/canonical';
import { getRelatedProcedures } from '../clinical-guides/relatedProcedures';
import { ResuscitationCircuits, ResuscitationShortcut } from '../components/ResuscitationCircuits';
import { ChestPainCircuits } from '../components/ChestPainCircuits';
import { IvAntihypertensiveReference } from '../components/IvAntihypertensiveReference';

import {GuideReader} from '../clinical-guides/GuideReader';
import frenchTitles from '../clinical-guides/titles.fr.json';
import titles from '../clinical-guides/titles.json';
import frenchAxes from '../clinical-guides/axes.fr.json';
import axes from '../clinical-guides/axes.json';
const fold=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export default function ClinicalLibrary() {
  const { id } = useParams();
  const ui = useClinicalUi();
  const { t,i18n } = useTranslation();
  const baseChrome = useReferencesChrome().library;
  const chrome = i18n.resolvedLanguage==='fr'?{eyebrow:'Bibliothèque clinique',title:'Pathologies et modules',intro:'Repères de simulation et sources en cours de révision.',search:'Rechercher une pathologie ou un module'}:baseChrome;
  const searchRef = useRef<HTMLInputElement>(null);

  const lang=i18n.resolvedLanguage??'en';
  const fr=lang==='fr';
  const idx=['es','pt'].indexOf(lang);
  const name = useCallback((g:CanonicalGuide)=>imageGuideTitle(g.id,lang)??guideReview(g.id,lang)?.title??(fr?frenchTitles[g.id as keyof typeof frenchTitles]:titles[g.id as keyof typeof titles]?.[idx]??g.title), [fr, idx, lang]);
  const topics = useCallback((g:CanonicalGuide)=>fr?frenchAxes[g.id as keyof typeof frenchAxes].join(' · '):axes[g.id as keyof typeof axes]?.[idx]?.join(' · ')??'', [fr, idx]);
  const [params] = useSearchParams();
  const children = params.get('population')==='children';
  const pediatric=(id:string)=>id.startsWith('pediatric-')||['febrile-infant-0-90-days','bronchiolitis','croup'].includes(id);
  const copy=(es:string,pt:string,en:string)=>fr?({'Pediatría':'Pédiatrie','Tratamientos pediátricos por diagnóstico':'Traitements pédiatriques par diagnostic','Todas las guías':'Tous les guides'} as Record<string,string>)[es]:lang==='es'?es:lang==='pt'?pt:en;
  const bundle = params.get('bundle');
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const guide = useMemo(() => (id ? getCanonicalGuide(id) : undefined), [id]);
  const related = useMemo(() => (guide ? getRelatedProcedures(guide) : []), [guide]);

  const filtered = useMemo(() => {
    const q = fold(query.trim()).replace('abdomen','abdom');
    return canonicalGuides.filter((item) =>
      (!children || pediatric(item.id)) && (!bundle || item.bundle===bundle) && (!q || [name(item), item.id==='empiric-antibiotics'?infectionTerms:'', topics(item), item.id, item.title, item.bundle, item.body].some((value) => fold(value).includes(q))),
    );
  }, [query, bundle, children, name, topics]);

  const openFullscreen = async () => {
    if (!sheetRef.current) return;
    if (document.fullscreenElement) await document.exitFullscreen();
    else await sheetRef.current.requestFullscreen();
  };

  if (!id) {
    return (
      <div className="space-y-6">
        <div>
          <p className="section-title">{chrome.eyebrow}</p>
          <h1 className="catalog-title mt-2">{chrome.title}</h1>
          <p className="mt-2 max-w-3xl text-muted">{chrome.intro}</p>
        </div>
        <nav className="flex flex-wrap gap-2">
          <Link className={children?'btn-primary':'btn-ghost'} to="/clinical?population=children" onClick={()=>setQuery('')}>{copy('Pediatría','Pediatria','Paediatrics')} · {canonicalGuides.filter(g=>pediatric(g.id)).length}</Link>
          <Link className="btn-ghost" to="/pediatrics">{copy('Tratamientos pediátricos por diagnóstico','Tratamentos pediátricos por diagnóstico','Paediatric treatments by diagnosis')}</Link>
          {children && <Link className="btn-ghost" to="/clinical" onClick={()=>setQuery('')}>{copy('Todas las guías','Todos os guias','All guides')}</Link>}
        </nav>
        {bundle && <Link to="/clinical" className="btn-ghost">{t('home.allReferenceGuides')}</Link>}
        <input ref={searchRef} aria-label={chrome.search} className="input max-w-xl" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`${chrome.search}…`} />
        <p role="status" aria-live="polite" aria-atomic="true" className="text-sm text-muted">{ui('{{count}} de {{total}} módulos', { count: filtered.length, total: canonicalGuides.length })}</p>
        {filtered.length === 0 && <CatalogEmptyState onReset={() => { setQuery(''); searchRef.current?.focus(); }} />}
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {(children || showAll || query.trim() ? filtered : filtered.slice(0, 24)).map((item) => (
            <Link key={item.id} to={`/clinical/${item.id}`} className="card p-4 transition hover:border-primary/60">
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0 font-bold">{name(item)}</span>
                <div className="min-w-0 text-end">
                  <StatusPill status={item.status} />
                  {item.lastChecked && <time className="block text-xs text-muted" dateTime={item.lastChecked}>{t('source.lastChecked')} · <bdi dir="ltr">{item.lastChecked}</bdi></time>}
                </div>
              </div>
              <p className="mt-2 text-xs text-muted">{topics(item)}</p>
            </Link>
          ))}
        </div>
        {!children && !showAll && !query.trim() && filtered.length > 24 && <button type="button" className="btn-ghost min-h-11" onClick={() => setShowAll(true)}>{ui('Ver las {{n}} restantes', { n: filtered.length - 24 })}</button>}
      </div>
    );
  }

  if (!guide) {
    return <div className="space-y-4"><h1 className="text-2xl font-bold">Módulo no encontrado</h1><Link to="/clinical" className="btn-ghost">Volver</Link></div>;
  }

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link to="/clinical" className="btn-ghost">← {fr?'Pathologies':lang==="pt"?"Patologias":"Patologías"}</Link>
        <div className="flex flex-wrap gap-2">
          {guide.id === 'arrhythmias-cardiac-arrest' && <ResuscitationShortcut />}
          <Link to={`/guides/${guide.id}`} className="btn-primary">{fr?'Guide':guide.format === 'algorithm' ? 'Algoritmo' : lang==='pt'?'Guia':'Guía'}</Link>
          <button type="button" className="btn-ghost" onClick={openFullscreen}>{fr?'Plein écran':lang==="pt"?"Ecrã inteiro":"Pantalla completa"}</button>
          <button type="button" className="btn-ghost" onClick={() => window.print()}>{fr?'Imprimer / PDF':'PDF / imprimir'}</button>
          <a href="#related-procedures" className="btn-ghost">{fr?'Procédures associées':lang==="pt"?"Procedimentos relacionados":"Procedimientos relacionados"}</a>
        </div>
      </div>

      <div ref={sheetRef} className="clinical-module-sheet rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-7">
        <header className="border-b border-border pb-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="section-title">Emergency · {fr?'module clinique':'módulo clínico'}</p>
              <h1 className="mt-1 text-3xl font-black tracking-tight">{name(guide)}</h1>
              <p className="mt-2 text-sm text-muted">{topics(guide)}</p>
            </div>
            <div className="min-w-0 text-end">
              <StatusPill status={guide.status} />
              {guide.lastChecked && <time className="block text-xs text-muted" dateTime={guide.lastChecked}>{t('source.lastChecked')} · <bdi dir="ltr">{guide.lastChecked}</bdi></time>}
            </div>
          </div>
        </header>

        <GuideReader key={"reader-"+guide.id} guide={guide} lang={lang}/>
        <CountryReferences key={guide.id} moduleId={guide.id} />
        {guide.id === 'arrhythmias-cardiac-arrest' ? <ResuscitationCircuits base="/clinical" /> : null}
        <ChestPainCircuits moduleId={guide.id} base="/clinical" />
        <IvAntihypertensiveReference moduleId={guide.id} />

        <section id="related-procedures" className="mt-7 border-t border-border pt-5">
          <h2 className="text-xl font-bold">{fr?'Procédures associées':lang==="pt"?"Procedimentos relacionados":"Procedimientos relacionados"}</h2>
          <p className="mt-1 text-sm text-muted">{fr?'Consulter la fiche complète avant de réaliser la procédure.':lang==='pt'?'Consultar a ficha completa antes de realizar o procedimento.':'Consultar la ficha completa antes de realizar el procedimiento.'}</p>
          {related.length ? (
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {related.map((proc) => (
                <Link key={proc.id} to={`/procedures/${proc.id}`} className="rounded-xl border border-border bg-surface-2 p-3 hover:border-primary">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold">{proc.name}</p>
                      <p className="mt-1 text-xs text-muted">{proc.family}</p>
                    </div>
                    <span className="rounded-full border border-border px-2 py-1 text-[10px] font-bold">{levelLabel(proc.level,lang)}</span>
                  </div>
                </Link>
              ))}
            </div>
          ) : <p className="mt-3 text-sm text-muted">{fr?'Aucune procédure associée.':lang==='pt'?'Sem procedimentos associados.':'Sin procedimientos asociados.'}</p>}
        </section>

        <footer className="mt-6 border-t border-border pt-3 text-xs text-muted">
          {fr?'L’exportation nécessite une validation clinique locale.':lang==='pt'?'A exportação requer revisão clínica local.':'La exportación requiere revisión clínica local.'}
        </footer>
      </div>
    </div>
  );
}
