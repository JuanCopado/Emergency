import {isCardiovascularGuide} from './cardiovascularGuides';
import {CardiovascularSupplement} from './CardiovascularSupplement';
import {cnsMrsaSources,sncBProducts} from './sncB';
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
    <p className="font-semibold">Guía de consulta · Simulación en {id==='adult-arrhythmias'||id==='adrenal-crisis'||isCardiovascularGuide(id)?'adultos (incluye consideraciones específicas en gestación)':'adultos no gestantes'}. La propuesta de episodio es parcial, no acredita tratamiento realizado ni alta.</p>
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
      <p data-cns-mrsa>{cnsComparison.mrsa} {cnsMrsaSources.map(([title,url])=><span key={url}> <a className="underline text-sm" href={url} target="_blank" rel="noreferrer">{title}</a></span>)}</p>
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
    {id==='headache-sah'&&<details className="rounded-xl border p-3" data-regulatory-block="headache-sah">
      <summary className="cursor-pointer font-semibold">Bloques regulatorios · nimodipino por jurisdicción, etiquetas y registros (consultar)</summary>
      <div className="mt-3 space-y-2">
        <p><strong>EE. UU.</strong> · Las etiquetas cubren solo formulaciones enterales: cápsulas de nimodipino 30 mg (DailyMed e65d5108) con advertencia enmarcada que prohíbe la administración IV u otra vía parenteral, y solución oral Nymalize (DailyMed e660fa26 §2.1) solo enteral.</p>
        <p><strong>España (AEMPS/CIMA)</strong> · Solución intravenosa Nimodipino Altan 0.2 mg/mL (CIMA 67042) autorizada y comercializada (§4.3 contraindicación: solo hipersensibilidad; §4.2/§4.4 precaución en insuficiencia hepática leve-moderada con ajuste guiado por presión arterial). Nimotop 0.2 mg/mL infusión (CIMA 58075) y Nimotop 30 mg comprimidos (CIMA 58074) fueron revocados/anulados el 03/12/2026 (MEDICAMENTO ANULADO) y no deben usarse como referencias españolas activas.</p>
        <p><strong>Portugal (INFARMED/Infomed)</strong> · Solución intravenosa Modina 0.2 mg/mL (reg. 3066487, autorizada 20/12/1999, registro de Infomed actualizado 10/12/2024) autorizada pero no comercializada (Não comercializado), y solución intravenosa Niton 0.2 mg/mL (reg. 3112091, autorizada 22/12/1999, registro de Infomed actualizado 07/03/2025) igualmente autorizada pero no comercializada (Não comercializado); Infomed no lista Brainox intravenoso (el único Brainox es comprimido oral de 30 mg; Infomed consultado 18/12/2026 UTC); solo comprimidos orales de nimodipino 30 mg comercializados actualmente.</p>
        <p><strong>Núcleo internacional</strong> · No se define una velocidad de perfusión intravenosa de nimodipino en el núcleo internacional (restringida a adaptadores nacionales verificados).</p>
        <p><strong>Ácido tranexámico</strong> · La ficha estadounidense de ácido tranexámico IV Cyklokapron §4 contraindica hemorragia subaracnoidea. El uso rutinario no está recomendado (AHA/ASA 2023 §6 rec 3: COR 3: No Benefit, LOE A; ESO/EANS/ESMINT 2026 PICO 1a: recomendación fuerte en contra del tratamiento antifibrinolítico preoclusión rutinario, evidencia de calidad moderada).</p>
        <p>{cite('headache-sah')} · {cite('6171c0c204afde')}</p>
      </div>
    </details>}
    {id==='trauma-major-hemorrhage'&&<details className="rounded-xl border p-3" data-regulatory-block="trauma-major-hemorrhage">
      <summary className="cursor-pointer font-semibold">Bloques regulatorios · etiquetas de ácido tranexámico, andexanet alfa y registros (consultar)</summary>
      <div className="mt-3 space-y-2">
        <p><strong>Ácido tranexámico · ficha frente a guía</strong> · Uso en trauma off-label. Ficha española Amchafibrin 500 mg inyectable (AEMPS/CIMA 53939 §4.1): hemorragias por fibrinólisis local o general sin traumatismo; ficha estadounidense Cyklokapron IV (DailyMed 6e89a7d9 §1): solo hemofilia/extracción dental. Pauta de guía en trauma: 1 g IV en 10 min seguido de 1 g IV en 8 h, lo antes posible y dentro de las 3 horas del traumatismo, sin esperar ROTEM/TEG. Pautas de ficha CIMA 53939 §4.2, distintas de la pauta de guía: fibrinólisis local 0.5–1 g IV 2–3 veces al día; fibrinólisis general 1 g IV cada 6–8 h (aprox. 15 mg por kg) en inyección IV lenta (máximo 1 mL/min, §4.4; vía IV exclusivamente, con ajuste renal según creatinina sérica). Contraindicaciones §4.3: trombosis aguda, coagulación intravascular diseminada (excepto predominio fibrinolítico con hemorragia grave), antecedente de convulsiones, administración intratecal, epidural, intraventricular o intracerebral; Cyklokapron §4: hemorragia subaracnoidea, administración neuraxial y coagulación intravascular activa. No usar el texto DGS inconsistente (1 mg por kg y hora o 1 g cada 8 h) como régimen CRASH-2 estándar.</p>
        <p><strong>Andexanet alfa · estado regulatorio</strong> · Unión Europea: autorización de comercialización condicional activa (EU/1/18/1345/001-002, concedida 26/04/2019, renovada 04/04/2025, información del producto actualizada 14/11/2025 bajo VR/0000304332; obligaciones específicas SOB 1 con vencimiento en diciembre de 2026 y SOB 2 en diciembre de 2031 abiertas). España: CIMA 1181345001 autorizada (comerc: false, no comercializada en España). Estados Unidos: tras la FDA Safety Communication (18/12/2025) y el fin de ventas comerciales (22/12/2025), la BLA de Andexxa fue revocada con efecto 23/12/2025, determinada por la FDA «for reasons of safety» y retirada del Purple Book (91 FR 79711, FR Doc 2026-24603, publicado 04/12/2026, Docket FDA-2026-N-14724).</p>
        <p><strong>Andexanet alfa · riesgo trombótico ANNEXA-I a 30 días (andexanet alfa frente a cuidados habituales)</strong> · Población de seguridad FDA (n = 471): cualquier evento trombótico a 30 días 35/239 (14.6%) frente a 16/232 (6.9%); muertes relacionadas con trombosis a 30 días 6 (2.5%) frente a 2 (0.9%) (el FDA Briefing §4.1 pregunta 2 imprime internamente 15.1% para andexanet alfa). Análisis de seguridad aleatorizado NEJM 2024 (n = 530; análisis intermedio de eficacia n = 452; Connolly SJ et al., N Engl J Med 2024;390(19):1745–1755, doi.org/10.1056/NEJMoa2313040, PMID 38749032): eventos trombóticos 27/263 (10.3%) frente a 15/267 (5.6%). Ficha EMA Ondexxya §5.1 actualizada 14/11/2025: eventos trombóticos validados a 30 días 26 (10.9%) frente a 13 (5.6%), muertes por eventos trombóticos validados 6 (2.5%) frente a 2 (0.9%).</p>
        <p><strong>Marco local</strong> · DGS Norma 011/2013, actualizada según DGS el 18/07/2017, es referencia nacional de transfusión masiva y marco local, no única fuente de evidencia para 2026. En Portugal/Azores/Horta, la confirmación del protocolo del propietario registrada el 2026-11-13 acepta alineación con la guía vigente tras revisión de fuentes; contenidos del paquete, tiempos de respuesta del banco, productos y recursos de traslado quedan definidos por ese protocolo, sin inferir composición específica, disponibilidad de ROTEM/TEG ni firma independiente del banco.</p>
        <p>{cite('trauma-major-hemorrhage')} · {cite('305cc1d7d8cd28')} · {cite('41403f3a8f9768')} · {cite('6b4ba378acf4dc')}</p>
      </div>
    </details>}
    {id==='adrenal-crisis'&&<details className="rounded-xl border p-3" data-regulatory-block="adrenal-crisis">
      <summary className="cursor-pointer font-semibold">Bloques regulatorios · fichas técnicas de hidrocortisona y estabilidad tras reconstitución/dilución (consultar)</summary>
      <div className="mt-3 space-y-2">
        <p><strong>Hidrocortisona Normon (España, CIMA reg. 90505, texto revisado en agosto de 2025, verificado el 2026-12-18)</strong> · Succinato sódico de hidrocortisona con equivalencia declarada en hidrocortisona base por vial (consultar cifras exactas en el módulo canónico y en la ficha técnica). Sección 6.6: tras la reconstitución, añadir al volumen indicado en ficha de solución glucosada compatible (o solución salina isotónica si no hay restricción sódica), respetando el volumen mínimo especificado. Sección 6.3: la estabilidad química y física en uso tras reconstitución y dilución a temperatura ambiente es limitada y muy corta (consultar límite exacto de horas y temperatura en el módulo canónico y en la ficha técnica; nunca asumir estabilidad de un día completo a temperatura ambiente).</p>
        <p><strong>Actocortina (España, CIMA reg. 28824, texto revisado en agosto de 2025, secciones 2 y 6.3; no extrapolar a otros países)</strong> · El contenido en hidrocortisona base del vial no coincide con la cifra de la sal fosfato sódico y debe comprobarse en la ficha técnica (CIMA 28824) antes de preparar (consultar equivalencia exacta en el módulo canónico y en la ficha técnica). Sección 6.3: la estabilidad de la solución reconstituida está declarada en refrigeración (sin estabilidad a temperatura ambiente declarada para perfusión continua; consultar límites exactos en el módulo canónico y en la ficha técnica).</p>
        <p><strong>Solu-Cortef (succinato sódico de hidrocortisona, EE. UU., DailyMed/FDA SPL v31, 8 de octubre de 2026, HOW SUPPLIED · Storage Conditions)</strong> · Utilizar la solución reconstituida o diluida dentro del plazo limitado indicado a temperatura ambiente controlada y protegida de la luz, con un plazo máximo mayor únicamente si se mantiene refrigerada (consultar cifras exactas en el módulo canónico y en la etiqueta oficial).</p>
        <p><strong>Regla general y Portugal</strong> · La perfusión continua IV está estrictamente condicionada a la ficha técnica oficial del producto específico empleado; no se conserva ninguna dilución genérica de perfusión ni cálculo de velocidad de bomba, y no deben extrapolarse ejemplos entre productos ni jurisdicciones. Verificar siempre el contenido de base activa y los límites de conservación en la ficha técnica local; los SmPC de hidrocortisona de Infomed/INFARMED de Portugal siguen sin verificar y no deben inferirse de las etiquetas española ni estadounidense.</p>
      </div>
    </details>}
    {id==='adult-arrhythmias'&&<aside className="border-s-4 border-warn ps-2" data-adenosine-label-notice="adult-arrhythmias">
      <strong>Aviso visible de ficha técnica · Adenosina en trasplante cardíaco (España, Adenocor, CIMA 60375, sección 4.4, texto revisado en agosto de 2023)</strong>
      <p>Se ha observado aumento de la sensibilidad cardíaca a la adenosina en receptores de trasplante cardíaco reciente (menos de un año), y los casos de bradicardia grave incluyeron pacientes recién trasplantados. La ficha técnica no aporta una cifra de reducción de dosis para este grupo.</p>
    </aside>}
    {id==='adult-arrhythmias'&&<details className="rounded-xl border p-3" data-pending-decision-block="adult-arrhythmias">
      <summary className="cursor-pointer font-semibold">Dos guías, sin umbral único (decisión del propietario 2026-12-18)</summary>
      <div className="mt-3 space-y-2">
        <p><strong>Fibrilación auricular — cardioversión sin anticoagulación previa (enfoque de dos guías; decisión del propietario 2026-12-18):</strong> Europa, guía ESC/EACTS 2024 de FA (Eur Heart J, doi 10.1093/eurheartj/ehae176), sección 7.2.1, Tabla de Recomendaciones 15: la cardioversión precoz no está recomendada sin anticoagulación adecuada o ecocardiografía transesofágica si la duración de la FA es superior a 24 h o si cabe esperar cardioversión espontánea (Clase III, Nivel C); anticoagulación oral terapéutica durante al menos 3 semanas antes de la cardioversión programada (Clase I, Nivel B), o ecocardiografía transesofágica para excluir trombo si no se han completado 3 semanas (Clase I, Nivel B); anticoagulación oral durante al menos 4 semanas tras la cardioversión en todos los pacientes y a largo plazo en aquellos con factores de riesgo tromboembólico (Clase I, Nivel B), señalando el texto narrativo que la anticoagulación tras la cardioversión es opcional solo sin factores de riesgo tromboembólico y con ritmo sinusal restaurado en menos de 24 h desde el inicio; debe considerarse una estrategia de espera para conversión espontánea dentro de las 48 h desde el inicio en pacientes sin compromiso hemodinámico (Clase IIa, Nivel B); se recomienda cardioversión eléctrica ante inestabilidad hemodinámica aguda o en empeoramiento (Clase I, Nivel C). Estados Unidos, guía ACC/AHA/ACCP/HRS 2023 de FA (doi 10.1161/CIR.0000000000001193), sección 8.2.1 (verificación por un solo lector): con duración de FA de 48 h o más, 3 semanas de anticoagulación terapéutica ininterrumpida o imagen para excluir trombo intracardíaco antes de la cardioversión electiva (COR 1, LOE B-R); con duración referida inferior a 48 h, puede considerarse imagen previa a la cardioversión en pacientes con riesgo tromboembólico elevado, CHA2DS2-VASc 2 o más o equivalente (COR 2b, LOE C-LD); con bajo riesgo (CHA2DS2-VASc 0–1) y duración inferior a 12 h, el beneficio de imagen previa o anticoagulación pericardioversión es incierto (COR 2b, LOE C-LD). <strong>En la franja de 24 a 48 h sin anticoagulación previa ni imagen transesofágica, Europa (ESC 2024) clasifica la cardioversión precoz como no recomendada (Clase III, Nivel C), mientras que la guía estadounidense (ACC/AHA 2023) fija su umbral en 48 h con estratificación de riesgo.</strong> Decisión del propietario 2026-12-18: se muestran ambas con su ámbito; el proyecto no fija un umbral único.</p>
        <p><strong>TV monomorfa sostenida hemodinámicamente tolerada (enfoque de dos guías; decisión del propietario 2026-12-18):</strong> Europa, guía ESC 2022 de arritmias ventriculares (doi 10.1093/eurheartj/ehac262), Tabla de Recomendaciones 9: con cardiopatía estructural conocida o sospechada, debe considerarse procainamida IV (Clase IIa, Nivel B); en ausencia de diagnóstico establecido, puede considerarse amiodarona IV (Clase IIb, Nivel B); en ausencia de cardiopatía estructural significativa, pueden considerarse flecainida, ajmalina o sotalol (Clase IIb, Nivel C); verapamilo IV no está recomendado en taquicardia de complejo QRS ancho de mecanismo desconocido (Clase III, Nivel B); el texto narrativo de la misma sección indica que la procainamida IV no debe utilizarse en insuficiencia cardíaca grave, infarto agudo de miocardio ni enfermedad renal terminal, y señala que la procainamida no está disponible en muchos países europeos. Estados Unidos, AHA 2025 adult advanced life support (doi 10.1161/CIR.0000000000001376; verificación por un solo lector): amiodarona, procainamida o sotalol al mismo nivel (COR 2b, LOE B-R). Se muestran ambas guías con su ámbito sin elegir entre ellas. No abierto en primario: ERC 2025 adult advanced life support (acceso cerrado). Disponibilidad de procainamida: España, Biocoryl solución inyectable (clorhidrato de procainamida), registro CIMA 22971, Mana Pharma S.L., comercializado, uso hospitalario, vías intramuscular e intravenosa, sin problema de suministro señalado (CIMA consultado 2026-12-18); el texto de la ficha técnica no ha sido leído (indicaciones, posología y contraindicaciones no verificadas). Portugal: Infomed aún no consultado — no verificado. No se indica ninguna dosis de procainamida ni de amiodarona en este bloque.</p>
        <p><strong>Adenosina en receptores de trasplante cardíaco (se muestran las tres fuentes; decisión del propietario 2026-12-18):</strong> Europa, guía ESC 2019 de TSV (doi 10.1093/eurheartj/ehz467), sección 10.1.1.2, texto narrativo sin clase ni nivel: el riesgo percibido de bradicardia en receptores de trasplante cardíaco ortotópico denervado había motivado una contraindicación relativa, pero evidencia más reciente apoya el uso de adenosina en este grupo sin precauciones particulares (la referencia de apoyo es un estudio prospectivo en receptores pediátricos y adultos jóvenes, Flyer et al., Circulation 2017). La advertencia de ficha técnica (España, Adenocor, CIMA 60375, sección 4.4, texto revisado en agosto de 2023) se muestra como aviso visible fuera de este bloque plegado. Estados Unidos, AHA 2025 adult advanced life support (verificación por un solo lector): advierte un efecto profundo en receptores de trasplante cardíaco y menciona una dosis inicial reducida; no se escribe ninguna cifra de dosis aquí porque solo dispone de verificación por un solo lector y no ha sido confirmada en el texto primario mediante una segunda lectura. No abierto en primario: guía ACC/AHA/HRS 2015 de TSV (acceso cerrado). Decisión del propietario 2026-12-18: se muestran las tres fuentes; la advertencia de ficha técnica figura como aviso visible; sin cifra de dosis para este grupo hasta verificación en primario.</p>
      </div>
    </details>}
    {id==='adrenal-crisis'&&<details className="rounded-xl border p-3" data-pending-decision-block="adrenal-crisis">
      <summary className="cursor-pointer font-semibold">Sin puntos pendientes de decisión clínica</summary>
      <div className="mt-3 space-y-2">
        <p>Sin puntos pendientes de decisión clínica en este cuadro.</p>
      </div>
    </details>}
    {isCardiovascularGuide(id)?<CardiovascularSupplement id={id}/>:<GuideReader guide={guide} lang="es" planReference/>}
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
