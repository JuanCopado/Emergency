import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AcuteMedications from '../pages/AcuteMedications';
import { fetchAcuteCatalog, type AcuteCatalogRef } from '../lib/fastAcute';
import copy from './diagnosisContracts.locales.json';

const COPY: Record<'es' | 'en' | 'pt' | 'zh', typeof copy.es> = copy;

/**
 * Accepted acute contracts bound by the canon to the plan's diagnosis module (contract.source.module). Nothing here is
 * chosen by text or by guess: the binding comes from the catalogue itself. Opening one shows the existing calculator,
 * with its own confirmations; detected age and weight only fill numeric boxes.
 */
export default function DiagnosisContracts({ moduleId, prefill }: { moduleId: string; prefill: Record<string, string> }) {
  const { i18n } = useTranslation();
  const c = COPY[i18n.resolvedLanguage as keyof typeof COPY] ?? COPY.en;
  const [catalog, setCatalog] = useState<AcuteCatalogRef | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    // Without the catalogue nothing is listed and nothing is inferred.
    fetchAcuteCatalog().then(value => { if (alive) setCatalog(value); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  const contracts = useMemo(() => (catalog?.regimens ?? []).filter(regimen => regimen.source?.module === moduleId), [catalog, moduleId]);
  useEffect(() => setOpen(null), [moduleId]);
  if (!contracts.length) return null;
  return <section className="space-y-2 rounded-xl border border-border p-3 text-sm" aria-label={c.title} data-testid="diagnosis-contracts">
    <p className="font-semibold">{c.title}</p>
    <p>{c.lead}</p>
    {Object.keys(prefill).length > 0 && <p data-testid="diagnosis-contracts-prefill">{c.prefill}</p>}
    <ul className="grid gap-2 sm:grid-cols-2">{contracts.map(regimen => <li key={regimen.id} className="rounded-xl border border-border bg-surface-2 p-3">
      <span className="block font-semibold" lang="es">{regimen.label}</span>
      <span className="block text-xs text-muted" lang="es">{[regimen.drug, regimen.route].filter(Boolean).join(' · ')}</span>
      <span className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="btn-ghost min-h-[44px]" aria-expanded={open === regimen.id} onClick={() => setOpen(open === regimen.id ? null : regimen.id)} data-testid={`diagnosis-contract-${regimen.id}`}>{open === regimen.id ? c.close : c.open}</button>
        <Link to={`/acute-medications?regimen=${encodeURIComponent(regimen.id)}`} className="btn-ghost min-h-[44px]">{c.full}</Link>
      </span>
    </li>)}</ul>
    {open && <div data-testid="diagnosis-contract-open"><AcuteMedications key={open} initialRegimen={open} initialValues={prefill} embedded /></div>}
  </section>;
}
