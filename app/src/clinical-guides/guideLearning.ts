import summaries from './guideLearningData.json';
import routes from './decisionPaths.json';

interface Decision {question: string; yes: string; no: string}

interface Summary {
  focusedDecision?: Record<'es' | 'pt' | 'en', Decision>;
  source: {label: string; href: string};
  additionalReferences?: {label: string; href: string}[];
  es: string[];
  pt: string[];
  en: string[];
}

export interface GuideLearning {
  language: string;
  steps: string[];
  purpose?: string;
  references?: {label: string; href: string}[];
  decision?: {language: string; question: string; yes: string; no: string};
}

export function getGuideLearning(id: string, language: string): GuideLearning {
  const requested = language.toLowerCase().split(/[-_]/)[0];
  const locale = requested === 'es' || requested === 'pt' ? requested : 'en';
  if (!Object.hasOwn(summaries, id)) return { language: locale, steps: [] };
  const document: Summary = summaries[id as keyof typeof summaries];
  const [purpose, ...steps] = document[locale];
  const route = Object.hasOwn(routes, id) ? routes[id as keyof typeof routes] : undefined;
  const branchLanguage = locale === 'pt' ? 'pt' : 'es';
  const [question, yes, no] = route?.[branchLanguage] ?? [];
  const decision = document.focusedDecision?.[locale];
  const scenario = decision ? {language: locale, ...decision}
    : question && yes && no ? {language: branchLanguage, question, yes, no} : undefined;
  return {
    language: locale, purpose, steps, references: [document.source, ...(document.additionalReferences ?? [])],
    decision: scenario,
  };
}
