import {guideExpired} from './guideValidity';
import type {GuideKey} from '../clinical-guides/guidePlanKeys';
import paths from '../clinical-guides/decisionPaths.json';
import titles from '../clinical-guides/titles.json';
import links from '../clinical-guides/evidenceLinks.json';
import {composeReference,type PlanSnapshot,type Sources} from './planDocument';

// The decision and its two alternatives come from the existing guide. Nothing
// in this producer accepts a patient, selects a regimen or signs an order.
const profiles = {
  'potassium-emergencies': {
    source:'UK Kidney Association · hiperpotasemia en adultos',
    initial:'Obtener ECG, comprobar muestra, función renal, diuresis y pérdidas. Distinguir potasio alto de bajo antes de elegir una rama.',
    options:'Hiperpotasemia con toxicidad eléctrica: calcio para estabilizar el miocardio. Insulina con glucosa para redistribución, salbutamol solo como complemento. Valorar eliminación y necesidad de diálisis. En hipopotasemia, revisar magnesio y preferir la vía oral si es segura.',
    avoid:'No retrasar el tratamiento urgente por repetir una muestra. Nunca administrar potasio IV directo. La reposición IV requiere bomba, vía y concentración verificadas.',
    watch:'Repetir potasio y ECG. Tras insulina vigilar hipoglucemia y rebote de potasio.',
    next:'Si persiste la alteración grave o hay cambios eléctricos, mantener monitorización y solicitar apoyo urgente de críticos y nefrología.',
  },
  'hypertensive-emergencies': {
    source:'AHA/ACC · hipertensión arterial 2025',
    initial:'Repetir la medición con técnica correcta. Buscar afectación neurológica, cardiaca, aórtica, renal o retiniana y comprobar si hay gestación.',
    options:'Con daño agudo, escoger un tratamiento IV titulable según el síndrome. Sin daño agudo, revisar factores precipitantes y tratamiento habitual.',
    avoid:'No aplicar un objetivo general a disección aórtica, ictus, edema pulmonar, síndrome coronario o preeclampsia. Comprobar las contraindicaciones del agente antes de titular.',
    watch:'Monitorizar presión, perfusión y estado neurológico durante cada ajuste. Reevaluar de inmediato si aparece hipoperfusión.',
    next:'Ante daño agudo, activar el circuito del órgano afectado y mantener vigilancia en una unidad monitorizada.',
  },
  'cns-infection': {
    source:'OMS · meningitis 2025',
    initial:'Valorar vía aérea, shock, convulsiones, nivel de conciencia y necesidad de aislamiento. Obtener muestras si no retrasa el tratamiento.',
    options:'En sospecha bacteriana, iniciar antibióticos empíricos y valorar dexametasona antes o junto a la primera dosis según protocolo. Si es plausible encefalitis herpética, añadir aciclovir IV y revisar función renal e hidratación.',
    avoid:'Comprobar seguridad de la punción lumbar. No solicitar TC de rutina ni retrasar antimicrobianos por la punción o la imagen. Revisar alergias, inmunidad, edad, función renal y resistencias locales.',
    watch:'Reevaluar conciencia, crisis, perfusión y función renal. Ajustar el tratamiento al resultado microbiológico.',
    next:'Solicitar apoyo precoz de infecciosas y cuidados críticos ante deterioro neurológico, shock o crisis.',
  },
  'upper-gi-bleeding': {
    source:'ESGE · hemorragia por úlcera péptica 2026',
    initial:'Valorar vía aérea, perfusión y pérdidas. Obtener accesos venosos, hemograma y pruebas de compatibilidad. Revisar cirrosis y antitrombóticos.',
    options:'En probable úlcera, organizar endoscopia dentro de las 24 h desde la presentación tras reanimación adecuada. Si persiste inestabilidad, coordinación inmediata. Cuando esté indicada preparación y falte eritromicina IV, valorar metoclopramida IV solo en casos seleccionados. Si se sospecha origen varicoso, activar tratamiento vasoactivo, profilaxis antibiótica y endoscopia según protocolo. Si se sospecha úlcera, valorar inhibidor de la bomba de protones sin retrasar la hemostasia endoscópica.',
    avoid:'No extrapolar la pauta de úlcera a varices ni guiar la transfusión en shock solo por la hemoglobina. Individualizar reversión y reinicio de antitrombóticos.',
    watch:'Revisar perfusión, hemoglobina y signos de resangrado. Reevaluar la necesidad de protección de vía aérea.',
    next:'Tras estabilización, coordinar endoscopia. En recidiva ulcerosa, repetir endoscopia terapéutica y valorar embolización o cirugía si falla.',
  },
  'cardiac-tamponade-pericardial-emergency': {
    source:'ESC · enfermedades pericárdicas 2025',
    initial:'Valorar perfusión y hacer ecografía cardiaca durante la reanimación. Correlacionar el derrame y el colapso de cavidades derechas con la clínica.',
    options:'Coordinar drenaje guiado por imagen o quirúrgico según causa y acceso. El soporte hemodinámico solo sirve de puente al drenaje.',
    avoid:'Ante disección tipo A, activar cirugía urgente y evitar vaciado pericárdico completo de rutina. Evitar reducir la precarga y valorar el riesgo de ventilación con presión positiva.',
    watch:'Reevaluar presión, conciencia, perfusión y ecografía tras el drenaje. Si no mejora, buscar colección residual, hemorragia u otra causa de shock.',
    next:'Mantener vigilancia en críticos y tratar la causa con cardiología y cirugía cardiaca.',
  },
  'tension-pneumothorax': {
    source:'ERC · circunstancias especiales 2025',
    initial:'Valorar deterioro respiratorio, perfusión, asimetría ventilatoria y presión positiva. Activar ayuda y soporte de reanimación.',
    options:'En inestabilidad compatible, descompresión con aguja o toracostomía abierta según contexto, competencia y protocolo. Preparar drenaje pleural definitivo.',
    avoid:'La ecografía solo ayuda si está disponible de inmediato y no retrasa el tratamiento. No inferir el diagnóstico solo por ausencia de deslizamiento.',
    watch:'Comprobar de inmediato presión, saturación, trabajo respiratorio y entrada bilateral de aire. Si no mejora, revisar eficacia de la descompresión, recurrencia y causas alternativas.',
    next:'Confirmar el drenaje y continuar vigilancia monitorizada. Activar apoyo de trauma o cuidados críticos según el contexto.',
  },
};
export {guideKeys,type GuideKey} from '../clinical-guides/guidePlanKeys';
export function guideReference(key:GuideKey,now=Date.now()){
  const p=profiles[key], path=paths[key];
  const [question,yes,no]=path.es;
  const title=titles[key][0];
  if(!question||!yes||!no||!title)throw new Error('Incomplete clinical path: '+key);
  const sources:Sources={[key]:{title:p.source,url:path.reference}};
  for(const [id,url,title] of links[key as keyof typeof links]??[]){
    if(id&&url&&title)sources[id]={title,url};
  }
  const expired=guideExpired(key,now);
  const vs=[yes,no].map((detail,i)=>{
    const plan:PlanSnapshot={
      initial:[p.initial,p.options],lines:[],missing:[],blocks:[],
      actions:[{id:key+'-'+i,title:question+(i?' No':' Sí'),status:'CONDICIONAL',detail,source:key}],
      monitoring:[p.watch],destination:[p.next],warnings:[p.avoid],
      sourceIds:Object.keys(sources),
    };
    return {label:i?'No':'Sí',plan};
  });
  const doc=composeReference({family:'guide',key,title,revision:path.checked,
    scope:'Adultos no gestantes. Simulación sin paciente. Ambas ramas son alternativas sin seleccionar.',sources},vs);
  doc.gaps=['Se muestran opciones generales sin dosis calculadas. Revisar la guía y las fuentes de cada intervención. La ficha de referencia no permite prescribir.'];
  doc.pending=['Comprobar datos críticos y exclusiones antes de individualizar. Sin transferencia a la nota ni prescripción.',
    ...(path.pending?[String(path.pending)+' campos de evidencia pendientes en la guía.']:[]),
    ...(expired?['Revisión bibliográfica vencida. Consultar las fuentes antes de continuar.']:[])];
  return doc;
}
