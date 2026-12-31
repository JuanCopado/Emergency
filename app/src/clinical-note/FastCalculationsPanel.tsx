import { useDisplayCountry } from '../lib/displayDecimal';
import { useTranslation } from 'react-i18next';
import copy from './fastCalculations.locales.json';
import type { CaseCalculation } from '../lib/caseMemory';
import { displayValue } from '../lib/displayDecimal';

const COPY: Record<'es' | 'en' | 'pt' | 'zh', typeof copy.es> = copy;

export default function FastCalculationsPanel({ calculations, onRemove }: { calculations: CaseCalculation[]; onRemove: (item: CaseCalculation) => void }) {
  useDisplayCountry();
  const { i18n } = useTranslation();
  const c = COPY[i18n.resolvedLanguage as keyof typeof COPY] ?? COPY.en;
  if (!calculations.length) return null;
  return (
    <section className="card space-y-2 p-4" data-testid="fast-calculations" aria-label={c.title}>
      <h3 className="font-bold">{c.title}</h3>
      <p className="text-sm">{c.lead}</p>
      <ul className="space-y-1">
        {calculations.map(item => (
          <li key={`${item.source}:${item.id}`} className="flex flex-wrap items-center gap-2 text-sm" data-testid={`fast-calculation-${item.id}`}>
            <span className="font-semibold">{item.name}</span>
            <span>{displayValue(item.value, i18n.resolvedLanguage ?? 'es')} {item.unit ?? ''}</span>
            <button type="button" className="btn-ghost min-h-[44px]" onClick={() => onRemove(item)}>{c.remove}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
