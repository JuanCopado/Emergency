import {guideChoices} from './guideInterventions';
import {blockHash} from '../clinical-guides/guideLanguage';
import {guideDeadline,guideExtensionNotice} from './guideValidity';
import paths from '../clinical-guides/decisionPaths.json';
import links from '../clinical-guides/evidenceLinks.json';

const key='upper-gi-bleeding';
type Locale='pt'|'en';
type Copy=[label:string,check:string,detail:string];
function translated(lang:Locale):Record<string,Copy>{
  const pt=lang==='pt';
  const drug=(name:string,sodium=false):Copy=>pt?
    [name+' na suspeita de hemorragia varicosa','Rever indicação, contraindicações e protocolo local para '+name+'.',
      'Vasoativo na suspeita de hemorragia varicosa. Confirmar esquema e duração com hepatologia.'+(sodium?' Vigiar o sódio.':'')]:
    [name+' for suspected variceal bleeding','Review the indication, contraindications and local protocol for '+name+'.',
      'Vasoactive therapy for suspected variceal bleeding. Check regimen and duration with hepatology.'+(sodium?' Monitor sodium.':'')];
  return {
    'ppi-continuous':pt?
      ['IBP em perfusão contínua após hemostase de úlcera de alto risco','Confirmar hemostase, estigmas de alto risco e viabilidade da perfusão contínua segundo o protocolo.',
       'Confirmar compatibilidade, estabilidade e substituição da preparação com a farmácia. Vigiar recidiva hemorrágica e planear o controlo de H. pylori.']:
      ['Continuous PPI infusion after hemostasis of a high-risk ulcer','Confirm hemostasis, high-risk stigmata and feasibility of continuous infusion per protocol.',
       'Check compatibility, stability and replacement of the preparation with pharmacy. Monitor for rebleeding and plan H. pylori follow-up.'],
    'ppi-intermittent':pt?
      ['IBP intermitente após hemostase de úlcera de alto risco','Confirmar hemostase, estigmas de alto risco e esquema intermitente previsto no protocolo.',
       'Confirmar via e intervalos com gastrenterologia segundo o protocolo. Vigiar recidiva hemorrágica e planear o controlo de H. pylori.']:
      ['Intermittent PPI after hemostasis of a high-risk ulcer','Confirm hemostasis, high-risk stigmata and a protocol-supported intermittent regimen.',
       'Check route and intervals with gastroenterology per protocol. Monitor for rebleeding and plan H. pylori follow-up.'],
    rescue:pt?
      ['Recidiva após hemostase','Confirmar recidiva e ativar reavaliação especializada.','Repetir a hemostase endoscópica. Considerar clipe de resgate e, se falhar, embolização. Cirurgia se a embolização for inviável ou ineficaz.']:
      ['Rebleeding after hemostasis','Confirm recurrence and initiate specialist reassessment.','Repeat endoscopic hemostasis. Consider a rescue clip and, if unsuccessful, embolization. Surgery if embolization is infeasible or ineffective.'],
    terlipressin:drug(pt?'Terlipressina':'Terlipressin',true),
    octreotide:drug(pt?'Octreótido':'Octreotide'),
    somatostatin:drug(pt?'Somatostatina':'Somatostatin'),
    esophageal:pt?
      ['Origem esofágica confirmada','Confirmar localização esofágica e disponibilidade de endoscopia terapêutica.','Coordenar laqueação endoscópica e avaliar indicação para TIPS precoce. Após controlo, discutir profilaxia secundária com hepatologia.']:
      ['Confirmed esophageal source','Check esophageal location and availability of therapeutic endoscopy.','Coordinate endoscopic band ligation and assess eligibility for early TIPS. After bleeding control, discuss secondary prophylaxis with hepatology.'],
    gastric:pt?
      ['Origem gástrica confirmada','Confirmar anatomia das varizes gástricas e via de referenciação.','Coordenar obliteração ou intervenção endoscópica especializada e tratamento vascular definitivo segundo a anatomia. Não aplicar por rotina a laqueação esofágica.']:
      ['Confirmed gastric source','Confirm gastric variceal anatomy and referral pathway.','Coordinate obliteration or specialist endoscopic treatment and definitive vascular therapy based on anatomy. Do not default to esophageal band ligation.'],
  };
}

export function hdaReference(lang:string){
  if(lang!=='pt'&&lang!=='en')return null;
  // Reconcile both drafts before accepting any change to the original alternatives.
  const sourceVersion=blockHash(JSON.stringify([guideChoices('peptic'),guideChoices('variceal')]));
  if(sourceVersion!=='8852d963')return null;
  const editions:Record<string,string>={'d258c7d1edb367':'Baveno VII','650cfc0529a898':'Baveno VIII'};
  // Only the two consensus documents support this translation. Product profiles remain in Spanish.
  const consensus=links[key].filter(([id])=>id&&Object.hasOwn(editions,id));
  if(Object.keys(editions).some(key=>consensus.filter(([id,url])=>id===key&&url?.startsWith('https://')).length!==1)||consensus.length!==2)return null;
  const pt=lang==='pt',copy=translated(lang);
  const groups=(['peptic','variceal'] as const).map(branch=>{
    const ulcer=branch==='peptic';
    const title=ulcer?(pt?'Úlcera péptica':'Peptic ulcer'):(pt?'Suspeita de hemorragia varicosa em cirrose':'Suspected variceal bleeding in cirrhosis');
    const sources=ulcer?[{label:'ESGE 2026',url:paths[key].reference}]:
      consensus.map(([id,url])=>({label:editions[id!]!,url}));
    const choices=guideChoices(branch).map(({id,line})=>{
      const row=copy[id];
      if(!row||line)return null;
      const [label,check,detail]=row;
      return {id,label,check,detail};
    });
    return {branch,title,sources,choices};
  });
  if(groups.some(g=>g.choices.some(c=>!c)))return null;
  const extension=guideExtensionNotice(key,lang);
  return {guide:key,language:lang,sourceVersion,sourceLanguage:'es',population:'nonpregnant_adults',
    expiresAt:new Date(guideDeadline(key)).toISOString(),translation:'machine_draft_unreviewed',runtime_allowed:false,
    ...(extension?{evidence_reviewed:false,evidenceNotice:extension.text}:{}),
    notice:pt?'Tradução clínica pendente. Referência parcial para simulação em adultos não grávidos. Nenhuma opção selecionada. Não utilizar em doentes.':
      'Clinical translation pending. Partial reference for simulation in nonpregnant adults. No option selected. Do not use for patient care.',groups};
}
