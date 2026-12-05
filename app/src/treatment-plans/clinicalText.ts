export const clinicalText=(text:string)=>text.replace(/([a-záéíóúñ])(?=\d)/gu,'$1 ').replace(/(\d)(?=[a-záéíóúñµ])/gu,'$1 ');
