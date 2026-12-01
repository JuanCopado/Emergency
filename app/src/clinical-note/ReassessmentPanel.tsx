import { useState } from 'react';
import { reassessmentLabels, useReassessmentCopy } from './reassessmentCopy';
import { useNoteDraftField } from './draft';
import { MAX_REASSESSMENTS, MAX_REASSESSMENT_NOTE, REASSESSMENT_STATUSES, formatReassessmentLine, latestReassessment, validateReassessment, type ReassessmentStatus } from './reassessment';

/** Explicit reassessment record for the current episode (memory only, like the rest of the note). */
export function ReassessmentPanel({ onChange }: { onChange?: () => void }) {
  const c = useReassessmentCopy();
  const [list, setList] = useNoteDraftField('reassessments');
  const [time, setTime] = useState('');
  const [status, setStatus] = useState<ReassessmentStatus>('unchanged');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const labels = reassessmentLabels(c);
  const latest = latestReassessment(list);
  const full = list.length >= MAX_REASSESSMENTS;

  const add = () => {
    const result = validateReassessment({ time, status, note });
    if (!result.ok) { setError(result.reason === 'time' ? c.invalidTime : c.invalidNote); return; }
    setError(null);
    setList(current => current.length >= MAX_REASSESSMENTS ? current : [...current, { id: globalThis.crypto.randomUUID?.() ?? `r-${Date.now()}-${current.length}`, ...result.value }]);
    setTime(''); setNote(''); onChange?.();
  };
  return (
    <section className="card p-4 sm:p-5" aria-labelledby="reassessment-title" data-testid="reassessment-panel">
      <h2 id="reassessment-title" className="text-lg font-bold">{c.title}</h2>
      <p className="mt-1 text-sm text-muted">{c.help}</p>
      {latest && <p className="mt-2 text-sm font-semibold" data-testid="reassessment-latest">{c.latest}: {formatReassessmentLine(latest, labels)}</p>}
      <div className="mt-3 grid gap-3 sm:grid-cols-[9rem_14rem_1fr]">
        <label><span className="label">{c.time}</span><input className="input" inputMode="numeric" placeholder="08:30" value={time} onChange={event => setTime(event.target.value)} aria-invalid={error === c.invalidTime} /></label>
        <label><span className="label">{c.status}</span>
          <select className="input" value={status} onChange={event => setStatus(event.target.value as ReassessmentStatus)}>
            {REASSESSMENT_STATUSES.map(value => <option key={value} value={value}>{labels[value]}</option>)}
          </select></label>
        <label><span className="label">{c.note}</span><textarea className="input min-h-20" maxLength={MAX_REASSESSMENT_NOTE + 200} value={note} onChange={event => setNote(event.target.value)} /></label>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      <button type="button" className="btn-primary mt-3 min-h-[44px]" disabled={full} onClick={add} data-testid="reassessment-add">{c.add}</button>
      {full && <p role="status" className="mt-2 text-sm text-warn">{c.full}</p>}
      {list.length === 0 ? <p className="mt-3 text-sm text-muted">{c.empty}</p> : (
        <ol className="mt-3 space-y-2" data-testid="reassessment-list">
          {list.map(entry => (
            <li key={entry.id} className="flex items-start justify-between gap-3 rounded-xl border border-border p-3 text-sm">
              <span>{formatReassessmentLine(entry, labels)}</span>
              <button type="button" className="btn-ghost min-h-[44px]" onClick={() => { setList(current => current.filter(item => item.id !== entry.id)); onChange?.(); }}>{c.remove}</button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
