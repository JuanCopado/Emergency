import contexts from './guideSafetyContext.json';

export function GuideSafetyContext({ id, language }: { id: string; language: string }) {
  const context = contexts[id as keyof typeof contexts];
  if (!context) return null;
  const lang = ['es', 'pt', 'fr'].includes(language) ? language as 'es' | 'pt' | 'fr' : 'en';
  const [heading, explanation] = context[lang];
  return <section className="my-4 space-y-2 border-s-4 border-amber-600 ps-4" lang={lang} dir="auto" data-testid="guide-safety-context">
    <h2 className="font-bold">{heading}</h2>
    <p>{explanation}</p>
    <a className="text-sm underline" href={context.href} target="_blank" rel="noreferrer">{context.source}</a>
  </section>;
}
