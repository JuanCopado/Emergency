// Etiqueta contextual del alcance (C37). No cambia el texto de alcance, las guardas ni las pautas:
// solo aclara qué alcance rige cuando la rama seleccionada no coincide con el alcance descrito.
// Texto PENDIENTE DE REVISIÓN MÉDICA; no certifica equivalencia clínica.
export type ScopeContextLabel={id:string;text:string;reviewStatus:'PENDIENTE_REVISION_MEDICA'};
export function scopeContextLabel(condition:string,sex:string):ScopeContextLabel|null{
 if(condition==='cistitis-no-complicada'&&sex==='man')return {id:'uti-male-scope-context',reviewStatus:'PENDIENTE_REVISION_MEDICA',text:'Rama seleccionada: ITU en varón. El alcance anterior describe el perfil de mujer y no se aplica a esta rama; rigen los campos y guardas de ITU en varón mostrados debajo. Etiqueta pendiente de revisión médica.'};
 return null;
}
