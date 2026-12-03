import ClinicalValue from '../components/ClinicalValue';
import dictionary from '../i18n/scoreReview.json';
import base from '../i18n/scoreText.json';

export const official = new Set(['grace-2','cssrs','clinical-frailty','poisoning-severity','mmrc','wong-baker','saps3','barthel']);
const references:Record<string,string>={
 news2:'https://www.rcp.ac.uk/resources/national-early-warning-score-news-2/',
 'meld-na':'https://www.hrsa.gov/optn/data-calculators/allocation-calculators/meld-calculator',
 'meld-na-formula':'https://www.hrsa.gov/optn/data-calculators/allocation-calculators/meld-calculator',
 nihss:'https://www.ninds.nih.gov/sites/default/files/2025-03/KnowStroke_NIHStrokeScale_March2025_508c.pdf',
 'clinical-frailty':'https://www.dal.ca/sites/gmr/our-tools/translations.html',
 cssrs:'https://cssrs.columbia.edu/the-columbia-scale-c-ssrs/translations/',
 'ckd-epi-2021':'https://www.kidney.org/professionals/ckd-epi-creatinine-equation-2021',
 'cockcroft-gault':'https://www.kidney.org/professionals/kdoqi/cockcroft-gault-equation-estimating-creatinine-clearance'
};
import {wording} from './scoreLanguage';
export {wording};
import {formulaContext} from './FormulaContext';
export function scoreLabel(text:string,lang:string){
 const i=['es','pt','en','zh'].indexOf(lang);
 return base[text as keyof typeof base]?.[i]??dictionary[text as keyof typeof dictionary]?.[i]??text;
}
export function applicable(id:string,key:string,v:Record<string,string>){
 if(id==='pecarn-head-injury'&&!['age_years','gcs','altered_mental_status','severe_mechanism'].includes(key))
  return !!v.age_years&&(Number(v.age_years.replace(',','.'))<2)===['palpable_skull_fracture','nonfrontal_scalp_hematoma','loc_seconds','acting_normally_parent'].includes(key);
 if(id==='kings-college'&&!['paracetamol_related','inr'].includes(key))
  return !!v.paracetamol_related&&(v.paracetamol_related==='true')!==['age','unfavorable_etiology','jaundice_to_encephalopathy_days','bilirubin_umol_L'].includes(key);
 if(id==='tokyo-biliary'&&!['condition','wbc_10e9_L'].includes(key)&&!key.startsWith('organ_dysfunction.'))
  return !!v.condition&&(v.condition==='"acute_cholecystitis"')===['palpable_tender_ruq_mass','symptom_duration_h','marked_local_inflammation'].includes(key);
 return true;
}
export function ReviewNotice({id,lang}:{id:string;lang:string}){
 const t=wording(lang);
 return <div className="space-y-2 text-sm">
 {official.has(id)&&<p className="font-bold text-warn">{t('Instrumento oficial. Comprueba permisos y versión. Puede requerir una puntuación externa o criterios ya evaluados.','Instrumento oficial. Verifique a autorização e a versão. Pode exigir pontuação externa ou critérios já avaliados.','Official instrument. Check permissions and version. External scoring or prior assessment may be required.','官方量表。请核对授权和版本，可能需要外部评分或预先评估。')}</p>}
 {references[id]&&<a className="underline" target="_blank" rel="noreferrer" href={references[id]}>{t('Referencia oficial complementaria','Referência oficial complementar','Additional official reference','补充官方参考资料')}</a>}
 </div>
}
const suppress=new Set(['id','status','registry_id','unit','version','formula','formula_alias','official_url','official_resource','official_calculator','warning','description','source','linear_predictor','age_years','age_days','hours']);
export function ReviewResult({data,lang,use}:{data:Record<string,unknown>;lang:string;use:string}){
 const t=wording(lang),local=(x:string)=>scoreLabel(x.replaceAll('_',' '),lang);
 const fmt=(v:unknown)=>typeof v==='number'?new Intl.NumberFormat(lang,{maximumSignificantDigits:8}).format(v):typeof v==='boolean'?(v?t('Sí','Sim','Yes','是'):t('No','Não','No','否')):local(String(v));
 const scalars=Object.entries(data).sort(([a],[b])=>Number(['value','total','score'].includes(b))-Number(['value','total','score'].includes(a))).filter(([k,v])=>!suppress.has(k)&&['number','string','boolean'].includes(typeof v));
 const range=Array.isArray(data.range)?data.range:null;
 const unit=String(data.unit??'').replace('age*',t('edad × ','idade × ','age × ','年龄 × ')).replace('mmHg (expected ±2)','mmHg (±2)').replace('mL/day',t('mL/día','mL/dia','mL/day','mL/日')).replace('mL/24h starting estimate','mL/24 h').replace(' (legacy MELD-Na; not current OPTN MELD 3.0)',' · MELD-Na').replace('percent','%').replace('ratio',t('cociente','razão','ratio','比值')).replace('points',t('puntos','pontos','points','分'));
 const external=data.official_url??data.official_calculator??data.official_resource;
 return <div className="space-y-3" data-testid="review-result">
 {scalars.map(([key,value])=><div key={key} className="rounded-xl bg-surface-2 p-3"><p className="text-sm">{local(key)}</p><strong className="text-xl">{fmt(value)} {key==='value'?unit:''}</strong></div>)}
 {range&&<p>{t('Intervalo de la escala','Intervalo da escala','Score range','量表范围')} · {range.map(fmt).join(' – ')}</p>}
 <h3 className="font-bold">{t('Interpretación y límites','Interpretação e limites','Interpretation and limitations','解读和局限性')}</h3>
 <p>{use}</p>
 {formulaContext(String(data.id),data.value,lang)}
 {typeof data.warning==='string'&&<p className="text-warn">{local(data.warning)}</p>}
 {typeof data.description==='string'&&<p>{local(data.description)}</p>}
 {typeof external==='string'&&external.startsWith('https://')&&<a className="btn-primary" href={external} target="_blank" rel="noreferrer">{t('Abrir instrumento oficial','Abrir instrumento oficial','Open official instrument','打开官方量表')}</a>}
 {!scalars.length&&<p>{t('Sin puntuación calculada. Revisa las condiciones y el instrumento oficial.','Sem pontuação calculada. Reveja as condições e o instrumento oficial.','No score calculated. Check prerequisites and the official tool.','未计算评分。请核对条件和官方工具。')}</p>}
 <p>{t('No aplicar umbrales de otra versión o población. Verifica el resultado y las advertencias en la fuente.','Não aplicar limiares de outra versão ou população. Verifique o resultado e os avisos na fonte.','Do not apply thresholds from other versions or populations. Check results and warnings against the source.','请勿套用其他版本或人群的阈值。请核对原始资料中的结果与警告。')}</p>
 <details><summary>{t('Resultado original y desglose','Resultado original e detalhes','Original result and breakdown','原始结果和明细')}</summary><ClinicalValue value={data} sourceLanguage="es"/></details>
 </div>
}
