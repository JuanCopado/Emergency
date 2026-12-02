import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { ClinicalNoteDraftProvider, useClinicalNoteDraft } from './draft';
import { rewriteFinalDocumentFields } from './finalDocument';

afterEach(cleanup);

function Probe({ field }: { field: 'tests' | 'evolution' }) {
  const { draft, setDraft, reset } = useClinicalNoteDraft();
  return <>
    <button onClick={() => setDraft(current => ({ ...current, ...rewriteFinalDocumentFields(current, { tests: 'SYNTHETIC TESTS', evolution: 'SYNTHETIC COURSE' }, [field]), workspaceText: '', workspaceFinal: '' }))}>Keep final contribution</button>
    <button onClick={reset}>New episode</button>
    <output>{draft.encounter}</output>
  </>;
}

it.each(['tests', 'evolution'] as const)('keeps the unload warning when only %s remains after clearing the free-text editors', field => {
  render(<ClinicalNoteDraftProvider><Probe field={field}/></ClinicalNoteDraftProvider>);
  const originalEncounter = screen.getByRole('status').textContent;
  fireEvent.click(screen.getByText('Keep final contribution'));
  const retained = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(retained);
  expect(retained.defaultPrevented).toBe(true);
  fireEvent.click(screen.getByText('New episode'));
  expect(screen.getByRole('status').textContent).not.toBe(originalEncounter);
  const discarded = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(discarded);
  expect(discarded.defaultPrevented).toBe(false);
});
