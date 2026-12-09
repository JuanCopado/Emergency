// C21 · B1 (orden del propietario en PR228): la pauta de loperamida se resuelve por
// jurisdicción + producto/formulación + modalidad (OTC/Rx). Sin perfil verificado
// para la combinación exacta → PENDIENTE DE DATOS y ninguna dosis mostrada.
// No se extrapolan máximos entre fichas: UK 14912 = 12 mg; ES/US Rx = 16 mg según su ficha.
export type LoperamideJurisdiction='GB'|'ES'|'US'|'other';
export type LoperamideProfile={
 id:string;jurisdiction:Exclude<LoperamideJurisdiction,'other'>;product:string;formulation:string;modality:'Rx'|'OTC'|'no especificada';
 source:string;name:string;dose:string;timing:string;administration:string;maxMgPerDay:number;
};
export const loperamideJurisdictions:[LoperamideJurisdiction,string][]=[['GB','Reino Unido'],['ES','España'],['US','Estados Unidos'],['other','Otra / no listada']];
export const loperamideProfiles:LoperamideProfile[]=[
 {id:'uk-ipca-14912',jurisdiction:'GB',product:'Loperamida 2 mg (SmPC UK 14912)',formulation:'cápsula 2 mg',modality:'no especificada',source:'loperamide',maxMgPerDay:12,
  name:'Loperamida 2 mg · SmPC UK 14912',dose:'4 mg inicial; 2 mg tras cada deposición líquida',
  timing:'Máximo 12 mg/24 h para este producto (SmPC UK 14912 §4.2). Suspender/revisar si no mejora en 48 h.',
  administration:'Retirar con estreñimiento/distensión. Revisar QT/interacciones y no superar dosis.'},
 {id:'es-fortasec-56523',jurisdiction:'ES',product:'Fortasec 2 mg cápsulas duras (CIMA 56523)',formulation:'cápsula dura 2 mg',modality:'no especificada',source:'loperamideFortasec',maxMgPerDay:16,
  name:'Loperamida · Fortasec 2 mg cápsulas duras (CIMA 56523)',dose:'4 mg inicial; 2 mg tras cada deposición diarreica',
  timing:'Máximo 16 mg/día (8 cápsulas) según ficha técnica CIMA 56523 §4.2.1; duración máxima 2 días. Suspender si no mejora en 48 h (§4.4).',
  administration:'Retirar con estreñimiento/distensión/íleo. Revisar QT/interacciones y no superar dosis.'},
 {id:'es-salvacolina-82401',jurisdiction:'ES',product:'Salvacolina Flas 2 mg comprimidos bucodispersables (CIMA 82401)',formulation:'comprimido bucodispersable 2 mg',modality:'no especificada',source:'loperamideSalvacolina',maxMgPerDay:16,
  name:'Loperamida · Salvacolina Flas 2 mg bucodispersable (CIMA 82401)',dose:'4 mg inicial; 2 mg tras cada deposición diarreica',
  timing:'Máximo 16 mg/día (8 comprimidos) según ficha técnica CIMA 82401 §4.2.1. Interrumpir si no mejora en 48 h o aparece fiebre (§4.4).',
  administration:'Contiene aspartamo: precaución en fenilcetonuria. Retirar con estreñimiento/distensión. Revisar QT/interacciones.'},
 {id:'us-rx-anda073192',jurisdiction:'US',product:'Loperamide HCl 2 mg cápsulas, con receta (DailyMed, ANDA073192)',formulation:'cápsula 2 mg',modality:'Rx',source:'loperamideUsRx',maxMgPerDay:16,
  name:'Loperamida 2 mg · con receta (Rx) · etiqueta DailyMed ANDA073192',dose:'4 mg inicial; 2 mg tras cada deposición no formada',
  timing:'Máximo 16 mg/día (8 cápsulas) según la etiqueta Rx DailyMed. Regla de suspensión por falta de mejoría no verificada en este incremento: revisar etiqueta.',
  administration:'Retirar con estreñimiento/distensión/íleo. Revisar QT/interacciones y no superar dosis.'},
];
// Opciones del selector. us-otc queda listada para que la elección sea explícita, pero no tiene perfil verificado.
export const loperamideProductOptions:Record<LoperamideJurisdiction,[string,string][]>={
 GB:[['uk-ipca-14912','Loperamida 2 mg · SmPC 14912']],
 ES:[['es-fortasec-56523','Fortasec 2 mg cápsulas'],['es-salvacolina-82401','Salvacolina Flas 2 mg bucodispersable']],
 US:[['us-rx-anda073192','Con receta (Rx) · cápsulas 2 mg'],['us-otc','Sin receta (OTC) · etiqueta no verificada']],
 other:[],
};
export type LoperamideResolution={status:'resolved';profile:LoperamideProfile}|{status:'pending';reason:string};
export function resolveLoperamide(jurisdiction:string,product:string):LoperamideResolution{
 if(!['GB','ES','US','other'].includes(jurisdiction))return {status:'pending',reason:'Falta la jurisdicción del producto: no se muestra dosis de loperamida.'};
 if(jurisdiction==='other')return {status:'pending',reason:'Jurisdicción sin ficha de loperamida verificada: no se muestra dosis.'};
 if(!product)return {status:'pending',reason:'Falta el medicamento/formulación concretos (y modalidad OTC/Rx si aplica): no se muestra dosis.'};
 if(product==='us-otc')return {status:'pending',reason:'Etiqueta OTC de EE. UU. no verificada: no se muestra dosis.'};
 const profile=loperamideProfiles.find(p=>p.id===product);
 if(!profile||profile.jurisdiction!==jurisdiction)return {status:'pending',reason:'El producto no corresponde a la jurisdicción seleccionada o no tiene perfil verificado: no se muestra dosis.'};
 return {status:'resolved',profile};
}
