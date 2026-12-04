import translations from './stroke.review.json';

export function strokeReview(id:string|undefined,lang:string) {
  if (!import.meta.env.DEV || id!=='acute-ischemic-stroke' || !Object.hasOwn(translations,lang)) return undefined;
  return translations[lang as keyof typeof translations];
}

export function StrokeText({lang}:{lang:string}) {
  const copy=strokeReview('acute-ischemic-stroke',lang);
  if(!copy) return null;
  const body=<section className="space-y-3 leading-relaxed">
    <p className="font-bold">{copy.warning}</p>
    <p>{copy.body[0]}</p>
    <ol className="list-decimal space-y-2 ps-6">{copy.body.slice(1).map((line,i)=><li key={i}>{line}</li>)}</ol>
    <a className="underline" href="https://professional.heart.org/en/science-news/2026-guideline-for-the-early-management-of-patients-with-acute-ischemic-stroke/top-things-to-know" hrefLang="en">AHA/ASA · 2026 · NIHSS</a>
  </section>;
  return <div lang={lang} dir={lang==='ar'?'rtl':'ltr'} className="my-4">
    <details open className="no-print rounded-xl border p-4">
      <summary className="cursor-pointer font-bold">{copy.summary}</summary>{body}
    </details>
    <div className="hidden print:block"><h2>{copy.summary}</h2>{body}</div>
  </div>;
}
