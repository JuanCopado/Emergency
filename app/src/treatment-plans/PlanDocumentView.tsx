import {guideLabels} from './guideLabels';
import {useMemo,useState} from 'react';
import {createPortal} from 'react-dom';
import {useTranslation} from 'react-i18next';
import {clinicalText} from './clinicalText';
import {planDescriptor,referenceDocument,type PlanDocument,type PlanFamily} from './planDocument';

function Section({title,items}:{title:string;items:readonly string[]}) {
  if(!items.length)return null;
  return <section className="plan-doc-section"><h3 className="font-bold">{title}</h3>
    <ul className="list-disc ps-5">{items.map(item=><li key={item}>{clinicalText(item)}</li>)}</ul></section>;
}

/** Full structured document. Same content on screen and in print (A4); reference regimens are labelled, never as indication. */
export function PlanDocumentBody({doc}:{doc:PlanDocument}) {
  const groups=[['APLICABLE','Tratamiento aplicable al caso'],['REFERENCIA',doc.mode==='REFERENCIA'?'Alternativas terapéuticas · pautas de referencia (no son indicación para ningún caso)':'Alternativas de referencia · no aplicables hasta resolver pendientes'],
    ['EXCLUIDO','Excluido para este caso']] as const;
  return <article lang="es" className="plan-document space-y-4 [overflow-wrap:anywhere]" data-plan-document={doc.mode} data-plan-key={doc.key}>
    <header className="space-y-1 border-b border-border pb-2">
      <h2 className="text-xl font-bold">{doc.family==='guide'?'PLAN DE REFERENCIA':'PLAN CLÍNICO COMPLETO'} · {clinicalText(doc.title)}</h2>
      <div role="note" className="rounded-xl border-2 border-danger p-3 font-semibold" data-plan-banner>
        {doc.banner.map(line=><p key={line}>{line}</p>)}
      </div>
    </header>
    <section className="plan-doc-section"><h3 className="font-bold">Datos y procedencia</h3>
      <dl className="grid gap-1">{doc.provenance.map(p=><div key={p.label}><dt className="inline font-semibold">{p.label}: </dt><dd className="inline">{p.value}</dd></div>)}</dl></section>
    <Section title="Problema y alcance" items={[...doc.scopeNotes,doc.scope]}/>
    {doc.decisions.length>0&&<section className="plan-doc-section"><h3 className="font-bold">Algoritmo · decisiones y bifurcaciones</h3>
      <ol className="list-decimal space-y-1 ps-5">{doc.decisions.map(d=><li key={d.title+d.detail}><strong>{clinicalText(d.title)}{d.title.endsWith('?')?'':'.'}</strong> {clinicalText(d.detail)}
        {d.branches.length>0&&<span className="block text-sm">Ramas: {d.branches.join(' | ')}</span>}</li>)}</ol></section>}
    <Section title="Algoritmo · actuación inicial, pruebas y soporte" items={doc.algorithm}/>
    <section className="plan-doc-section space-y-3"><h3 className="font-bold">Tratamiento farmacológico y alternativas</h3>
      {groups.map(([group,label])=>{const ts=doc.treatments.filter(t=>t.group===group);if(!ts.length)return null;
        return <div key={group} data-doc-group={group} className="space-y-2"><h4 className="font-semibold">{label}</h4>
          {ts.map(t=><div key={t.id+(t.regimen?.dose??'')} data-doc-treatment={t.id} className={`plan-doc-card rounded-xl border p-3 ${group==='EXCLUIDO'?'border-2 border-danger':'border-border'}`}>
            <p className="font-bold">{group!=='APLICABLE'&&`${group} · `}{clinicalText(t.name)}{t.status!==group&&` · ${t.status}`}</p>
            {t.regimen?<dl className="text-sm">
              <div><dt className="inline font-semibold">Dosis: </dt><dd className="inline">{clinicalText(t.regimen.dose)}</dd></div>
              <div><dt className="inline font-semibold">Vía, frecuencia y duración: </dt><dd className="inline">{clinicalText(t.regimen.route)} · {clinicalText(t.regimen.timing)}</dd></div>
              <div><dt className="inline font-semibold">Preparación y administración: </dt><dd className="inline">{clinicalText(t.regimen.administration)}</dd></div>
              <div><dt className="inline font-semibold">Condición y límites: </dt><dd className="inline">{clinicalText(t.regimen.condition)}</dd></div>
            </dl>:<p className="text-sm">Pauta no trasladada al documento.</p>}
            {t.reasons.length>0&&<ul className="list-disc ps-5 text-sm">{t.reasons.map(r=><li key={r}>{clinicalText(r)}</li>)}</ul>}
            {t.branches.length>0&&<p className="text-sm">Rama(s): {t.branches.join(' | ')}</p>}
            <p className="text-sm">Fuente(s): {t.sources.join(', ')}</p>
          </div>)}</div>;})}
      {!doc.treatments.length&&<p>{doc.family==='guide'?'Las pautas disponibles son de consulta. No se genera una orden farmacológica.':'Sin pauta farmacológica generable sin datos del caso.'}</p>}
    </section>
    <Section title="Vigilancia, enfermería y reevaluación" items={doc.monitoring}/>
    <Section title="Escalada, destino y seguimiento" items={doc.destination}/>
    <Section title="Precauciones y límites" items={doc.precautions}/>
    <Section title="Pendientes" items={doc.pending}/>
    <Section title="Limitaciones de este documento" items={doc.gaps}/>
    <section className="plan-doc-section"><h3 className="font-bold">Fuentes primarias</h3>
      <ul className="list-disc ps-5">{doc.sources.map(s=><li key={s.id}>{s.title} · <a className="underline" href={s.url} target="_blank" rel="noreferrer">{s.url}</a></li>)}</ul>
      <p className="mt-2 text-sm">Versión: {doc.revision}</p></section>
  </article>;
}

/**
 * Shown when a condition opens, before and independently of the form. REFERENCIA only: no case data, printable as a
 * draft. The individual plan keeps its reviewed export route; it is not printed from here.
 */
export const TRANSLATION_PRINT_NOTE='TRADUCCIÓN CLÍNICA PENDIENTE · CLINICAL TRANSLATION PENDING — Se imprime el original en español elegido expresamente; no es una traducción verificada. The Spanish original was printed on explicit request; it is not a verified translation.';

export default function ReferencePlanDocument({family,planKey,title}:{family:PlanFamily;planKey:string;title?:string}) {
  const doc=useMemo(()=>referenceDocument(planDescriptor(family,planKey,title)),[family,planKey,title]);
  return <ReferencePreview doc={doc}/>;
}

export function ReferencePreview({doc,children}:{doc:PlanDocument;children?:React.ReactNode}) {
  const [printing,setPrinting]=useState(false);
  const {i18n}=useTranslation();
  // The clinical content of these plans exists only in Spanish: in any other language it is flagged, never passed off as a translation.
  const untranslated=!(i18n.resolvedLanguage??'es').startsWith('es');
  const lang=(i18n.resolvedLanguage??'es').split('-')[0]||'es';
  const labels=doc.family==='guide'&&untranslated?guideLabels(lang):null;
  if(doc.mode!=='REFERENCIA')return null;
  const print=()=>{
    setPrinting(true);
    document.body.classList.add('print-plan-document');
    const done=()=>{document.body.classList.remove('print-plan-document');setPrinting(false);window.removeEventListener('afterprint',done);};
    window.addEventListener('afterprint',done);
    window.setTimeout(()=>{window.print();},0);
  };
  const algorithm=doc.decisions.length+doc.algorithm.length;
  const runningNotice=`BORRADOR NO VALIDADO · DOCUMENTO DE REFERENCIA · no ejecutable · ${doc.title}${doc.family==='guide'?' · TRADUCCIÓN CLÍNICA PENDIENTE':''}${untranslated?' · ORIGINAL EN ESPAÑOL SIN TRADUCIR · UNTRANSLATED SPANISH ORIGINAL':''}`;
  return <section lang="es" dir="ltr" className="card space-y-3 p-4" aria-label="Documento clínico de referencia" data-testid="reference-plan-document">
    <h2 className="text-lg font-bold">Documento de referencia · algoritmo y alternativas</h2>
    <p className="font-semibold">BORRADOR NO VALIDADO · consultable sin rellenar el formulario · no es una orden médica ni un plan individual.</p>
    {untranslated&&<p role="note" lang="es" className="font-semibold text-warn" data-translation-status="pending">TRADUCCIÓN CLÍNICA PENDIENTE · CLINICAL TRANSLATION PENDING: este documento clínico solo está disponible en su original en español; no es una traducción verificada.</p>}
    <p className="text-sm">{algorithm} pasos de algoritmo · {doc.family==='guide'?'consulta sin prescripción':doc.treatments.length+' pautas de referencia'} · {doc.sources.length} fuentes · {doc.gaps.length} limitaciones declaradas.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn-ghost min-h-9 px-3" data-print-reference onClick={print} lang={labels?lang:'es'} dir="auto">{labels?.printAction??(untranslated?'Imprimir el original en español, sin traducir (A4) · Print the untranslated Spanish original (A4)':'Imprimir / guardar PDF (A4)')}</button>
    </div>
    <details open={doc.family==='guide'&&!untranslated?true:undefined} data-reference-details><summary className="cursor-pointer underline">Ver el documento completo</summary>
      <div className="mt-3"><PlanDocumentBody doc={doc}/>{children}</div></details>
    {printing&&createPortal(<div className="plan-print-root" lang="es" dir="ltr" data-print-document>
      {/* The thead repeats on every printed page: the draft status (and, outside Spanish, the untranslated-original label) is never lost on page 2+. */}
      <table className="plan-print-frame"><thead><tr><td data-print-running-notice>{runningNotice}{labels&&<div lang={lang} dir="auto">{labels.original}</div>}</td></tr></thead>
        <tbody><tr><td>{untranslated&&<p role="note" className="plan-print-translation" data-translation-status="pending">{TRANSLATION_PRINT_NOTE}</p>}<PlanDocumentBody doc={doc}/>{children}</td></tr></tbody></table>
    </div>,document.body)}
  </section>;
}
