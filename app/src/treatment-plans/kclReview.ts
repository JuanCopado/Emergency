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
