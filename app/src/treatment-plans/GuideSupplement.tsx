import {sncBProducts} from './sncB';
import {cnsComparison,oralContinuation,additionalCoverage,adjunctFor,regimens,prophylaxis} from './guideRegimens';
import {RegimenDetails} from './RegimenDetails';
import {kclProducts} from './kclReview';
import {guideChoices} from './guideInterventions';
import {useState} from 'react';
import {ReferencePreview} from './PlanDocumentView';
import {useGuideExpiry} from './guideValidity';
import { Link } from 'react-router-dom';
import { GuideProducts } from './GuideProducts';
import { GuideReader } from '../clinical-guides/GuideReader';
import { IvAntihypertensiveReference } from '../components/IvAntihypertensiveReference';
import { getCanonicalGuide } from '../clinical-guides/canonical';
import { guideAlternatives,pendingScope } from './guideCase';
import { guideReference } from './guideReference';
import { ProtocolSteps } from '../clinical-guides/PotassiumCheckPanel';
import copy from '../clinical-guides/potassiumCheckCopy.json';
import { getProcedureSheet } from '../clinical-guides/procedureSheets';
import type { GuideKey } from './guideReference';
import titles from '../clinical-guides/titles.json';
import assessmentLinks from '../clinical-guides/assessmentLinks.json';

const procedures: Partial<Record<GuideKey, string[]>> = {
  'cns-infection': ['PROC-NEURO-001'],
  'cardiac-tamponade-pericardial-emergency': ['PROC-CV-006'],
  'tension-pneumothorax': ['PROC-THX-001', 'PROC-THX-002', 'PROC-THX-003'],
};

function Technique({code}: {code:string}) {
  const sheet = getProcedureSheet(code);
  if (!sheet) return <p role="alert">Ficha pendiente · {code}</p>;
  const { family_preamble, sections, source_path } = sheet.provenance;
  const first = ['Objetivo', 'Indicaciones', 'Contraindicaciones/precauciones', 'STOP'];
  const order = [...first, ...Object.keys(sections).filter(k => !first.includes(k))];
  return <article tabIndex={-1} data-guide-procedure={code} className="scroll-mt-32 my-4 space-y-3 rounded-xl border p-4">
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

// Derivation to the cause guides named by the canonical module. Navigation only: nothing here selects a treatment.
const shockRoutes: Partial<Record<GuideKey, [id: string, note: string][]>> = {
  'undifferentiated-shock': [
    ['sepsis-shock', 'Infección plausible. Fisiología séptica.'],
    ['cardiogenic-shock', 'Fallo primario de bomba o congestión.'],
    ['trauma-major-hemorrhage', 'Hemorragia traumática. Hemoderivados y control del foco.'],
    ['anaphylaxis', 'Reacción alérgica.'],
    ['pulmonary-embolism', 'Causa obstructiva.'],
    ['cardiac-tamponade-pericardial-emergency', 'Causa obstructiva.'],
    ['tension-pneumothorax', 'Causa obstructiva.'],
    ['adrenal-crisis', 'Sospecha endocrina.'],
    ['obstetric-emergencies', 'Causa relacionada con el embarazo.'],
    ['pediatric-shock', 'Niños. Esta guía es de adultos.'],
  ],
  'cardiogenic-shock': [
    ['acute-coronary-syndrome', 'Reperfusión del infarto agudo.'],
    ['adult-arrhythmias', 'Arritmia inestable.'],
    ['pulmonary-embolism', 'Causa obstructiva. Se trata de otro modo.'],
    ['cardiac-tamponade-pericardial-emergency', 'Causa obstructiva. Se trata de otro modo.'],
    ['tension-pneumothorax', 'Causa obstructiva. Se trata de otro modo.'],
    ['vasoactive-inotrope-infusions', 'Posición, preparación y aritmética de las perfusiones. Ejemplos en borrador.'],
  ],
};

function ShockRouting({ id }: { id: GuideKey }) {
  const rows = shockRoutes[id];
  if (!rows) return null;
  const scai = id === 'cardiogenic-shock' ? assessmentLinks['cardiogenic-shock'][0] : undefined;
  return <aside className="border-s-4 border-warn ps-2" data-guide-derivation={id}>
    <strong>Derivación a la causa · solo consulta, sin selección de tratamiento</strong>
    <ul className="list-disc ps-5">{rows.map(([target, note]) => <li key={target}>
      <Link className="underline" to={'/guides/' + target}>{titles[target as keyof typeof titles]?.[0] ?? target}</Link> · {note}
    </li>)}</ul>
    {scai && <a className="underline" href={scai.url} target="_blank" rel="noreferrer">{scai.es}</a>}
  </aside>;
}

/** Spanish reference and A4 share these blocks. They never become episode actions. */
export function GuidePreview({id}:{id:GuideKey}){
  const [selection,set]=useState({id,drug:'',country:''});
  useGuideExpiry(id);
  const profile={...(selection.id===id?selection:{country:'',drug:''}),
    change:(drug:string,country:string)=>set({id,drug,country})};
  return <ReferencePreview doc={guideReference(id)}><GuideSupplement id={id} profile={profile}/></ReferencePreview>;
}

export function GuideIndex({id,episode=false}:{id:GuideKey;episode?:boolean}){
  function jump(button:HTMLButtonElement,selector:string){
    const panel=button.closest(episode?'[data-testid="guide-episode"]':'[data-testid="reference-plan-document"]');
    const target=panel?.querySelector<HTMLElement>(selector);
    if(!target)return;
    for(let parent=target.parentElement;parent&&parent!==panel;parent=parent.parentElement){
      if(parent instanceof HTMLDetailsElement)parent.open=true;
    }
    target.focus({preventScroll:true});
    target.scrollIntoView?.({block:'start'});
  }
  return <nav className="no-print flex flex-wrap gap-2" aria-label="Consultar sin seleccionar" data-guide-index>
    {guideAlternatives(id).map(branch=><button type="button" className="btn-ghost text-start whitespace-normal"
      key={branch.id} onClick={e=>jump(e.currentTarget,'[data-alternative="'+branch.id+'"]')}>Consultar · {branch.label}</button>)}
    {procedures[id]?.map(code=><button type="button" key={code} className="btn-ghost text-start whitespace-normal"
      onClick={e=>jump(e.currentTarget,'[data-guide-procedure="'+code+'"]')}>Ficha · {getProcedureSheet(code)?.name??code}</button>)}
  </nav>;
}

function GuideSupplement({id,profile}: {id:GuideKey;profile:{country:string;drug:string;change:(drug:string,country:string)=>void}}) {
  const guide = getCanonicalGuide(id);
  if (!guide) return <p role="alert">Guía canónica no disponible.</p>;
  const sources = new Map(guideReference(id).sources.map(s=>[s.id,s]));
  const cite = (key:string) => {
    const source = sources.get(key);
    return source ? <a className="underline text-sm" href={source.url} target="_blank" rel="noreferrer">{source.title}</a>
      : <strong>Fuente pendiente de verificación</strong>;
  };
  return <section className="plan-document space-y-4 [overflow-wrap:anywhere]" lang="es">
    <p className="font-semibold">Guía de consulta · Simulación en adultos no gestantes. La propuesta de episodio es parcial, no acredita tratamiento realizado ni alta.</p>
    {id==='tension-pneumothorax'&&<aside className="border-s-4 border-warn ps-2">
      <strong>Parada traumática · circuito separado</strong>
      <p>Activar de inmediato el protocolo de parada traumática. El equipo competente con material disponible debe valorar y realizar la descompresión bilateral mediante toracostomías según el protocolo de reanimación. Si faltan competencia o instrumental, recurrir a la alternativa con aguja según el protocolo. La selección unilateral del episodio no representa este circuito.</p>
      {cite('83ac2b975f48e9')}
    </aside>}
    <p className="border-s-4 border-warn ps-2">Límites de la propuesta · {pendingScope[id]}</p>
    <ShockRouting id={id}/>
    {id==='potassium-emergencies'&&<p className="border-s-4 border-warn ps-2">Distinguir periparada con pulso de RCP. El apéndice 4A de UKKA diferencia la administración de cloruro durante RCP de la pauta de periparada. La propuesta no aplica la velocidad de periparada a la parada. Consultar el protocolo específico de reanimación.</p>}
    {id==='cns-infection'&&<aside className="border-s-4 border-warn ps-2" data-cns-comparison>
      <strong>Contraste de fuentes · solo consulta, sin transferencia al episodio</strong>
      <p>{cnsComparison.ampicillin} {cite('e1baa425d5e771')}</p>
      <p>{cnsComparison.vancomycin} {Object.values(sncBProducts).map(p=><span key={p.source}> {cite(p.source)}</span>)}</p>
    </aside>}
    <GuideIndex id={id}/>
    <h3 className="font-bold">Alternativas por contexto · solo consulta</h3>
    <p>Todos los recorridos están disponibles sin introducir datos. Los criterios se comprueban de nuevo al preparar un episodio.</p>
    {guideAlternatives(id).map(branch=><article key={branch.id} tabIndex={-1} data-alternative={branch.id}
      className="scroll-mt-32 rounded-xl border p-4 space-y-2">
      <h4 className="font-bold">{branch.label}</h4>
      <p className="font-semibold">Criterios por confirmar · ninguno validado en esta consulta</p>
      <ul className="list-disc ps-5">{branch.checks.map(check=><li key={check}>«{check}»</li>)}</ul>
      <p>{branch.initial}</p>
      <ol className="list-decimal ps-5">{branch.steps.map(([title,detail,ref])=><li key={title}>
        <strong>{title}</strong> · {detail} {cite(ref??branch.primary??id)}
      </li>)}</ol>
      {branch.id==='hypo-oral'&&<aside className="border-s-4 border-warn ps-2">
        <strong>España · Potasion 600 mg · solo consulta</strong>
        <p>8 mEq de potasio por cápsula. Tratamiento curativo de ficha, 40–96 mEq/día en 2–3 tomas. No convertir las pautas genéricas a cápsulas. Contraindicado con hipersensibilidad, hiperpotasemia (suspender si K+ &gt;5 mEq/L), obstrucción, estenosis, íleo u otra dificultad de tránsito, úlcera péptica o hemorragia digestiva, ClCr &lt;30 mL/min, oliguria &lt;500 mL/día, anuria o enfermedad de Addison.</p>
        <a className="underline" href="https://cima.aemps.es/cima/dochtml/ft/59805/FT_59805.html">AEMPS 59805 §§2, 4.2–4.3</a>
      </aside>}
      {branch.id==='organ-injury'&&<aside className="border-s-4 border-warn ps-2">
        <strong>Separar objetivos de síndrome y fichas de producto</strong>
        <p>EE. UU. · consultar AHA/ACC y la presentación DailyMed. España · verificar en AEMPS labetalol 55318, esmolol 72608 o nitroglicerina 57127 según escenario. No intercambiar concentraciones ni velocidades. Solinitrina 1 mg/mL requiere dilución para perfusión y no es Solinitrina Fuerte 5 mg/mL.</p>
        <p>EE. UU. · <a className="underline" href="https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=220a07b8-5c68-41a3-8705-fd91f14c50b4">DailyMed · Brevibloc</a> premezclado de 10 o 20 mg/mL frente a la presentación española de 10 mg/mL para valorar el control del impulso. En edema pulmonar, distinguir la <a className="underline" href="https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=457a026c-ebce-4701-9deb-2d7652759a99">nitroglicerina DailyMed</a> en glucosa al 5 % (p. ej., 200 microgramos/mL) de los concentrados españoles. La comparación no autoriza indicación ni dosis.</p>
        <a className="underline" href="https://cima.aemps.es/cima/dochtml/ft/55332/FT_55332.html">AEMPS 55332</a> · <a className="underline" href="https://academic.oup.com/ehjcvp/article/5/1/37/5079054">ESC · objetivos por síndrome</a> · <a className="underline" href="https://www.scielo.br/j/abc/a/Z6m5gGNQCvrW3WLV7csqbqh/?format=html&amp;lang=en">Brasil 2020 · plazo en disección</a>
      </aside>}
      {branch.id==='hypo-iv'&&<aside className="space-y-2" data-kcl-references>
        <strong>KCl IV · Restricciones renales por presentación</strong>
        <p>Concentrados para diluir. Nunca inyectar directamente. Verificar la ficha local sin extrapolar a otras presentaciones.</p>
        {kclProducts.filter(p=>p.source).map(p=><p key={p.id}>{cite(p.source)} · {p.warning}</p>)}
      </aside>}
      {branch.id.startsWith('bacterial-')&&<aside className="border-s-4 border-warn ps-2">
        <strong>Listeria · selección manual según ficha española</strong>
        <p>Si corresponde cobertura adicional y se permiten betalactámicos, no asumir que la pauta de la OMS para ampicilina IV en adultos coincide con la ficha española de Noridem. Difieren los intervalos y debe revisarse la función renal. No trasladar el intervalo pediátrico al adulto ni asignar esta presentación al esquema OMS. Resolver con infecciosas y farmacia.</p>
        {cite('e1baa425d5e771')} {cite('97cbd2d339f072')}
      </aside>}
      {branch.id==='peptic'&&<aside className="rounded-xl border p-3" data-oral-continuation>
        <strong>IBP oral de continuación · referencia sin seleccionar</strong>
        <p>IBP intermitente IV u oral · <a className="underline" href="https://learn.mheducation.com/rs/303-FKF-702/images/413696846_Harrison%27s_Manual_Sample_Chapter_FINAL.pdf#page=3">Harrison 20.ª, Fig. 43-1</a> recoge como ejemplo de clase una carga de 80 mg y después 40–80 mg cada 12 h durante 72 h. La dosis óptima es incierta. No es una pauta de ficha ni una autorización para intercambiar productos o vías.</p>
        <p>Ejemplos estudiados tras hemostasia, sin pauta individual ni equivalencia entre moléculas. Esomeprazol 40 mg cada 12 h por vía <a className="underline" href="https://pubmed.ncbi.nlm.nih.gov/21402254/">IV</a> o <a className="underline" href="https://pubmed.ncbi.nlm.nih.gov/24777150/">oral</a>. Un <a className="underline" href="https://pubmed.ncbi.nlm.nih.gov/31049171/">ensayo de pantoprazol oral</a> estudió 80 mg iniciales y después 80 mg cada 12 h durante 72 h. No trasladar esta dosis a la vía IV.</p>
        <p>En hepatopatía grave, la ficha 76898 contempla que tras la carga de 80 mg podrían bastar 4 mg/h durante 71,5 h de perfusión continua. No aplicar a la modalidad intermitente.</p>
        <p>{oralContinuation}</p>{cite('516d234b76f6be')}
      </aside>}
      {[...additionalCoverage.filter(p=>p.branches.includes(branch.id)),...regimens(branch.id),...(adjunctFor(branch.id)?[adjunctFor(branch.id)!]:[]),...(branch.id==='variceal'?[prophylaxis]:[])].map(p=><section key={p.id} data-profile-ref={p.id} className="space-y-1 border-s-2 ps-3">
        <h5 className="font-semibold">{p.label} · consulta sin selección</h5>
        <RegimenDetails profile={p}/>
        <p>Criterio por confirmar · «{p.check}»</p>{cite(p.source)} {p.extra&&cite(p.extra)}
      </section>)}
      {guideChoices(branch.id).map(c=><section key={c.id} className="space-y-1 border-s-2 ps-3" data-option-ref={c.id}>
        <h5 className="font-semibold">{c.label} · referencia sin seleccionar</h5>
        <p>Criterio por confirmar · «{c.confirm}»</p>
        {c.line&&<p>{c.line.name} · {c.line.dose} · {c.line.route} · {c.line.timing} {c.line.administration} {c.line.condition}</p>}
        <p>{c.detail}</p>{cite(c.source??branch.primary??id)}
      </section>)}
      <p className="border-s-4 border-warn ps-2"><strong>Precauciones</strong> · {branch.warning}</p>
      <p><strong>Reevaluación</strong> · {branch.monitor}</p>
      <p><strong>Destino</strong> · {branch.destination}</p>
      {cite(branch.primary??id)}
    </article>)}
    <GuideReader guide={guide} lang="es" planReference/>
    {id==='hypertensive-emergencies'&&<>
      <section data-international className="space-y-2">
        <h3 className="font-bold">Antihipertensivos IV · núcleo internacional · sin selección</h3>
        <p>Encefalopatía y presentaciones neurológicas seleccionadas. Considerar nicardipino o labetalol según el circuito y sus exclusiones. El nimodipino no los sustituye. Clevidipino exige revisar alergia a huevo o soja, metabolismo lipídico y estenosis aórtica grave.</p>
        <p>Síndrome aórtico agudo. Controlar primero el impulso con esmolol o labetalol si es seguro. Solo después considerar vasodilatación si persiste hipertensión. No iniciar un vasodilatador aislado ante taquicardia.</p>
        <p>Edema pulmonar hipertensivo o síndrome coronario agudo seleccionado. Valorar nitrato titulable. Evitar ante hipotensión, dependencia de precarga, infarto de ventrículo derecho o uso reciente de inhibidores de PDE5.</p>
        <p>Gestación y puerperio. Derivar al circuito obstétrico específico. Labetalol IV, hidralazina IV o nifedipino oral de liberación inmediata son alternativas de ese circuito. Nunca nifedipino sublingual. Fuera del episodio simulado.</p>
        <p>Crisis simpaticomimética. Tratar la causa y evitar betabloqueo aislado sin apoyo de toxicología. Reservar el nitroprusiato para rescate monitorizado por riesgo de toxicidad.</p>
        <p className="border-s-4 border-warn ps-2"><strong>Discrepancia de labetalol IV</strong> · El núcleo internacional recoge 20 mg IV en 2 minutos y, si procede, 40–80 mg cada 10 minutos hasta un máximo acumulado habitual de 300 mg. La ficha española de Trandate difiere en bolo, intervalo y límite. No combinar ni intercambiar pautas. Verificar producto, ficha y contraindicaciones antes de proponerlo.</p>
        <p>Monitorizar ECG, presión y perfusión. Suspender y reevaluar ante hipotensión, bradicardia, bloqueo, broncoespasmo o deterioro de la función cardiaca.</p>
        <a className="underline" href="https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6cb2c117-584c-4440-acfb-e4b1af4dc509">DailyMed · Labetalol IV · dosis repetidas</a>
        <Link className="no-print block underline" to="/guides/iv-antihypertensive-selection">Consultar módulo de selección IV</Link>
      </section>
      <IvAntihypertensiveReference moduleId="iv-antihypertensive-selection" profile={profile}/>
    </>}
    <GuideProducts id={id} {...profile}/>
    {id==='potassium-emergencies' && <ProtocolSteps population="adult" lang="es" copy={copy.es}/>}
    {procedures[id]?.map(code => <Technique key={code} code={code}/>)}
    <Link className="no-print underline" to={'/guides/'+id}>Abrir la guía y sus herramientas</Link>
  </section>;
}
