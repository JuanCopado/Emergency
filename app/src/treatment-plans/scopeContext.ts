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
