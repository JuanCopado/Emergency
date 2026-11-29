import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getGuidelineLifecycle, type GuidelineLifecycle as Lifecycle } from './api';
import copy from './guidelineLifecycle.locales.json';

const COPY: Record<'es' | 'en' | 'pt' | 'zh', typeof copy.es> = copy;
const fill = (text: string, values: Record<string, string | number>) => Object.entries(values).reduce((out, [key, value]) => out.replace(`{{${key}}}`, String(value)), text);

/**
 * Read-only source status. It never claims active monitoring, shows only the checks the evidence registry documents,
 * and offers no control that edits doses, contracts, alerts or dates.
 */
export default function GuidelineLifecycle() {
  const { i18n } = useTranslation();
  const language = (['es', 'en', 'pt', 'zh'] as const).find(code => code === i18n.resolvedLanguage) ?? 'en';
  const c = COPY[language];
  const [data, setData] = useState<Lifecycle | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true); setFailed(false);
    try { setData(await getGuidelineLifecycle(language)); } catch { setData(null); setFailed(true); } finally { setBusy(false); }
  };
  return <section className="space-y-2 rounded-xl border border-border p-3 text-sm" aria-label={c.title} data-testid="guideline-lifecycle">
    <p className="font-semibold">{c.title}</p>
    <p>{c.lead}</p>
    <button type="button" className="btn-ghost min-h-[44px]" disabled={busy} onClick={() => void load()} data-testid="guideline-lifecycle-load">{busy ? c.loading : c.load}</button>
    {failed && <p role="alert" className="font-semibold" data-testid="guideline-lifecycle-failed">{c.failed}</p>}
    {data && <div className="space-y-2" data-testid="guideline-lifecycle-status">
      <p className="font-semibold" data-testid="guideline-lifecycle-monitor">{data.monitoring.automatic_monitor_active ? '' : c.monitor}</p>
      <p>{fill(c.docChecks, { global: data.monitoring.documented_checks.last_global_review ?? '—', latest: data.monitoring.documented_checks.latest_module_check ?? '—' })}</p>
      <p>{data.events.length ? fill(c.events, { count: data.events.length }) : c.noEvents}</p>
      {data.pending_review_events.length > 0 && <p role="status" className="font-semibold">{fill(c.pending, { count: data.pending_review_events.length })} {c.keep}</p>}
      <p className="font-semibold">{c.deps}</p>
      <ul className="space-y-1">
        {data.dependencies.map(row => <li key={row.source_id} className="rounded-lg border border-border p-2">
          <span className="font-semibold">{row.source_id}</span> · {row.current_status}<br />
          <span className="text-xs text-muted">{c.affects}: {row.affected_modules.join(', ')} · {c.rules}: {row.affected_rules.join(', ')}</span>
        </li>)}
      </ul>
    </div>}
  </section>;
}
