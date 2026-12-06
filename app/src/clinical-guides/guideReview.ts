import imageTitles from './imageTitles.json';
import imageTexts from './other-image.review.json';
import translations from './stroke.review.json';

export function imageGuideTitle(id:string,lang:string) {
  if(!import.meta.env.DEV || !Object.hasOwn(imageTitles,lang)) return undefined;
  const table=imageTitles[lang as keyof typeof imageTitles];
  return Object.hasOwn(table,id)?table[id as keyof typeof table]:undefined;
}

export function guideReview(id:string|undefined,lang:string) {
  if (!import.meta.env.DEV || !Object.hasOwn(translations,lang)) return undefined;
  const common=translations[lang as keyof typeof translations];
  if(id==='acute-ischemic-stroke') return common;
  if(id==='other-clinical-image') return {...common,...imageTexts[lang as keyof typeof imageTexts]};
  return undefined;
}
