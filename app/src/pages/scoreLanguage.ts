import dictionary from '../i18n/scoreReview.json';
import base from '../i18n/scoreText.json';

export const wording=(lang:string)=>(es:string,pt:string,en:string,zh:string)=>lang==='pt'?pt:lang==='zh'?zh:lang==='en'?en:es;

export function scoreLabel(text:string,lang:string){
 const i=['es','pt','en','zh'].indexOf(lang);
 return base[text as keyof typeof base]?.[i]??dictionary[text as keyof typeof dictionary]?.[i]??text;
}
