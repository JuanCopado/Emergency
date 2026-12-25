import {numericField} from '../lib/clinicalNumber';
import type {Selection} from './guideInterventions';

// AEMPS 60354 §4.3. These are in addition to the two independent renal checks.
export const braunContraindications=[
  ['allergy','Hipersensibilidad al potasio'],
  ['adrenal','Insuficiencia suprarrenal'],
  ['hyperkalemia','Hiperpotasemia'],
  ['digitalis-block','Tratamiento con digitálicos y bloqueo cardíaco grave o completo'],
  ['shock','Shock con reacción hemolítica, deshidratación o ambas'],
  ['acidosis','Acidosis metabólica'],
  ['sparing','Tratamiento con diuréticos ahorradores de potasio'],
] as const;

export const kclProducts=[
  {id:'es-60354',name:'España · KCl Braun 2 mEq/ml · 60354',source:'ea5f6a90441f24',
    warning:'Contraindicado con función renal disminuida u oliguria postoperatoria. No sustituir la contraindicación por una reducción de dosis. Otras contraindicaciones de Braun (§4.3) · '+braunContraindications.map(([,label])=>label).join(' · ')},
  {id:'es-61371',name:'España · KCl Meinsol 2 mEq/ml · 61371',source:'00d164a1b9652e',
    warning:'En alteración renal se requiere reducción individualizada, sin porcentaje fijo en la ficha. Garantizar y monitorizar la diuresis. Precaución con oliguria postoperatoria. No usar esta pauta general si precisa ajuste.'},
  {id:'local',name:'Otra presentación o jurisdicción · pendiente de ficha específica',source:'',
    warning:'Comprobar la ficha exacta y el protocolo local. No extrapolar las condiciones de las fichas españolas.'},
];

// Jurisdiction is part of the product key. Never derive it from the UI locale.
export function checkKclReview(s:Selection){
  const product=kclProducts.find(p=>p.id===s.kclProduct);
  if(!product?.source)return {product,issue:'Identificar el producto de KCl IV y su jurisdicción. Sin ficha específica vinculada, la pauta queda bloqueada.'};
  if(product.id==='es-60354'&&(s.kclRenal==='impaired'||s.kclDiuresis==='postoperative-oliguria'))
    return {product,issue:product.warning,excluded:true};
  const contraindication=braunContraindications.find(([key])=>key===s.braunReview);
  if(product.id==='es-60354'&&contraindication)
    return {product,issue:'Contraindicado para Braun · '+contraindication[1],excluded:true};
  if(s.kclRenal!=='clear'||s.kclDiuresis!=='verified'||s.kclReviewedProduct!==product.id)
    return {product,issue:product.warning+' Revisar función renal y diuresis para esta presentación. No aplicar la pauta general.'};
  if(product.id==='es-60354'&&s.braunReview!=='excluded')
    return {product,issue:'Descartar las demás contraindicaciones de Braun (§4.3) antes de continuar.'};
  return {product,issue:''};
}
export const peripheralFields=[
  ['kAmount','Cantidad propuesta de potasio (mmol)'],
  ['kDiluent','Volumen de diluyente retenido antes de añadir KCl (mL)'],
  ['kVolume','Volumen final tras dilución (mL)'],
  ['kConcentration','Concentración final (mmol/L)'],
  ['kRate','Ritmo de potasio (mmol/h)'],
  ['kDaily','Aporte diario total incluido el propuesto (mmol)'],
] as const;

export const kclNumericUnits={kAmount:'mmol',kDiluent:'mL',kVolume:'mL',kConcentration:'mmol/L',kRate:'mmol/h',kDaily:'mmol'} as const;

// Compare the clinician's transcribed values only. Never derive a volume,
// a replacement requirement or a pump setting from the serum result.
export function checkPeripheralKcl(s:Selection){
  const product=checkKclReview(s);
  if(product.issue||!product.product?.source)return {issue:product.issue};
  const [amount,diluent,volume,concentration,rate,total]=peripheralFields.map(([field])=>{
    const text=s[field]??'';
    return /^\d{1,4}(?:\.\d{1,2})?$/u.test(text)?(numericField(s,field,{unit:kclNumericUnits[field],precision:2})??NaN):NaN;
  }) as [number,number,number,number,number,number];
  if(![amount,diluent,volume,concentration,rate,total].every(n=>n>0))
    return {issue:'Transcribir seis cantidades positivas sin unidades añadidas y con hasta dos decimales. No se calcula la dosis.'};
  // Compare integer hundredths exactly, without generating a dose or an infusion setting.
  const scaled=(n:number)=>Math.round(100*n);
  // Both reviewed concentrates contain 2 mEq of K+ per mL. Check the actual retained diluent, not the bag label.
  if(2*(scaled(volume)-scaled(diluent))!==scaled(amount))
    return {issue:'No concuerdan el diluyente, la dosis de KCl 2 mEq/mL y el volumen final. Verificar con farmacia.'};
  if(scaled(amount)*100000!==scaled(volume)*scaled(concentration))
    return {issue:'No concuerdan la cantidad, el volumen final y la concentración transcritos.'};
  if(amount>total||total>150)return {issue:'Revisar suma de aportes. El total debe incluir esta reposición y no superar 150 mmol/día en esta propuesta.'};
  if(concentration>40||rate>10)return {issue:'Fuera del alcance periférico general de esta simulación. Revisar concentración y ritmo con farmacia. No extrapolar excepciones.'};
  return {issue:'',detail:'Cotejo manual · '+peripheralFields.map(([key,label])=>label+' = '+s[key]).join(' · ')+
    '. Cantidades transcritas, no calculadas. Comprobar pérdidas, equilibrio ácido-base, diuresis y función renal antes de continuar. Revisar IECA, ARA-II, AINE, ciclosporina y tacrolimus por riesgo de hiperpotasemia. Si aparece hiperpotasemia o toxicidad eléctrica, interrumpir el aporte, comprobar ECG y muestra y activar el circuito urgente de hiperpotasemia con críticos.'};
}
