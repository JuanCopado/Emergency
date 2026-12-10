// Etiquetas contextuales del alcance (C37/C38). No cambian el texto de alcance, las guardas ni las pautas:
// distinguen el alcance de referencia (perfil de mujer) del caso con rama varón, en pantalla y en documentos.
// Redacción independiente de la posición. Texto solo en español y PENDIENTE DE REVISIÓN MÉDICA; no certifica equivalencia clínica.
export type ScopeContextLabel={id:string;text:string;reviewStatus:'PENDIENTE_REVISION_MEDICA';translationStatus:'SOLO_ES_TRADUCCION_PT_EN_PENDIENTE'};
const PENDING=' Etiqueta pendiente de revisión médica; solo en español (traducción PT/EN pendiente).';
const UTI='cistitis-no-complicada';
const label=(id:string,text:string):ScopeContextLabel=>({id,text:text+PENDING,reviewStatus:'PENDIENTE_REVISION_MEDICA',translationStatus:'SOLO_ES_TRADUCCION_PT_EN_PENDIENTE'});
/** Caso con rama seleccionada (pantalla y documento individual). */
export function scopeContextLabel(condition:string,sex:string):ScopeContextLabel|null{
 if(condition===UTI&&sex==='man')return label('uti-male-scope-context','Rama del caso: ITU en varón. El alcance «Mujer adulta no gestante…» describe el perfil de mujer y no se aplica a este caso; rigen los campos y guardas de ITU en varón.');
 return null;
}
/** Documento de referencia sin caso: aclara que el alcance es el del perfil de mujer. */
export function referenceScopeNote(condition:string):ScopeContextLabel|null{
 if(condition===UTI)return label('uti-reference-scope-context','Alcance de referencia: perfil de mujer. La ITU en varón es una rama distinta, con campos y guardas propios que solo se aplican en el plan de un caso.');
 return null;
}

// C41/C42: textos de la rama del caso en ITU. El catálogo de cistitis describe el perfil de mujer; en las ramas varón y «otro perfil»
// la confirmación de seguridad, el diferencial y los textos de elección fosfomicina/nitrofurantoína no se aplican. Textos de rama
// aceptados por el propietario clínico (P1–P3, C42); sin cambios de pautas, productos, dosis ni guardas. El estado global sigue
// CLINICALLY_PENDING. El seguimiento de varón reproduce la guarda existente «uti-male-excluded».
const MALE_SAFETY='He confirmado varón adulto con ITU baja localizada, afebril, sin sospecha de prostatitis ni afectación renal/sistémica; urocultivo/susceptibilidad y antecedentes revisados. TMP-SMX: alergia a sulfamidas/trimetoprima, interacciones de alto riesgo, hiperpotasemia y alteración hematológica valoradas.';
// C44: con perfil «no localizado» la casilla no puede afirmar ITU localizada/afebril. Redacción tomada de la opción del campo
// «ITU en varón: perfil clínico» y de la guarda «uti-male-excluded»; sin cambio de pautas, productos, dosis ni guardas.
const MALE_EXCLUDED_SAFETY='He confirmado varón con ITU no localizada (fiebre, prostatitis no excluida, pielonefritis o ITU sistémica) y que no se aplica la pauta oral de TMP-SMX de este plan; derivar al perfil correspondiente.';
// C44b: perfil de varón «Por aclarar»: la casilla tampoco afirma ITU localizada; recoge la guarda existente «perfil clínico sin aclarar».
const MALE_PENDING_SAFETY='He confirmado varón con ITU de perfil clínico por aclarar y que no se aplica la pauta oral de TMP-SMX de este plan hasta registrar si es localizada o no localizada.';
const OTHER_SAFETY='He confirmado que el perfil urinario queda fuera de la cistitis no complicada (gestante, fiebre, dolor lumbar, sonda o anomalía urológica) y que no se aplican pautas de cistitis simple.';
const MALE_DIFFERENTIAL='Diferenciar la ITU baja localizada de prostatitis, uretritis/ITS, pielonefritis e infección complicada o sistémica. No tratar bacteriuria asintomática con este plan.';
const MALE_SUPPORT='Hidratación habitual; no forzar líquidos.';
const MALE_FOLLOW_UP_LIMIT='No usar esta pauta oral de TMP-SMX en fiebre, prostatitis, pielonefritis o ITU sistémica.';
type BranchDefinition={safety:string;initial:string[];followUp:string[]};
/** Definición mostrada y transferida según la rama urinaria seleccionada; mujer y «sin aclarar» conservan el catálogo. */
export function utiBranchDefinition<T extends BranchDefinition>(condition:string,sex:string,definition:T,maleProfile=''):T{
 if(condition!==UTI)return definition;
 if(sex==='man')return {...definition,safety:maleProfile==='localized'?MALE_SAFETY:maleProfile==='excluded'?MALE_EXCLUDED_SAFETY:MALE_PENDING_SAFETY,initial:[MALE_DIFFERENTIAL,MALE_SUPPORT],followUp:[definition.followUp[0],MALE_FOLLOW_UP_LIMIT]};
 if(sex==='other')return {...definition,safety:OTHER_SAFETY};
 return definition;
}
