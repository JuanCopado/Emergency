import {infectionTerms} from '../clinical-guides/Empiric';
import titles from '../clinical-guides/titles.json';
import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {drugs} from '../data';
import {acuteText} from '../i18n/acuteText';
import {fetchAcuteCatalog,type AcuteRegimenRef} from '../lib/fastAcute';
import SingleDose from './SingleDose';
import { singleDoseDrugs } from './singleDoseDrugs';

const fold=(v:string)=>v.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
const aliases:Record<string,string>={'empiric-antibiotics':infectionTerms,
 ketamine:'ketamina cetamina ketalar ketolar ketamine',fentanyl:'fentanilo fentanil fentanyl',morphine:'morfina morphine',midazolam:'midazolam dormicum',
 norepinephrine:'noradrenalina norepinefrina',epinephrine:'adrenalina epinefrina',
 'acute-coronary-syndrome':'dolor toracico dor toracica infarto enfarte iam scacest stemi',
 'acute-ischemic-stroke':'ictus avc codigo ictus deficit focal via verde',
 'adult-cardiac-arrest':'parada paragem rcp fv tv desfibrilacion choques',
 'adult-arrhythmias':'bradicardia taquicardia cardioversion',
 'pulmonary-embolism':'tep embolia disnea dispneia',
 'anaphylaxis':'anafilaxia alergia',
 'sodium-emergencies':'hiponatremia hipernatremia',
 'diabetic-ketoacidosis-hhs':'hiperglucemia hiperglicemia cad ehh',
 'sepsis-shock':'sepsis choque septico sepse',
 'acute-respiratory-failure':'disnea dispneia hipoxemia',
};
const ref=(n:string)=>'https://cima.aemps.es/cima/dochtml/ft/'+n+'/FT_'+n+'.html';
const papers=[
 ['iso','Isoprenalina · Aleudrina','isoproterenol bradicardia stokes adams bloqueo bloqueio',ref('91119')],
 ['hep','Heparina sódica · Rovi','heparina no fraccionada nao fracionada hnf anticoagulante trombosis trombose embolia',ref('58693')],
 ['alt','Alteplasa · Actilyse','alteplase fibrinolitico trombolisis trombolise ictus avc infarto enfarte embolia',ref('59494')],
 ['ten','Tenecteplasa · Metalyse','tenecteplase fibrinolitico trombolisis trombolise ictus avc infarto enfarte','https://www.ema.europa.eu/es/documents/product-information/metalyse-epar-product-information_es.pdf']
] as const;
export default function UrgentPicker({onInfusion,onPanel,active}:{onInfusion:(id:string)=>void;onPanel:(v:boolean)=>void;active:boolean}){
 const {t,i18n}=useTranslation();
 const lang=i18n.resolvedLanguage??'es',pt=lang==='pt';
 const tr=(es:string,portuguese:string)=>pt?portuguese:es;
 const [q,setQ]=useState('');
 const [kind,setKind]=useState('');
 const [chosen,setChosen]=useState('');
 const [acute,setAcute]=useState<AcuteRegimenRef[]>();
 const [failed,setFailed]=useState(false);
 const [retry,setRetry]=useState(0);
 useEffect(()=>{let live=true;fetchAcuteCatalog().then(a=>{if(live)setAcute(a.regimens)}).catch(()=>{if(live)setFailed(true)});return()=>{live=false}},[retry]);
 const name=(id:string)=>t('drugNames.'+id,{defaultValue:drugs.find(d=>d.id===id)?.name??id});
 const categories=[
 ['single',tr('Dosis única IV','Dose única IV')],['acute',tr('Pautas de urgencias','Esquemas de urgência')],
 ['guide',tr('Guías','Guias')],['ref',tr('Fichas de urgencias','Fichas de urgência')],['pump',tr('Perfusiones','Perfusões')]];
 const results=[
 ...singleDoseDrugs.map(id=>({id,kind:'single',title:name(id),terms:'dosis dose unica iv bolo bolus '+id+' '+aliases[id]})),
 ...papers.map(([id,title,terms])=>({id,kind:'ref',title:pt?title.replace('Alteplasa','Alteplase').replace('Tenecteplasa','Tenecteplase'):title,terms})),
 ...(acute??[]).map(r=>({id:r.id,kind:'acute',title:[acuteText(r.drug,lang),acuteText(r.label,lang),r.route].filter(Boolean).join(' · '),terms:r.group_label+' '+r.id+' '+(r.group==='reversal'?'reversion reversao hemorragia sangrado':'')})),
 ...drugs.map(d=>({id:d.id,kind:'pump',title:name(d.id),terms:'perfusion perfusao bomba '+d.id+' '+(aliases[d.id]??'')+' '+d.synonyms.join(' ')})),
 ...Object.entries(titles).map(([id,names])=>({id,kind:'guide',title:names[pt?1:0]!,terms:aliases[id]??''}))
 ];
 const found=results.filter(x=>(!kind||x.kind===kind)&&fold(q).trim().split(/\s+/).every(w=>fold(x.title+' '+x.terms).includes(w.replace(/^fibrinoliticos$/,'fibrinolitico'))));
 const choose=(key:string)=>{setChosen(key);onPanel(true)};
 const clear=()=>{setQ('');setKind('');setChosen('');onPanel(false)};
 const paper=papers.find(x=>x[0]===chosen);
 const selected=results.find(x=>x.id===chosen&&x.kind==='ref');
 return <section className="space-y-2" data-testid="urgent-picker">
  <div className="flex flex-wrap gap-2">
   <input type="search" className="input min-w-0 flex-1" aria-label={tr('Buscar medicación','Pesquisar medicação')} placeholder={tr('Fármaco, síntoma o diagnóstico…','Fármaco, sintoma ou diagnóstico…')} value={q} onChange={e=>{setQ(e.target.value);setKind('');setChosen('');onPanel(!!e.target.value.trim())}}/>
   {active&&<button type="button" className="btn-ghost" onClick={clear}>{tr('Volver a perfusión','Voltar à perfusão')}</button>}
  </div>
  <div className="flex flex-wrap gap-1">{categories.map(([key,label])=><button key={key} type="button" aria-pressed={kind===key} className={kind===key?'btn-primary':'btn-ghost'} onClick={()=>{setChosen('');setKind(key!);onPanel(true)}}>{label}</button>)}
  <Link className="btn-ghost" to="/pediatrics">{tr('Pediatría','Pediatria')}</Link>
  <Link className="btn-ghost" to="/scores">{tr('Escalas','Escalas')}</Link></div>
  {!active&&<div className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold text-sky-800">
   {['adult-cardiac-arrest','acute-coronary-syndrome','acute-ischemic-stroke','anaphylaxis','sepsis-shock'].map((id,i)=>
     <Link key={id} className="underline" to={'/guides/'+id}>{(pt?['Paragem','Enfarte','AVC','Anafilaxia','Sépsis']:['Parada','Infarto','Ictus','Anafilaxia','Sepsis'])[i]}</Link>)}
  </div>}
  {active&&!chosen&&<>
    {failed&&<button className="underline" onClick={()=>{setFailed(false);setRetry(x=>x+1)}}>{tr('Pautas no disponibles · reintentar','Esquemas indisponíveis · repetir')}</button>}
    {!acute&&!failed&&<p>{tr('Cargando pautas…','A carregar esquemas…')}</p>}
    {!found.length&&acute&&<p>{tr('Sin coincidencias. Cambia el término o la categoría.','Sem resultados. Altere a pesquisa ou a categoria.')}</p>}
    <div className="grid gap-2 sm:grid-cols-2">{found.map(x=>{
     const reversal=x.kind==='acute'&&acute?.some(r=>r.id===x.id&&r.group==='reversal');
     const label=<>{reversal&&<span className="block text-xs font-bold text-warn">{tr('Reversión / hemostasia','Reversão / hemostase')}</span>}<strong>{x.title}</strong><span className="block text-sm text-muted">{categories.find(v=>v[0]===x.kind)?.[1]}</span></>;
     const cls='rounded-xl border border-border bg-surface-2 p-3 text-start hover:border-primary';
     return x.kind==='guide'?<Link key={'g'+x.id} className={cls} to={'/guides/'+x.id}>{label}</Link>:x.kind==='acute'?<Link key={'a'+x.id} className={cls} to={'/acute-medications?regimen='+encodeURIComponent(x.id)}>{label}</Link>:
      <button type="button" className={cls} key={x.kind+x.id} onClick={()=>{if(x.kind==='pump'){onInfusion(x.id);clear()}else choose(x.id)}}>{label}</button>
    })}</div>
  </>}
  {chosen&&<button type="button" className="underline" onClick={()=>setChosen('')}>← {tr('Resultados','Resultados')}</button>}
  {singleDoseDrugs.includes(chosen)&&<SingleDose key={chosen} id={chosen} name={name(chosen)} lang={lang} initialWeight=""/>}
  {paper&&<article className="card space-y-3 p-4">
   <h2 className="text-xl font-bold">{selected?.title}</h2>
   <p className="text-sm font-bold">{tr('Referencia de España · simulación · sin prescripción automática','Referência de Espanha · simulação · sem prescrição automática')}</p>
   {chosen==='iso'?<>
    <p>{tr('Perfusión IV monitorizada. Tratamiento breve del bloqueo auriculoventricular con bradicardia persistente a la espera de marcapasos o si está contraindicado, o del síndrome de Stokes-Adams.','Perfusão IV monitorizada. Tratamento breve do bloqueio auriculoventricular com bradicardia persistente enquanto se aguarda pacemaker ou se este estiver contraindicado, ou da síndrome de Stokes-Adams.')}</p>
    <p className="rounded-lg border p-3">{tr('Inicio','Início')} 0,01 {tr('microgramos','microgramas')}/kg/min · {tr('incrementos de','aumentos de')} 0,01 · {tr('máximo','máximo')} 0,15 {tr('microgramos','microgramas')}/kg/min.</p>
    <p>{tr('Solo especialistas, con vigilancia circulatoria y respiratoria. No administrar simultáneamente con adrenalina. Verificar contraindicaciones y dilución de la presentación de 0,2 mg/mL.','Apenas especialistas, com vigilância circulatória e respiratória. Não administrar em simultâneo com adrenalina. Verificar contraindicações e diluição da apresentação de 0,2 mg/mL.')}</p>
    <Link className="btn-ghost" to="/guides/adult-arrhythmias">{tr('Arritmias del adulto','Arritmias no adulto')}</Link>
   </>:chosen==='hep'?<>
    <p>{tr('Heparina no fraccionada. Distinguir tratamiento tromboembólico, síndrome coronario y profilaxis. El bolo IV, la perfusión y la vía subcutánea tienen pautas distintas. Confirmar UI/mL, peso, riesgo hemorrágico, plaquetas y antecedentes de trombocitopenia por heparina. Evitar la vía intramuscular.','Heparina não fracionada. Distinguir tratamento tromboembólico, síndrome coronária e profilaxia. O bólus IV, a perfusão e a via subcutânea têm esquemas diferentes. Confirmar UI/mL, peso, risco hemorrágico, plaquetas e antecedentes de trombocitopenia por heparina. Evitar a via intramuscular.')}</p>
    <div className="flex flex-wrap gap-2"><Link className="btn-ghost" to="/guides/pulmonary-embolism">{tr('Embolia pulmonar','Embolia pulmonar')}</Link><Link className="btn-ghost" to="/guides/acute-coronary-syndrome">{tr('Síndrome coronario','Síndrome coronária')}</Link><Link className="btn-ghost" to="/guides/anticoagulation-reversal">{tr('Reversión · sangrado','Reversão · hemorragia')}</Link></div>
   </>:<>
    <p>{tr('Fibrinólisis IV. Seleccionar la indicación antes de revisar la pauta. Confirmar tiempo de inicio, peso, criterios de imagen, presión arterial, anticoagulación, contraindicaciones y presentación. No intercambiar las pautas de infarto e ictus.','Fibrinólise IV. Selecionar a indicação antes de consultar o esquema. Confirmar início, peso, critérios de imagem, pressão arterial, anticoagulação, contraindicações e apresentação. Não trocar os esquemas de enfarte e AVC.')}</p>
    <div className="flex flex-wrap gap-2"><Link className="btn-ghost" to="/guides/acute-ischemic-stroke">{tr('Ictus isquémico','AVC isquémico')}</Link><Link className="btn-ghost" to="/guides/acute-coronary-syndrome">{tr('Infarto','Enfarte')}</Link>{chosen==='alt'&&<Link className="btn-ghost" to="/guides/pulmonary-embolism">{tr('Embolia pulmonar','Embolia pulmonar')}</Link>}</div>
   </>}
   <a className="block underline" href={paper[3]} target="_blank" rel="noreferrer">{chosen==='ten'?'EMA':'AEMPS'} · {tr('Ficha técnica y posología','Ficha técnica e posologia em espanhol')} · 4.2</a>
  </article>}
 </section>
}
