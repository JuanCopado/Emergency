import dictionary from '../i18n/scoreReview.json';
import base from '../i18n/scoreText.json';

export const official = new Set(['grace-2','cssrs','clinical-frailty','poisoning-severity','mmrc','wong-baker','saps3','barthel']);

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
