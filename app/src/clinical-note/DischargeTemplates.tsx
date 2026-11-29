import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getDischargeTemplates, type DischargeTemplate } from './api';
import copy from './dischargeTemplates.locales.json';

const COPY: Record<'es' | 'en' | 'pt' | 'zh', typeof copy.es> = copy;
export type DischargeField = 'instructions' | 'follow_up' | 'warning_signs';
export type InsertedLine = { field: DischargeField; text: string };

/** A bracketed placeholder is something the physician must still decide (dose, duration, appointment). */
export const PLACEHOLDER = /\[[^\]]{1,200}\]/;

/**
 * Individualisable discharge lines. Only lines whose text the repository canon states are offered; the physician picks
 * them and they are appended, never overwriting what was written. Dose, duration, product and appointment stay as
 * bracketed placeholders.
 */
export default function DischargeTemplates({ moduleId, onInsert }: { moduleId: string | null; onInsert: (lines: InsertedLine[]) => void }) {
  const { i18n } = useTranslation();
  const language = (['es', 'en', 'pt', 'zh'] as const).find(code => code === i18n.resolvedLanguage) ?? 'en';
  const c = COPY[language];
  const [templates, setTemplates] = useState<DischargeTemplate[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const load = async () => {
    setBusy(true); setFailed(false);
    try { setTemplates((await getDischargeTemplates(language, moduleId)).templates); setPicked({}); }
    catch { setTemplates(null); setFailed(true); }
    finally { setBusy(false); }
  };
  const ordered = [...(templates ?? [])].sort((a, b) => Number(b.suggested) - Number(a.suggested));
  const chosen = ordered.flatMap(template => template.lines.filter(line => picked[line.line_id]).map(line => ({ field: line.field, text: line.text })));
  // Coherence with the validated plan: lines from a template for another diagnosis are flagged, not blocked.
  const mismatch = moduleId !== null && ordered.some(template => !template.suggested && template.lines.some(line => picked[line.line_id]));
  return <section className="space-y-3 rounded-xl border border-border p-3 text-sm" aria-label={c.title} data-testid="discharge-templates">
    <p className="font-semibold">{c.title}</p>
    <p>{c.lead}</p>
    <button type="button" className="btn-ghost min-h-[44px]" disabled={busy} onClick={() => void load()} data-testid="discharge-templates-load">{busy ? c.loading : c.load}</button>
    {failed && <p role="alert" className="font-semibold" data-testid="discharge-templates-failed">{c.failed}</p>}
    {ordered.map(template => <fieldset key={template.template_id} className="space-y-1 rounded-lg border border-border p-2" data-testid={`discharge-template-${template.template_id}`}>
      <legend className="px-1 font-semibold">{template.label}{template.suggested ? ` · ${c.suggested}` : ''}</legend>
      {template.lines.map(line => <label key={line.line_id} className="flex min-h-[44px] items-start gap-2">
        <input type="checkbox" className="mt-1" checked={Boolean(picked[line.line_id])} onChange={event => setPicked(current => ({ ...current, [line.line_id]: event.target.checked }))} data-testid={`discharge-line-${line.line_id}`} />
        <span><span className="text-xs uppercase text-muted">{c.fields[line.field]}</span><br />{line.text}</span>
      </label>)}
      {template.excluded_line_ids.length > 0 && <p className="text-xs text-muted" data-testid="discharge-template-excluded">{c.excluded.replace('{{count}}', String(template.excluded_line_ids.length))}</p>}
    </fieldset>)}
    {mismatch && <p role="alert" className="font-semibold" data-testid="discharge-template-mismatch">{c.mismatch}</p>}
    {templates && <>
      <p className="text-xs text-muted">{c.placeholders}</p>
      <button type="button" className="btn-primary min-h-[44px]" disabled={!chosen.length} onClick={() => { onInsert(chosen); setPicked({}); }} data-testid="discharge-templates-insert">{c.insert}</button>
    </>}
  </section>;
}
