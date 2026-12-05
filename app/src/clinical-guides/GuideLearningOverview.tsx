import { useId } from 'react';
import { getGuideLearning } from './guideLearning';
import type { CanonicalGuide } from './canonical';
import referenceScopes from './guideReferenceScopes.json';
import teachingPoints from './guideTeachingPoints.json';
import './learning.css';

const labels: Record<string, readonly [string, string, string]> = {
  es: ['Secuencia de valoración', 'Fuentes de la ficha', 'Idioma del contenido'],
  pt: ['Sequência de avaliação', 'Fontes da ficha', 'Idioma do conteúdo'],
  en: ['Assessment sequence', 'Sources for this guide', 'Content language'],
  fr: ['Étapes de l’évaluation', 'Sources de la fiche', 'Langue du contenu'],
  de: ['Untersuchungsschritte', 'Quellen dieser Übersicht', 'Sprache des Inhalts'],
  it: ['Sequenza di valutazione', 'Fonti della scheda', 'Lingua del contenuto'],
  zh: ['评估步骤', '本指南的资料来源', '内容语言'],
  ja: ['評価の手順', 'このガイドの出典', '本文の言語'],
  ko: ['평가 순서', '이 안내서의 출처', '본문 언어'],
  ar: ['خطوات التقييم', 'مصادر هذا الدليل', 'لغة المحتوى'],
  ru: ['Этапы оценки', 'Источники памятки', 'Язык материала'],
  hi: ['आकलन के चरण', 'इस मार्गदर्शिका के स्रोत', 'सामग्री की भाषा'],
  tr: ['Değerlendirme adımları', 'Bu kılavuzun kaynakları', 'İçerik dili'],
  id: ['Urutan penilaian', 'Sumber panduan ini', 'Bahasa isi'],
};

const branchNames: Record<string, readonly [string, string]> = {
  es: ['Sí', 'No'], pt: ['Sim', 'Não'], en: ['Yes', 'No'], fr: ['Oui', 'Non'],
  de: ['Ja', 'Nein'], it: ['Sì', 'No'], zh: ['是', '否'], ja: ['はい', 'いいえ'],
  ko: ['예', '아니요'], ar: ['نعم', 'لا'], ru: ['Да', 'Нет'], hi: ['हाँ', 'नहीं'],
  tr: ['Evet', 'Hayır'], id: ['Ya', 'Tidak'],
};

const accessLabels = {
  es: { view: 'Recurso consultado', locator: 'Localizador bibliográfico identificado', search: 'Referencia identificada en búsqueda. Lectura directa pendiente.', registry: 'Referencia del registro. Lectura directa pendiente.', restricted: 'Acceso a la fuente principal restringido. Fuente complementaria consultada.', internal: 'Directriz interna del proyecto' },
  pt: { view: 'Recurso consultado', locator: 'Referência bibliográfica identificada', search: 'Referência identificada em pesquisa. Leitura direta pendente.', registry: 'Referência do registo. Leitura direta pendente.', restricted: 'Acesso à fonte principal restrito. Fonte complementar consultada.', internal: 'Orientação interna do projeto' },
  en: { view: 'Resource consulted', locator: 'Bibliographic record identified', search: 'Reference identified by search. Direct review pending.', registry: 'Registry reference. Direct review pending.', restricted: 'Access to the primary source was restricted. A supplementary source was consulted.', internal: 'Internal project guidance' },
};

export function GuideLearningOverview({ guide, lang, showDecision }: { guide: CanonicalGuide; lang: string; showDecision: boolean }) {
  const headingId = useId();
  const copy = getGuideLearning(guide.id, lang);
  const points = teachingPoints[guide.id as keyof typeof teachingPoints];
  const teachingLanguage = copy.language === 'es' || copy.language === 'pt' ? copy.language : 'en';
  const scope = referenceScopes[guide.id as keyof typeof referenceScopes];
  const access = accessLabels[teachingLanguage];
  const teachingHeading = { es: 'Decisiones que cambian la conducta', pt: 'Decisões que alteram a abordagem', en: 'Decisions that change management' }[teachingLanguage];
  const [sequence, sources, language] = labels[lang] ?? labels.en!;
  const decisionLanguage = copy.decision?.language ?? copy.language;
  const [yes, no] = branchNames[decisionLanguage] ?? branchNames.en!;
  const languageNames = new Intl.DisplayNames([lang], { type: 'language' });
  return <section className="guide-learning" data-testid="guide-learning" aria-labelledby={headingId}>
    <h2 id={headingId}>{sequence}</h2>
    {copy.language !== lang && <p className="learning-language">{language} · {languageNames.of(copy.language)}</p>}
    {copy.purpose && <p lang={copy.language} dir="auto">{copy.purpose}</p>}
    <ol className="learning-steps" data-testid="guide-learning-steps" lang={copy.language} dir="auto">
      {copy.steps.map((step, index) => <li key={index}>{step}</li>)}
    </ol>
    {showDecision && copy.decision && <section className="learning-decision" lang={decisionLanguage} dir="auto" aria-labelledby={`${headingId}-question`}>
      {decisionLanguage !== lang && <p lang={lang} className="learning-language">{language} · {languageNames.of(decisionLanguage)}</p>}
      <h3 id={`${headingId}-question`}>{copy.decision.question}</h3>
      <div className="learning-branches">
        <details><summary>{yes}</summary><p>{copy.decision.yes}</p></details>
        <details><summary>{no}</summary><p>{copy.decision.no}</p></details>
      </div>
    </section>}
    {points && <section className="learning-teaching" lang={teachingLanguage} dir="auto" aria-labelledby={headingId + '-teaching'}>
      <h3 id={headingId + '-teaching'}>{teachingHeading}</h3>
      <ul>{points.map(point => <li key={point.es}>
        <p>{point[teachingLanguage]}</p>
        <a href={point.href} target="_blank" rel="noreferrer">{point.label}</a>
      </li>)}</ul>
    </section>}
    <details className="learning-sources" data-testid="guide-learning-references">
      <summary>{sources}</summary>
      {copy.references?.length ? <ul>{copy.references.map(ref => <li key={ref.href}><a href={ref.href} target="_blank" rel="noreferrer" lang={copy.language}>{ref.label}</a></li>)}</ul> : null}
      {scope && <div lang={teachingLanguage} dir="auto" className="reference-scope">
        <p>{scope[teachingLanguage]}</p>
        <p className="text-sm">{access[scope.status as keyof typeof access]}</p>
      </div>}
      <p className="source-locator" dir="ltr"><code>{guide.sourcePath}#{guide.id}</code></p>
    </details>
  </section>;
}
