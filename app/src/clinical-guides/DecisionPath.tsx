import {Burns} from './Burns';
import assessments from './assessmentLinks.json';
import {Link} from 'react-router-dom';
import data from './decisionPaths.json';
import {evidenceWindow,extensionNotice} from '../treatment-plans/evidenceExtension';
import titles from './titles.json';
import axes from './axes.json';

const forms:Record<string,string>={news2:'NEWS2',sofa:'SOFA','sofa-2':'SOFA-2',heart:'HEART','grace-2':'GRACE 2.0','wells-pe':'Wells · TEP','wells-dvt':'Wells · TVP',perc:'PERC','years-pe':'YEARS','glasgow-blatchford':'Glasgow-Blatchford',curb65:'CURB-65',nihss:'NIHSS','glasgow-coma':'Glasgow'};
const tools:Record<string,[string,string,string]>={
 'pediatric-outpatient-medications':['/pediatrics','Pautas domiciliarias','Tratamento domiciliário'],
 'emergency-procedures':['/procedures','Consultar técnicas','Consultar técnicas'],
 'icu-sedation-analgesia-infusions':['/drugs','Consultar perfusiones','Consultar perfusões'],
 'vasoactive-inotrope-infusions':['/drugs','Consultar perfusiones','Consultar perfusões'],
 'diabetic-ketoacidosis-hhs':['/acute-medications','Cálculo específico de crisis','Cálculo específico de crises'],
 'sodium-emergencies':['/acute-medications','Farmacología aguda','Farmacologia aguda'],
 'medication-selection-safety':['/drugs','Fármacos','Fármacos']
};
export function DecisionPath({id,pt}:{id:string;pt:boolean}){
 const entry=data[id as keyof typeof data];
 if(!entry)return null;
 const historicalPending='originalPending' in entry ? entry.originalPending : entry.pending;
 const t=(es:string,portuguese:string)=>pt?portuguese:es;
 const [q,yes,no]=pt?entry.pt:entry.es;
 const points=axes[id as keyof typeof axes]?.[pt?1:0];
 const tool=tools[id];
 const references=assessments[id as keyof typeof assessments];
 const now=Date.now();
 const {due,end,until}=evidenceWindow(id,entry.checked,entry.days,now);
 const overdue=now>=end;
 return <section className="clinical-flow" data-testid="decision-path" lang={pt?'pt':'es'}>
  <p className="mb-3 text-sm font-semibold text-amber-900">{t('Resumen de simulación pendiente de revisión. Consultar el original para criterios completos, excepciones y dosis.','Resumo de simulação por rever. Consultar o original para critérios completos, exceções e doses.')}</p>
  <div className="flow-node start"><h3>01 · {t('Comprobar','Verificar')}</h3><ul className="quick-check">{points?.map((point,i)=><li key={i}>{point}</li>)}</ul></div>
  <div className="flow-arrow" aria-hidden="true">↓</div><h2 className="decision-question">02 · {q}</h2>
  <div className="flow-fork">{[yes,no].map((value,i)=><div className={'flow-node route-'+i} key={i}><h3>{i===0?t('Sí','Sim'):t('No','Não')} →</h3>
    {id==='pediatric-cardiac-arrest'&&i===0&&<aside className="rounded-lg border border-current p-2 mb-2">
      <strong>ERC/RCUK 2025 · </strong><strong className="text-xl">4 J/kg</strong> · {t('Primer choque pediátrico por FV/TV sin pulso. Respetar el límite del equipo para adultos.','Primeiro choque pediátrico por FV/TV sem pulso. Respeitar o limite do equipamento para adultos.')}
      <p>{t('En ritmos refractarios, confirmar la secuencia de escalada con el protocolo pediátrico local.','Nos ritmos refratários, confirmar a sequência de escalada com o protocolo pediátrico local.')}</p>
      <a className="underline" target="_blank" rel="noreferrer" href="https://www.resus.org.uk/sites/default/files/2026-02/RCUK%20Paediatric%20emergency%20algorithms%20and%20resources%20Feb%2026%20V6.pdf#page=6">{t('Algoritmo pediátrico RCUK · pág. 6','Algoritmo pediátrico RCUK · pág. 6')}</a>
    </aside>}
    <ol className="quick-actions">{value?.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/u).map((step,j)=><li key={j}>{step}</li>)}</ol></div>)}</div>
  {id==='pediatric-burns'&&<Burns pt={pt}/>}
  {id==='hypertensive-emergencies'&&<section className="flow-node warn space-y-2">
   <h3>{t('Objetivos en adultos · AHA/ACC 2025','Objetivos no adulto · AHA/ACC 2025')}</h3>
   <p>{t('Valorar lesión neurológica, cardíaca, aórtica, renal, retiniana y complicaciones del embarazo. Una cifra elevada sin lesión aguda no define una emergencia hipertensiva.','Avaliar lesão neurológica, cardíaca, aórtica, renal, retiniana e complicações da gravidez. Um valor elevado sem lesão aguda não define uma emergência hipertensiva.')}</p>
   <p><b>{t('Solo en emergencia hipertensiva sin indicación específica, fuera del embarazo y del ictus.','Apenas em emergência hipertensiva sem indicação específica, fora da gravidez e do AVC.')}</b> {t('No aplicar a disección aórtica, edema pulmonar, síndrome coronario agudo, preeclampsia o eclampsia.','Não aplicar a dissecção aórtica, edema pulmonar, síndrome coronária aguda, pré-eclâmpsia ou eclâmpsia.')}</p>
   <ol className="list-decimal ps-5">
    <li>{t('Primera hora · reducir la presión arterial sistólica (PAS) como máximo un 25 %. El porcentaje corresponde a la PAS, no a la presión arterial media (PAM).','Primeira hora · reduzir a pressão arterial sistólica (PAS) em, no máximo, 25 %. A percentagem refere-se à PAS e não à pressão arterial média (PAM).')}</li>
    <li>{t('Durante las siguientes 2–6 h, solo si hay estabilidad clínica, buscar una presión inferior a 160/100 mmHg.','Nas 2–6 h seguintes, apenas com estabilidade clínica, procurar uma pressão inferior a 160/100 mmHg.')}</li>
   </ol>
   <p>{t('Elegir tratamiento intravenoso titulable según el síndrome. Comprobar contraindicaciones, cálculo de perfusión y objetivos locales. Evitar descensos bruscos, monitorizar continuamente y reevaluar con frecuencia estado neurológico y perfusión.','Escolher terapêutica intravenosa titulável segundo a síndrome. Confirmar contraindicações, cálculo da perfusão e objetivos locais. Evitar descidas bruscas, monitorizar continuamente e reavaliar frequentemente o estado neurológico e a perfusão.')}</p>
  </section>}
  <div className="flow-node join"><strong>03 · {t("Reevaluar","Reavaliar")}</strong> · {t('Si faltan datos, mantener la incertidumbre y reevaluar. No asumir una respuesta negativa.','Se faltarem dados, manter a incerteza e reavaliar. Não presumir uma resposta negativa.')}</div>
  {entry.scores.length>0&&<div className="mt-4"><h3 className="font-bold">{t('Escalas según indicación','Escalas conforme indicação')}</h3>
  {id==='pulmonary-embolism'&&<p>{t('Elegir una estrategia validada. PERC solo con probabilidad clínica baja. No combinar reglas de exclusión.','Escolher uma estratégia validada. PERC apenas com baixa probabilidade clínica. Não combinar regras de exclusão.')}</p>}
  {id==='emergency-infectious-diseases'&&<p>{t('CURB-65 solo para neumonía adquirida en la comunidad.','CURB-65 apenas para pneumonia adquirida na comunidade.')}</p>}
  {id==='acute-coronary-syndrome'&&<p>{t('HEART no debe retrasar la reperfusión. GRACE requiere su calculadora oficial.','HEART não deve atrasar a reperfusão. GRACE requer a calculadora oficial.')}</p>}
  <div className="flex flex-wrap gap-2 mt-2">{entry.scores.map(s=><Link key={s} className="btn-primary" to={'/scores?score='+s}>{forms[s]}</Link>)}</div></div>}
  {references&&<aside className="mt-4 space-y-2 text-sm" data-testid="assessment-references">
   <h3 className="font-bold">{t('Escalas y fuentes','Escalas e fontes')}</h3>
   {references.map(item=><div className="flex flex-wrap items-center gap-2" key={item.key}>
   {import.meta.env.VITE_SCORE_REVIEW==='1'&&<Link className="btn-ghost" to={'/scores?score='+item.key}>{t('Abrir ficha','Abrir ficha')} · {item.key==='cssrs'?'C-SSRS':(pt?item.pt:item.es).split(' · ')[0]}</Link>}
   <a href={item.url} className="block text-primary underline" target="_blank" rel="noreferrer">{pt?item.pt:item.es} ↗</a></div>)}
  </aside>}
  <div className="mt-4 flex flex-wrap gap-2">{tool&&<Link className="btn-primary" to={tool[0]}>{tool[pt?2:1]}</Link>}{entry.related.map(k=><Link key={k} to={'/guides/'+k} className="btn-ghost whitespace-normal">{titles[k as keyof typeof titles]?.[pt?1:0]} ↗</Link>)}</div>
  <aside className="mt-4 border-t pt-3 text-sm space-y-1" data-testid="source-audit">
   <h3 className="font-bold">{t('Evidencia y límites','Evidência e limites')}</h3>
   <p>{t('Última revisión del registro','Última revisão do registo')} · {entry.checked} · {until?extensionNotice(pt?'pt':'es',entry.checked,until).text:overdue?t('Revisión vencida','Revisão em atraso'):t('Revisar antes de','Rever antes de')+' '+new Date(due).toISOString().slice(0,10)}</p>
   {entry.access==='owner_reference'
     ? <p>{t('ISPAD 2026 · Cotejo independiente con el documento de referencia aceptado por el propietario. Sin verificación directa del PDF editorial.','ISPAD 2026 · Conferência independente com o documento de referência aceite pelo responsável. Sem verificação direta do PDF da editora.')}</p>
     : <p>{t('Consulta bibliográfica','Consulta bibliográfica')} · {'consulted' in entry ? entry.consulted : '03/12/2026'} · {entry.access==='document'?t('Documento localizado','Documento localizado'):entry.access==='match'?t('Enlace localizado en búsqueda','Ligação localizada na pesquisa'):t('Verificación manual pendiente','Verificação manual pendente')}</p>}
   {'originalPending' in entry && <p>{t('Campos sin cita explícita en el texto actual · recuento automático','Campos sem citação explícita no texto atual · contagem automática')} · {entry.pending}</p>}
   {historicalPending>0&&<p>{t('Auditoría del 30/11 · enunciados señalados originalmente, con referencias posteriores de alcance limitado','Auditoria de 30/11 · enunciados assinalados inicialmente, com referências posteriores de âmbito limitado')} · {historicalPending}</p>}
   {[entry.reference,entry.extra].map((url,i)=>url&&<a key={i} href={url} target="_blank" rel="noreferrer" className="block underline text-primary break-words">{i?t('Referencia complementaria','Referência complementar'):t('Fuente del registro','Fonte do registo')} · {new URL(url).hostname} ↗</a>)}
  </aside>
 </section>
}
