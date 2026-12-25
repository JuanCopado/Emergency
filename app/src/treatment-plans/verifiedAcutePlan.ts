import {actionChecks,type ActionBlock} from './actionReview';
import type {ActionStatus, PlanAction} from './planAction';
import evidence from './acuteEvidence.json';

export const acuteEvidence = evidence;
export type AcuteCondition = 'sepsis-shock' | 'edema-agudo-pulmon';
export type AcuteContext = {
  caseText: string; weight: string; crcl: string; sbp: string; spo2: string;
  allergy: string; scope: string; phenotype: string; focus: string; resistance: string; mrsa: string;
  fluid: boolean; obesity: string; resuscitationWeight: string; respiratoryRisk: string;
  nitrateContra: string; nitrateHemodynamics: string; priorLoop: string; priorDose: string; furoDose: string; congestion: boolean;
  vasopressin: boolean; hydrocortisone: boolean; dobutamine: boolean; preparationVerified: boolean;
  contextReviewed: boolean; betaMode:string; betaReason:string; loopFactor:string;
};
export const emptyAcuteContext: AcuteContext = {
  caseText:'',weight:'',crcl:'',sbp:'',spo2:'',allergy:'',scope:'',phenotype:'',focus:'',resistance:'',mrsa:'',
  fluid:false,obesity:'',resuscitationWeight:'',respiratoryRisk:'',nitrateContra:'',nitrateHemodynamics:'',priorLoop:'',priorDose:'',
  furoDose:'',congestion:false,vasopressin:false,hydrocortisone:false,dobutamine:false,
  preparationVerified:false,contextReviewed:false,betaMode:'',betaReason:'',loopFactor:'',
};
export type EvidenceId = keyof typeof evidence.sources;
export type AcuteLine = { id:string; name:string; dose:string; route:string; timing:string; administration:string; condition:string; sources:EvidenceId[] };
export type VerifiedAcutePlan = { condition:AcuteCondition; revision:string; lines:AcuteLine[]; initial:string[]; monitoring:string[]; destination:string[];
  warnings:string[]; actions:PlanAction[]; blocks:ActionBlock[]; missing:string[]; sourceIds:EvidenceId[]; context:AcuteContext; runtimeAllowed:false };
export const sepsisFoci = [
  ['lung','Pulmonar · NAC, no neumonía hospitalaria'],['urine','Urinario complicado'],['abdomen','Intraabdominal complicado'],
  ['unknown','Foco todavía no identificado · selección empírica amplia'],
] as const;
/** Criterios SRG-01 a SRG-05 aceptados por el propietario; solo ayuda: no seleccionan ni deducen la cobertura. */
export const mrsaRiskCriteria = [
  'SRG-01: basta uno de estos dos: (a) SARM aislado, como infección o colonización, en los últimos 12 meses; (b) hospitalización y antibiótico IV en los últimos 90 días',
  'SRG-02: también hay alto riesgo con dos o más de estos factores: residencia de larga estancia, hemodiálisis, catéter u otro dispositivo invasivo de larga duración, herida crónica o infección cutánea de repetición, uso de drogas inyectadas, contacto domiciliario con SARM, SARM hace más de 12 meses',
  'SRG-03: una prevalencia local de SARM > 20 % en S. aureus invasivos no basta sola, pero reduce a uno los factores exigidos en SRG-02',
  'SRG-04: un cribado nasal negativo no retira la cobertura inicial de SARM si hay alto riesgo; con cultivos negativos, apoya suspenderla a las 48–72 h; en infección necrosante no se usa para suspenderla',
  'SRG-05: si faltan los antecedentes, registrar «no determinado», nunca «bajo riesgo»; consultar cultivos previos y decide el médico, sin retrasar el resto del antibiótico',
] as const;
const number = (raw:string,min:number,max:number) => /^\d+(?:[.,]\d+)?$/.test(raw.trim()) && Number.isFinite(Number(raw.replace(',','.')))
  && Number(raw.replace(',','.'))>=min && Number(raw.replace(',','.'))<=max ? Number(raw.replace(',','.')) : null;
const fmt = (n:number) => new Intl.NumberFormat('es-ES',{maximumFractionDigits:2}).format(n);
export const nitrateConfirmation = (sbp:string) => `confirmed:${sbp}`;

export function verifiedAcutePlan(condition:AcuteCondition, c:AcuteContext):VerifiedAcutePlan {
  const actions:PlanAction[]=[];
  const {missing,blocks,hold}=actionChecks();
 const warnings:string[]=[],lines:AcuteLine[]=[];
  const weight=number(c.weight,1,500),crcl=number(c.crcl,0,300),sbp=number(c.sbp,20,300),spo2=number(c.spo2,1,100);
  const initial:string[]=[],monitoring:string[]=[],destination:string[]=[];
  const add=(line:AcuteLine)=>lines.push(line);
  if(!c.caseText.trim())hold('treatments','Añade el caso sintético que se está revisando.');
  if(c.scope!=='standard')hold('treatments','Confirmar adulto no gestante, sin diálisis, lesión renal aguda ni insuficiencia hepática grave. Estos contextos requieren una pauta individual fuera de este candidato.');
  if(c.allergy!=='none')hold('treatments','Revisar alergias antes de utilizar estas pautas: una alergia presente o sin aclarar no tiene una sustitución automática.');
  if(sbp===null)hold(['noradrenaline','vasopressin','dobutamine','nitroglycerin','crystalloid'],'Falta una presión sistólica válida, en mmHg.');
  if(spo2===null)hold('oxygen','Falta una saturación válida, en %.');
  if(!c.contextReviewed)hold('treatments','Confirmar la revisión de los datos, el contexto y las condiciones del plan.');
  if(!c.preparationVerified)hold('treatments','Comprobar productos, preparación, compatibilidad, vías y monitorización disponibles antes de revisar el conjunto.');
  const oxygen=()=>{
    if(!['no','yes'].includes(c.respiratoryRisk))hold('oxygen','Aclarar el riesgo de hipercapnia para fijar el objetivo de oxígeno.');
    const target=c.respiratoryRisk==='yes'?'88–92%':'94–98%';
    if(spo2!==null && spo2<(c.respiratoryRisk==='yes'?88:94))add({id:'oxygen',name:'Oxígeno titulado',dose:spo2<85&&c.respiratoryRisk==='no'?'Mascarilla con reservorio: inicio 15 L/min':'Ajustar dispositivo y flujo a la respuesta',route:'Inhalada',timing:`Objetivo SpO₂ ${target}; reevaluación continua`,administration:'Gasometría y escalada respiratoria si la respuesta es insuficiente. No mantener hiperoxia.',condition:'Hipoxemia observada; objetivo condicionado al riesgo de hipercapnia.',sources:['bts']});
  };
  const noradrenaline=()=>{
    if(weight===null||weight<=50)hold('noradrenaline','La presentación de noradrenalina seleccionada solo cubre adultos >50 kg: falta peso válido o se necesita otro producto/pauta.');
    add({id:'noradrenaline',name:'Noradrenalina · base',dose:'Inicio 0,05–0,15 microgramos/kg/min',route:'Perfusión IV central, con bomba',
      timing:weight!==null&&weight>50?`${fmt(weight*0.05)}–${fmt(weight*0.15)} microgramos/min para ${fmt(weight)} kg`:'No calcular hasta verificar el peso/producto',
      administration:weight!==null&&weight>50?`Producto listo 80 microgramos/mL de BASE: ${fmt(weight*0.05*60/80)}–${fmt(weight*0.15*60/80)} mL/h. No diluir; verificar este producto exacto.`:'80 microgramos/mL de BASE; no equivale a concentración de tartrato.',
      condition:'Hipotensión con hipoperfusión/shock: titular a perfusión y PAM, no administrar como bolo ni como dosis fija de mantenimiento.',sources:['na',...(condition==='sepsis-shock'?['ssc2026' as const]:['nice' as const])]});
    warnings.push('La vía central es la de la presentación de noradrenalina citada. La recomendación SSC de inicio periférico es una excepción con producto/protocolo y vigilancia adecuados, no una equivalencia automática.');
  };
  if(condition==='sepsis-shock'){
    actions.push({id:'sepsis-perfusion',title:'Valorar perfusión y disfunción orgánica',status:'INDICADO',source:'ssc2026',
      detail:'Valorar relleno capilar, estado mental y diuresis, medir lactato y revisar disfunción orgánica. Investigar foco y considerar otros tipos de shock si el cuadro no concuerda.'});
    if(!['sepsis','shock'].includes(c.phenotype))hold(['noradrenaline','vasopressin','hydrocortisone'],'Elegir sepsis sin shock o shock séptico.');
    if(c.phenotype==='sepsis'&&sbp!==null&&sbp<=90){
      const action='Escalada urgente por PAS ≤90 mmHg. Reevaluar perfusión y conciliar el perfil hemodinámico antes de validar. Mantener la evaluación y el tratamiento urgente.';
      initial.unshift(action);
      actions.push({id:'sepsis-profile',title:'Conciliar el perfil hemodinámico',status:'PENDIENTE DE DATOS',source:'ssc2026',detail:action});
      hold(['sepsis-profile','destination'],action);
    }
    if(!sepsisFoci.some(([id])=>id===c.focus))hold(['meropenem','piptazo','ceftriaxone','azithromycin','vancomycin'],'Elegir el foco; meningitis, endocarditis y fascitis necrosante requieren otro protocolo específico.');
    if(!['low','pseudomonas','esbl'].includes(c.resistance))hold(['meropenem','piptazo','ceftriaxone','azithromycin'],'Elegir riesgo microbiológico después de revisar cultivos previos, exposición antibiótica y sensibilidad local.');
    if(!['no','yes'].includes(c.mrsa))hold('vancomycin','Aclarar si existe indicación de cobertura SARM.');
    if(crcl===null)hold(['meropenem','piptazo','ceftriaxone','azithromycin'],'Aclarar ClCr en mL/min para la pauta renal; no usar eGFR indexado como equivalente automático.');
    initial.push('Hemocultivos y muestras del foco antes del antibiótico cuando no causen demora sustancial; lactato y evaluación de perfusión.',
      'Sepsis probable/definida o shock: antimicrobiano inmediato, idealmente en la primera hora. Una sepsis solo posible sin shock requiere evaluación rápida, no antibiótico indiscriminado.',
      'Buscar y controlar el foco: drenaje, desobstrucción urinaria, retirada de material infectado u otra intervención indicada, idealmente dentro de6 h si requiere control. No sustituir el control del foco por ampliar antibióticos.');
    const lung=c.focus==='lung',wide=c.focus==='abdomen'||c.focus==='unknown'||c.resistance==='pseudomonas';
    const validSelection=sepsisFoci.some(([id])=>id===c.focus)&&['low','pseudomonas','esbl'].includes(c.resistance);
    const extended=c.betaMode==='extended';
    if(validSelection&&(wide||c.resistance==='esbl')){
      if(!['extended','smpc'].includes(c.betaMode))hold(['meropenem','piptazo'],'Elegir el perfil de perfusión betalactámica. SSC2026 recomienda mantenimiento prolongado tras carga.');
      if(c.betaMode==='smpc'&&!c.betaReason.trim())hold(['meropenem','piptazo'],'Documentar el motivo de usar perfusión corta de ficha en vez del perfil prolongado recomendado, sin mezclar tablas.');
      if(extended&&crcl!==null&&(c.resistance==='esbl'?crcl<26:crcl<=20))hold(['meropenem','piptazo'],'El perfil prolongado seleccionado no cubre este ClCr; elegir y justificar el perfil de ficha o individualizar.');
      if(extended)warnings.push('Perfil prolongado de referencia UCSF elegido expresamente. Verificar adecuación/estabilidad del producto, accesos, horarios y exclusiones; no extrapolar su tabla a diálisis ni mezclarla con la de ficha.');
    }
    if(validSelection&&c.resistance==='esbl'){
      const dose=crcl!==null&&crcl<=25?500:1000;
      const hours=crcl===null?null:crcl>50?8:crcl>=26?12:crcl>=10?12:24;
      add({id:'meropenem',name:'Meropenem · candidato BLEE',dose:crcl===null?'Ajuste renal pendiente':extended?'Carga1000 mg; mantenimiento1000 mg por dosis':`${dose} mg por dosis`,route:'IV',timing:hours?`Cada ${hours} h`:'Intervalo pendiente',administration:extended?'Perfil UCSF: carga1 g durante30 min solo si aún no está recibiendo meropenem; iniciar mantenimiento4 h tras carga, cada dosis durante3 h. Este perfil solo cubre ClCr≥26.':'Perfusión15–30 min según ficha; elección de pauta corta motivada. Valorar PK/PD en shock, MIC elevada o aclaramiento aumentado.',condition:'Riesgo alto/infección invasiva BLEE susceptible, tras revisión clínica y microbiológica; esta unidad de1 g no es pauta de meningitis ni de patógenos con MIC elevada. Resolver interacción con valproato antes de utilizar.',sources:['mero','amr','cuti',...(extended?['meroEI' as const]:[])]});
    }else if(validSelection&&wide){
      const hours=crcl===null?null:crcl<20?12:crcl<=40?8:6;
      add({id:'piptazo',name:'Piperacilina/tazobactam',dose:'4 g / 0,5 g (4,5 g total)',route:'IV',timing:extended?'Carga única; mantenimiento cada8 h':hours?`Cada ${hours} h`:'Intervalo renal pendiente',administration:extended?'Perfil UCSF: carga4,5 g durante30 min; inmediatamente después iniciar mantenimiento4,5 g durante4 h cada8 h. Solo ClCr>20 y sin exclusiones del perfil.':'Perfusión30 min de la ficha. Cada6 h si particularmente grave; máximos renales de la misma ficha. Motivo de pauta corta registrado.',condition:'Foco compatible e infección particularmente grave, sensibilidad esperada confirmada. No cubre fiablemente bacteriemia BLEE ni sustituye cobertura SARM/atípicos.',sources:['pip','ssc2026',...(extended?['pipEI' as const]:[])]});
    }else if(validSelection){
      add({id:'ceftriaxone',name:'Ceftriaxona',dose:'2 g por dosis',route:'IV',timing:'Cada 24 h',administration:'Perfusión al menos30 min. No mezclar ni administrar simultáneamente con calcio IV; revisar ficha, vía y compatibilidad.',condition:'NAC o foco urinario, sin riesgo que invalide ceftriaxona. En ITU: sensibilidad empírica relevante ≥80% en sepsis o ≥90% en shock según IDSA; no asumirla por idioma o país.',sources:['cef',...(lung?['cap' as const]:['cuti' as const])]});
    }
    if(validSelection&&lung)add({id:'azithromycin',name:'Azitromicina · cobertura atípica de NAC',dose:'500 mg por dosis',route:'IV',timing:'Cada 24 h',administration:'Perfusión de al menos1 h; no bolo. Revisar concentración/tiempo de la ficha exacta, QT, K/Mg e interacciones.',condition:'Foco pulmonar comunitario; complementa el betalactámico elegido, no se añade a una ITU o foco abdominal.',sources:['cap','azi']});
    if(c.mrsa==='yes'){
      const dose=weight===null?null:Math.min(25*weight,3000);
      add({id:'vancomycin',name:'Vancomicina · carga si riesgo SARM',dose:dose===null?'Peso real pendiente':`${fmt(dose)} mg de carga (25 mg/kg; máximo 3000 mg)`,route:'IV',timing:'Carga inicial; mantenimiento individual por AUC y función renal',administration:dose===null?'Verificar dilución y velocidad antes de perfundir.':`Perfusión durante al menos ${fmt(Math.max(60,dose/10))} min (≤10 mg/min y ≥60 min). Verificar dilución y compatibilidad.`,condition:'Infección grave con cobertura SARM justificada. Ajuste posterior por AUC24/MIC400–600; no se genera mantenimiento fijo sin monitorización.',sources:['vanc','vancProduct']});
      if(weight===null)hold('vancomycin','Falta peso real para la carga de vancomicina.');
    }
    if(c.fluid||c.phenotype==='shock'){
      const basis=c.obesity==='no'?weight:c.obesity==='yes'?number(c.resuscitationWeight,1,500):null;
      if(basis===null)hold('crystalloid','Para fluidos: aclarar obesidad y peso de reanimación. Si IMC>30, indicar peso ideal/ajustado revisado; no usar automáticamente el real.');
      add({id:'crystalloid',name:'Cristaloide IV · preferentemente equilibrado',dose:basis===null?'Peso de reanimación pendiente':`Referencia inicial 30 mL/kg = ${fmt(30*basis)} mL en las primeras 3 h`,route:'IV',timing:'Fraccionar y reevaluar tras cada aporte; no es un bolo único automático ni una orden de completar volumen pese a sobrecarga.',administration:'Individualizar volumen/ritmo y respuesta dinámica; vigilar edema pulmonar, congestión y perfusión. Si shock inestable, soporte vasoactivo concurrente puede ser necesario.',condition:'Hipoperfusión inducida por sepsis o shock, no toda sepsis normoperfundida.',sources:['ssc2026']});
    }
    if(c.phenotype==='shock'){
      noradrenaline();
      if(c.vasopressin)add({id:'vasopressin',name:'Vasopresina · adyuvante',dose:'0,03 unidades/min (1,8 unidades/h)',route:'Perfusión IV',timing:'Dosis fija usual, no por kg; añadir con noradrenalina en escalada',administration:'Verificar unidades, preparación, vía y monitorización. No bolo ni sustitución automática de noradrenalina.',condition:'PAM insuficiente y necesidades crecientes de noradrenalina; vigilar isquemia.',sources:['ssc2026','ssc2021dose']});
      if(c.hydrocortisone)add({id:'hydrocortisone',name:'Hidrocortisona · adyuvante',dose:'50 mg por dosis; 200 mg/día',route:'IV',timing:'Cada 6 h; alternativa de la fuente:200 mg/24 h en perfusión',administration:'Revisar producto, glucemia, sodio y evolución. Seleccionar una sola forma de administración.',condition:'Shock con necesidad persistente de vasopresores; no se añade por defecto a sepsis sin shock.',sources:['ssc2026','ssc2021dose']});
      monitoring.push('PAM inicial de referencia65 mmHg; individualizar. SSC2026 sugiere60–65 mmHg en adultos de65 años o más. Titular a perfusión, no solo a cifra aislada.');
    }
    oxygen();
    monitoring.push('Reevaluar hemodinámica, lactato/perfusión, diuresis, función renal y electrólitos; vigilancia continua si vasopresores.',
      'Revisión diaria de microbiología, desescalada, duración por foco/control y cambio a vía oral cuando proceda. No fijar automáticamente un ciclo de varios días desde esta primera orden.');
    destination.push('Valoración de críticos inmediata si shock/disfunción orgánica; ingreso en UCI dentro de6 h si lo requiere, sin retrasar tratamiento ni control del foco.');
    warnings.push('Plan inicial de los focos seleccionados: no cubre automáticamente meningitis, endocarditis, neutropenia, infección necrosante, embarazo, terapia renal sustitutiva ni patógenos resistentes a estas opciones.');
  }else{
    if(!['congestion','hypertensive','shock'].includes(c.phenotype))hold(['furosemide','nitroglycerin','noradrenaline','dobutamine'],'Elegir congestión, EAP hipertensivo o shock/hipoperfusión.');
    initial.push('Valorar trabajo respiratorio, perfusión, ECG y desencadenante: isquemia, arritmia, infección o lesión mecánica. Tratar el desencadenante y solicitar ayuda de críticos/cardiología según gravedad.',
      'Disnea grave con acidemia: considerar VNI sin demora; ventilación invasiva si fracaso respiratorio, agotamiento o disminución de conciencia. No imponer VNI rutinaria a todos los casos.');
    actions.push({id:'eap-diagnosis',title:'Precisar causa y repercusión respiratoria',status:'INDICADO',source:'nice',
      detail:'ECG y valoración de congestión y perfusión. Según hallazgos, radiografía o ecografía, troponina, función renal/electrolitos, péptidos natriuréticos si el diagnóstico es incierto y ecocardiografía si procede. Valorar SCA, arritmia, complicación valvular y causas no cardiogénicas.'});
    oxygen();
    const giveDiuretic=c.phenotype!=='shock'||c.congestion;
    if(giveDiuretic){
      if(!['no','yes'].includes(c.priorLoop))hold('furosemide','Aclarar uso previo de diurético de asa.');
      const prior=number(c.priorDose,1,1500),factor=number(c.loopFactor,1,2.5);
      const validFactor=[1,2,2.5].includes(factor??0);
      const daily=prior!==null&&validFactor?prior*factor!:null;
      const validDaily=daily!==null&&daily<=1500;
      const dose=c.priorLoop==='yes'?(validDaily?daily/2:null):number(c.furoDose,20,40);
      if(c.priorLoop==='no'&&![20,40].includes(dose??0))hold('furosemide','Elegir inicio20 o40 mg IV de la ficha para paciente sin diurético previo.');
      if(c.priorLoop==='yes'&&(!validDaily||prior===null))hold('furosemide','Falta equivalente oral DIARIO de furosemida y factor1/2/2,5 elegido; el total IV diario no puede exceder1500 mg. No se usa un máximo diario como dosis inicial.');
      add({id:'furosemide',name:'Furosemida · congestión confirmada',dose:dose===null?'Dosis inicial pendiente':c.priorLoop==='yes'?`${fmt(dose)} mg por administración; ${fmt(daily!)} mg/24 h en total`:`${fmt(dose)} mg iniciales`,route:'IV lenta',timing:c.priorLoop==='yes'?'Candidato fraccionado cada12 h; reevaluar respuesta antes de mantener o escalar, no administrar el total diario en un bolo.':'Reevaluar diuresis a30–60 min; repetición/aumento solo tras revisar respuesta y perfusión.',administration:'No exceder4 mg/min; en insuficiencia renal avanzada descrita en ficha, no exceder2,5 mg/min. Volumen en mL solo tras verificar producto exacto.',condition:c.priorLoop==='yes'?`Equivalente oral previo revisado: ${c.priorDose} mg/24 h; factor elegido: ${c.loopFactor}. Perfil ACC2024 fraccionado, no pauta ESC ni conversión automática de otros diuréticos.`:'Congestión; referencia inicial20–40 mg IV de la ficha. Considerar edad, función renal, respuesta y estado de volumen.',sources:['furo','nice',...(c.priorLoop==='yes'?['accLoop' as const,'accLoopExample' as const]:[])]});
    }else warnings.push('Shock sin congestión confirmada: no se añade furosemida automáticamente. Revisar precarga/perfusión antes de diuresis.');
    if(c.phenotype==='hypertensive'){
      warnings.push('Otras indicaciones expertas de nitratos, como isquemia concomitante o valvulopatía regurgitante, requieren su circuito y vigilancia propios.');
      if(c.nitrateContra!=='no')hold('nitroglycerin','Antes de nitratos, excluir PDE5/riociguat, hipovolemia/shock y demás contraindicaciones de la ficha; si alguna existe, elegir otra estrategia.');
      if(sbp!==null&&sbp<=90)hold('nitroglycerin','La hipotensión observada contraindica esta propuesta con nitroglicerina: cambiar el fenotipo y reevaluar.');
      const compatible=sbp!==null&&sbp>110&&c.nitrateHemodynamics===nitrateConfirmation(c.sbp);
      const status:ActionStatus=c.nitrateContra==='yes'||sbp!==null&&sbp<=90?'CONTRAINDICADO':
        sbp===null||!c.nitrateHemodynamics||c.nitrateContra!=='no'?'PENDIENTE DE DATOS':
        compatible?'CONDICIONAL':'NO INDICADO';
      actions.push({id:'eap-nitrate',treatment:'nitroglycerin',title:'Nitroglicerina IV en el perfil hipertensivo',source:'esc2026',status,
        detail:compatible?'Verificar indicación, contraindicaciones y vigilancia hemodinámica antes de iniciar.':'Reevaluar PAS y perfusión y conciliar el fenotipo. Considerar otras indicaciones en su circuito experto.'});
      if(!compatible){
        hold('nitroglycerin',c.nitrateHemodynamics==='incompatible'||(sbp!==null&&sbp<=110)
          ? 'La presión o la valoración hemodinámica no respalda la nitroglicerina en este perfil. Reevaluar y conciliar el fenotipo.'
          : 'Confirmar la indicación de nitroglicerina y su compatibilidad con la PAS actual y la perfusión antes de validar este perfil.');
      }
      if(compatible&&c.nitrateContra==='no'){
        add({id:'nitroglycerin',name:'Nitroglicerina · perfusión condicionada',dose:'Inicio20–25 microgramos/min',route:'Perfusión IV con bomba; NO bolo',timing:'Titular en escalones20–25 microgramos/min cada15–30 min según respuesta; rango usual10–200 microgramos/min.',administration:'Monitorización hemodinámica estrecha, medios de cuidados avanzados y equipo compatible con nitratos. Verificar preparación exacta; no se convierte a mL/h a partir del vial sin dilución confirmada.',condition:'Hipertensión grave/isquemia u otra circunstancia adecuada de NICE. No nitratos de rutina, no reducir PAS por debajo de90 mmHg. Contraindicaciones y elección médica verificadas.',sources:['gtn','nice','esc2026']});
      }
    }
    if(c.phenotype==='shock'){
      noradrenaline();
      if(c.dobutamine){
        if(weight===null)hold('dobutamine','Falta peso para dobutamina.');
        add({id:'dobutamine',name:'Dobutamina · bajo gasto persistente',dose:'Intervalo habitual2,5–10 microgramos/kg/min',route:'Perfusión IV titulada, con bomba',timing:weight===null?'Peso pendiente':`${fmt(2.5*weight)}–${fmt(10*weight)} microgramos/min para ${fmt(weight)} kg`,administration:'Preparación exacta y vigilancia ECG/PAS/perfusión; riesgo de taquiarritmia e hipotensión. No emplear escalada de ecocardiografía de estrés.',condition:'Bajo gasto/hipoperfusión persistente pese a corregir presión/precarga; no de rutina en congestión sin shock.',sources:['dob','nice']});
      }
    }
    monitoring.push('ECG, PAS/PAM, frecuencia respiratoria, SpO₂, diuresis y balance; reevaluar disnea y perfusión tras cada intervención.',
      'Control de creatinina, Na/K/Mg, gasometría si fallo respiratorio; ajustar diuréticos y soporte según respuesta, no repetir automáticamente el plan.');
    destination.push('Entorno monitorizado; críticos/cardiología si shock, VNI/ventilación, isquemia o deterioro. Este plan inicial no autoriza alta ni sustituye tratamiento crónico tras estabilización.');
    warnings.push('Variante candidata NICE/SmPC/BTS explícita: no se etiqueta como algoritmo ESC2026 ni se mezclan las dosis antiguas y nuevas. No morfina, nitratos, vasopresores o inotropos rutinarios.');
  }
  if(!lines.length)missing.push('No hay tratamientos seleccionados para revisar.');
  return {condition,revision:evidence.revision,lines,initial,monitoring,destination,warnings,actions,blocks,missing,sourceIds:[...new Set<EvidenceId>([
    condition==='sepsis-shock'?'ssc2026':'nice',...lines.flatMap(line=>line.sources)])],context:{...c},runtimeAllowed:false};
}
