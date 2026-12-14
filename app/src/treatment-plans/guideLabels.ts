import titles from '../clinical-guides/titles.json';
import copy from './guideLabels.json';

export function guideLabels(lang:string){
  if(lang==='es'||lang==='pt'){
    const index=lang==='pt'?1:0;
    return {...copy[lang],titles:Object.fromEntries(Object.entries(titles).map(([id,names])=>[id,names[index]]))};
  }
  return Object.hasOwn(copy,lang)?copy[lang as Exclude<keyof typeof copy,'es'|'pt'>]:copy.en;
}
