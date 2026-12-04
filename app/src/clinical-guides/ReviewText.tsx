import imageTitles from './imageTitles.json';

export function imageGuideTitle(id:string,lang:string) {
  if(!import.meta.env.DEV || !Object.hasOwn(imageTitles,lang)) return undefined;
  const table=imageTitles[lang as keyof typeof imageTitles];
  return Object.hasOwn(table,id)?table[id as keyof typeof table]:undefined;
}

import imageTexts from './other-image.review.json';
import translations from './stroke.review.json';

export function guideReview(id:string|undefined,lang:string) {
  if (!import.meta.env.DEV || !Object.hasOwn(translations,lang)) return undefined;
  const common=translations[lang as keyof typeof translations];
  if(id==='acute-ischemic-stroke') return common;
  if(id==='other-clinical-image') return {...common,...imageTexts[lang as keyof typeof imageTexts]};
  return undefined;
}

export function ReviewText({id,lang}:{id:string;lang:string}) {
  const copy=guideReview(id,lang);
  if(!copy) return null;
  const body=<section className="space-y-3 leading-relaxed">
    <p className="font-bold">{copy.warning}</p>
    <p>{copy.body[0]}</p>
    <ol className="list-decimal space-y-2 ps-6">{copy.body.slice(1).map((line,i)=><li key={i}>{line}</li>)}</ol>
    {id==='acute-ischemic-stroke'?<a className="underline" href="https://professional.heart.org/en/science-news/2026-guideline-for-the-early-management-of-patients-with-acute-ischemic-stroke/top-things-to-know" hrefLang="en">AHA/ASA · 2026 · NIHSS</a>:<a className="underline" href={'/guides/clinical-image-interpretation?reviewLang='+lang}>{copy.title} → DICOM</a>}
  </section>;
  return <div lang={lang} dir={lang==='ar'?'rtl':'ltr'} className="my-4">
    <details open className="no-print rounded-xl border p-4">
      <summary className="cursor-pointer font-bold">{copy.summary}</summary>{body}
    </details>
    <div className="hidden print:block break-inside-avoid"><h2>{copy.summary}</h2>{body}</div>
  </div>;
}
