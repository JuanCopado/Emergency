import {readPlanNumber} from './planNumeric';
import {formatNumber} from '../lib/format';
import {actionChecks,type ActionBlock} from './actionReview';
import type {PlanAction} from './planAction';
import {bradyAminophyllineLine,bradyAsystoleCriteria,bradyCaptureDetail,bradyPercussionDetail} from './bradyReference';
import {strokeAngioedemaDetail,strokeBpContraindications,strokeBpDrugs,strokeBpExtensionNote,strokeBpLine,strokeEvtCriteria,strokeMonitoringSchedule,strokeSichDetail,type StrokeBpDrug} from './strokeReference';
import fourEvidence from './fourPlanEvidence.json';
import {acuteEvidence,emptyAcuteContext,verifiedAcutePlan,type AcuteContext,type AcuteLine} from './verifiedAcutePlan';

export const fourSources={...acuteEvidence.sources,...fourEvidence.sources};
export {fourEvidence};
export type FourCondition='embolia-pulmonar'|'neumonia-grave'|'bradicardia'|'ictus-isquemico';
export type FourContext=AcuteContext & {
 branch:string;option:string;bleeding:string;recentAnticoagulant:string;hit:string;riskReviewed:boolean;lyticClear:boolean;
 framework:string;advancedBlock:string;denervated:string;bradyCause:string;asystoleRisk:string;atropineGiven:string;secondary:string;ischaemia:string;
 imaging:string;onsetMinutes:string;dbp:string;glucose:string;glucoseUnit:string;nihss:string;disabling:string;swallow:string;
 priorIVTHours:string;controlImaging:string;cardioembolic:string;steroid:string;steroidContra:string;capConfirmed:boolean;contraBP:string;
 evtStatus:string;evtHours:string;bpTarget:string;bpIndication:string;antihypertensive:string;insulinIntensive:string;bpDrug:string;daptProfile:string;
};
export const emptyFourContext:FourContext={...emptyAcuteContext,branch:'',option:'',bleeding:'',recentAnticoagulant:'',hit:'',riskReviewed:false,lyticClear:false,framework:'',advancedBlock:'',denervated:'',bradyCause:'',asystoleRisk:'',atropineGiven:'',secondary:'',ischaemia:'',imaging:'',onsetMinutes:'',dbp:'',glucose:'',glucoseUnit:'',nihss:'',disabling:'',swallow:'',priorIVTHours:'',controlImaging:'',cardioembolic:'',steroid:'',steroidContra:'',capConfirmed:false,contraBP:'',evtStatus:'',evtHours:'',bpTarget:'',bpIndication:'',antihypertensive:'',insulinIntensive:'',bpDrug:'nicardipine',daptProfile:'minor'};
export type FourLine=Omit<AcuteLine,'sources'>&{sources:string[]};
export type FourPlan={condition:FourCondition;revision:string;lines:FourLine[];initial:string[];monitoring:string[];destination:string[];warnings:string[];actions:PlanAction[];blocks:ActionBlock[];missing:string[];sourceIds:string[];runtimeAllowed:false;context:FourContext};
const f=(value:number)=>formatNumber(value,'es-ES',2);
export function metalyseStrokeBand(weight:number):number{return weight<60?15:weight<70?17.5:weight<80?20:weight<90?22.5:25;}

export function verifiedFourPlan(condition:FourCondition,c:FourContext):FourPlan{
 const {missing,blocks,hold,exclude}=actionChecks();
 const initial:string[]=[],monitoring:string[]=[],destination:string[]=[],warnings:string[]=[];
 const actions:PlanAction[]=[];
 let lines:FourLine[]=[];
 const weight=readPlanNumber(c,'weight',20,300),crcl=readPlanNumber(c,'crcl',0,300),sbp=readPlanNumber(c,'sbp',20,300),spo2=readPlanNumber(c,'spo2',1,100),add=(line:FourLine)=>lines.push(line);
 if(c.weight.trim()&&weight===null)hold(['noradrenaline','pe-alteplase','enoxaparin','ufh','fondaparinux','dopamine','stroke-ivt','stroke-tenecteplase','stroke-alteplase'],'Peso fuera del intervalo operativo20–300 kg o no numérico: verificar dato/individualizar, no calcular automáticamente. No es una contraindicación clínica por peso.');
 if(!c.caseText.trim())hold('treatments','Añadir el caso sintético concreto.');
 if(c.scope!=='standard')hold('treatments','Este candidato cubre adulto no gestante, sin diálisis, lesión renal aguda ni hepatopatía grave; individualizar fuera de ese alcance.');
 if(c.allergy!=='none')hold('treatments','Aclarar alergias a los tratamientos y excipientes propuestos; no hay sustitución automática.');
 if(sbp===null||spo2===null)hold(['oxygen','noradrenaline','pe-alteplase','pe-ufh-after-lysis',...strokeBpDrugs,'stroke-ivt'],'Faltan presión sistólica y saturación válidas.');
 if(!['no','yes'].includes(c.respiratoryRisk))hold('oxygen','Aclarar riesgo hipercápnico para el soporte de oxígeno.');
 if(!c.contextReviewed)hold('treatments','Confirmar revisión de datos, condiciones, medicación previa y contraindicaciones de todo el caso.');
 if(!c.preparationVerified)hold('treatments','Verificar producto/presentación, preparación, compatibilidad, vías y monitorización; el idioma no determina país ni producto.');
 const support=(pressor=false)=>{
   const base=verifiedAcutePlan('edema-agudo-pulmon',{...c,phenotype:'shock',congestion:false,dobutamine:false});
   lines.push(...base.lines.filter(l=>l.id==='oxygen'||(pressor&&l.id==='noradrenaline')).map(l=>({...l,sources:l.id==='noradrenaline'?['na','pe2026']:l.sources})));
   blocks.push(...base.blocks.filter(block=>block.targets.includes('oxygen')));
   if(pressor){blocks.push(...base.blocks.filter(block=>block.targets.includes('noradrenaline')));
     missing.push(...base.missing.filter(s=>s.includes('noradrenalina')));warnings.push('Noradrenalina de referencia:80 microgramos/mL de BASE, producto listo, vía central y adulto>50 kg; no extrapolar a otra presentación ni a tartrato.');}
 };
 const anticoagulationClear=()=>{
   // Hemorragia mayor activa/HIC confirmada: contraindicación de la fibrinólisis y de los anticoagulantes citados (fichas §4.3).
   // La opción sigue consultable como referencia excluida; nunca como tratamiento aplicable ni en documentos.
   if(c.bleeding==='yes')exclude(['apixaban','rivaroxaban','enoxaparin','fondaparinux','ufh','pe-alteplase','pe-ufh-after-lysis'],'Hemorragia mayor activa o HIC: fibrinólisis y anticoagulación CONTRAINDICADAS en este caso (fichas técnicas §4.3). Soporte, control de la hemorragia y valoración experta/PERT de reperfusión mecánica o quirúrgica; no se calcula ni traslada dosis.');
   else if(c.bleeding!=='no')hold(['apixaban','rivaroxaban','enoxaparin','fondaparinux','ufh','pe-alteplase','pe-ufh-after-lysis'],'Excluir hemorragia mayor activa/HIC antes de anticoagulación o lisis.');
   if(c.recentAnticoagulant!=='no')hold(['apixaban','rivaroxaban','enoxaparin','fondaparinux','ufh','pe-alteplase','pe-ufh-after-lysis'],'Hay anticoagulación/antiagregación relevante reciente o sin aclarar: revisar dosis, última toma, pruebas y transición; no duplicar tratamientos automáticamente.');
 };
 if(condition==='embolia-pulmonar'){
   if(weight===null||crcl===null)hold(['apixaban','rivaroxaban','enoxaparin','fondaparinux','ufh'],'Para TEP hacen falta peso real y ClCr revisado; no sustituir por eGFR indexado.');
   if(!['low','intermediate','incipient','shock'].includes(c.branch))hold(['destination','enoxaparin','ufh','fondaparinux'],'Elegir la categoría clínica del TEP en el marco AHA/ACC2026.');
   if(!c.riskReviewed)hold(['pe-rv','destination','pe-alteplase','apixaban','rivaroxaban','enoxaparin','fondaparinux','ufh'],'Confirmar estabilidad, VD/biomarcadores y riesgo clínico; bajo riesgo no equivale por sí solo a alta.');
   if(sbp!==null&&sbp<90&&['low','intermediate'].includes(c.branch))hold(['apixaban','rivaroxaban','enoxaparin','fondaparinux','ufh','destination'],'La presión es incompatible con asumir TEP estable sin reevaluación; revisar categoría y soporte.');
   anticoagulationClear();
   actions.push(
     {id:'pe-diagnosis',title:'Confirmación y diferenciales críticos',status:'INDICADO',source:'pe2026',detail:'Documentar probabilidad clínica. En sospecha estable, dímero D solo cuando la probabilidad y el algoritmo lo permiten; angio-TC o alternativa apropiada cuando esté indicada. Considerar SCA, disección, neumotórax y otras causas de shock.'},
     {id:'pe-rv',title:'Estratificación de repercusión y destino',status:c.riskReviewed?'INDICADO':'PENDIENTE DE DATOS',source:'pe2026',detail:'Integrar perfusión, oxigenación, VD y biomarcadores. Valorar observación, ingreso monitorizado o críticos según categoría; alta solo en candidato seleccionado con acceso a tratamiento y seguimiento.'},
   );
   initial.push('Confirmar diagnóstico/estabilidad y marco AHA/ACC2026: bajo riesgo evaluado, categoríaC estable, D con fallo incipiente o E con fallo/shock; no mezclar con etiquetas ESC.',
     'Monitorizar ECG, presión, SpO₂ y perfusión; activar PERT/experto precoz si deterioro, fallo incipiente o shock. Evitar sobrecarga de volumen y sedación/intubación no planificadas que agraven fallo del VD.');
   const shock=c.branch==='shock';support(shock);
   if(shock){
     if(c.option!=='alteplase')hold('destination','Elegir estrategia de reperfusión. La alternativa mecánica/quirúrgica requiere decisión experta; no tiene sustitución farmacológica automática.');
     if(!c.lyticClear)hold(['pe-alteplase','pe-ufh-after-lysis'],'Fibrinólisis TEP: confirmar indicación de alto riesgo y lista completa de contraindicaciones hemorrágicas/procedimientos; no basta marcar ausencia de sangrado visible.');
     if(c.option==='alteplase'){
       const total=weight===null?null:Math.min(100,weight<65?1.5*weight:100);
       add({id:'pe-alteplase',name:'Alteplasa · TEP de alto riesgo',dose:total===null?'Peso pendiente':`${f(total)} mg TOTALES:10 mg bolo y ${f(total-10)} mg de perfusión`,route:'IV',timing:'Bolo10 mg en1–2 min y resto durante2 h; total de ficha, no régimen del ictus.',administration:'Actilyse para trombólisis, nunca vial2 mg. Concentración/preparación exactas verificadas; no mezclar con heparina en frasco/catéter ni diluir con dextrosa.',condition:'TEP de alto riesgo con indicación experta y sin contraindicaciones. No se ofrece lisis sistémica de rutina en TEP estable ni se añade pauta acelerada de parada.',sources:['actilyse','pe2026']});
       add({id:'pe-ufh-after-lysis',name:'HNF · fase POSTERIOR, no simultánea',dose:'Inicio/reanudación individual según TTPa y nomograma verificado; NO bolo automático',route:'Perfusión IV separada',timing:'Solo DESPUÉS de alteplasa y cuando TTPa<2 veces el límite superior normal.',administration:'Titular al objetivo de ficha1.5–2.5 veces control según laboratorio; verificar concentración. Este registro no declara cumplida la condición futura.',condition:'Plan secuencial: decidir y registrar dosis de reanudación tras controles; nunca ejecutar el bolo80 U/kg de la rama estable después de lisis por copia.',sources:['actilyse']});
     }
   }else{
     const option=c.option;
     if(!['apixaban','rivaroxaban','enoxaparin','fondaparinux','ufh'].includes(option))hold('destination','Elegir UN anticoagulante inicial; no sumar alternativas.');
     if(['apixaban','rivaroxaban'].includes(option)){
       if(c.branch!=='low'||crcl===null||crcl<30)hold(['apixaban','rivaroxaban'],'La rama oral de este candidato solo cubre TEP de bajo riesgo estable evaluado y ClCr≥30. No usar aquí si hay deterioro o se prevé reperfusión.');
       if(option==='apixaban')add({id:'apixaban',name:'Apixabán · tratamiento inicial TEP',dose:'10 mg por toma durante7 días; después5 mg por toma',route:'Oral',timing:'Cada12 h en ambas fases; revisar duración total, al menos3 meses según riesgo/causa.',administration:'No usar la reducción de FA2.5 mg/12 h para tratar el TEP agudo. Revisar interacciones potentes CYP3A4/P-gp, SAF triple positivo y válvula mecánica.',condition:'Única alternativa anticoagulante, sin embarazo/lactancia, coagulopatía hepática ni solapamiento no explicado. Hestia/sPESI y apoyo/seguimiento antes de considerar alta.',sources:['apixaban','pe2026']});
       if(option==='rivaroxaban')add({id:'rivaroxaban',name:'Rivaroxabán · tratamiento inicial TEP',dose:'15 mg por toma durante21 días; después20 mg por toma',route:'Oral CON ALIMENTOS',timing:'15 mg cada12 h hasta día21; luego20 mg cada24 h.',administration:'Ambas dosis requieren alimentos. Revisar CYP3A4/P-gp, hepatopatía/coagulopatía y transición desde otros anticoagulantes. No reducir automáticamente la fase inicial.',condition:'Única alternativa anticoagulante y bajo riesgo evaluado dentro del alcance; duración y seguimiento individualizados.',sources:['rivaroxaban','pe2026']});
     }
     if(['enoxaparin','fondaparinux','ufh'].includes(option)&&c.hit!=='no')hold(['enoxaparin','fondaparinux','ufh'],'Excluir TIH relevante/anticuerpos antes de heparinas; fondaparinux no se prescribe automáticamente como tratamiento de TIH en este visor.');
     const allowed=(drug:string)=>!blocks.some(block=>block.targets.some(id=>['*','treatments',drug].includes(id)));
     if(option==='enoxaparin'){
       if(crcl!==null&&crcl<15)hold('enoxaparin','Enoxaparina no recomendada en este alcance con ClCr<15; valorar HNF/estrategia experta.');
       add({id:'enoxaparin',name:'Enoxaparina · pauta de TEP sintomático',dose:weight===null?'Peso pendiente':!allowed('enoxaparin')?'Cálculo bloqueado hasta verificar los requisitos':`${f(weight)} mg por dosis (1 mg/kg)`,route:'SC profunda, NO IM',timing:crcl===null?'Intervalo renal pendiente':crcl<30?'Cada24 h si ClCr15–<30; no cubierta si<15':'Cada12 h si ClCr≥30',administration:'Comprobar jeringa/graduación, TIH, sangrado y neuroaxial. No aplicar topes de dosis propios de STEMI al TEP.',condition:'Paciente elegible para HBPM sin reperfusión inmediata prevista. Si categoríaD con fallo incipiente, reevaluar con PERT antes de elegir fármaco.',sources:['enoxaparin','pe2026']});
     }
     if(option==='fondaparinux'){
       const individual=weight!==null&&weight>100&&crcl!==null&&crcl>=30&&crcl<=50;
       actions.push({id:'fondaparinux',treatment:'fondaparinux',title:'Fondaparinux',status:crcl!==null&&crcl<30?'CONTRAINDICADO':weight===null||crcl===null?'PENDIENTE DE DATOS':'CONDICIONAL',source:'fondaparinux',
         detail:individual?'Requiere valoración individual. Reevaluar las alternativas de anticoagulación disponibles.':'Revisar peso real, ClCr, sangrado, medicamentos previos y contraindicaciones del producto.'});
       if(crcl!==null&&crcl<30)hold('fondaparinux','Fondaparinux contraindicado si ClCr<30.');
       else if(individual){
         hold('fondaparinux','Fondaparinux con peso >100 kg y ClCr de 30 a 50 mL/min: requiere valoración individual.');
       }else if(weight!==null&&crcl!==null&&allowed('fondaparinux')){
         const dose=weight<50?5:weight<=100?7.5:10;
         add({id:'fondaparinux',name:'Fondaparinux',dose:`${f(dose)} mg por dosis`,route:'SC',timing:'Cada24 h',administration:'Jeringa de la dosis exacta. No neutralizable por protamina; revisar sangrado y función renal.',condition:'Solo paciente estable elegible; no usar si se precisa reperfusión inmediata o insuficiencia renal que lo contraindique.',sources:['fondaparinux']});
       }
     }
     if(option==='ufh')add({id:'ufh',name:'Heparina no fraccionada · nomograma80/18',dose:weight===null?'Peso pendiente':!allowed('ufh')?'Cálculo bloqueado hasta verificar los requisitos':`Bolo ${f(weight*80)} U (80 U/kg); perfusión inicial ${f(weight*18)} U/h (18 U/kg/h)`,route:'IV con bomba',timing:'Titular a TTPa/antiXa con laboratorio y límites del nomograma adoptado; no mantener sin controles.',administration:'Verificar unidades y concentración:1.000 frente a5.000 U/mL. No se calcula mL sin preparación final exacta. Si ya anticoagulado/procedimiento o lisis, no usar automáticamente este bolo.',condition:'Pauta inicial seleccionada, con función renal/posibilidad de procedimiento y riesgo hemorrágico revisados. No es el régimen postlisis.',sources:['ufh','pe2026']});
   }
   monitoring.push('Reevaluar hemodinámica, VD, oxigenación, hemoglobina/plaquetas y función renal; sangrado y respuesta de anticoagulación. No lisis rutinaria del TEP estable.',
     'Bajo riesgo no autoriza alta automática: comprobar Hestia/sPESI, comorbilidad, acceso a medicación y seguimiento.');
   destination.push('Observación/ingreso monitorizado según riesgo; D/E requieren evaluación avanzada PERT y críticos. Reperfusión mecánica/quirúrgica si lisis contraindicada o fracasa, según equipo.');
 }else if(condition==='neumonia-grave'){
   actions.push({id:'cap-severe-workup',title:'Confirmación, gravedad y microbiología',status:'INDICADO',source:'cap',
     detail:'Confirmar infiltrado y gravedad con clínica, oxigenación e imagen. Evaluar sepsis y diagnósticos alternativos. Obtener microbiología apropiada sin demorar el tratamiento. Reevaluar derrame complicado o diagnóstico alternativo si no responde.'});
   const core=verifiedAcutePlan('sepsis-shock',{...c,focus:'lung',phenotype:c.branch==='shock'?'shock':'sepsis',hydrocortisone:c.branch==='shock'&&c.steroid==='include'});
   lines=core.lines;missing.push(...core.missing);blocks.push(...core.blocks);warnings.push(...core.warnings.filter(t=>!t.startsWith('Plan inicial de los focos')));
   if(!c.capConfirmed)hold(['meropenem','piptazo','ceftriaxone','azithromycin','vancomycin','cap-hydrocortisone'],'Confirmar NAC grave clínica y por imagen, gravedad y contexto bacteriano probable; no confundir con neumonía hospitalaria o paciente inmunodeprimido no cubierto.');
   if(!['severe','shock'].includes(c.branch))hold(['cap-hydrocortisone','noradrenaline','hydrocortisone','vasopressin','crystalloid'],'Elegir NAC grave sin shock o asociada a shock séptico.');
   if(!['include','omit'].includes(c.steroid))hold('cap-hydrocortisone','Valorar explícitamente corticoide, indicación y contraindicaciones; no se añade por defecto.');
   if(c.steroid==='include'&&c.steroidContra!=='no')hold('cap-hydrocortisone','Corticoide: excluir influenza, Aspergillus y demás contraindicaciones relevantes; no trasladar automáticamente este régimen.');
   if(c.steroid==='omit')actions.push({id:'cap-steroid',title:'Corticoide adyuvante',status:'NO INDICADO',source:'ats2025',detail:'Omisión expresamente seleccionada para esta variante del episodio.'});
   if(c.steroid==='include'&&c.branch==='severe')add({id:'cap-hydrocortisone',name:'Hidrocortisona · NAC bacteriana grave seleccionada',dose:'200 mg por24 h',route:'Perfusión IV continua',timing:'Régimen inicial de CAPE COD: primeros4 días; reevaluar continuación y retirada según evolución/protocolo, no suspensión automática.',administration:'Producto, estabilidad y bomba comprobados. Vigilar glucemia, sodio, infección secundaria y sangrado. No duplicar con el régimen de shock.',condition:'Candidato sin influenza/contraindicaciones, gravedad e indicación revisadas; ATS2025 condicional y SCCM2024 fuerte. No extrapolar ensayo CAPE COD a shock inicial: usar régimen de sepsis si existe shock.',sources:['ats2025','sccmCap2024','capeCod']});
   initial.push('NAC grave: valorar soporte respiratorio y sepsis; imagen, hemocultivos y muestras respiratorias sin retrasar la primera dosis. La procalcitonina no debe descartar por sí sola tratamiento inicial.',
     'Elegir betalactámico más cobertura atípica; SARM/Pseudomonas/BLEE solo con riesgo justificado y sensibilidad revisada. Un test viral positivo no excluye coinfección en NAC grave.');
   if(c.branch==='shock')initial.push(...core.initial);
   monitoring.push(...core.monitoring,'Antibióticos en NAC grave:≥5 días cuando alcanza estabilidad, ajustando por microorganismo/complicaciones; no aplicar curso corto3 días de NAC no grave. Desescalar con cultivos y reevaluación a48 h.');
   destination.push('NAC grave requiere ingreso y valoración de UCI por ventilación/shock o criterios de gravedad; no plan ambulatorio.');
 }else if(condition==='bradicardia'){
   actions.push({id:'brady-ecg',title:'Documentar ritmo y causas reversibles',status:'INDICADO',source:c.framework==='aha'?'ahaBrady2025':'erc2025',
     detail:'Monitor y ECG de 12 derivaciones si no demora el soporte. Valorar perfusión, hipoxia, isquemia, potasio y fármacos o tóxicos. Con inestabilidad, solicitar ayuda y preparar estimulación según el marco elegido.'});
   support();
   if(!['erc','aha'].includes(c.framework))hold(['atropine','brady-adrenaline','isoprenaline','dopamine'],'Seleccionar un marco completo ERC/RCUK2025 o AHA2025; no mezclar dosis iniciales.');
   if(!['stable','unstable'].includes(c.branch))hold(['atropine','brady-adrenaline','isoprenaline','dopamine','destination'],'Confirmar si hay compromiso hemodinámico/signos adversos.');
   if(!['no','yes'].includes(c.advancedBlock))hold('atropine','Aclarar si hay bloqueo AV de alto grado con QRS ancho.');
   // BRA-01: la denervación deja de ir mezclada con el bloqueo porque su salida es distinta (atropina excluida Y aminofilina disponible).
   if(!['no','yes'].includes(c.denervated))hold(['atropine','aminophylline'],'Aclarar si hay trasplante cardiaco o lesión medular: la atropina queda excluida y la guía ofrece aminofilina.');
   // BRA-03: los cuatro criterios de riesgo de asistolia se declaran en las dos ramas, no solo en la inestable.
   if(!['no','yes'].includes(c.asystoleRisk))hold('destination','Declarar riesgo de asistolia: '+bradyAsystoleCriteria);
   if(c.asystoleRisk==='yes')warnings.push('Riesgo de asistolia declarado: preparar estimulación y ayuda experta desde ahora. '+bradyAsystoleCriteria);
   initial.push('ABCDE, ECG12 derivaciones sin demorar tratamiento, monitor ECG/PAS/SpO₂, acceso IV y búsqueda de hipoxia, isquemia, alteración electrolítica o toxicidad farmacológica.',
     'Con shock, síncope, isquemia o IC grave: preparar estimulación transcutánea y ayuda experta. '+bradyCaptureDetail);
   if(c.branch==='unstable'){
     if(c.advancedBlock==='no'&&c.denervated==='no'){
       const dose=c.framework==='aha'?1:0.5,received=readPlanNumber(c,'atropineGiven',0,3);
       if(received===null||Math.abs(received/dose-Math.round(received/dose))>1e-8)hold('atropine','Aclarar atropina acumulada y coherencia con el marco elegido; no fabricar una dosis parcial ni reiniciar el contador.');
       if(received!==null&&received<=3-dose)add({id:'atropine',name:`Atropina · ${c.framework==='aha'?'AHA':'ERC/RCUK'}`,dose:`${f(dose)} mg (${f(dose*1000)} microgramos) por bolo`,route:'IV',timing:`Repetir cada3–5 min si precisa; máximo acumulado3 mg. Declarado previo: ${f(received)} mg; restante hasta máximo: ${f(3-received)} mg.`,administration:'No reiniciar la dosis acumulada al cambiar el formulario; repetir solo tras valorar respuesta. Revisar presentación exacta.',condition:'Bradicardia con compromiso; no retrasar estimulación si respuesta inadecuada.',sources:[c.framework==='aha'?'ahaBrady2025':'erc2025']});
       else if(received===3)warnings.push('Atropina acumulada3 mg: no proponer otro bolo; valorar estimulación/puente.');
     }else{
       warnings.push((c.denervated==='yes'?'Trasplante cardiaco o lesión medular declarados':'Bloqueo de alto grado con QRS ancho')+': no se propone atropina; preparar estimulación inmediata y ayuda experta, sin esperar una respuesta farmacológica.');
       // P1: the atropine alternative stays visible as an explained exclusion (reference regimen of the selected framework), never silently absent nor applicable.
       if((c.advancedBlock==='yes'||c.denervated==='yes')&&(c.framework==='erc'||c.framework==='aha')){
         const dose=c.framework==='aha'?1:0.5;
         add({id:'atropine',name:`Atropina · ${c.framework==='aha'?'AHA':'ERC/RCUK'}`,dose:`${f(dose)} mg (${f(dose*1000)} microgramos) por bolo · pauta de referencia del marco`,route:'IV',timing:'Repetir cada3–5 min si precisa; máximo acumulado3 mg.',administration:'Revisar presentación exacta.',condition:'Solo bradicardia con compromiso sin bloqueo de alto grado con QRS ancho ni trasplante cardiaco.',sources:[c.framework==='aha'?'ahaBrady2025':'erc2025']});
         exclude('atropine',(c.denervated==='yes'?'Trasplante cardiaco o lesión medular declarados: la atropina puede causar bloqueo AV de alto grado o parada sinusal en el corazón denervado':'Bloqueo AV de alto grado con QRS ancho declarado: respuesta improbable o paradójica y riesgo de demorar la estimulación')+'. Atropina NO INDICADA en este caso. Estimulación transcutánea inmediata y ayuda experta; puente farmacológico solo según el marco elegido.','NO INDICADO',false);
       }
     }
     // BRA-01: en la denervación la guía seleccionada ofrece una alternativa concreta; se muestra con su disponibilidad real, no como opción silenciada.
     if(c.denervated==='yes')add({...bradyAminophyllineLine});
     // BRA-02: la causa farmacológica abre su propia opción; el protocolo toxicológico del canon sigue mandando.
     if(!['unknown','betaCcb','other'].includes(c.bradyCause))hold('glucagon','Declarar si un betabloqueante o un antagonista del calcio puede ser la causa: cambia las opciones disponibles.');
     if(c.bradyCause==='betaCcb'){
       add({id:'glucagon',name:'Glucagón · causa por betabloqueante o antagonista del calcio (ERC/RCUK)',dose:'3–10 mg por bolo, uno o más',route:'IV en 1–2 min',
         timing:'Si es eficaz, continuar con 2–5 mg/h. Otra posición de fuente, no fusionada: ACC/AHA/HRS2018 imprime 3–10 mg y después 3–5 mg/h, o insulina a dosis altas 1 unidad/kg y después 0,5 unidades/kg/h vigilando glucosa y potasio.',
         administration:'FUERA DE FICHA en España: GlucaGen HypoKit 1 mg solo está indicado en la hipoglucemia grave y en la inhibición de la motilidad digestiva, de modo que 3–10 mg exigen de 3 a 10 viales. Contraindicado en feocromocitoma. Seguir el protocolo toxicológico del canon, que prevalece sobre esta línea.',
         condition:'Solo con esa causa posible declarada; no sustituye a la estimulación ni a la atropina cuando están indicadas.',sources:['erc2025','accBrady2018','glucagenEs']});
       warnings.push('Causa farmacológica declarada: aplicar el protocolo toxicológico específico (betabloqueantes o antagonistas del calcio) sin extrapolar esta pauta general de bradicardia.');
     }
     const choices=c.framework==='erc'?['none','adrenaline','isoprenaline']:c.framework==='aha'?['none','adrenaline','dopamine']:[];
     if(!choices.includes(c.secondary))hold('destination','Elegir puente: estimulación sin fármaco adicional o UNA perfusión del marco seleccionado.');
     if(c.secondary==='adrenaline')add({id:'brady-adrenaline',name:'Adrenalina · puente condicionado',dose:'2–10 microgramos/min, FIJOS',route:'Perfusión IV con bomba',timing:'Titular a respuesta mientras se prepara estimulación; NO bolo de1 mg de parada.',administration:'Preparación final comprobada; no confundir mg con microgramos ni concentración del vial con la perfusión. Uso FUERA DE FICHA en España: Adrenalina Bradex 1 mg/ml solo está indicada en la anafilaxia aguda y en la reanimación cardiopulmonar; esta perfusión procede de las guías.',condition:'Solo si atropina ineficaz/no apropiada o como puente experto; no administración automática junto a todos los fármacos. No combinar con isoprenalina.',sources:[c.framework==='aha'?'ahaBrady2025':'erc2025','adrenalinaEs']});
     if(c.secondary==='isoprenaline'&&c.framework==='erc'){
       if(c.ischaemia!=='no')hold('isoprenaline','Isoprenalina: excluir isquemia/SCA activa; si existe, seleccionar otro puente/estimulación.');
       // BRA-06: la pauta fija de la guía y la pauta por peso de la ficha española vigente se muestran juntas, con su procedencia, sin fusionarlas.
       add({id:'isoprenaline',name:'Isoprenalina · puente ERC',dose:'Inicio5 microgramos/min, dosis fija (ERC/RCUK2025)',route:'Perfusión IV',timing:'Titular a respuesta con monitorización; esquema fijo previamente aceptado por propietario.',
         administration:'Preparación verificada1 mg en100/250/500 mL equivale a30/75/150 mL/h respectivamente. Seleccionar producto/dilución, no sumar esas velocidades. OTRA PAUTA VIGENTE, no se fusiona con la anterior: la ficha española de Labrycor 0,2 mg/ml (texto de octubre de2026), autorizada justo para esta indicación, dosifica POR PESO: inicio 0,01 microgramos/kg/min, incrementos de 0,01 hasta un máximo de 0,15, ajustando a 50–60 latidos por minuto, con dilución de10 mL (2 mg) en500 mL de cloruro sódico al0,9 % o glucosa al5 % (=4 microgramos/mL) y uso en unidad monitorizada. Comprobar qué producto y qué concentración hay delante antes de aplicar una u otra. Aleudrina 0,2 mg/ml arrastra texto de2011 por goteo y problema de suministro desde el21/10/2021.',
         condition:'Puente con precaución isquémica; no sustituye estimulación/transvenoso si indicado. NO administrar junto con adrenalina: ambas fichas españolas lo contraindican por riesgo de arritmias (si ambos fueran necesarios, Labrycor admite alternarlos cada4 h). Contraindicada además en arritmias ventriculares preexistentes, intoxicación digitálica, infarto de miocardio, taquiarritmias y angina.',sources:['erc2025','isoprenalinaEs','aleudrinaEs']});
     }
     if(c.secondary==='dopamine'&&c.framework==='aha'){
       if(weight===null)hold('dopamine','Falta peso real para dopamina.');
       add({id:'dopamine',name:'Dopamina · puente AHA',dose:'5–20 microgramos/kg/min',route:'Perfusión IV con bomba',timing:weight===null?'Peso pendiente':`${f(5*weight)}–${f(20*weight)} microgramos/min para ${f(weight)} kg`,administration:'Titular a respuesta y retirar gradualmente; preparación exacta comprobada. No calcular mL/h con concentración desconocida. Ficha española de Dopamina Basi 40 mg/ml: indicada en el shock con rango de 2,5 a 50 microgramos/kg/min, dentro del cual queda este rango; sin datos de seguridad ni eficacia en pediatría; contraindica feocromocitoma y taquiarritmias no corregidas o fibrilación ventricular. Dopamina Grifols 200 mg figura con problema de suministro.',condition:'Atropina ineficaz/puente mientras se organiza estimulación. Alternativa a adrenalina, no combinación rutinaria.',sources:['ahaBrady2025','dopaminaEs']});
     }
   }
   if(c.branch==='unstable')warnings.push(bradyPercussionDetail);
   monitoring.push('ECG y pulso/perfusión continuos, presión frecuente, corrección de causa reversible. Si intoxicación, seguir el protocolo específico sin extrapolar esta pauta general.');
   destination.push(c.branch==='stable'?'Observación y valoración de riesgo de asistolia; MobitzII/bloqueo completo/QRS ancho requieren ayuda experta aunque la presión sea normal. '+bradyAsystoleCriteria:'Ayuda experta y entorno monitorizado; estimulación transvenosa temprana si es necesaria, sin retrasarla por dosis repetidas ineficaces (ERC/RCUK2025; ESC2021 I/C ante bradiarritmia con compromiso refractaria a cronotropos IV, transcutánea si la transvenosa no está disponible, IIa/C). Si la estimulación no produce captura eléctrica y mecánica inmediata, reiniciar la RCP.');
 }else{
   const dbp=readPlanNumber(c,'dbp',10,200),minutes=readPlanNumber(c,'onsetMinutes',0,10080),nihss=readPlanNumber(c,'nihss',0,42);
   const mmol=c.glucoseUnit==='mmol';
   const glucose=readPlanNumber(c,'glucose',mmol?0.1:1,mmol?80:1000);
   const lowGlucose=glucose!==null&&glucose<(mmol?60/18:60);
   const bpDrugs=[...strokeBpDrugs];
   // ICT-03 y ICT-04 · control de PA: antes de IVT, tras IVT o alrededor de la trombectomía; cada fase con su límite.
   const bpPhase=c.branch==='bp'?'pre-ivt':c.branch==='post-ivt'?'post-ivt':c.branch==='bp-evt'?(c.evtStatus==='planned'?'pre-evt':c.evtStatus&&c.evtStatus!=='none'?'evt':''):'';
   if(c.imaging!=='no-bleed')hold(['stroke-ivt','stroke-alteplase','stroke-tenecteplase','aspirin','clopidogrel',...bpDrugs],'Neuroimagen debe excluir HIC antes de tratar como ictus isquémico; una hemorragia exige otro protocolo.');
   if(dbp===null||glucose===null||minutes===null)hold(['stroke-ivt','stroke-alteplase','stroke-tenecteplase',...(dbp===null||!['post-ivt','evt','pre-evt'].includes(bpPhase)?bpDrugs:[])],'Faltan diastólica, glucemia y minutos desde última vez bien; no inferirlos del texto.');
   if(!['ivt','antiplatelet','dapt','post-ivt','bp','bp-evt'].includes(c.branch))hold('destination','Elegir estrategia: IVT, antiagregación sin IVT, DAPT seleccionada, postIVT, control previo de PA o control de PA en trombectomía.');
   initial.push('Activar código ictus; glucemia inmediata, neuroimagen urgente y evaluación neurológica estructurada/NIHSS. El texto libre no determina diagnóstico, tiempo ni elegibilidad.',
     'Buscar oclusión de gran vaso y activar traslado/EVT con neurología. No retrasar EVT por esperar efecto de IVT, ni demorar IVT elegible por imagen multimodal adicional innecesaria. Ventanas extendidas requieren selección experta por imagen, no esta rama estándar: criterios en el documento de referencia.');
   support();
   // ICT-12 · en ictus, oxígeno solo con hipoxia; la línea común viene del soporte respiratorio.
   lines=lines.map(l=>l.id==='oxygen'?{...l,condition:`Solo con hipoxia, para SpO₂ >94 % sin riesgo de hipercapnia; no de rutina en normoxemia (AHA/ASA 2026). ${l.condition}`,sources:[...l.sources,'stroke2026']}:l);
   const extremeGlucose=glucose!==null&&glucose>(mmol?22.2:400);
   const bpKnown=sbp!==null&&dbp!==null;
   const preIVTPressureHigh=bpKnown&&(sbp>=185||dbp>=110);
   const withIVT=c.branch==='ivt'||c.branch==='bp';
   const lyticGlucoseExcluded=glucose!==null&&(glucose<(mmol?2.8:50)||extremeGlucose);
   const lyticReady=c.branch==='ivt'&&weight!==null&&glucose!==null&&!lowGlucose&&!lyticGlucoseExcluded&&
     minutes!==null&&minutes<=270&&bpKnown&&!preIVTPressureHigh&&c.imaging==='no-bleed'&&
     c.bleeding==='no'&&c.disabling==='yes'&&c.lyticClear&&c.recentAnticoagulant==='no'&&
     nihss!==null&&Number.isInteger(nihss)&&nihss<=25&&c.allergy==='none'&&c.preparationVerified&&c.scope==='standard';
   const bpDrug=(strokeBpDrugs as readonly string[]).includes(c.bpDrug)?c.bpDrug as StrokeBpDrug:'nicardipine';
   const bpOverLimit=bpKnown&&(bpPhase==='post-ivt'?sbp>=180||dbp>=105:bpPhase==='evt'?sbp>180||dbp>105:bpPhase==='pre-evt'?sbp>185||dbp>110:false);
   actions.push(
     {id:'stroke-imaging',title:'Código ictus y neuroimagen urgente',status:'INDICADO',source:'stroke2026',detail:'ABC y acceso IV, NIHSS seriado, última vez bien y TC craneal sin contraste urgente. Coordinar imagen vascular para detectar oclusión de gran vaso y valoración de trombectomía. Considerar hemorragia, crisis con déficit posictal e imitadores metabólicos sin demorar el circuito.'},
     {id:'stroke-evt',title:'Trombectomía mecánica',status:'CONDICIONAL',source:'stroke2026',detail:strokeEvtCriteria+' Otros vasos, discapacidad previa, núcleo grande y basilar: ver el documento de referencia y decidir con el equipo de ictus.'},
     {id:'stroke-glucose',title:'Evaluar y corregir la alteración de glucemia',status:glucose===null?'PENDIENTE DE DATOS':lowGlucose||extremeGlucose?'INDICADO':'CONDICIONAL',source:extremeGlucose?'hyperglycemicCrises':'stroke2026',
       detail:extremeGlucose?'Confirmar glucemia, evaluar estado de volumen y solicitar electrolitos, función renal, cetonas, gas venoso y osmolalidad si se sospecha crisis hiperglucémica. Corregir según el protocolo verificado, con producto, potasio, función renal y monitorización. Repetir glucemia y reevaluar déficit; continuar en paralelo neuroimagen y valoración de trombectomía.':'Comprobar glucemia y tratar la hipoglucemia <60 mg/dL (COR 1, LOE C-LD). En hiperglucemia persistente, objetivo 140–180 mg/dL (COR 2a, LOE C-LD). Insulina IV intensiva con objetivo 80–130 mg/dL: COR 3: No Benefit (LOE A), aumenta la hipoglucemia grave. Reevaluar el déficit.'},
     {id:'stroke-ivt',treatment:'stroke-ivt',title:'Reperfusión intravenosa',status:c.imaging==='bleed'||lyticGlucoseExcluded?'CONTRAINDICADO':lyticReady?'CONDICIONAL':withIVT||!c.branch?'PENDIENTE DE DATOS':'CONDICIONAL',source:'stroke2026',
       detail:lyticGlucoseExcluded?'La glucemia actual excluye la pauta según las fichas seleccionadas. Corregir y reevaluar el déficit y la elegibilidad en ventana con neurología.':'La ventana sola no establece elegibilidad. Verificar neuroimagen, peso real, contraindicaciones, producto y anticoagulación reciente antes de presentar una dosis.'},
     {id:'stroke-bp',treatment:bpDrug,title:'Reducción aguda de presión arterial',status:!bpKnown?'PENDIENTE DE DATOS':withIVT&&preIVTPressureHigh||bpOverLimit||sbp>=220||dbp>=120?'CONDICIONAL':'NO INDICADO',source:'stroke2026',extraSource:'esoBp2025',detail:'Reevaluar según estrategia de reperfusión y otras indicaciones urgentes. Límites: antes de IVT <185/110 mmHg; antes de trombectomía sin IVT ≤185/110; durante la reperfusión y 24 h después <180/105 tras IVT y ≤180/105 con trombectomía. Evitar descensos intensivos tras reperfusión, caídas de la sistólica durante la trombectomía y descensos rutinarios cuando las cifras no los justifican.'},
     {id:'stroke-swallow',title:'Cribado de deglución',status:c.swallow==='safe'?'CONDICIONAL':'INDICADO',source:'strokeSupport',detail:'Cribado validado por personal entrenado antes de líquidos, alimentos o fármacos por boca. Mantener vía oral suspendida hasta confirmar seguridad, sin demorar reperfusión.'},
     {id:'stroke-catheter',title:'Sondaje urinario rutinario',status:'NO INDICADO',source:'strokeSupport',detail:'Vigilar retención y balance. Valorar sonda solo por una indicación individual, como retención no resuelta, y retirarla tan pronto sea posible.'},
     {id:'stroke-monitor',title:'Vigilancia y destino',status:'INDICADO',source:'stroke2026',detail:'Unidad de ictus o traslado al centro adecuado. Monitorizar neurología, PA, ritmo, SpO₂, temperatura y glucemia. Deterioro neurológico: valoración y neuroimagen urgente. Tras fibrinólisis: '+strokeMonitoringSchedule},
   );
   // ICT-07 y ICT-08 · rescate de complicaciones, visible desde que se plantea o se ha dado la fibrinólisis.
   if(['ivt','post-ivt'].includes(c.branch))actions.push(
     {id:'stroke-sich',title:'Hemorragia intracraneal tras la fibrinólisis',status:c.branch==='post-ivt'&&c.controlImaging==='bleed'?'INDICADO':'CONDICIONAL',source:'stroke2026',extraSource:'metalyse25',detail:strokeSichDetail},
     {id:'stroke-angioedema',title:'Angioedema orolingual tras la fibrinólisis',status:'CONDICIONAL',source:'stroke2026',extraSource:'enlsStroke',detail:strokeAngioedemaDetail});
   // MED-ICTUS-DISFAGIA-PA-20261205 v2.1 C21 · AHA/ASA 2026 §4.3 y §4.5. Solo evaluación; no habilita objetivos intensivos.
   const evtHours=readPlanNumber(c,'evtHours',0,720),evtSuccess=c.evtStatus==='success-anterior',postIVT=c.branch==='post-ivt';
   if(c.bpTarget==='intensive-lt140'){
     const separate=c.bpIndication==='documented';
     if(evtSuccess&&evtHours===null){
       actions.push({id:'stroke-bp-intensive',title:'Objetivo de PAS <140 mmHg tras EVT',status:'PENDIENTE DE DATOS',source:'stroke2026',detail:'Indicar las horas transcurridas desde la EVT para aplicar la restricción de las primeras 72 h.'});
       hold('stroke-bp-intensive','Indicar horas desde la EVT; no se habilita un objetivo intensivo de PAS sin conocer la ventana de 72 h.');
     }else if(evtSuccess&&evtHours!==null&&evtHours<=72&&!separate){
       actions.push({id:'stroke-bp-intensive',title:'Objetivo de PAS <140 mmHg tras EVT exitosa · COR 3: Harm',status:'CONTRAINDICADO',source:'stroke2026',detail:'EVT por oclusión de gran vaso anterior con recanalización mTICI 2b/2c/3, primeras 72 h y sin otra indicación de control tensional: no se habilita la reducción intensiva de PAS <140 mmHg (AHA/ASA 2026 §4.3, COR 3: Harm). La recanalización mTICI 3 no lo justifica.'});
     }else if(separate){
       actions.push({id:'stroke-bp-intensive',title:'Objetivo tensional individualizado por indicación independiente',status:'CONDICIONAL',source:'stroke2026',detail:'Existe una indicación clínica separada y documentada (p. ej., transformación hemorrágica sintomática, disección aórtica, síndrome coronario agudo o preeclampsia). Neurología/Críticos fijan el objetivo; no se atribuye a la recanalización mTICI.'});
       hold('stroke-bp-intensive','Objetivo individualizado: decisión de Neurología/Críticos sobre la indicación independiente documentada; el motor no lo habilita.');
     }else if(postIVT&&!evtSuccess){
       actions.push({id:'stroke-bp-intensive',title:'Reducción intensiva de PAS <140 mmHg tras IVT · COR 3: No Benefit',status:'NO INDICADO',source:'stroke2026',detail:'Tras IVT en ictus leve-moderado mantener PA <180/105 mmHg; no iniciar ni escalar antihipertensivos para PAS <140 mmHg (AHA/ASA 2026 §4.3, COR 3: No Benefit).'});
     }else{
       actions.push({id:'stroke-bp-intensive',title:'Objetivo de PAS <140 mmHg fuera de las situaciones cubiertas',status:'CONDICIONAL',source:'stroke2026',detail:'Situación no cubierta por las reglas post-IVT/post-EVT de esta guarda (p. ej., EVT no exitosa, circulación posterior o más de 72 h): individualizar con Neurología.'});
       hold('stroke-bp-intensive','Objetivo intensivo de PAS en situación no cubierta: individualizar con Neurología; el motor no lo habilita.');
     }
   }
   if(evtSuccess&&sbp!==null&&sbp<140&&c.antihypertensive==='no'&&c.bpTarget!=='intensive-lt140')
     warnings.push('PAS espontánea <140 mmHg sin antihipertensivos tras EVT: no bloquea el plan ni obliga a vasopresores salvo hipotensión sintomática o deterioro neurológico.');
   if(evtSuccess&&evtHours!==null&&evtHours<=72&&sbp!==null&&sbp<140&&c.antihypertensive==='yes'&&c.bpIndication!=='documented')
     warnings.push('Alerta: antihipertensivo activo con PAS <140 mmHg en las primeras 72 h tras EVT exitosa y sin indicación independiente: revisar; no mantener una reducción intensiva (COR 3: Harm).');
   if(c.insulinIntensive==='requested')
     actions.push({id:'stroke-glucose-intensive',title:'Insulina IV intensiva con objetivo 80–130 mg/dL · COR 3: No Benefit',status:'NO INDICADO',source:'stroke2026',detail:'No se habilita la plantilla intensiva (AHA/ASA 2026 §4.5, COR 3: No Benefit, LOE A): no mejora el resultado funcional y aumenta la hipoglucemia grave. Objetivo en hiperglucemia persistente: 140–180 mg/dL (COR 2a, LOE C-LD).'});
   if(lowGlucose)hold(['stroke-ivt','stroke-alteplase','stroke-tenecteplase','aspirin','clopidogrel',...bpDrugs],'Hipoglucemia<60 mg/dL: tratar y reevaluar déficit antes de validar esta estrategia; no se confirma ictus desde una glucemia baja.');
   if(c.bleeding!=='no')hold(['stroke-ivt','stroke-alteplase','stroke-tenecteplase','aspirin','clopidogrel',...bpDrugs],'Excluir hemorragia activa/alto riesgo y contraindicaciones antes de lítico o antiagregantes.');
   if(c.branch==='ivt'||c.branch==='bp'){
     if(weight===null)hold(['stroke-ivt','stroke-alteplase','stroke-tenecteplase'],'Falta peso para el fibrinolítico.');
     if(minutes===null||minutes>270)hold(['stroke-ivt','stroke-alteplase','stroke-tenecteplase',...bpDrugs],'Rama IVT estándar:≤270 min desde última vez bien. Ventana extendida/despertar requiere otra selección experta por imagen.');
     if(c.disabling!=='yes'||!c.lyticClear)hold(['stroke-ivt','stroke-alteplase','stroke-tenecteplase',...bpDrugs],'Confirmar déficit discapacitante y elegibilidad IVT completa: neuroimagen, antecedentes, procedimientos, plaquetas/coagulación cuando proceda y medicación; NIHSS solo no decide.');
     if(c.recentAnticoagulant!=='no')hold(['stroke-ivt','stroke-alteplase','stroke-tenecteplase',...bpDrugs],'Anticoagulante reciente o sin aclarar: resolver producto, última dosis y pruebas específicas antes de IVT; no desbloquear por una frase genérica.');
     if(nihss===null||!Number.isInteger(nihss)||nihss>25)hold(['stroke-ivt','stroke-alteplase','stroke-tenecteplase',...bpDrugs],'Las presentaciones de lítico citadas requieren valorar ictus grave/NIHSS>25; NIHSS entero y elegibilidad de producto no pueden quedar contradichos por la confirmación global. Individualizar fuera de esta variante.');
     if(extremeGlucose)hold(['stroke-ivt','stroke-alteplase','stroke-tenecteplase',...bpDrugs],'Glucemia >400 mg/dL o >22.2 mmol/L es contraindicación de las fichas de lítico elegidas; corregir/evaluar antes de considerar esta variante, también si se plantea control de PA previo.');
     if(c.branch==='ivt'&&(sbp===null||dbp===null||sbp>=185||dbp>=110))hold(['stroke-ivt','stroke-alteplase','stroke-tenecteplase'],'Antes de IVT estándar: PA<185/110; primero controlar y documentar respuesta, no validar lisis pendiente.');
     if(!['tenecteplase','alteplase'].includes(c.option))hold('stroke-ivt','Elegir UN lítico y su presentación; no sumar tenecteplasa y alteplasa.');
     if(c.option==='tenecteplase'&&weight!==null&&weight<=50)hold('stroke-ivt','MetalyseEMA≤50 kg exige valoración beneficio/riesgo individual; este candidato no valida esa subpoblación automáticamente.');
     if(lyticReady&&c.option==='tenecteplase'&&weight!==null&&weight>50){
       const dose=weight===null?null:metalyseStrokeBand(weight);
       add({id:'stroke-tenecteplase',name:'Tenecteplasa · tabla EMA25 mg para ICTUS',dose:dose===null?'Peso pendiente':`${f(dose)} mg (${f(dose/5)} mL a5 mg/mL)`,route:'Bolo IV único en5–10 s',timing:'Una sola dosis; tabla por bandas EMA, máximo25 mg. No cálculo continuo ni tabla IAM40/50 mg.',administration:'Producto25 mg/5000 U para ictus, reconstituido5 mg/mL; vía compatible con NaCl0.9%, no glucosa. Revisar alergia a gentamicina/excipientes y lista completa de la ficha.',condition:'Variante de producto expresamente elegida. No0.4 mg/kg ni tabla de infarto; la descripción nominal0.25 mg/kg de guías no sustituye esta tabla operativa.',sources:['metalyse25','stroke2026']});
     }
     if(lyticReady&&c.option==='alteplase'){
       const total=weight===null?null:Math.min(0.9*weight,90);
       add({id:'stroke-alteplase',name:'Alteplasa · ICTUS, no régimen TEP',dose:total===null?'Peso pendiente':`${f(total)} mg TOTAL: ${f(total*0.1)} mg bolo + ${f(total*0.9)} mg perfusión`,route:'IV',timing:'10% en1 min;90% restante durante60 min. Dosis0.9 mg/kg, máximo90 mg.',administration:'Preparación1 mg/mL solo si se verifica ese producto exacto. No vial2 mg ni mezcla con heparina/dextrosa. Vigilar HIC/angioedema; no añadir otro lítico.',condition:'Elegible para IVT estándar; presión, tiempo y exclusiones satisfechos antes de iniciar.',sources:['actilyse','stroke2026']});
     }
     if(c.branch==='ivt')warnings.push('Tras IVT: no AAS, P2Y12 ni anticoagulantes las primeras24 h hasta neuroimagen de control que excluya hemorragia.');
   }
   if(c.branch==='antiplatelet'||c.branch==='dapt'){
     if(c.recentAnticoagulant!=='no')hold(['aspirin','clopidogrel'],'Resolver anticoagulación previa/indicación cardioembólica antes de antiagregación; no sumar automáticamente.');
     if(c.priorIVTHours!=='none')hold(['aspirin','clopidogrel'],'Esta rama exige no haber recibido IVT en el episodio; usar rama postIVT si corresponde.');
     if(c.swallow!=='safe')hold(['aspirin','clopidogrel'],'Comprobar deglución/vía antes de antiagregante oral; no administrar por boca si no es segura.');
     if(c.cardioembolic!=='no')hold(['aspirin','clopidogrel'],'Valorar etiología cardioembólica y estrategia antitrombótica; no sustituir anticoagulación indicada por DAPT.');
     const atherosclerotic=c.branch==='dapt'&&c.daptProfile==='atherosclerotic';
     // ICT-10 · AHA/ASA 2026 §4.8 Rec 14 (COR 2a): NIHSS 4–5 en ≤24 h, o NIHSS ≤5 a las 24–72 h, con aterosclerosis presunta. NIHSS ≤3 en ≤24 h usa la otra variante (COR 1).
     if(atherosclerotic&&(nihss===null||!Number.isInteger(nihss)||nihss>5||c.disabling!=='no'||minutes===null||minutes>4320||nihss<=3&&minutes<=1440||!c.riskReviewed))hold(['aspirin','clopidogrel'],'DAPT con aterosclerosis presunta: NIHSS4–5 en ≤24 h, o NIHSS0–5 o AIT con ABCD2 ≥4 entre 24 y 72 h, no discapacitante/no cardioembólico, con estenosis ≥50 % o patrón de gran arteria y bajo riesgo hemorrágico revisados; NIHSS0–3 en ≤24 h usa la variante minor.');
     if(c.branch==='dapt'&&!atherosclerotic&&(nihss===null||!Number.isInteger(nihss)||nihss>3||c.disabling!=='no'||minutes===null||minutes>1440||!c.riskReviewed))hold(['aspirin','clopidogrel'],'DAPT candidata: NIHSS0–3 no discapacitante/no cardioembólico,≤24 h y bajo riesgo hemorrágico revisado; fuera de ello individualizar.');
     if(atherosclerotic){
       add({id:'aspirin',name:'Ácido acetilsalicílico · DAPT con aterosclerosis presunta',dose:'Carga 100–300 mg; después 100 mg/día',route:'Oral si deglución segura',timing:'Con clopidogrel durante 21 días. No administrar en las primeras 24 h postIVT.',administration:'Pauta del ensayo INSPIRES (AHA/ASA 2026, Tabla 9). Comprobar alergia, sangrado y tratamientos previos. No sumar a la carga de la variante canadiense.',condition:'Sin IVT, no cardioembólico, con estenosis ≥50 % o patrón de infarto de gran arteria (COR 2a).',sources:['stroke2026']});
       add({id:'clopidogrel',name:'Clopidogrel · DAPT con aterosclerosis presunta',dose:'Carga 300 mg; después 75 mg/día',route:'Oral',timing:'Con AAS durante 21 días; después UNA monoterapia revisada, no DAPT indefinida.',administration:'Pauta del ensayo INSPIRES (AHA/ASA 2026, Tabla 9). Revisar sangrado e interacciones.',condition:'NIHSS 4–5 en ≤24 h, o NIHSS ≤5 o AIT con ABCD2 ≥4 a las 24–72 h; sin IVT ni anticoagulante previo no resuelto.',sources:['stroke2026']});
     }else{
       add({id:'aspirin',name:'Ácido acetilsalicílico · variante canadiense',dose:'Carga162 mg; después81 mg/día',route:'Oral si deglución segura',timing:'Iniciar tras descartar HIC; idealmente primeras24 h y dentro de las primeras 48 h (AHA COR 1). No administrar en primeras24 h postIVT.',administration:'Comprobar alergia, sangrado y tratamientos previos. Vía alternativa si disfagia requiere producto/pauta específica, no conversión automática.',condition:'Sin IVT y estrategia antiagregante elegida; no es una orden de anticoagular FA en fase aguda.',sources:['canadianAntiplatelet']});
       if(c.branch==='dapt')add({id:'clopidogrel',name:'Clopidogrel · DAPT seleccionada',dose:'Carga300 mg; después75 mg/día',route:'Oral',timing:'Con AAS durante21 días; después UNA monoterapia revisada, no DAPT indefinida.',administration:'Variante canadiense dentro del intervalo de carga300–600 mg; se elige300, no se suman ambos. Revisar sangrado e interacciones.',condition:'Minor no discapacitante/no cardioembólico elegible, sin IVT ni anticoagulante previo no resuelto.',sources:['canadianAntiplatelet','stroke2026']});
     }
   }
   if(c.branch==='post-ivt'){
     if(c.controlImaging==='bleed')hold(['stroke-monitor','monitoring','destination'],'Hemorragia en imagen de control: activar protocolo hemorrágico y valoración urgente a cualquier hora, no validar vigilancia isquémica rutinaria. Secuencia en «Hemorragia intracraneal tras la fibrinólisis».');
     const hours=readPlanNumber(c,'priorIVTHours',0,720);
     if(hours===null)hold(['monitoring','destination'],'Indicar horas transcurridas desde IVT para esta fase.');
     if(hours!==null&&hours<24)warnings.push('Antes de24 h postIVT: no se incluye AAS/P2Y12/anticoagulante; vigilancia y neuroimagen urgente si deterioro.');
     if(hours!==null&&hours>=24&&c.controlImaging==='no-bleed')warnings.push('Ya≥24 h e imagen de control sin hemorragia: decidir antitrombótico según etiología y equipo. Esta fase no agrega automáticamente AAS ni anticoagulación.');
     if(hours!==null&&hours>=24&&c.controlImaging!=='no-bleed')hold(['monitoring','destination'],'Tras24 h falta neuroimagen de control sin hemorragia antes de decidir antitrombótico.');
   }
   const bpContraReason=`${strokeBpLine(bpDrug,'','').name.replace(' · ','')}: revisar contraindicaciones/producto e indicación antes de controlar PA; no bajar presión por rutina. ${strokeBpContraindications[bpDrug]}`;
   if(c.branch==='bp'){
     if(sbp!==null&&dbp!==null&&sbp<185&&dbp<110)hold(bpDrugs,'La PA registrada no impide IVT por este umbral: no proponer reducción rutinaria con esta rama; revisar estrategia.');
     if(c.contraBP!=='no')hold(bpDrugs,bpContraReason);
     if(preIVTPressureHigh&&!lyticGlucoseExcluded&&c.contraBP==='no'&&c.preparationVerified)add(strokeBpLine(bpDrug,'control de PA antes de IVT','PA impide IVT y control clínicamente indicado. Cambiar a rama IVT solo tras registrar PA<185/110 y demás condiciones; no autoriza lisis simultánea.'));
   }
   if(bpPhase&&!(strokeBpDrugs as readonly string[]).includes(c.bpDrug))hold(bpDrugs,'Elegir UN antihipertensivo IV; no se asigna uno por defecto si queda sin aclarar.');
   if(c.branch==='bp-evt'&&!bpPhase)hold([...bpDrugs,'destination'],'Indicar si la trombectomía está prevista, en curso o terminada: el límite de PA depende de la fase.');
   if(c.branch==='bp-evt'&&bpPhase&&bpKnown&&!bpOverLimit)warnings.push(`PA dentro del límite de la fase (${bpPhase==='pre-evt'?'≤185/110':'≤180/105'} mmHg): no añadir antihipertensivo.`);
   if(['post-ivt','evt','pre-evt'].includes(bpPhase)&&bpOverLimit&&c.controlImaging!=='bleed'){
     if(c.contraBP!=='no')hold(bpDrugs,bpContraReason);
     else if(c.preparationVerified)add(strokeBpLine(bpDrug,bpPhase==='pre-evt'?'control de PA antes de trombectomía':bpPhase==='evt'?'control de PA durante o tras trombectomía':'control de PA tras IVT',
       `PA por encima del límite de la fase: objetivo ${bpPhase==='pre-evt'?'≤185/110':bpPhase==='evt'?'≤180/105':'<180/105'} mmHg, sin caídas bruscas y sin buscar sistólica <140 mmHg. ${strokeBpExtensionNote}`));
   }
   monitoring.push('Si IVT: PA<180/105 durante24 h y monitorización neurológica/hemodinámica seriada; TC urgente si deterioro, cefalea intensa, vómitos o hipertensión aguda.',
     'No imponer PAS<140 tras EVT exitosa de gran vaso; evitar descenso intensivo perjudicial. Sin reperfusión ni otra emergencia, no bajar PA rutinariamente: reevaluar si≥220/120 y comorbilidades.',
     'Unidad de ictus, deglución, temperatura/glucemia, complicaciones y rehabilitación precoz, sin movilización intensa en las primeras24 h. No oxígeno rutinario en normoxemia; si hay hipoxia, SpO₂>94 %. Tratar temperatura>37.5 °C. Con movilidad reducida, compresión neumática intermitente; no medias elásticas.',
     'Infarto cerebral o cerebeloso grande: vigilar nivel de conciencia los primeros días y avisar pronto a neurocirugía; criterios de craniectomía y ventriculostomía en el documento de referencia.');
   destination.push('Código ictus/neurología, unidad de ictus y EVT/traslado según oclusión, ventana e imagen. La rama postIVT es un plan de vigilancia, no debe fabricar un medicamento para permitir validar.');
 }
 const sourceIds=[...new Set([...actions.map(action=>action.source),...lines.flatMap(l=>l.sources)].concat(condition==='embolia-pulmonar'?['pe2026']:condition==='neumonia-grave'?['cap','ats2025']:condition==='bradicardia'?[c.framework==='aha'?'ahaBrady2025':'erc2025']:['stroke2026','canadianAntiplatelet']))];
 return {condition,revision:fourEvidence.revision,lines,initial,monitoring,destination,warnings,actions,blocks,missing:[...new Set(missing)],sourceIds,runtimeAllowed:false,context:{...c}};
}
