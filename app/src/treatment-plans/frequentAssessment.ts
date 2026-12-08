import type {PlanAction} from './planAction';

const assessments:Record<string,Pick<PlanAction,'title'|'detail'|'source'|'status'>>={
  'asma-adulto':{
    title:'Descartar causas alternativas de disnea',source:'ginaEd',status:'INDICADO',
    detail:'Valorar anafilaxia, neumotórax, obstrucción laríngea e insuficiencia cardiaca. Radiografía o gasometría según sospecha, fracaso o amenaza respiratoria. Evitar retrasar el tratamiento por pruebas de rutina.',
  },
  'epoc-agudizado':{
    title:'Gasometría y necesidad de soporte',source:'gold',status:'CONDICIONAL',
    detail:'Si hay exacerbación grave, hipoxemia o sospecha de retención de CO₂, obtener gasometría y reevaluar tras el tratamiento. Acidosis persistente, deterioro o agotamiento requieren valoración urgente de ventilación e ingreso.',
  },
  'nac-no-grave':{
    title:'Confirmar neumonía y aptitud para alta',source:'atsDuration',status:'INDICADO',
    detail:'Valorar imagen, oxigenación, estabilidad, tolerancia oral y posibilidad de seguimiento. Si hay hipoxemia, hipotensión, confusión o complicaciones, reevaluar el circuito ambulatorio.',
  },
  'cistitis-no-complicada':{
    title:'Urocultivo en presentación típica de bajo riesgo',source:'eau',status:'CONDICIONAL',
    detail:'Reservar cultivo para sospecha de infección alta, síntomas atípicos, persistencia/recurrencia o un contexto que lo requiera. Fiebre, dolor lumbar o inestabilidad cambian el circuito.',
  },
  'pielonefritis-estable':{
    title:'Microbiología y búsqueda de complicaciones',source:'pyelo',status:'INDICADO',
    detail:'Obtener urocultivo. Si se sospecha obstrucción, infección sistémica o hay deterioro, escalar para imagen y tratamiento hospitalario. Revisar sensibilidad y posibilidad de mantener vía oral.',
  },
  'colico-renal':{
    title:'Imagen y complicaciones urológicas',source:'renalColic',status:'CONDICIONAL',
    detail:'Seleccionar imagen según contexto, incluida gestación. Valorar análisis de orina y función renal. Fiebre con posible obstrucción, anuria o deterioro renal requieren circuito urológico urgente.',
  },
  'lumbalgia-aguda':{
    title:'Imagen rutinaria en lumbalgia no complicada',source:'back',status:'NO INDICADO',
    detail:'Valorar déficit motor progresivo, síntomas esfinterianos, anestesia en silla de montar y riesgo de fractura, infección, tumor o causa vascular. La sospecha de causa grave cambia el circuito.',
  },
  'migrana-aguda':{
    title:'Neuroimagen por migraña típica y estable',source:'migraine',status:'NO INDICADO',
    detail:'Cefalea en trueno, fiebre, traumatismo, nuevo déficit o cambio importante del patrón requieren valoración de causa secundaria. Confirmar tolerancia, mejoría y seguimiento antes de alta.',
  },
  'urticaria-aguda':{
    title:'Valorar vía aérea y afectación sistémica',source:'urticaria',status:'INDICADO',
    detail:'Si hay compromiso de vía aérea, respiración o circulación, activar evaluación y manejo urgente. Considerar angioedema no histaminérgico si la presentación lo sugiere.',
  },
  'anafilaxia-adulto':{
    title:'Escalada, observación y prevención de recurrencia',source:'anaObservation',status:'INDICADO',
    detail:'Monitorizar ABC y respuesta. Tras estabilizar, seleccionar observación según respuesta, dosis de adrenalina y riesgo bifásico. Planificar acceso a autoinyectores, educación y derivación cuando corresponda.',
  },
  'hipoglucemia-adulto':{
    title:'Confirmación, recontrol y causa',source:'jbds',status:'INDICADO',
    detail:'Medir glucosa, elegir vía según consciencia y deglución, repetir medición tras corrección, investigar desencadenante y valorar observación por recurrencia o fármaco prolongado.',
  },
  'gastroenteritis-adulto':{
    title:'Valorar deshidratación y criterios de estudio',source:'diarrhea',status:'INDICADO',
    detail:'Valorar perfusión, tolerancia oral, diuresis, fiebre, sangre y dolor focal. Seleccionar analítica o estudio microbiológico si la gravedad o el patrón lo justifican. Shock o fracaso oral requieren rehidratación supervisada y reevaluación.',
  },
};

export function frequentAssessment(key:string,redFlags:string):PlanAction {
  const assessment=assessments[key];
  if(!assessment)throw new Error('Missing assessment for '+key);
  const status=assessment.status==='NO INDICADO'&&redFlags!=='no'
    ?redFlags==='yes'?'CONDICIONAL':'PENDIENTE DE DATOS'
    :assessment.status;
  return {id:`${key}-assessment`,...assessment,status};
}
