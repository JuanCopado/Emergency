import { Link } from 'react-router-dom';
import { GuideProducts } from './GuideProducts';
import { GuideReader } from '../clinical-guides/GuideReader';
import { IvAntihypertensiveReference } from '../components/IvAntihypertensiveReference';
import { getCanonicalGuide } from '../clinical-guides/canonical';
import { guideAlternatives } from './guideCase';
import { guideReference } from './guideReference';
import { ProtocolSteps } from '../clinical-guides/PotassiumCheckPanel';
import copy from '../clinical-guides/potassiumCheckCopy.json';
import { getProcedureSheet } from '../clinical-guides/procedureSheets';
import type { GuideKey } from './guideReference';

const procedures: Partial<Record<GuideKey, string[]>> = {
  'cns-infection': ['PROC-NEURO-001'],
  'cardiac-tamponade-pericardial-emergency': ['PROC-CV-006'],
  'tension-pneumothorax': ['PROC-THX-001', 'PROC-THX-003'],
};

function Technique({code}: {code:string}) {
  const sheet = getProcedureSheet(code);
  if (!sheet) return <p role="alert">Ficha pendiente · {code}</p>;
  const { family_preamble, sections, source_path } = sheet.provenance;
  const first = ['Objetivo', 'Indicaciones', 'Contraindicaciones/precauciones', 'STOP'];
  const order = [...first, ...Object.keys(sections).filter(k => !first.includes(k))];
  return <article data-guide-procedure={code} className="my-4 space-y-3 rounded-xl border p-4">
    <h3 className="font-bold">{sheet.name} · {code}</h3>
    <p className="font-semibold text-warn">Referencia técnica · {sheet.status} · Pendiente de validación clínica</p>
    <p className="whitespace-pre-line">{family_preamble}</p>
    {order.map(k => sections[k] && <section key={k} className={k==='STOP'?'border-2 border-danger p-2':''}>
      <h4 className="font-semibold">{k}</h4><p className="whitespace-pre-line">{sections[k]}</p>
    </section>)}
    <p className="text-sm">{source_path}</p>
    <Link className="no-print underline" to={'/procedures/'+code}>Abrir ficha técnica</Link>
  </article>;
}

/** Spanish reference and A4 share these blocks. They never become episode actions. */
export function GuideSupplement({id}: {id:GuideKey}) {
  const guide = getCanonicalGuide(id);
  if (!guide) return <p role="alert">Guía canónica no disponible.</p>;
  const sources = new Map(guideReference(id).sources.map(s=>[s.id,s]));
  const cite = (key:string) => {
    const source = sources.get(key);
    return source ? <a className="underline text-sm" href={source.url} target="_blank" rel="noreferrer">{source.title}</a>
      : <strong>Fuente pendiente de verificación</strong>;
  };
  return <section className="plan-document space-y-4 [overflow-wrap:anywhere]" lang="es">
    <h3 className="font-bold">Alternativas por contexto · solo consulta</h3>
    <p>Todos los recorridos están disponibles sin introducir datos. Los criterios se comprueban de nuevo al preparar un episodio.</p>
    {guideAlternatives(id).map(branch=><article key={branch.id} data-alternative={branch.id}
      className="rounded-xl border p-4 space-y-2">
      <h4 className="font-bold">{branch.label}</h4>
      <p className="font-semibold">Criterios por confirmar · ninguno validado en esta consulta</p>
      <ul className="list-disc ps-5">{branch.checks.map(check=><li key={check}>«{check}»</li>)}</ul>
      <p>{branch.initial}</p>
      <ol className="list-decimal ps-5">{branch.steps.map(([title,detail,ref])=><li key={title}>
        <strong>{title}</strong> · {detail} {cite(ref??branch.primary??id)}
      </li>)}</ol>
      <p className="border-s-4 border-warn ps-2"><strong>Precauciones</strong> · {branch.warning}</p>
      <p><strong>Reevaluación</strong> · {branch.monitor}</p>
      <p><strong>Destino</strong> · {branch.destination}</p>
      {cite(branch.primary??id)}
    </article>)}
    <GuideReader guide={guide} lang="es" planReference/>
    {id==='hypertensive-emergencies'&&<IvAntihypertensiveReference moduleId="iv-antihypertensive-selection"/>}
    <GuideProducts id={id}/>
    {id==='potassium-emergencies' && <ProtocolSteps population="adult" lang="es" copy={copy.es}/>}
    {procedures[id]?.map(code => <Technique key={code} code={code}/>)}
    <Link className="no-print underline" to={'/guides/'+id}>Abrir la guía y sus herramientas</Link>
  </section>;
}
