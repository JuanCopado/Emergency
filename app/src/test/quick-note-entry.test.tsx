import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import ClinicalNote from '../pages/ClinicalNote';
import { INTEGRATION_COPY } from '../clinical-note/integrationCopy';
import { emptyState, integrate, makeDoc, upsertDoc } from '../clinical-note/integration/engine';
import { renderAt } from './render';

const original = 'Hace 2 días tos seca. Niega dolor torácico. Antecedente asma. Alergias no constan. Medicación habitual no aportada.';
const labels = INTEGRATION_COPY.es.sections;
const findFragment = (text: string) => screen.getAllByTestId('integration-item').find(row => row.querySelector('p')?.textContent?.includes(text));

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

// The live document exposes each section once, as the heading above its fragments.
const sectionOf = (row: HTMLElement | undefined) => row?.closest('ul')?.parentElement?.querySelector('h5');

it('opens one quick note, integrates a dated result without copying it automatically, and preserves corrections', async () => {
  const user = userEvent.setup();
  await renderAt('/clinical-note', [{ path: '/clinical-note', element: <ClinicalNote /> }], 'es');
  expect(screen.getByTestId('note-tab-text')).toHaveAttribute('aria-current', 'page');
  expect(screen.getByTestId('note-advanced-text')).not.toHaveAttribute('open');
  expect(screen.getAllByTestId('free-text-original')).toHaveLength(1);
  const encounter = screen.getByTestId('note-encounter').textContent;
  const originalInput = screen.getByTestId('free-text-original');
  fireEvent.change(originalInput, { target: { value: original } });
  await screen.findByTestId('integration-note', {}, { timeout: 2500 });

  const history = findFragment('Antecedente asma')!;
  const illness = findFragment('Hace 2 días tos seca')!;
  expect(sectionOf(history)).toHaveTextContent(labels.pmh);
  expect(sectionOf(illness)).toHaveTextContent(labels.hpi);
  expect(illness).toHaveTextContent('Niega dolor torácico.');
  expect(sectionOf(findFragment('Alergias no constan'))).toHaveTextContent(labels.allergies);
  expect(sectionOf(findFragment('Medicación habitual no aportada'))).toHaveTextContent(labels.meds);
  expect(screen.queryByTestId('integration-meds')).not.toBeInTheDocument();

  await user.click(within(history).getByText('Editar fragmento'));
  fireEvent.change(within(history).getByRole('textbox'), { target: { value: 'Antecedente de asma, corregido.' } });
  await user.click(within(history).getByRole('button', { name: /Ver en el original/ }));
  expect(screen.getByTestId('integration-quote')).toHaveTextContent('Antecedente asma.');
  expect(originalInput).toHaveValue(original);
  fireEvent.change(originalInput, { target: { value: `${original}\nFragmento ambiguo.` } });
  expect(screen.getByTestId('integration-apply')).toBeDisabled();
  await waitFor(() => expect(sectionOf(findFragment('Fragmento ambiguo'))).toHaveTextContent(labels.unassigned));
  expect(sectionOf(findFragment('Antecedente de asma, corregido.'))).toHaveTextContent(labels.pmh);

  await user.upload(screen.getByTestId('integration-files'), new File(
    ['Fecha de toma de muestra: 2026-12-03 08:15\nAnalítica: Hb 13 g/dL'],
    'analitica-sintetica.txt', { type: 'text/plain' },
  ));
  await waitFor(() => expect(findFragment('Hb 13 g/dL')).toHaveTextContent('2026-12-03'));
  const lab = findFragment('Hb 13 g/dL')!;
  await user.click(within(lab).getByRole('button', { name: /analitica-sintetica.txt/ }));
  expect(screen.getByTestId('integration-quote')).toHaveTextContent('Hb 13 g/dL');
  expect(screen.getByTestId('note-encounter')).toHaveTextContent(encounter!);

  await user.click(screen.getByTestId('note-tab-history'));
  expect(screen.getByLabelText(/^Antecedentes/)).toHaveValue('');
  await user.click(screen.getByTestId('note-tab-text'));
  expect(screen.getByTestId('integration-apply')).toBeDisabled();
  vi.spyOn(window, 'confirm').mockReturnValueOnce(true);
  await user.click(screen.getByTestId('live-review-routine'));
  await user.click(screen.getByTestId('integration-apply'));
  await user.click(screen.getByTestId('integration-apply'));
  await user.click(screen.getByTestId('note-tab-history'));
  expect(screen.getByLabelText(/^Antecedentes/)).toHaveValue('Antecedente de asma, corregido.');
  expect(screen.getByLabelText(/^Historia de la enfermedad actual/)).toHaveValue('Hace 2 días tos seca. Niega dolor torácico.');
  expect(screen.getByLabelText(/^Alergias/)).toHaveValue('Alergias no constan.');
  expect(screen.getByLabelText(/^Medicación habitual/)).toHaveValue('Medicación habitual no aportada.');
  await user.click(screen.getByTestId('note-tab-export'));
  expect(screen.getByRole('button', { name: 'PDF' })).toBeDisabled();
  await user.click(screen.getByTestId('note-tab-history'));
  fireEvent.change(screen.getByLabelText(/^Historia de la enfermedad actual/), { target: { value: 'Observación revisada después de aplicar.' } });
  await user.click(screen.getByTestId('note-tab-text'));
  await user.click(screen.getByTestId('integration-undo'));
  expect(screen.getByTestId('integration-apply-status')).toHaveTextContent(/han conservado las ediciones posteriores/i);
  await user.click(screen.getByTestId('note-tab-history'));
  expect(screen.getByLabelText(/^Historia de la enfermedad actual/)).toHaveValue('Observación revisada después de aplicar.');
  expect(screen.getByLabelText(/^Antecedentes/)).toHaveValue('');
});

it.each([' ', '\n'])('keeps undocumented history literal and separates the current illness after a medication heading (%j)', separator => {
  const text = `Antecedentes: asma. Alergias: no constan. Medicación habitual: no aportada.${separator}Desde ayer presenta tos seca. Niega dolor torácico.`;
  const doc = makeDoc({ id: 'paste', name: 'Entrada sintética', kind: 'paste', text });
  const note = integrate(upsertDoc(emptyState(), doc), { quickPasteId: doc.id });
  expect(note.items).toEqual(expect.arrayContaining([
    expect.objectContaining({ section: 'pmh', raw: 'asma.' }),
    expect.objectContaining({ section: 'allergies', raw: 'no constan.', allergy: null }),
    expect.objectContaining({ section: 'meds', raw: 'no aportada.', med: null }),
    expect.objectContaining({ section: 'hpi', raw: 'Desde ayer presenta tos seca. Niega dolor torácico.', negations: ['dolor toracico'] }),
  ]));
  expect(note.meds).toEqual([]);
  expect(note.items.every(item => item.raw === text.slice(item.start, item.end))).toBe(true);
});

it('keeps a named allergy and its missing reaction literal even when an applied field is re-read', () => {
  const makeNote = (text: string) => integrate(upsertDoc(emptyState(), makeDoc({ id: 'paste', name: 'Entrada sintética', kind: 'paste', text })));
  const note = makeNote('Alergias: penicilina; reacción no consta\nMedicación habitual: no aportada');
  expect(note.items).toEqual(expect.arrayContaining([
    expect.objectContaining({ raw: 'penicilina', allergy: expect.objectContaining({ name: 'penicilina', polarity: 'allergic' }) }),
    expect.objectContaining({ raw: 'reacción no consta', allergy: null }),
  ]));
  expect(note.meds).toHaveLength(0);
  expect(makeNote('Alergias: no aportadas').items[0]).toMatchObject({ raw: 'no aportadas', allergy: null });
  expect(makeNote('Alergias: niega alergias').items[0]?.allergy?.polarity).toBe('none');
});

it('does not reclassify existing medication text just because it contains a time expression', () => {
  const doc = makeDoc({ id: 'paste', name: 'Entrada sintética', kind: 'paste', text: 'Medicación habitual: metformina desde hace 2 meses' });
  const note = integrate(upsertDoc(emptyState(), doc), { quickPasteId: doc.id });
  expect(note.items[0]).toMatchObject({ section: 'meds', raw: 'metformina desde hace 2 meses', med: { drug: 'metformina', dose: null } });
});
