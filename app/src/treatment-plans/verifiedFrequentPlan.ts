import {readPlanNumber,type PlanNumericContext} from './planNumeric';
import {actionChecks} from './actionReview';
import type {PlanAction} from './planAction';
import {frequentAssessment} from './frequentAssessment';
import evidence from './frequentEvidence.json';
import {frequentCatalog} from './frequentCatalog';
import {utiBranchDefinition} from './scopeContext';
import {loperamideJurisdictions,loperamideProductOptions,resolveLoperamide,type LoperamideJurisdiction} from './loperamideProfiles';
import {copdNivAssessment,type NivState} from './copdNiv';
import {allergyTextConflict,confirmedAbsence} from './allergyTextConflict';
export {evidence as frequentEvidence};
export type FrequentContext=PlanNumericContext & {caseText:string;age:string;weight:string;scope:string;allergy:string;branch:string;option:string;spo2:string;pef:string;careSetting:string;ipratropium:string;crcl:string;egfr:string;support:string;antiemetic:string;steroid:string;antibiotic:string;purulence:string;nsaidSafe:string;triptanSafe:string;metoclopSafe:string;sex:string;glucose:string;glucoseUnit:string;swallow:string;glucagonSuitable:string;previousIM:string;elapsedIM:string;shock:string;redFlags:string;diarrheaRisk:string;nivGuideline:string;gasPh:string;gasCo2:string;gasCo2Unit:string;optimalTreatment:string;respRate:string;gcs:string;vomiting:string;airway:string;haemodynamic:string;arrest:string;nivFailure:string;expertTeam:string;jurisdiction:string;loperamideProduct:string;thiamineRisk:string;hypoDischarge:string;postGlucose:string;postGlucoseUnit:string;hypoRecovered:string;wernickeSuspected:string;thiamineProduct:string;wernickeReadiness:string;thiamineProductRef:string;maleProfile:string;urineCulture:string;tmpSafety:string;tmpProduct:string;allergyTextResolution:string;allergyTextSeen:string;reviewed:boolean;products:boolean;criteria:boolean};
export const emptyFrequentContext:FrequentContext={numericEntries:{},caseText:'',age:'',weight:'',scope:'',allergy:'',branch:'',option:'',spo2:'',pef:'',careSetting:'',ipratropium:'',crcl:'',egfr:'',support:'',antiemetic:'',steroid:'',antibiotic:'',purulence:'',nsaidSafe:'',triptanSafe:'',metoclopSafe:'',sex:'',glucose:'',glucoseUnit:'',swallow:'',glucagonSuitable:'',previousIM:'',elapsedIM:'',shock:'',redFlags:'',diarrheaRisk:'',nivGuideline:'',gasPh:'',gasCo2:'',gasCo2Unit:'',optimalTreatment:'',respRate:'',gcs:'',vomiting:'',airway:'',haemodynamic:'',arrest:'',nivFailure:'',expertTeam:'',jurisdiction:'',loperamideProduct:'',thiamineRisk:'',hypoDischarge:'',postGlucose:'',postGlucoseUnit:'',hypoRecovered:'',wernickeSuspected:'',thiamineProduct:'',wernickeReadiness:'',thiamineProductRef:'',maleProfile:'',urineCulture:'',tmpSafety:'',tmpProduct:'',allergyTextResolution:'',allergyTextSeen:'',reviewed:false,products:false,criteria:false};
export type FrequentLine={id:string;name:string;dose:string;route:string;timing:string;administration:string;condition:string;sources:string[]};
export type PlanField={key:keyof FrequentContext;label:string;options?:readonly(readonly[string,string])[]};
const yesNo=[['no','No, tras revisión'],['yes','Sí · revisar estrategia']] as const;
export function frequentFields(key:string,c:FrequentContext):PlanField[]{
 const fields:PlanField[]=[];
 const field=(k:PlanField['key'],label:string,options?:PlanField['options'])=>fields.push({key:k,label,options});
 // Acta F (12/12/2026): registro explícito de qué fuente prevalece cuando el texto del caso documenta alergia y el selector no.
  const allergyText=c.allergy==='none'&&key!=='anafilaxia-adulto'?allergyTextConflict(c.caseText,[],c.allergyTextSeen):null;
 if(allergyText)field('allergyTextResolution',`Conflicto de alergia: el caso documenta${allergyText.written?'':'ba'} «${allergyText.literal}» y el selector indica «sin alergias»`,[[confirmedAbsence(allergyText.literal),'Confirmo tras revisión la ausencia de alergia a este principio activo y a su clase (prevalece el selector)']]);
 if(['asma-adulto','epoc-agudizado'].includes(key))field('spo2','SpO₂ (%)');
 if(key==='asma-adulto'){
  field('careSetting','Entorno de atención',[['ed','Urgencias / unidad de atención aguda'],['primary','Atención primaria']]);
  if(['ed','primary'].includes(c.careSetting)&&['moderate','severe'].includes(c.branch)){
   field('ipratropium','Decisión sobre ipratropio inicial',[['include',c.careSetting==='ed'?'Disponible y adecuado tras revisión':'Necesario, disponible y adecuado tras revisión'],['unavailable','No disponible'],['omit','No indicado en este caso'],['contraindicated','Contraindicación individual']]);
  }
  field('branch','Presentación de asma',[['moderate','Moderada'],['severe','Grave · atención monitorizada']]);field('pef','PEF (% mejor/predicho; si no posible, escribir no-posible)');field('swallow','Vía oral para prednisolona',[['safe','Segura y tolerada tras revisión'],['unsafe','No segura/tolerada · individualizar vía']]);}
 if(key==='epoc-agudizado'){
  field('branch','Situación respiratoria EPOC',[['stable','Sin insuficiencia ventilatoria que exija otra vía'],['failure','Acidosis, agotamiento o deterioro · escalar']]);
  field('steroid','Corticoide sistémico',[['include','Incluir por indicación revisada'],['omit','No indicado en este caso revisado']]);
  field('antibiotic','Antibiótico EPOC',[['none','No indicado'],['amoxicillin','Amoxicilina · NG114'],['doxycycline','Doxiciclina · NG114']]);
  field('nivGuideline','VNI · guía de referencia (umbrales sin mezclar)',[['ers-ats','ERS/ATS 2017 · pH ≤7.35 y PaCO₂ >45 mmHg'],['bts-ics','BTS/ICS 2016 · pH <7.35 y pCO₂ >6.5 kPa tras tratamiento óptimo']]);
  field('gasPh','pH arterial');field('gasCo2','CO₂ arterial');field('gasCo2Unit','Unidad de CO₂',[['mmhg','mmHg'],['kpa','kPa']]);
  if(c.nivGuideline==='bts-ics')field('optimalTreatment','Persiste tras tratamiento médico óptimo y O₂ controlado',[['yes','Sí, persiste'],['no','No o sin completar']]);
  field('respRate','Frecuencia respiratoria (/min)');field('gcs','GCS (3–15)');
  field('vomiting','Vómitos incoercibles o aspiración',[['no','No'],['yes','Sí']]);
  field('airway','Protección de la vía aérea',[['preserved','Conservada'],['uncertain','Dudosa'],['lost','Perdida']]);
  field('haemodynamic','Situación hemodinámica',[['stable','Estable'],['unstable','Inestable no refractaria'],['refractory','Inestabilidad grave refractaria']]);
  field('arrest','Parada o periparada respiratoria',[['no','No'],['yes','Sí']]);
  field('nivFailure','Ensayo de VNI fallido o deterioro (incl. pH <7.15 persistente)',[['no','No'],['yes','Sí']]);
  field('expertTeam','Equipo experto y capacidad de IOT inmediata',[['yes','Disponibles'],['no','No disponibles']]);
  if(c.antibiotic!==''&&c.antibiotic!=='none'){field('purulence','Criterios bacterianos revisados',[['yes','Purulencia más síntoma cardinal/riesgo que justifica pauta'],['no','No confirmados']]);field('crcl','ClCr revisado (mL/min)');}
 }
 if(key==='nac-no-grave'){field('option','Antibiótico NAC',[['amoxicillin','Amoxicilina · ATS/IDSA'],['doxycycline','Doxiciclina · ATS/IDSA']]);field('crcl','ClCr revisado (mL/min)');}
 if(key==='cistitis-no-complicada'){
  field('sex','Perfil de infección urinaria',[['woman','Mujer no gestante · cistitis no complicada'],['man','Varón · ITU en varón'],['other','Otro perfil (gestante, fiebre, dolor lumbar, sonda, anomalía) · individualizar']]);field('jurisdiction','Jurisdicción del producto',loperamideJurisdictions);
  if(c.sex==='man'){
   field('maleProfile','ITU en varón: perfil clínico',[['localized','ITU baja localizada, afebril, sin sospecha de prostatitis ni afectación renal/sistémica'],['excluded','Fiebre, prostatitis no excluida, pielonefritis o ITU sistémica']]);
   field('urineCulture','Urocultivo recogido y susceptibilidad/epidemiología local compatibles con TMP-SMX',[['susceptible','Sí, revisado'],['no','No, pendiente o resistencia esperada']]);
   field('tmpSafety','Sin alergia a sulfamidas/trimetoprima, interacciones de alto riesgo (AVK, metotrexato, IECA/ARA-II/espironolactona, sulfonilureas), hiperpotasemia ni alteración hematológica',[['yes','Sí, revisado'],['no','No o dudoso · validación médica']]);
   if(c.jurisdiction==='ES')field('tmpProduct','Producto TMP-SMX',[['septrin-forte-58501','Septrin Forte 160/800 mg comprimidos (CIMA 58501) · ClCr >30'],['septrin-80-400-48670','Septrin 80/400 mg comprimidos (Nº reg. AEMPS 48670; ficha conjunta) · ClCr 15–30']]);
   field('crcl','ClCr revisado (mL/min)');
  }else{
  field('option','Antibiótico cistitis',[['fosfomycin','Fosfomicina3 g · única dosis'],['nitrofurantoin','Nitrofurantoína MR100 mg · EAU5 días']]);
  if(c.option==='nitrofurantoin')field(c.jurisdiction==='ES'?'crcl':'egfr',c.jurisdiction==='ES'?'ClCr revisado (mL/min) · métrica de la ficha AEMPS':'eGFR revisado (mL/min/1.73 m²) · métrica MHRA');
  if(c.option==='fosfomycin')field('crcl','ClCr revisado (mL/min)');
  }
 }
 if(key==='pielonefritis-estable')field('crcl','ClCr revisado (mL/min)');
 if(['nac-no-grave','cistitis-no-complicada','pielonefritis-estable'].includes(key))field('support','Dolor/fiebre del caso',[['none','No precisa fármaco sintomático'],['paracetamol','Añadir paracetamol si apto']]);
 if(key==='migrana-aguda'){
  field('option','Tratamiento de migraña',[['sumatriptan-ibuprofen','Sumatriptán + ibuprofeno'],['sumatriptan-paracetamol','Sumatriptán + paracetamol'],['sumatriptan','Solo sumatriptán'],['ibuprofen','Solo ibuprofeno'],['paracetamol','Solo paracetamol']]);
  if(c.option.includes('sumatriptan'))field('triptanSafe','Contraindicaciones/interacciones de triptán',yesNo);
  field('antiemetic','Antiemético por náuseas',[['none','No necesario'],['metoclopramide','Metoclopramida · dosis inicial']]);
  if(c.antiemetic==='metoclopramide'){field('metoclopSafe','Contraindicaciones de metoclopramida',yesNo);field('crcl','ClCr revisado (mL/min)');}
 }
 if(['colico-renal','lumbalgia-aguda'].includes(key)||key==='migrana-aguda'&&c.option.includes('ibuprofen'))field('nsaidSafe','Contraindicación o riesgo GI/renal/CV que invalida este AINE simple',yesNo);
 if(key==='urticaria-aguda')field('egfr','Función renal estimada revisada (mL/min; tabla de producto)');
 if(key==='anafilaxia-adulto'){field('previousIM','Dosis IM apropiadas ya administradas (número)');if(c.previousIM!==''&&c.previousIM!=='0')field('elapsedIM','Minutos desde última adrenalina IM');field('shock','Shock/hipoperfusión que precisa cristaloide',[['no','No'],['yes','Sí, reevaluación tras bolo']]);}
 if(key==='hipoglucemia-adulto'){
  field('glucose','Glucemia medida');field('glucoseUnit','Unidad de glucemia',[['mgdl','mg/dL'],['mmol','mmol/L']]);
  field('swallow','Consciencia y deglución',[['safe','Consciente, orientado y deglución segura'],['unsafe','No segura: somnolencia, disfagia, vómitos o dieta absoluta']]);field('thiamineRisk','Alcoholismo o desnutrición',yesNo);if(c.thiamineRisk==='yes'){field('wernickeSuspected','Sospecha de encefalopatía de Wernicke (tras corregir la glucemia o clínica neurológica compatible)',[['no','No, tras revisión'],['yes','Sí, sospechada']]);if(c.wernickeSuspected==='yes'){field('thiamineProduct','Producto/formulación de tiamina IV',[['verified','Presentación IV seleccionada y verificada con su ficha y el protocolo local'],['unverified','No seleccionada o sin verificar']]);field('thiamineProductRef','Presentación IV seleccionada y referencia de ficha/protocolo (nombre, registro o documento)');field('wernickeReadiness','Vía, preparación/dilución/administración según ficha, acceso venoso, monitorización, equipo para anafilaxia y conducta tras 3 días comprobados',[['yes','Sí, comprobado'],['no','No o incompleto']]);}}field('postGlucose','Glucemia de recontrol tras el rescate (medida distinta de la inicial)');field('postGlucoseUnit','Unidad de la glucemia de recontrol',[['mgdl','mg/dL'],['mmol','mmol/L']]);field('hypoRecovered','Tras el rescate: consciencia plena y deglución/tolerancia oral seguras',[['yes','Sí, comprobado'],['no','No o dudoso (somnolencia, vómitos, disfagia, dieta absoluta)']]);field('hypoDischarge','Destino tras recuperación',[['high','Sulfonilurea, sobredosis de insulina basal/ultralenta, recurrencia, LRA/hepatopatía grave o sin soporte domiciliario'],['basal-usual','DM1/DM2 con basal habitual, episodio leve aislado con causa puntual resuelta, estable y con apoyo domiciliario']]);
  field('option','Vía de corrección',[['oral','Glucosa/hidrato rápido oral'],['iv10','Glucosa IV10%'],['iv20','Glucosa IV20%'],['glucagon','Sin IV · glucagón IM en perfil apto']]);
  if(c.option==='glucagon')field('glucagonSuitable','Insulinodependiente, sin depleción de glucógeno/alcohol/hepatopatía/sulfonilurea que invalide rescate',[['yes','Apto tras revisión; buscar acceso IV'],['no','No apto o incierto']]);
 }
 if(key==='gastroenteritis-adulto'){field('option','Tratamiento sintomático de diarrea',[['ors','Solo rehidratación oral'],['loperamide','SRO + loperamida si apto']]);if(c.option==='loperamide'){field('diarrheaRisk','Fiebre, sangre, colitis, C.difficile, infección invasiva o íleo',yesNo);field('jurisdiction','Jurisdicción del producto',loperamideJurisdictions);const opts=loperamideProductOptions[c.jurisdiction as LoperamideJurisdiction];if(opts?.length)field('loperamideProduct','Medicamento/formulación y modalidad (OTC/Rx)',opts);}}
 return fields;
}
export function verifiedFrequentPlan(key:string,c:FrequentContext){
 const catalogDefinition=frequentCatalog.find(d=>d.key===key);if(!catalogDefinition)throw new Error('Unknown condition');
 const definition=utiBranchDefinition(key,c.sex,catalogDefinition,c.maleProfile);
 const {missing,blocks,hold}=actionChecks();
 const warnings:string[]=[],lines:FrequentLine[]=[];
 const rawAge=readPlanNumber(c,'age',0,120),adultScopeOut=key==='gastroenteritis-adulto'&&rawAge!==null&&rawAge<18;
 const age=readPlanNumber(c,'age',18,120),weight=readPlanNumber(c,'weight',1,500),crcl=readPlanNumber(c,'crcl',0,300),egfr=readPlanNumber(c,'egfr',0,300);
 if(!c.caseText.trim())hold('treatments','Añadir caso sintético concreto.');if(age===null)hold('treatments','Edad adulta válida obligatoria.');
 if(c.scope!=='standard')hold('treatments','Confirmar alcance: adulto no gestante, sin AKI/diálisis/hepatopatía grave ni situación que requiera otra pauta.');
 if(c.allergy!=='none'&&key!=='anafilaxia-adulto')hold('treatments','Aclarar alergia a los fármacos seleccionados; si existe, elegir estrategia apta fuera de este candidato.');
 if(key==='anafilaxia-adulto'&&!['none','present'].includes(c.allergy))hold('adrenaline-im','Revisar alergias/producto sin retrasar adrenalina IM, que no tiene contraindicación absoluta en anafilaxia.');
 if(!c.reviewed)hold('treatments','Falta revisión conjunta del caso y medicación previa.');if(!c.products)hold('treatments','Verificar productos exactos, preparaciones, vías y exposición diaria total.');if(!c.criteria)hold(['treatments','destination'],'Falta comprobar los criterios de esta patología.');
 if(!['anafilaxia-adulto','hipoglucemia-adulto','asma-adulto'].includes(key)&&c.redFlags!=='no')hold(['treatments','destination'],'Hay banderas rojas o están sin aclarar: no validar el perfil estable; reevaluar/escalar.');
 const actions:PlanAction[]=[frequentAssessment(definition.key,c.redFlags)];
 // Guardas generales que impiden construir pautas nuevas (auditoría 7537030244): edad, alcance, alergia, revisión, productos, criterios y banderas rojas.
 const generalExclusion=[!c.caseText.trim()?'caso sintético ausente':'',age===null?'edad adulta no válida':'',c.scope!=='standard'?'alcance no confirmado':'',c.allergy!=='none'?'alergia presente o sin aclarar':'',!c.reviewed?'revisión conjunta pendiente':'',!c.products?'productos sin verificar':'',!c.criteria?'criterios sin comprobar':'',!['anafilaxia-adulto','hipoglucemia-adulto','asma-adulto'].includes(key)&&c.redFlags!=='no'?'banderas rojas presentes o sin aclarar':''].filter(Boolean);
 if(adultScopeOut){
  hold('*','FUERA_DE_ALCANCE_PLAN_ADULTO: el plan de gastroenteritis aplica solo a 18 años o más. No se genera pauta ni recomendación automática de loperamida en menores de 18 años.');
  actions.push({id:'gastro-adult-scope',treatment:'loperamide',title:'Fuera de alcance del plan adulto',source:'diarrheaPediatric',status:'CONTRAINDICADO',detail:'FUERA_DE_ALCANCE_PLAN_ADULTO. Edad <18 años: este plan no emite pauta. IDSA 2017 Rec. 47 desaconseja antimotilidad en <18 años con diarrea aguda. La autorización de ficha técnica para adolescentes es información regulatoria separada y no habilita el plan adulto.'});
 }
 let nivState:NivState|null=null;
 const omit=(id:string,title:string,source:string)=>actions.push({
  id,title,source,status:'NO INDICADO',detail:'Omisión expresamente seleccionada para este caso.',
 });
 const add=(id:string,name:string,dose:string,route:string,timing:string,administration:string,condition:string,sources:string[])=>lines.push({id,name,dose,route,timing,administration,condition,sources});
 const paracetamol=()=>{if(weight===null||weight<50)hold('paracetamol','Paracetamol1 g requiere peso≥50 kg y perfil hepático/nutricional apto; individualizar fuera.');add('paracetamol','Paracetamol','1 g por toma','Oral','Cada6–8 h si dolor/fiebre; máximo4 g/24 h sumando TODOS los productos.','Comprobar concentración si solución; no convertir a mL desde un nombre comercial. Menor límite en hepatopatía, alcohol/desnutrición o fragilidad: este perfil no lo automatiza.','Solo si precisa; no tratar síntomas ausentes.',['paracetamol']);};
 const ibuprofen=()=>{if(c.nsaidSafe!=='no')hold('ibuprofen','El perfil AINE requiere ausencia revisada de contraindicaciones/riesgo que necesite otra estrategia o gastroprotección.');add('ibuprofen','Ibuprofeno','400 mg por toma','Oral','Cada8 h si precisa; máximo1200 mg/24 h; mínimo tiempo, revisar si persiste48–72 h.','Con agua/comida si precisa; no combinar con otro AINE. Revisar GI/renal/CV, anticoagulación, AERD y deshidratación.','No pauta indefinida ni escalada automática.',['ibuprofen']);};
 if(key==='asma-adulto'){
  const saturation=readPlanNumber(c,'spo2',1,100),pef=readPlanNumber(c,'pef',1,150),severe=c.branch==='severe';
  if(!['moderate','severe'].includes(c.branch))hold(['salbutamol','ipratropium','prednisolone','controller','asthma-ipratropium'],'Elegir rama moderada/grave.');if(saturation===null)hold('oxygen','Falta SpO₂ válida; tratar urgencia sin esperar al formulario.');
  if(c.swallow!=='safe')hold('prednisolone','Prednisolona oral solo con vía segura y tolerada; si no, seleccionar equivalencia/vía supervisada fuera de este perfil, sin retrasar rescate.');
  if(pef===null&&c.pef!=='no-posible')hold(['salbutamol','ipratropium','controller','asthma-ipratropium','destination'],'Indicar PEF válido o no-posible; no inferir una obstrucción leve por no medirlo.');
  if(!severe&&(saturation!==null&&saturation<92||pef!==null&&pef<50||c.pef==='no-posible'))hold(['salbutamol','ipratropium','controller','asthma-ipratropium','destination'],'No asumir rama moderada con SpO₂<92,PEF<50 o imposibilidad no aclarada: reevaluar gravedad.');
  add('salbutamol','Salbutamol · pMDI100 microgramos/pulsación',severe?'6–10 pulsaciones':'4–6 pulsaciones','Inhalada con cámara','Reevaluar cada ciclo; hasta3 tratamientos separados20–30 min en la primera hora si precisa.','Una pulsación cada vez; no sumar nebulizador como otra dosis automática. Grave: ayuda/monitorización inmediata.','Rama GINA2026 seleccionada, no pauta crónica.',['gina']);
  const ed=c.careSetting==='ed', primary=c.careSetting==='primary';
  if(!ed&&!primary)hold(['ipratropium','asthma-ipratropium'],'Aclarar si el episodio se atiende en urgencias o en atención primaria para decidir sobre ipratropio.');
  actions.push({id:'asthma-ipratropium',treatment:'ipratropium',title:'Ipratropio junto a SABA · fase inicial',source:ed?'ginaEd':'gina',
    status:!(ed||primary)||!['moderate','severe'].includes(c.branch)?'PENDIENTE DE DATOS':
      c.ipratropium==='contraindicated'?'CONTRAINDICADO':c.ipratropium==='omit'?'NO INDICADO':'CONDICIONAL',
    detail:c.ipratropium==='unavailable'?'Ipratropio no disponible. Continuar el tratamiento inicial restante.':ed?'Combinación inicial recomendada en urgencias para asma moderada/grave. Confirmar disponibilidad, formulación y adecuación; continuar las demás medidas urgentes.':
      primary?'Valorar necesidad y disponibilidad; si la presentación es grave, activar traslado.':'Confirmar gravedad y entorno asistencial antes de seleccionar la pauta.'});
  if(ed)warnings.push('GINA 2026 recomienda SABA más ipratropio como tratamiento inicial del asma moderada o grave en urgencias, sujeto a disponibilidad y revisión.');
  if(primary)warnings.push('En atención primaria la adición de ipratropio depende de necesidad y disponibilidad. En presentación grave, iniciar medidas urgentes y activar traslado.');
  if((ed||primary)&&['moderate','severe'].includes(c.branch)){
   if(!['include','unavailable','omit','contraindicated'].includes(c.ipratropium))hold(['ipratropium','asthma-ipratropium'],'Aclarar disponibilidad y adecuación del ipratropio inicial. Mantener SABA, tratamiento antiinflamatorio y escalada según el caso.');
   if(c.ipratropium==='unavailable')warnings.push('Ipratropio no disponible. Continuar el resto del tratamiento inicial.');
   if(c.ipratropium==='omit')warnings.push('Ipratropio omitido por valoración clínica individual.');
   if(c.ipratropium==='contraindicated')warnings.push('Ipratropio contraindicado en este caso. Continuar el resto del tratamiento inicial.');
   if(c.ipratropium==='include'&&(severe||(saturation!==null&&saturation>=92&&pef!==null&&pef>=50))){
    add('ipratropium','Ipratropio · pMDI20 microgramos/pulsación','4 pulsaciones (80 microgramos)','Inhalada con cámara','Con los ciclos iniciales de SABA, hasta3 veces20–30 min; después reevaluar.','Verificar dispositivo; no confundir80 microgramos inhalador con250/500 nebulizados. Evitar ojos y revisar glaucoma/retención.','Solo fase inicial, tras revisión y con producto disponible.',[ed?'ginaEd':'gina']);
   }
  }
  if(c.swallow==='unsafe')actions.push({id:'asthma-steroid-route',treatment:'prednisolone',title:'Corticoide sistémico · prednisolona oral no aplicable',source:'gina',status:'PENDIENTE DE DATOS',detail:'La vía oral consta como no segura/tolerada: no se muestra la pauta oral. Individualizar corticoide sistémico por vía supervisada fuera de este perfil, sin retrasar el rescate broncodilatador.'});
  else add('prednisolone','Prednisolona','40 mg','Oral','Cada mañana5 días, variante elegida dentro de40–50 mg/5–7 días.','Revisar tratamientos previos, diabetes/infección, riesgo adrenal y necesidad de otra vía si no tolera oral.','Curso corto por exacerbación, no tratamiento indefinido.',['gina']);
  if(saturation!==null&&saturation<92)add('oxygen','Oxígeno titulado','Ajustar dispositivo/flujo a respuesta','Inhalada','Objetivo92–95%; rescate inmediato y monitorización si grave.','No hiperoxia; riesgo hipercápnico independiente requiere valoración individual.','Hipoxemia observada, no oxígeno por rutina.',['gina']);
  add('controller','Budesonida/formoterol · fase POSTERIOR a estabilización','160/4.5 microgramos emitidos:2 inhalaciones cada12 h','Inhalada · MART variante paso4','Más1 inhalación si precisa; máximo12 inhalaciones TOTALES/24 h incluyendo mantenimiento/rescate; reevaluar si necesita más.','Equivale a200/6 dosificados, no a160/4.5 dosificados. No duplicar otro CI/LABA; comprobar dispositivo, autorización de producto y técnica.','Plan candidato postexacerbación GINA; no declara alta ni sustituye SABA inicial durante la fase grave.',['gina']);
  warnings.push('Rescate con magnesio/ventilación y causas de mala respuesta: seguir módulo canónico y experto; este perfil no inventa pautas de UCI.');
 }else if(key==='epoc-agudizado'){
  const saturation=readPlanNumber(c,'spo2',1,100);if(saturation===null)hold('oxygen','Falta SpO₂ válida.');if(c.branch!=='stable')hold(['salbutamol','ipratropium','prednisolone','amoxicillin','doxycycline','destination'],'Acidosis/agotamiento o perfil sin aclarar requiere soporte y otra vía, no validar como exacerbación estable.');
  add('salbutamol','Salbutamol nebulizado · producto1 mg/mL','2.5 mg (2.5 mL del producto verificado)','Nebulizada','Dosis inicial; si responde, hasta4 veces/día (referencia cada6 h).','No repetir ciclo de asma por copia; necesidades más frecuentes o fracaso requieren ajuste monitorizado experto. En retenedorCO₂, nebulizador con aire y oxígeno controlado separado.','SABA inicial de ficha, no broncodilatación de UCI ilimitada.',['salbutamol','gold']);
  add('ipratropium','Ipratropio nebulizado','500 microgramos (2 mL de250 microgramos/mL)','Nebulizada','Cada6–8 h si precisa; reevaluar, no exceder2 mg/día sin supervisión.','No duplicar anticolinérgicos sin revisar mantenimiento; vigilar ojos y retención urinaria.','Combinación seleccionada SABA/SAMA en exacerbación.',['ipratropium','gold']);
  if(!['include','omit'].includes(c.steroid))hold('prednisolone','Decidir corticoide explícitamente.');
  if(c.steroid==='omit')omit('copd-steroid','Corticoide sistémico','gold');
  if(c.steroid==='include')add('prednisolone','Prednisolona/prednisona equivalente','40 mg','Oral','Cada24 h durante5 días.','Revisar glucosa, infección y tratamiento crónico; no retirada brusca de una dependencia previa ni prolongación automática.','Indicación de exacerbación revisada, no corticoide a todo síntoma.',['gold']);
  if(c.antibiotic==='none')omit('copd-antibiotic','Antibiótico en exacerbación de EPOC','copdAbx');
  if(!['none','amoxicillin','doxycycline'].includes(c.antibiotic))hold(['amoxicillin','doxycycline'],'Decidir antibiótico: no indicado o UNA pauta.');
  if(c.antibiotic!==''&&c.antibiotic!=='none'){
   if(c.purulence!=='yes')hold(['amoxicillin','doxycycline'],'Faltan criterios bacterianos/sensibilidad que justifiquen antibiótico.');if(crcl===null||crcl<60)hold(['amoxicillin','doxycycline'],'Este perfil antimicrobiano sin ajuste requiere ClCr≥60; individualizar fuera (no contraindicación universal).');
   if(c.antibiotic==='amoxicillin')add('amoxicillin','Amoxicilina','500 mg','Oral','Cada8 h5 días; revisar respuesta/sensibilidad.','No trasladar a neumonía ni perfil resistente sin reevaluar.','Antibiótico indicado y producto apto.',['copdAbx']);
   if(c.antibiotic==='doxycycline')add('doxycycline','Doxiciclina · variante NG114','200 mg día1;100 mg/día días2–5','Oral','Una toma diaria; total5 días, no la pauta ATS100 mg/12 h.','Agua suficiente y no acostarse enseguida; separar hierro/calcio/antiácidos. No gestación.','Alternativa, no sumar amoxicilina.',['copdAbx']);
  }
  const nivFields=[c.nivGuideline,c.gasPh,c.gasCo2,c.gasCo2Unit,c.optimalTreatment,c.respRate,c.gcs,c.vomiting,c.airway,c.haemodynamic,c.arrest,c.nivFailure,c.expertTeam];
  if(c.branch==='failure'||nivFields.some(value=>value!=='')){
   const niv=copdNivAssessment({numericEntries:Object.fromEntries(Object.entries(c.numericEntries??{}).filter(([key])=>['gasPh','gasCo2','gcs','respRate'].includes(key)).map(([key,value])=>[key==='gasPh'?'ph':key==='gasCo2'?'co2':key,value])),guideline:c.nivGuideline,ph:c.gasPh,co2:c.gasCo2,co2Unit:c.gasCo2Unit,optimalTreatment:c.optimalTreatment,respRate:c.respRate,gcs:c.gcs,vomiting:c.vomiting,airway:c.airway,haemodynamic:c.haemodynamic,arrest:c.arrest,nivFailure:c.nivFailure,expertTeam:c.expertTeam});
   nivState=niv.state;const nivSource=c.nivGuideline==='bts-ics'?'btsNiv':'ersAtsNiv',detail=[niv.state,...niv.reasons].join(' ');
   if(niv.state==='PENDIENTE_DE_DATOS'){actions.push({id:'copd-niv',title:'VNI · datos insuficientes',source:nivSource,status:'PENDIENTE DE DATOS',detail});hold('copd-niv',niv.reasons.join(' '));}
   if(niv.state==='ESTADO_1_RECOMENDACION_VNI')actions.push({id:'copd-niv',title:'Estado 1 · Recomendación de VNI',source:nivSource,status:'CONDICIONAL',detail:detail+' Sin contraindicaciones ni compromiso de vía aérea registrados; ajustar y reevaluar gasometría tras el inicio.'});
   if(niv.state==='ESTADO_2_VALORACION_MEDICA_ALTO_RIESGO'){actions.push({id:'copd-niv',title:'Estado 2 · Valoración médica obligatoria de alto riesgo',source:nivSource,status:'CONDICIONAL',detail:detail+' El motor no indica VNI ciega ni intubación automática.'});hold('copd-niv','Valoración médica obligatoria antes de decidir VNI o IOT: '+niv.reasons.join(' '));}
   if(niv.state==='ESTADO_3_CONTRAINDICACION_VNI_VIA_AEREA'){actions.push({id:'copd-niv',title:'Estado 3 · VNI contraindicada',source:nivSource,status:'CONTRAINDICADO',detail});actions.push({id:'copd-airway',title:'Manejo invasivo de la vía aérea · UCI',source:nivSource,status:'CONDICIONAL',detail:'Contraindicación real de VNI: decisión inmediata del equipo experto sobre vía aérea avanzada e ingreso en UCI, respetando las decisiones previas del paciente.'});}
   if(niv.state==='SIN_CRITERIO_GASOMETRICO_VNI')actions.push({id:'copd-niv',title:'VNI sin criterio gasométrico automático',source:nivSource,status:'NO INDICADO',detail});
  }
  if(saturation!==null&&saturation<88)add('oxygen','Oxígeno controlado','Titular a SpO₂88–92%','Inhalada','Revisar gasometría y respuesta; no hiperoxia.','No asumir que una saturación normal descarta hipercapnia/acidosis.','Hipoxemia, con escalada si no responde.',['gold']);
 }else if(key==='nac-no-grave'){
  if(crcl===null||crcl<60)hold(['amoxicillin','doxycycline'],'Perfil NAC sin ajuste: ClCr≥60 revisado; fuera de ello individualizar.');
  if(!['amoxicillin','doxycycline'].includes(c.option))hold(['amoxicillin','doxycycline'],'Elegir UN antibiótico ATS para el perfil sin comorbilidad/riesgo resistente.');
  if(c.option==='amoxicillin')add('amoxicillin','Amoxicilina · variante ATS/IDSA','1 g','Oral','Cada8 h, curso inicial5 días y revisar estabilidad.','No confundir con500 mg NG250; producto/dosis y función renal verificadas.','Solo perfil ambulatorio sin comorbilidad ni riesgo resistente.',['atsAbx','atsDuration']);
  if(c.option==='doxycycline')add('doxycycline','Doxiciclina · variante ATS/IDSA','100 mg','Oral','Cada12 h, curso elegido5 días y reevaluación.','No convertir a pauta NG114100 mg/día. Agua, postura e interacciones con cationes revisadas.','Alternativa elegida, no añadir macrólido por defecto.',['atsAbx','atsDuration']);
 }else if(key==='cistitis-no-complicada'){
  if(c.sex!=='woman'&&c.sex!=='man')hold(['fosfomycin','nitrofurantoin','destination'],'Este perfil solo cubre mujer adulta no gestante con cistitis no complicada.');
  if(c.sex==='man'){actions.push({id:'uti-male',title:'ITU en varón: fuera del perfil de cistitis no complicada',source:'eau',status:'CONDICIONAL',detail:'Clasificar como ITU en varón: urocultivo y tratamiento de 7 días según sensibilidad (EAU). No se emiten fosfomicina ni nitrofurantoína de cistitis simple.'});
   // C-B2 (aprobada por el propietario, acta 1-ah2qgnya…, PR228 7536732756): TMP-SMX 160/800 mg cada 12 h × 7 días en varón apto.
   const tmpWhy:string[]=[];
   if(c.maleProfile==='excluded'){tmpWhy.push('fiebre, prostatitis, pielonefritis o ITU sistémica');actions.push({id:'uti-male-excluded',treatment:'tmp-smx',title:'ITU en varón no localizada',source:'eauMenUti',status:'NO INDICADO',detail:'Fiebre, prostatitis no excluida, pielonefritis o ITU sistémica: fuera del plan adulto simple. Derivar al perfil correspondiente; no se muestra TMP-SMX.'});}
   else if(c.maleProfile!=='localized')tmpWhy.push('perfil clínico sin aclarar');
   if(c.urineCulture!=='susceptible')tmpWhy.push('urocultivo/susceptibilidad o epidemiología local no compatibles o pendientes');
   if(c.tmpSafety!=='yes')tmpWhy.push('alergia, interacciones de alto riesgo, hiperpotasemia o alteración hematológica sin excluir (validación médica)');
   // PR228 7542791393: ajuste renal del 50 % aceptado (ClCr 15–30, ambos incluidos). Se representa con Septrin 80/400 mg (1 comprimido = 50 % exacto; Nº reg. AEMPS 48670, ficha conjunta con Forte 58501, §2/§3/§6.5/§8);
   // el comprimido Forte figura como ranurado sin que la ficha acredite su división en dosis iguales: no se fracciona.
   const renalHalf=crcl!==null&&crcl>=15&&crcl<=30;
   // PR228 7543392783: el identificador provisional 'septrin-80-400-58501' (commit a1ce1e64) atribuía al 80/400 el registro del Forte. Si llega de un estado anterior
   // no se reasigna en silencio: queda PENDIENTE y exige reseleccionar la presentación con su registro propio (48670).
   if(c.tmpProduct==='septrin-80-400-58501')tmpWhy.push('identificador de producto anterior (Septrin 80/400 asociado por error al Nº reg. 58501): reseleccionar Septrin 80/400 mg, Nº reg. AEMPS 48670');
   else if(c.jurisdiction!=='ES'||!['septrin-forte-58501','septrin-80-400-48670'].includes(c.tmpProduct))tmpWhy.push('producto TMP-SMX sin verificar para la jurisdicción (solo Septrin Forte Nº reg. 58501 o Septrin 80/400 Nº reg. 48670, España)');
   else if(renalHalf&&c.tmpProduct!=='septrin-80-400-48670')tmpWhy.push('ClCr 15–30 mL/min: seleccionar Septrin 80/400 mg (la ficha no acredita la división del comprimido Forte en dosis iguales)');
   else if(!renalHalf&&crcl!==null&&crcl>30&&c.tmpProduct!=='septrin-forte-58501')tmpWhy.push('ClCr >30 mL/min: dosis estándar con Septrin Forte 160/800 mg (no se sustituye por dos comprimidos de 80/400 mg)');
   tmpWhy.push(...generalExclusion);
   if(crcl===null)tmpWhy.push('ClCr no registrado');
   else if(crcl<15){tmpWhy.push('ClCr <15 mL/min');actions.push({id:'uti-tmp-renal',treatment:'tmp-smx',title:'TMP-SMX con ClCr <15 mL/min',source:'septrinForte',status:'NO INDICADO',detail:'«No se recomienda» según la ficha AEMPS (§4.2). Bloqueo de la emisión automática; no se clasifica como contraindicación absoluta por este único criterio.'});}
   else if(crcl<=30)actions.push({id:'uti-tmp-renal',treatment:'tmp-smx',title:'TMP-SMX con ClCr 15–30 mL/min · ajuste al 50 %',source:'septrinForte',status:'CONDICIONAL',detail:'Mitad de la dosis estándar (ficha AEMPS §4.2; ajuste aceptado por el propietario, PR228 7542791393). ClCr 15 y 30 pertenecen a este tramo. Vigilar concentración plasmática de sulfametoxazol según la ficha.'});
   if(tmpWhy.length){hold('tmp-smx','TMP-SMX en varón no habilitado: '+tmpWhy.join('; ')+'.');actions.push({id:'uti-tmp-pending',treatment:'tmp-smx',title:'TMP-SMX en varón: requisitos sin cumplir',source:'eauMenUti',status:'PENDIENTE DE DATOS',detail:'Sin pauta mostrada: '+tmpWhy.join('; ')+'.'});}
   else if(renalHalf)add('tmp-smx','Trimetoprima/sulfametoxazol · Septrin 80/400 mg comprimidos (Nº reg. AEMPS 48670)','80 mg/400 mg (1 comprimido) · 50 % de la dosis estándar','Oral','Cada 12 h durante 7 días (EAU, varón). Reevaluar con el antibiograma y si no mejora.','ClCr 15–30 mL/min (15 y 30 incluidos): mitad de la dosis estándar (ficha AEMPS §4.2). La ficha recomienda medir la concentración plasmática de sulfametoxazol cada 2–3 días (muestra 12 h tras la dosis) e interrumpir si supera 150 µg/mL hasta que baje de 120 µg/mL. Revisar interacciones y potasio; suspender ante exantema o discrasia.','Varón adulto con ITU baja localizada afebril, sin prostatitis, con cultivo/susceptibilidad compatibles.',['eauMenUti','septrin80400']);
   else add('tmp-smx','Trimetoprima/sulfametoxazol · Septrin Forte 160/800 mg (Nº reg. AEMPS 58501)','160 mg/800 mg (1 comprimido)','Oral','Cada 12 h durante 7 días (EAU, varón). Reevaluar con el antibiograma y si no mejora.','ClCr >30 mL/min: dosis estándar (ficha AEMPS §4.2). Revisar interacciones y potasio; suspender ante exantema o discrasia.','Varón adulto con ITU baja localizada afebril, sin prostatitis, con cultivo/susceptibilidad compatibles.',['eauMenUti','septrinForte']);
   if(c.jurisdiction==='ES')actions.push({id:'uti-male-nitro-es',treatment:'nitrofurantoin',title:'Furantoína/nitrofurantoína en varón (España)',source:'nitroAemps',status:'NO INDICADO',detail:'NO INDICADO · fuera de ficha: Furantoína 50 mg está indicada en niñas >6 años, adolescentes y mujeres (AEMPS §4.1) y «no está indicado» en ITU de varones (§4.4). No es una contraindicación §4.3. Bloqueo de producto/país en este plan, no regla global para otras jurisdicciones. No se muestra pauta.'});}
  if(c.sex!=='man'&&!['fosfomycin','nitrofurantoin'].includes(c.option))hold(['fosfomycin','nitrofurantoin'],'Elegir UN antibiótico cistitis.');
  if(c.sex!=='woman'){if(c.sex!=='man')actions.push({id:'uti-out-of-scope',title:'Fuera del perfil de cistitis no complicada',source:'eau',status:c.sex==='other'?'NO INDICADO':'PENDIENTE DE DATOS',detail:c.sex==='other'?'Gestante, fiebre, dolor lumbar, sonda, anomalía urológica o ITU complicada: no se muestran pautas de cistitis simple; derivar al perfil correspondiente.':'Perfil de infección urinaria sin aclarar: no se muestran pautas.'});}
  else if(c.option==='fosfomycin'){
   if(crcl===null||crcl<10)hold('fosfomycin','Fosfomicina: ClCr conocido≥10; no recomendada<10.');
   add('fosfomycin','Fosfomicina trometamol','3 g, dosis ÚNICA','Oral','Una vez, ayunas2–3 h de comida; preferible tras vaciar vejiga.','Disolver el sobre3 g en agua y tomar enseguida. No combinar con metoclopramida ni otra pauta antibiótica sin reevaluar.','Solo cistitis, no pielonefritis ni profilaxis prostática.',['eau','fosfomycin']);
  }else if(c.option==='nitrofurantoin'){
   if(c.jurisdiction==='ES'){
    // AEMPS: métrica ClCr (mL/min), no eGFR. Producto español (Furantoína 50 mg) sin pauta verificada en este incremento → sin dosis.
    if(crcl===null)hold('nitrofurantoin','España: ClCr (mL/min) obligatorio para Furantoína según ficha AEMPS; no se intercambia con eGFR.');
    else if(crcl<30){hold('nitrofurantoin','ClCr <30 mL/min: Furantoína contraindicada.');actions.push({id:'uti-nitro-renal',treatment:'nitrofurantoin',title:'Furantoína con ClCr <30 mL/min',source:'nitroAemps',status:'CONTRAINDICADO',detail:'Bloqueo duro: ClCr <30 mL/min (contraindicada con ClCr <45, §4.3; excepción solo 30–44 con multirresistencia). No se muestra pauta.'});}
    else if(crcl<45){hold('nitrofurantoin','ClCr 30–44 mL/min: no se habilita automáticamente.');actions.push({id:'uti-nitro-30-44',treatment:'nitrofurantoin',title:'Furantoína con ClCr 30–44 mL/min',source:'nitroAemps',status:'CONDICIONAL',detail:'No etiquetar como fuera de ficha. Usar alternativa de primera línea (fosfomicina 3 g dosis única) o valoración médica expresa por sospecha/antecedente de microorganismo multirresistente documentado (AEMPS §4.2.1/§4.4).'});}
    if(crcl===null||crcl>=30){hold('nitrofurantoin','PENDIENTE DE DATOS · pauta de Furantoína 50 mg (producto español) no verificada en este perfil: no se muestra dosis ni se extrapola la de nitrofurantoína MR 100 mg.');actions.push({id:'uti-nitro-es-product',treatment:'nitrofurantoin',title:'Furantoína (España): producto sin pauta verificada',source:'nitroAemps',status:'PENDIENTE DE DATOS',detail:'La línea de nitrofurantoína MR 100 mg (EAU/MHRA) no se aplica al producto español. Sin dosis mostrada.'});}
   }else if(egfr!==null&&egfr<30){hold('nitrofurantoin','eGFR <30: nitrofurantoína contraindicada.');actions.push({id:'uti-nitro-renal',treatment:'nitrofurantoin',title:'Nitrofurantoína con eGFR <30',source:'nitroRenal',status:'CONTRAINDICADO',detail:'Bloqueo duro: eGFR <30 mL/min/1.73 m². No se muestra pauta.'});}
   else{
    if(egfr===null||egfr<45)hold('nitrofurantoin','Nitrofurantoína: eGFR≥45 en este perfil ordinario. No automatiza excepción30–44.');
   add('nitrofurantoin','Nitrofurantoína mono/macrocristales o MR','100 mg','Oral','Cada12 h5 días · variante EAU, no3 días NG109.','Con comida; verificar formulación100 mg/12 h (no intercambiar por macrocristales de4 tomas). Revisar G6PD y toxicidad pulmonar/hepática.','No infección alta/sistémica ni resistencia.',['eau','nitroRenal']);
   }
  }
 }else if(key==='pielonefritis-estable'){
  if(crcl===null||crcl<60)hold('cefalexin','Cefalexina sin ajuste de este perfil requiere ClCr≥60; individualizar si menor.');
  add('cefalexin','Cefalexina · perfil NG111','500 mg','Oral','Cada8 h7 días; revisar cultivo a48 h y duración7–10 según evolución.','Comprobar sensibilidad/alergia y función renal; no añadir nitrofurantoína/fosfomicina para infección alta.','Solo estable con tolerancia oral, sin sepsis/obstrucción.',['pyelo']);
 }else if(key==='colico-renal'||key==='lumbalgia-aguda')ibuprofen();
 else if(key==='migrana-aguda'){
  const choices=['sumatriptan-ibuprofen','sumatriptan-paracetamol','sumatriptan','ibuprofen','paracetamol'];if(!choices.includes(c.option))hold(['sumatriptan','ibuprofen','paracetamol'],'Elegir tratamiento de migraña.');
  if(c.option.includes('sumatriptan')){
   if(age===null||age>65||c.triptanSafe!=='no')hold('sumatriptan','Sumatriptán de este producto:18–65 años, sin contraindicaciones/interacciones revisadas.');
   add('sumatriptan','Sumatriptán','50 mg inicial','Oral','Si respondió y recurre: otra dosis tras≥2 h; máximo300 mg/24 h. NO repetir del mismo ataque si no respondió.','No ergóticos/otro triptán ni IMAO en plazo de ficha; revisar CV/ictus/HTA, serotonérgicos y presentación.','Solo diagnóstico claro, no aura aislada ni cefalea secundaria.',['sumatriptan','migraine']);
  }
  if(c.option.includes('ibuprofen'))ibuprofen();if(c.option.includes('paracetamol'))paracetamol();
  if(c.antiemetic==='none')omit('migraine-antiemetic','Antiemético','migraine');
  if(!['none','metoclopramide'].includes(c.antiemetic))hold('metoclopramide','Decidir antiemético.');
  if(c.antiemetic==='metoclopramide'){
   if(weight===null||weight<20||crcl===null||crcl<=60||c.metoclopSafe!=='no')hold('metoclopramide','Metoclopramida10 mg requiere peso conocido≥20 kg,ClCr>60 y contraindicaciones aclaradas; individualizar si ajuste renal/peso.');
   add('metoclopramide','Metoclopramida · náuseas','10 mg, una dosis inicial','Oral','No repetir automáticamente. Si se prescribe después: intervalo≥6 h, máximo el MENOR de30 mg o0.5 mg/kg/24 h;≤5 días.','No redosificar por vómito precoz. Parkinson, epilepsia, distonía, obstrucción/sangrado, levodopa y otros riesgos excluidos.','Síntoma presente y vía segura.',['metoclopramide','migraine']);
  }
 }else if(key==='urticaria-aguda'){
  if(egfr===null||egfr<60)hold('cetirizine','Este perfil cetirizina10 mg requiere función renal≥60; no usa automáticamente tabla antigua ni ajuste aquí.');
  add('cetirizine','Cetirizina','10 mg','Oral','Cada24 h mientras síntomas; reevaluar48–72 h, no curso indefinido.','Puede sedar; revisar conducción, alcohol y otros antihistamínicos. Ajuste renal si corresponde fuera de este perfil.','Urticaria sin anafilaxia, no tratamiento de compromiso ABC.',['urticaria','cetirizine']);
 }else if(key==='anafilaxia-adulto'){
  const count=readPlanNumber(c,'previousIM',0,20),elapsed=readPlanNumber(c,'elapsedIM',0,1440);if(count===null||!Number.isInteger(count))hold('adrenaline-im','Registrar número válido de dosis IM previas sin reiniciar contador.');
  if(count!==null&&count>=1&&(elapsed===null||elapsed<5))hold('adrenaline-im','Repetición IM calculable solo tras≥5 min; persistencia/deterioro requiere experto sin esperar al formulario.');
  if(count!==null&&count>=2)hold('adrenaline-im','Compromiso tras2 dosis: circuito refractario experto del canon; este registro inicial no sustituye su revisión.');
  if(!['yes','no'].includes(c.shock))hold('crystalloid','Valorar hipoperfusión/shock para fluidos.');
  add('adrenaline-im','Adrenalina IM · primera línea','500 microgramos =0.5 mg =0.5 mL de1 mg/mL','IM muslo anterolateral','Administrar de inmediato si ABC comprometido; repetir a5 min si persiste.','NO diluir a0.1 mg/mL ni usar bolo IV. Alergias/riesgos relativos no deben retrasar este tratamiento vital.','Dosis del contrato ya aceptado, no nueva aprobación de ese contrato.',['anaphylaxis']);
  if(c.shock==='yes')add('crystalloid','Cristaloide isotónico','500 mL inicial, reevaluar hacia500–1000 mL según respuesta','IV','Bolo rápido en shock; reevaluar perfusión/congestión antes de repetir.','No sustituye adrenalina ni impone litros acumulados a todo paciente.','Solo hipoperfusión, producto y vía revisados.',['anaphylaxis']);
 }else if(key==='hipoglucemia-adulto'){
  const raw=readPlanNumber(c,'glucose',0.1,1000),glucose=raw===null?null:c.glucoseUnit==='mgdl'?raw/18:c.glucoseUnit==='mmol'?raw:null;
  if(glucose===null||glucose>=4)hold(['oral-glucose','iv-glucose','glucagon'],'Este tratamiento corrector requiere glucemia medida<4 mmol/L (72 mg/dL) y unidad explícita; no tratar una cifra normal.');
  if(!['safe','unsafe'].includes(c.swallow))hold(['oral-glucose','iv-glucose','glucagon'],'Aclarar deglución/consciencia.');if(!['oral','iv10','iv20','glucagon'].includes(c.option))hold(['oral-glucose','iv-glucose','glucagon'],'Elegir UNA vía de corrección.');
  // B2 · MED-HIPOGLUCEMIA-RECUR-DESTINO-20261205 v2 (aprobada): guardas sin dosis nuevas.
  if(!['yes','no'].includes(c.thiamineRisk))hold('thiamine','Aclarar alcoholismo/desnutrición (tiamina) sin retrasar la glucosa.');
  if(c.thiamineRisk==='yes'&&c.wernickeSuspected==='no')actions.push({id:'hypo-thiamine',title:'Tiamina IV profiláctica por alcoholismo/desnutrición',source:'jbds',status:'CONDICIONAL',detail:'Profilaxis aprobada (100–200 mg IV en el contexto y la formulación autorizados), sin retrasar la glucosa: el rescate con glucosa IV no espera a la tiamina. No es tratamiento de Wernicke. Sin producto verificado no se emite línea de dosis.'});
  // A-B2 (aprobada por el propietario, acta 1-ah2qgnya…, PR228 7536732756): rama de Wernicke sospechado, separada de la profilaxis.
  let wernickeReady=false;
  if(c.thiamineRisk==='yes'){
   if(!['yes','no'].includes(c.wernickeSuspected)){hold('thiamine-wernicke','Aclarar si hay sospecha de encefalopatía de Wernicke (no se usa la profilaxis como tratamiento).');actions.push({id:'hypo-wernicke',treatment:'thiamine-wernicke',title:'Tiamina IV: profilaxis o Wernicke sin decidir',source:'dhscAlcohol16',status:'PENDIENTE DE DATOS',detail:'Valorar primero la sospecha de encefalopatía de Wernicke: la profilaxis no se valida como sustituto de esa valoración. Nunca retrasar la glucosa.'});}
   else if(c.wernickeSuspected==='yes'){
    const wWhy=[c.thiamineProduct!=='verified'?'producto/formulación IV sin seleccionar o verificar':'',c.thiamineProduct==='verified'&&c.thiamineProductRef.trim().length<3?'falta la identidad de la presentación y la referencia de ficha/protocolo':'',...generalExclusion,c.wernickeReadiness!=='yes'?'vía, preparación/administración, acceso venoso, monitorización, equipo para anafilaxia o conducta tras 3 días sin comprobar':''].filter(Boolean);
    if(wWhy.length){hold('thiamine-wernicke','PENDIENTE DE DATOS · tiamina para Wernicke: '+wWhy.join('; ')+'.');actions.push({id:'hypo-wernicke',treatment:'thiamine-wernicke',title:'Tiamina IV · Wernicke sospechado',source:'dhscAlcohol16',status:'PENDIENTE DE DATOS',detail:'Sin dosis emitida: '+wWhy.join('; ')+'. No usar la pauta profiláctica como único tratamiento. Nunca retrasar la glucosa.'});}
    else wernickeReady=true;
   }
  }
  {// P1-3: guarda real en unidad nativa, sin conversión: ≥4,0 mmol/L o ≥72 mg/dL. PR228 7542791393: 70–71 mg/dL se redondea operativamente a 72 conservando el valor medido.
   const post=c.postGlucoseUnit==='mmol'?readPlanNumber(c,'postGlucose',0.1,60):c.postGlucoseUnit==='mgdl'?readPlanNumber(c,'postGlucose',1,1000):null;
   const band=c.postGlucoseUnit==='mgdl'&&post!==null&&post>=70&&post<72;
   const reached=post!==null&&(c.postGlucoseUnit==='mmol'?post>=4.0:post>=72||band);
   const rounding=band?`Recontrol medido ${c.postGlucose.trim()} mg/dL (valor original conservado) · redondeo operativo a 72 mg/dL por decisión del propietario (PR228 7542791393). `:'';
   const why=post===null?'Falta una glucemia de recontrol posterior al rescate con unidad explícita.':!reached?'Recontrol por debajo de ≥4.0 mmol/L / ≥72 mg/dL: repetir el rescate y reevaluar.':c.hypoRecovered!=='yes'?'Falta comprobar consciencia plena y tolerancia oral segura tras el rescate.':'';
   if(why){hold('hypo-slow-carb','PENDIENTE DE DATOS · hidrato lento: '+why);actions.push({id:'hypo-slow-carb',title:'Hidrato de absorción lenta tras el rescate',source:'jbds',status:'PENDIENTE DE DATOS',detail:rounding+why+' No se valida el hidrato lento hasta cumplir glucemia ≥4.0 mmol/L (≥72 mg/dL), consciencia plena y tolerancia oral.'});}
   else actions.push({id:'hypo-slow-carb',title:'Hidrato de absorción lenta tras el rescate',source:'jbds',status:'CONDICIONAL',detail:rounding+'Recontrol ≥4.0 mmol/L (≥72 mg/dL), consciencia plena y tolerancia oral comprobadas: 15–20 g de hidrato de absorción lenta o comida.'});
  }
  if(c.hypoDischarge==='high'){hold('destination','Alta precoz bloqueada: sulfonilurea, sobredosis de insulina basal/ultralenta, recurrencia, LRA/hepatopatía grave o sin soporte domiciliario.');actions.push({id:'hypo-early-discharge',title:'Alta precoz ordinaria',source:'jbds',status:'CONTRAINDICADO',detail:'Riesgo de recurrencia o hipoglucemia prolongada: observación prolongada o ingreso según el fármaco y la evolución; no alta por una medición corregida.'});}
  else if(c.hypoDischarge==='basal-usual')actions.push({id:'hypo-basal-discharge',title:'Alta tras recuperación estable con insulina basal habitual',source:'jbds',status:'CONDICIONAL',detail:'Excepción aprobada: DM1/DM2 en pauta basal-bolo con episodio leve aislado y causa puntual resuelta, glucemias estables y apoyo domiciliario. No bloquear el alta por la basal habitual. No suspender la insulina basal en DM1.'});
  else hold('destination','PENDIENTE DE DATOS · destino: valorar sulfonilurea, sobredosis de basal/ultralenta, recurrencia, LRA/hepatopatía grave y soporte domiciliario.');
  if(c.option==='oral'){
   if(c.swallow!=='safe')hold('oral-glucose','No administrar hidrato oral si deglución no segura.');
   if(c.swallow==='unsafe')actions.push({id:'hypo-oral-route',treatment:'oral-glucose',title:'Hidrato oral no aplicable',source:'jbds',status:'CONTRAINDICADO',detail:'Deglución/consciencia no seguras: no se muestra la pauta oral. Elegir otra vía de corrección (glucosa IV o glucagón IM en perfil apto), sin retrasar el tratamiento.'});
   else add('oral-glucose','Glucosa/hidrato rápido','15–20 g de hidrato rápido','Oral si seguro','Recontrol10–15 min; repetir según glucemia y reevaluar tras3 ciclos.','Verificar gramos por comprimido/gel/bebida, no asumir equivalencia por volumen o marca.','No dar por boca con alteración de consciencia.',['jbds']);
  }
  if(c.option==='iv10'||c.option==='iv20')add('iv-glucose','Glucosa IV · UNA concentración',c.option==='iv10'?'20 g =200 mL al10%':'20 g =100 mL al20%','IV con acceso comprobado','Durante15 min; referencia de bomba'+(c.option==='iv10'?'800':'400')+' mL/h; recontrol10–15 min.','Comprobar concentración, extravasación y respuesta. No es una orden de administrar ambos volúmenes.','Vía elegida según caso; no se retrasa rescate por no completar la app.',['jbds']);
  if(c.option==='glucagon'){
   if(c.glucagonSuitable!=='yes')hold('glucagon','Glucagón: aclarar perfil apto; buscar acceso IV si no apto o no responde.');
   add('glucagon','Glucagón · rescate sin IV','1 mg','IM','Dosis inicial mientras se obtiene IV; reevaluar respuesta y glucemia10–15 min.','Puede fallar con reservas bajas, alcohol, sulfonilurea o hepatopatía. No repetir indefinidamente ni dar comida hasta deglución segura.','Perfil insulinodependiente apto; no reemplaza glucosa IV necesaria.',['jbds']);
  }
  // La glucosa se lista primero: la tiamina nunca la retrasa.
  if(wernickeReady)add('thiamine-wernicke','Tiamina IV · Wernicke sospechado · '+c.thiamineProductRef.trim(),'500 mg','IV','Cada 8 h, inicialmente 3 días, con reevaluación clínica diaria. A los 3 días no suspender automáticamente: valorar extensión hasta 5 días y continuación según síntomas y protocolo.','Presentación y referencia registradas: '+c.thiamineProductRef.trim()+'. Preparación, dilución y velocidad según esa ficha (no se infieren). Acceso venoso, monitorización y equipo para anafilaxia disponibles. Nunca retrasa la glucosa.','Sospecha de encefalopatía de Wernicke con alcoholismo/desnutrición; ámbito hospitalario. Extremo superior de 300–500 mg IV tres veces al día durante 3–5 días (DHSC cap. 16).',['dhscAlcohol16']);
 }else if(key==='gastroenteritis-adulto'&&!adultScopeOut){
  if(!['ors','loperamide'].includes(c.option))hold(['ors','loperamide'],'Elegir rehidratación sola o con tratamiento sintomático apto.');
  add('ors','Solución de rehidratación oral hipoosmolar','Reposición oral de pérdidas y sed en pequeños sorbos','Oral','Reevaluar tolerancia/diuresis; ajustar volumen al caso, no pauta fija de litros para todos.','Preparar el producto exacto en el volumen de agua de SU envase; no asumir que todos los sobres son para1 L.','Solo vía oral segura, sin shock/fracaso oral. El volumen es objetivo de reposición, no una dosis farmacológica fija.',['diarrhea']);
  if(c.option==='loperamide'){
   if(c.diarrheaRisk!=='no')hold('loperamide','No loperamida con fiebre, sangre, infección invasiva/C.difficile, colitis o íleo, ni si está sin aclarar.');
   if(c.diarrheaRisk==='yes')actions.push({id:'gastro-loperamide',treatment:'loperamide',title:'Loperamida no aplicable',source:'diarrhea',status:'CONTRAINDICADO',detail:'Fiebre, sangre, disentería, colitis, C. difficile, infección invasiva o íleo: bloqueo de loperamida; no se muestra pauta.'});
   else if(c.diarrheaRisk!=='no')actions.push({id:'gastro-loperamide',treatment:'loperamide',title:'Loperamida: riesgo sin aclarar',source:'diarrhea',status:'PENDIENTE DE DATOS',detail:'Fiebre, sangre, disentería, colitis, C. difficile, infección invasiva o íleo sin aclarar: no se muestra pauta de loperamida.'});
   else{const r=resolveLoperamide(c.jurisdiction,c.loperamideProduct);
    if(r.status==='pending'){hold('loperamide','PENDIENTE DE DATOS · '+r.reason);actions.push({id:'gastro-loperamide-product',treatment:'loperamide',title:'Loperamida: producto sin resolver',source:'loperamide',status:'PENDIENTE DE DATOS',detail:r.reason+' Requiere jurisdicción, medicamento/formulación y modalidad OTC/Rx si aplica; no se extrapolan máximos entre fichas.'});}
    else add('loperamide',r.profile.name,r.profile.dose,'Oral',r.profile.timing,r.profile.administration,'Solo diarrea acuosa inmunocompetente apta; nunca sustituye SRO.',[r.profile.source,'diarrhea']);}
  }
 }
 if(['nac-no-grave','cistitis-no-complicada','pielonefritis-estable'].includes(key)){if(!['none','paracetamol'].includes(c.support))hold('paracetamol','Decidir tratamiento sintomático: no necesario o paracetamol apto.');if(c.support==='paracetamol')paracetamol();else if(c.support==='none')omit('symptomatic-treatment','Fármaco sintomático por dolor o fiebre','paracetamol');}
 // Acta F (propietario, 12/12/2026; origen PR238): texto del caso con alergia frente a selector «sin alergias».
 // F1: alérgeno identificado en la tabla cerrada → se retienen solo las líneas del mismo fármaco o clase listada.
 // F2: mención genérica, ambigua o no identificada → se retienen todos los tratamientos. La guarda general se mantiene.
 const allergyText=c.allergy==='none'&&key!=='anafilaxia-adulto'?allergyTextConflict(c.caseText,lines,c.allergyTextSeen):null;
 if(allergyText&&c.allergyTextResolution===confirmedAbsence(allergyText.literal)){
  warnings.push(`Conflicto de alergia resuelto por el clínico: confirmada tras revisión la ausencia de alergia al principio activo y a la clase de «${allergyText.literal}»; prevalece el selector. Si cambian el texto o el selector, se reevalúa y la revisión anterior deja de valer.`);
 }else if(allergyText){
  const head=!allergyText.written
   ?`El texto del caso documentaba alergia («${allergyText.literal}»), ya no consta tras una edición y el selector indica «sin alergias»: la edición no levanta la retención`
   :allergyText.edited
    ?`El texto del caso documenta alergia («${allergyText.written}») y antes documentaba «${allergyText.previous.join('; ')}», sin conciliar; el selector indica «sin alergias»: la sustitución del texto no levanta la retención`
    :`El texto del caso documenta alergia («${allergyText.literal}») y el selector indica «sin alergias»`;
  const lift='Para levantar la retención: actualizar el selector a «Presente» o registrar, tras revisión, la ausencia de alergia al principio activo y a su clase.';
  if(allergyText.mode==='all')hold('treatments',`${head}: ${allergyText.reason==='penicillin-cephalosporin'?'alergia a penicilina con una cefalosporina en el plan (decisión del propietario 12/12/2026: se trata como F2; no se infiere reactividad cruzada)':'mención genérica, ambigua o no identificada en la tabla de clases'}; se retienen TODOS los tratamientos. ${lift}`);
  else{
   const affected=allergyText.affected.map(line=>line.name.split('·')[0]?.trim()).join(', ');
   hold('allergy-text-conflict',`${head}: ${affected?'se retiene '+affected+' (mismo fármaco o misma clase listada)':'ningún tratamiento de este plan es del mismo fármaco ni de la clase listada'}; los tratamientos no afectados pueden continuar. ${lift}`);
   if(allergyText.affected.length)hold(allergyText.affected.map(line=>line.id),`Retenido por alergia documentada en el texto del caso («${allergyText.literal}»): aclarar antes de validar.`);
  }
 }
 warnings.push('Plan inicial y fases condicionadas; no administrar todas las alternativas ni confundir registro de revisión con prescripción/alta automática.');
 return {definition,lines,actions,blocks,missing:[...new Set(missing)],warnings,sources:[...new Set([...definition.sources,...actions.map(action=>action.source),...lines.flatMap(l=>l.sources)])],revision:evidence.revision,runtimeAllowed:false as const,scopeStatus:adultScopeOut?'FUERA_DE_ALCANCE_PLAN_ADULTO' as const:null,nivState,context:{...c}};
}
