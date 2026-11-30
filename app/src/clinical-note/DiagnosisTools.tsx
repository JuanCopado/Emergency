import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import copy from './diagnosisContracts.locales.json';

const COPY: Record<'es' | 'en' | 'pt' | 'zh', typeof copy.es> = copy;

/**
 * Existing screens that the canonical module text itself cites for a diagnosis. Each entry is backed by a canon
 * statement checked in clinical/tests (test_treatment_tools_binding); nothing is derived from the diagnosis name.
 */
export const DIAGNOSIS_TOOLS: Record<string, { key: 'toolNorepinephrine'; drug: string }[]> = {
  'sepsis-shock': [{ key: 'toolNorepinephrine', drug: 'norepinephrine' }],
};

export default function DiagnosisTools({ moduleId, weightKg }: { moduleId: string; weightKg?: string }) {
  const { i18n } = useTranslation();
  const c = COPY[i18n.resolvedLanguage as keyof typeof COPY] ?? COPY.en;
  const tools = DIAGNOSIS_TOOLS[moduleId];
  if (!tools?.length) return null;
  return <section className="space-y-2 rounded-xl border border-border p-3 text-sm" aria-label={c.toolsTitle} data-testid="diagnosis-tools">
    <p className="font-semibold">{c.toolsTitle}</p>
    <p>{c.toolsLead}</p>
    <ul className="flex flex-wrap gap-2">{tools.map(tool => <li key={tool.drug}>
      <Link className="btn-ghost inline-flex min-h-[44px] items-center" to={`/calculator?drug=${encodeURIComponent(tool.drug)}${weightKg ? `&weight=${encodeURIComponent(weightKg)}` : ''}`} data-testid={`diagnosis-tool-${tool.drug}`}>{c[tool.key]}</Link>
    </li>)}</ul>
  </section>;
}
