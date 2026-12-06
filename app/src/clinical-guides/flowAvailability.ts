export const clinicalFlowSources = {
  'adult-cardiac-arrest': ['ERC / RCUK 2025','https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/adult-advanced-life-support-guidelines'],
  'altered-consciousness': ['ACR 2024 · TC','https://acsearch.acr.org/docs/3102409/Narrative/'],
  anaphylaxis: ['RCUK 2021','https://www.resus.org.uk/sites/default/files/2021-05/Emergency%20Treatment%20of%20Anaphylaxis%20May%202021_0.pdf'],
} as const;
export function hasFlow(id:string,lang:string) {
  return (lang==='es'||lang==='pt') && Object.hasOwn(clinicalFlowSources,id);
}

export const urgentFlowIds=['acute-ischemic-stroke','sodium-emergencies','pediatric-abdominal-surgical-emergencies'];
export const urgent=(id:string)=>import.meta.env.DEV&&urgentFlowIds.includes(id);
