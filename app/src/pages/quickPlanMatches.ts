import titles from '../clinical-guides/titles.json';

export const foldPlanText=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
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
export const planTitles=Object.entries(titles);
export function planMatches(text:string){
 const q=' '+foldPlanText(text)+' ';
 if(/\b(sin|sem|no|nao|niega|nega|descartado|antecedente|previo|antigo|historico)\b/.test(q.replace(/\b(sin|sem) (alergias|medicacion|medicacao|medicamentos)\b/g,'')))return [];
 return planTitles.filter(([id,pair])=>[...pair,...(aliases[id]?.split('|')??[])].some(s=>q.includes(' '+foldPlanText(s)+' '))).map(([id])=>id);
}
