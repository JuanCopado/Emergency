import { useTextWorkspaceCopy } from './textWorkspaceCopy';
import type { FinalNoteField } from './textStructuring';

type Change = { field: FinalNoteField; before: string; after: string };

/** A visible destination list with an optional literal comparison, before replacement. */
export default function FinalTextChangeSummary({ changes }: { changes: Change[] }) {
  const copy = useTextWorkspaceCopy();
  if (!changes.length) return null;
  return (
    <section className="mt-4 rounded-xl border border-border bg-surface-2 p-3 sm:p-4" aria-labelledby="final-changes-title" data-testid="free-text-changes">
      <h4 id="final-changes-title" className="font-semibold">{copy.finalChangesTitle}</h4>
      <p className="mt-1 text-sm text-muted">{copy.finalChangesHint.replace('{{count}}', String(changes.length))}</p>
      {changes.some(change => change.field === 'tests' || change.field === 'evolution') && <p className="mt-2 text-sm">{copy.finalCollectionHint}</p>}
      <ul className="mt-3 divide-y divide-border">
        {changes.map(change => (
          <li key={change.field}>
            <details className="group py-1">
              <summary className="min-h-11 cursor-pointer break-words py-3 font-semibold">{copy.labels[change.field]}</summary>
              <div className="grid min-w-0 gap-3 pb-3 text-sm md:grid-cols-2">
                <div className="min-w-0 rounded-lg border border-border bg-surface p-3">
                  <p className="font-semibold text-muted">{copy.finalBefore}</p>
                  <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed">{change.before || copy.finalEmptyValue}</p>
                </div>
                <div className="min-w-0 rounded-lg border border-primary bg-surface p-3">
                  <p className="font-semibold text-primary">{copy.finalAfter}</p>
                  <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed">{change.after || copy.finalEmptyValue}</p>
                </div>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}
