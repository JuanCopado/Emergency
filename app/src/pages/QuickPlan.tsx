import {useState} from 'react';
import {Link} from 'react-router-dom';
import titles from '../clinical-guides/titles.json';
import {GuideReader} from '../clinical-guides/GuideReader';
import {getCanonicalGuide} from '../clinical-guides/canonical';
import {resolveFast,FAST_MAX_LENGTH} from '../lib/fastResolver';

const fold=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const aliases:Record<string,string>={
 'acute-coronary-syndrome':'infarto con supra|infarto com supra|enfarte com supra|iam con supra|iam com supra|iamcest|scacest|stemi|iam con elevacion del st|enfarte com elevacao do st|infarto agudo de miocardio|sca',
 'acute-ischemic-stroke':'ictus|avc|codigo ictus','anaphylaxis':'anafilaxia|choque anafilatico|shock anafilactico',
 'adult-cardiac-arrest':'paro cardiaco|parada cardiaca|parada cardiorrespiratoria|paragem cardiorrespiratoria',
 'sepsis-shock':'sepsis|sepsia|sepsis grave|shock septico|choque septico',
 'pulmonary-embolism':'tep|embolia pulmonar','diabetic-ketoacidosis-hhs':'cetoacidosis|cetoacidose|cad|estado hiperosmolar',
 'acute-severe-asthma':'asma grave|crisis asmatica|crise asmatica','acute-heart-failure':'edema agudo de pulmon|edema agudo do pulmao',
 'status-epilepticus':'estatus epileptico|estado de mal epileptico','hypertensive-emergencies':'emergencia hipertensiva',
 'trauma-major-hemorrhage':'politrauma|politraumatizado','tension-pneumothorax':'neumotorax a tension|pneumotorax hipertensivo',
 'acute-aortic-syndrome':'diseccion aortica|dissecao aortica','upper-gi-bleeding':'hematemesis|hematemese|hda',
 'cardiogenic-shock':'shock cardiogenico|choque cardiogenico','pediatric-sepsis':'sepsis pediatrica|sepsis infantil',
 'bronchiolitis':'bronquiolitis|bronquiolite','pediatric-dka':'cad pediatrica','pediatric-acute-asthma':'asma pediatrica'
};
const rows=Object.entries(titles);
export function planMatches(text:string){
 const q=' '+fold(text)+' ';
 if(/\b(sin|sem|no|nao|niega|nega|descartado|antecedente|previo|antigo|historico)\b/.test(q.replace(/\b(sin|sem) (alergias|medicacion|medicacao|medicamentos)\b/g,'')))return [];
 return rows.filter(([id,pair])=>[...pair,...(aliases[id]?.split('|')??[])].some(s=>q.includes(' '+fold(s)+' '))).map(([id])=>id);
}
export default function QuickPlan({text,lang}:{text:string;lang:string}){
 const [picked,setPicked]=useState('');
 const pt=lang==='pt', t=(es:string,p:string)=>pt?p:es;
 if(!['es','pt'].includes(lang)||!text.trim()||text.length>FAST_MAX_LENGTH)return null;
 const q=fold(text), r=resolveFast(text), candidates=planMatches(text);
 const child=r.ageMonths!==null&&r.ageMonths<216||r.ageYears!==null&&r.ageYears<18||/\b(nino|nina|crianca|pediatrico|lactante)\b/.test(q);
 const id=picked||(candidates.length===1&&!child&&!r.ambiguities.length?candidates[0]:'')||'';
 const guide=getCanonicalGuide(id);
 const st=id==='acute-coronary-syndrome'&&candidates.includes(id)&&!child&&r.ageYears!==null&&r.ageYears>=18&&!r.ambiguities.length&&/\b(supra|stemi|iamcest|scacest|elevacion del st|elevacao do st)\b/.test(q);
 const checks=[
 t('Diagnóstico, edad y peso verificados','Diagnóstico, idade e peso verificados'),
 t('Constantes, tiempos y vía de traslado revisados','Sinais vitais, tempos e transporte revistos'),
 t('Alergias, medicación, contraindicaciones y función renal revisadas','Alergias, medicação, contraindicações e função renal revistas'),
 t('Fármacos, dosis, vías, objetivos y reevaluación revisados por el médico','Fármacos, doses, vias, objetivos e reavaliação revistos pelo médico')];
 return <section className="card space-y-3 p-4" data-testid="quick-plan">
 <h2 className="text-xl font-bold">{t('Plan terapéutico para revisión','Plano terapêutico para revisão')}</h2>
 <p className="text-sm">{t('Simulación · confirma la patología. El texto no confirma el diagnóstico ni autoriza una prescripción.','Simulação · confirme a patologia. O texto não confirma o diagnóstico nem autoriza uma prescrição.')}</p>
 <select className="input" aria-label={t('Patología del plan','Patologia do plano')} value={id} onChange={e=>setPicked(e.target.value)}>
 <option value="">{t('Seleccionar guía','Selecionar guia')}</option>
 {[...rows].sort(([a],[b])=>Number(candidates.includes(b))-Number(candidates.includes(a))).map(([key,n])=><option key={key} value={key}>{n[pt?1:0]}</option>)}</select>
 {guide&&<div key={id} className="space-y-3">
 <p>{[r.ageYears!==null?r.ageYears+t(' años',' anos'):r.ageMonths!==null?r.ageMonths+t(' meses',' meses'):t('Edad por confirmar','Idade por confirmar'),r.weightKg!==null?r.weightKg+' kg':t('Peso por confirmar','Peso por confirmar'),/\b(sin|sem) alergias\b/.test(q)?t('«Sin alergias» escrito','«Sem alergias» registado'):t('Revisar alergias','Rever alergias'),/\b(sin|sem) (medicacion|medicacao|medicamentos)\b/.test(q)?t('«Sin medicación» escrito','«Sem medicação» registado'):t('Revisar medicación','Rever medicação')].join(' · ')}</p>
 {st?<div className="space-y-3 rounded-xl border border-warn p-4" data-testid="stemi-plan">
 <h3 className="font-bold">{t('Sospecha de infarto con elevación del ST · adulto','Suspeita de enfarte com elevação do ST · adulto')}</h3>
 {[
 t('Activar el código infarto ante ECG compatible. Avisar a hemodinámica y coordinar traslado sin esperar a la troponina.','Ativar a via verde coronária perante ECG compatível. Contactar hemodinâmica e coordenar transporte sem aguardar troponina.'),
 t('Valorar vía aérea, respiración y circulación. ECG de 12 derivaciones, monitorización continua, acceso venoso y disponibilidad de desfibrilación. Registrar inicio del dolor y hora del ECG.','Avaliar via aérea, respiração e circulação. ECG de 12 derivações, monitorização contínua, acesso venoso e desfibrilhador disponível. Registar início da dor e hora do ECG.'),
 t('Confirmar presión arterial, frecuencia, saturación, signos de choque y riesgo hemorrágico. Descartar disección aórtica si hay signos sugestivos.','Confirmar pressão arterial, frequência, saturação, sinais de choque e risco hemorrágico. Excluir dissecção aórtica se houver sinais sugestivos.'),
 t('Reperfusión. Priorizar angioplastia primaria si se prevé cruzar la lesión en 120 minutos desde el diagnóstico. Si se supera ese plazo y han pasado menos de 12 horas desde el inicio, valorar fibrinólisis solo tras excluir contraindicaciones y organizar traslado inmediato. Otras situaciones requieren decisión urgente con cardiología.','Reperfusão. Priorizar angioplastia primária se for possível cruzar a lesão em 120 minutos após o diagnóstico. Se exceder esse tempo e o início tiver ocorrido há menos de 12 horas, ponderar fibrinólise apenas após excluir contraindicações e organizar transferência imediata. Discutir os restantes casos com cardiologia de urgência.'),
 t('Revisar ácido acetilsalicílico, segundo antiagregante y anticoagulación según estrategia, sangrado, función renal y tratamientos previos. Valorar analgesia y oxígeno si hay hipoxemia. Dosis y vías pendientes de selección clínica.','Rever ácido acetilsalicílico, segundo antiagregante e anticoagulação conforme estratégia, hemorragia, função renal e terapêutica prévia. Avaliar analgesia e oxigénio se houver hipoxemia. Doses e vias por definir clinicamente.'),
 t('Reevaluar dolor, ECG, perfusión, arritmias y signos de insuficiencia cardiaca. Documentar tiempos, respuesta y entrega a la unidad coronaria.','Reavaliar dor, ECG, perfusão, arritmias e sinais de insuficiência cardíaca. Registar tempos, resposta e passagem de informação à unidade coronária.')
 ].map((s,i)=><p key={s}><b>{i+1} · </b>{s}</p>)}
 <a href="https://doi.org/10.1093/eurheartj/ehad191" className="underline">ESC 2023 · {t('síndromes coronarios agudos','síndromes coronárias agudas')}</a>
 </div>:<GuideReader guide={guide} lang={lang}/>}
 <Link className="btn-ghost" to={'/guides/'+id}>{t('Guía completa','Guia completo')}</Link>
 <Link className="btn-ghost" to="/acute-medications">{t('Farmacología aguda','Farmacologia aguda')}</Link>
 <fieldset><legend className="font-bold">{t('Comprobaciones pendientes de revisión médica','Verificações para revisão médica')}</legend>{checks.map(c=><label className="block py-2" key={c}><input type="checkbox"/> {c}</label>)}</fieldset>
 </div>}
 </section>
}
