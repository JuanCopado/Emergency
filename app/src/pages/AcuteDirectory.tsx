import {useSearchParams} from 'react-router-dom';
import {infectionTerms} from '../clinical-guides/Empiric';
import {useState} from 'react';
import titles from '../clinical-guides/titles.json';
import {GuideReader} from '../clinical-guides/GuideReader';
import {getCanonicalGuide} from '../clinical-guides/canonical';
import Calculator from './Calculator';

type Id=keyof typeof titles;
const related:Partial<Record<Id,Id[]>>={
 'sepsis-shock':['empiric-antibiotics','undifferentiated-shock','vasoactive-inotrope-infusions','acute-respiratory-failure','airway-rsi'],
 'trauma-major-hemorrhage':['airway-rsi','tension-pneumothorax','anticoagulation-reversal','traumatic-intracranial-mass-effect','sedoanalgesia','pocus'],
 'pediatric-major-trauma':['pediatric-airway-rsi','pediatric-blood-transfusion-major-hemorrhage','pediatric-head-injury','pediatric-shock'],
 'pediatric-sepsis':['pediatric-shock','pediatric-iv-fluid-therapy','pediatric-emergency-medications','pediatric-acute-respiratory-support'],
 'acute-respiratory-failure':['oxygen-therapy-emergency','high-flow-nasal-oxygen','noninvasive-ventilation','airway-rsi'],
 'acute-coronary-syndrome':['cardiogenic-shock','adult-arrhythmias','adult-cardiac-arrest'],
 'acute-ischemic-stroke':['iv-antihypertensive-selection','spontaneous-intracerebral-hemorrhage']
};
const shortcuts:Id[]=['empiric-antibiotics','sepsis-shock','trauma-major-hemorrhage','acute-coronary-syndrome','acute-ischemic-stroke','acute-respiratory-failure','acute-abdomen','pediatric-sepsis','pediatric-major-trauma','acute-severe-asthma','toxicology','upper-gi-bleeding','obstetric-emergencies'];
const aliases:Partial<Record<Id,string>>={'empiric-antibiotics':infectionTerms,'trauma-major-hemorrhage':'politraumatismo politraumatizado accidente acidente','pediatric-major-trauma':'politraumatismo infantil','acute-respiratory-failure':'disnea dispneia','acute-coronary-syndrome':'dolor toracico dor toracica infarto enfarte','status-epilepticus':'convulsiones convulsoes','acute-abdomen':'dolor abdominal dor abdominal','acute-ischemic-stroke':'ictus avc'};
const fold=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
export default function AcuteDirectory({pt,rows,select,renderCase}:{renderCase:(id:string)=>React.ReactNode;pt:boolean;rows:{module?:string|undefined;id:string;title:string}[];select:(id:string)=>void}){
 const [params]=useSearchParams();
 const key=params.get('guide');
 const initial=key&&Object.hasOwn(titles,key)?key as Id:undefined;
 const [caseId,setCase]=useState("");
 const [query,setQuery]=useState(''),[root,pick]=useState<Id|undefined>(initial),[tab,open]=useState<Id|'pump'|undefined>(initial),[all,expand]=useState(false);
 const t=(a:string,b:string)=>pt?b:a,title=(id:Id)=>titles[id][pt?1:0];
 const ids=Object.keys(titles) as Id[],q=fold(query.trim()),match=(s:string)=>q.split(/\s+/).every(w=>fold(s).includes(w));
 const found=q?ids.filter(id=>match(titles[id].join(' ')+' '+(aliases[id]??''))):all?ids:shortcuts;
 const meds=q?rows.filter(r=>match(r.title)):[];
 const button='rounded-lg border border-border p-2 text-start text-sm hover:border-primary aria-pressed:bg-surface-2';
 const guide=tab&&tab!=='pump'?getCanonicalGuide(tab):null;
 const sepsis=root==='sepsis-shock',trauma=root==='trauma-major-hemorrhage';
 return <section className="space-y-3" data-testid="acute-directory">
 {!root?<><input type="search" className="input" aria-label={t('Buscar cuadro o fármaco','Pesquisar quadro ou fármaco')} placeholder={t('Sepsis, politraumatismo, disnea, diazepam…','Sépsis, politraumatismo, dispneia, diazepam…')} value={query} onChange={e=>setQuery(e.target.value)}/>
 {meds.map(r=><button className={button} key={r.id} onClick={()=>select(r.id)}>{t('Pauta','Esquema')} · {r.title}</button>)}
 <div className="flex items-center justify-between"><strong>{t('Guías','Guias')} · {q?found.length:ids.length}</strong>{!q&&<button className="inline-flex min-h-[44px] items-center px-2 underline" onClick={()=>expand(!all)}>{all?t('Frecuentes','Frequentes'):t('Ver todas','Ver todos')}</button>}</div>
 {!found.length&&!meds.length&&<p>{t('Sin coincidencias. Prueba otro término.','Sem resultados. Tente outro termo.')}</p>}
 <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">{found.map(id=><button className={button} data-guide={id} key={id} onClick={()=>{pick(id);open(id)}}>{title(id)}</button>)}</div></>:<>
 <button className="underline" onClick={()=>{setCase("");pick(undefined);open(undefined)}}>← {t('Volver a la búsqueda','Voltar à pesquisa')}</button>
 <h2 className="text-xl font-bold">{title(root)}</h2>
 {(sepsis||trauma)&&<div className="rounded-xl border border-border p-3"><strong>{t('Adultos · prioridades en paralelo','Adultos · prioridades em paralelo')}</strong>
 <ol className="list-decimal space-y-2 ps-5">{(sepsis?[
 t('Valorar perfusión y soporte vital. Medir lactato y tomar cultivos sin retrasar antibióticos.','Avaliar perfusão e suporte vital. Medir lactato e colher culturas sem atrasar antibióticos.'),
 t('Choque o sepsis probable o confirmada → antimicrobianos de inmediato, idealmente en 1 h. Buscar y controlar el foco.','Choque ou sépsis provável ou confirmada → antimicrobianos imediatos, idealmente em 1 h. Identificar e controlar o foco.'),
 t('Hipoperfusión → cristaloides y reevaluación frecuente de respuesta y sobrecarga. Choque séptico → noradrenalina de primera línea.','Hipoperfusão → cristaloides e reavaliação frequente da resposta e sobrecarga. Choque séptico → noradrenalina de primeira linha.')
 ]:[
 t('Activar equipo de trauma. Controlar hemorragia externa catastrófica y evaluar vía aérea con protección cervical, respiración y circulación.','Ativar equipa de trauma. Controlar hemorragia externa catastrófica e avaliar via aérea com proteção cervical, respiração e circulação.'),
 t('Sangrado mayor activo o sospechado → activar protocolo de hemorragia según fisiología y respuesta. Valorar ácido tranexámico precoz. Después de 3 h solo con hiperfibrinólisis demostrada.','Hemorragia major ativa ou suspeita → ativar protocolo de hemorragia conforme fisiologia e resposta. Avaliar ácido tranexâmico precoce. Após 3 h apenas com hiperfibrinólise comprovada.'),
 t('Reevaluar estado neurológico, exponer y evitar hipotermia. Si persiste inestable, priorizar control definitivo del sangrado sin demoras por imagen.','Reavaliar estado neurológico, expor e evitar hipotermia. Se persistir instável, priorizar controlo definitivo da hemorragia sem atrasos por exames de imagem.')
 ]).map(s=><li key={s}>{s}</li>)}</ol>
 <a className="underline" target="_blank" rel="noreferrer" href={sepsis?'https://www.sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026':'https://www.nice.org.uk/guidance/ng39/chapter/recommendations'}>{sepsis?'SSC 2026':'NICE NG39'}</a></div>}
 <div className="flex flex-wrap gap-2">{[root,...related[root]??[]].map(id=><button className={button} aria-pressed={id===tab} key={id} onClick={()=>{setCase("");open(id)}}>{title(id)}</button>)}
 {sepsis&&<button className={button} aria-pressed={tab==='pump'} onClick={()=>{setCase('');open('pump')}}>{t('Calcular noradrenalina','Calcular noradrenalina')}</button>}</div>
 {sepsis&&<div hidden={tab!=='pump'}><Calculator embedded initial={{drug:'norepinephrine'}}/></div>}
 {tab!=='pump'&&rows.some(r=>r.module===tab)&&<section className="space-y-2">
 <strong>{t('Pautas de este apartado','Esquemas desta secção')}</strong>
 <select className="input" aria-label={t('Pauta relacionada','Esquema relacionado')} value={caseId} onChange={e=>setCase(e.target.value)}><option value="">{t('Elegir pauta','Escolher esquema')}</option>{rows.filter(r=>r.module===tab).map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select>
 {caseId&&renderCase(caseId)}</section>}
 {guide&&<GuideReader key={guide.id} guide={guide} lang={pt?'pt':'es'}/>}
 </>}
 </section>
}
