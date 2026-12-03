import copy from './acuteText.json';
export function acuteText(value:string,lang?:string){
 if(!import.meta.env.DEV||!value||(lang!=='pt'&&lang!=='es'))return value;
 return copy[value as keyof typeof copy]?.[lang==='pt'?1:0]??value.replace(/\bDKA\b/g,'CAD').replace(/\bHHS\b/g,'EHH');
}
