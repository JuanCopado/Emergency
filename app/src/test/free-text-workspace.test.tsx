import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from '../App';
import i18n from '../i18n';
import { SettingsProvider } from '../state/settings';
import { TEXT_WORKSPACE_COPY } from '../clinical-note/textWorkspaceCopy';

const SYNTHETIC = `Texto sintético sin datos reales.
Motivo de consulta: disnea de 2 días
Antecedentes: HTA, DM2
Alergias: ninguna conocida
Plan: observación y reevaluación`;

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

async function open() {
  await i18n.changeLanguage('es');
  render(<MemoryRouter initialEntries={['/clinical-note']}><SettingsProvider><App /></SettingsProvider></MemoryRouter>);
  const user = userEvent.setup();
  // The production note route is lazy-loaded, including its PDF reader.
  expect(await screen.findByTestId('note-tab-text', {}, { timeout: 5000 })).toHaveAttribute('aria-current', 'page');
  await user.click(screen.getByText('Edición por apartados y documento final'));
  return user;
}

it('A01 suggests an excluded current evolution, then rechecks the source scope before transfer', async () => {
  const user = await open();
  const event = 'Tras dos horas de observación en urgencias, la disnea no ha mejorado.';
  fireEvent.change(screen.getByTestId('free-text-original'), { target: { value: event } });
  const doc = await screen.findByTestId('integration-docs');
  await user.click(screen.getByTestId('free-text-structure'));
  await user.click(screen.getByTestId('free-text-suggest'));
  const proposal = within(screen.getByTestId('free-text-sections')).getByRole('article');
  expect(within(proposal).getByRole('combobox')).toHaveValue('evolution');
  const include = within(proposal).getByRole('checkbox');
  expect(include).not.toBeChecked();
  await user.click(include);
  await user.selectOptions(within(doc).getByRole('combobox'), 'prior');
  await user.click(screen.getByTestId('free-text-apply'));
  expect(screen.getByTestId('free-text-status')).toHaveTextContent(TEXT_WORKSPACE_COPY.es.applyNoTarget.replace('{{none}}', '1'));
  await user.click(screen.getByTestId('free-text-generate'));
  expect((screen.getByTestId('free-text-final') as HTMLTextAreaElement).value).not.toContain(event);
});

it('separates original, proposal and final document and never edits the original', async () => {
  const user = await open();
  const original = screen.getByTestId('free-text-original') as HTMLTextAreaElement;
  fireEvent.change(original, { target: { value: SYNTHETIC } });
  await user.click(screen.getByTestId('free-text-structure'));
  expect(screen.getAllByRole('article').length).toBeGreaterThanOrEqual(4);
  await user.click(screen.getByTestId('free-text-generate'));
  const final = screen.getByTestId('free-text-final') as HTMLTextAreaElement;
  expect(final.value).toContain('disnea de 2 días');
  expect(final.value).toContain('HTA, DM2');
  fireEvent.change(final, { target: { value: `${final.value}\nEDITADO` } });
  expect(original.value).toBe(SYNTHETIC);
  expect(JSON.stringify(localStorage)).not.toContain('disnea');
  expect(sessionStorage.length).toBe(0);
});

it('opens the document selector from the start of the text tab and applies the selected report once', async () => {
  const user = await open();
  const fileInput = screen.getByTestId('integration-files') as HTMLInputElement;
  expect(fileInput).toBeVisible();
  expect(fileInput).toHaveAccessibleName('Añadir PDF o ficheros de texto');
  await user.upload(fileInput, new File(['Antecedentes: dato de prueba'], 'informe.txt', { type: 'text/plain' }));
  expect(await screen.findByTestId('integration-apply')).toBeDisabled();
  await user.click(screen.getByTestId('live-review-item'));
  await user.click(screen.getByTestId('integration-apply'));
  await user.click(screen.getByTestId('integration-apply'));
  await user.click(screen.getByTestId('note-tab-history'));
  expect(screen.getByLabelText(/^Antecedentes/)).toHaveValue('dato de prueba');
});

it('applies to the note by appending, never overwriting, and is idempotent', async () => {
  const user = await open();
  await user.click(screen.getByTestId('note-tab-history'));
  fireEvent.change(screen.getByLabelText(/^Antecedentes/), { target: { value: 'Asma previa' } });
  await user.click(screen.getByTestId('note-tab-text'));
  fireEvent.change(screen.getByTestId('free-text-original'), { target: { value: SYNTHETIC } });
  await user.click(screen.getByTestId('free-text-structure'));
  await user.click(screen.getByTestId('free-text-apply'));
  await user.click(screen.getByTestId('free-text-apply'));
  await user.click(screen.getByTestId('note-tab-history'));
  expect((screen.getByLabelText(/^Antecedentes/) as HTMLTextAreaElement).value).toBe('Asma previa\nHTA, DM2');
  expect((screen.getByLabelText('Motivo de consulta') as HTMLTextAreaElement).value).toBe('disnea de 2 días');
});

it('separates applying the proposal from copying the editable document and explains the export boundary', async () => {
  const user = await open();
  fireEvent.change(screen.getByTestId('free-text-original'), { target: { value: 'Plan: observación sintética' } });
  await user.click(screen.getByTestId('free-text-structure'));
  await user.click(screen.getByTestId('free-text-generate'));
  const final = screen.getByTestId('free-text-final') as HTMLTextAreaElement;
  const finalCard = final.closest('div')!;
  expect(within(finalCard).queryByTestId('free-text-apply')).toBeNull();
  const proposalCard = screen.getByRole('heading', { name: '2 · Propuesta de estructura' }).parentElement!;
  expect(within(proposalCard).getByRole('button', { name: 'Aplicar propuesta a la nota' })).toBe(screen.getByTestId('free-text-apply'));
  expect(within(finalCard).getByText(TEXT_WORKSPACE_COPY.es.finalExportHint)).toBeInTheDocument();
  fireEvent.change(final, { target: { value: 'Documento libre sintético editado' } });
  const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  await user.click(screen.getByTestId('free-text-copy'));
  expect(writeText).toHaveBeenCalledWith('Documento libre sintético editado');
  await user.click(screen.getByTestId('free-text-apply'));
  await user.click(screen.getByTestId('note-tab-plan'));
  expect((screen.getByLabelText('Plan médico') as HTMLTextAreaElement).value).toBe('observación sintética');
});

it.each(['body', 'field', 'include'] as const)('invalidates the applied marker after changing %s', async change => {
  const user = await open();
  fireEvent.change(screen.getByTestId('free-text-original'), { target: { value: 'Antecedentes: asma sintética' } });
  await user.click(screen.getByTestId('free-text-structure'));
  await user.click(screen.getByTestId('free-text-apply'));
  const section = screen.getByRole('article', { name: 'Antecedentes' });
  expect(within(section).getByText('✓')).toBeInTheDocument();
  if (change === 'body') fireEvent.change(within(section).getByRole('textbox'), { target: { value: 'Antecedente sintético revisado' } });
  if (change === 'field') await user.selectOptions(within(section).getByRole('combobox'), 'plan');
  if (change === 'include') await user.click(within(section).getByRole('checkbox'));
  expect(within(section).queryByText('✓')).toBeNull();
});

it('does not structure an unfinished IME composition with Ctrl+Enter', async () => {
  const user = await open();
  const original = screen.getByTestId('free-text-original');
  fireEvent.change(original, { target: { value: 'Plan: texto sintético 未確定' } });
  fireEvent.compositionStart(original);
  fireEvent.keyDown(original, { key: 'Enter', ctrlKey: true, isComposing: true, keyCode: 229 });
  expect(screen.queryByTestId('integration-note')).toBeNull();
  fireEvent.compositionEnd(original);
  fireEvent.keyDown(original, { key: 'Enter', ctrlKey: true });
  expect(screen.getByTestId('integration-note')).toHaveTextContent('未確定');
  await user.click(screen.getByTestId('free-text-structure'));
  await user.click(screen.getByTestId('free-text-generate'));
  expect((screen.getByTestId('free-text-final') as HTMLTextAreaElement).value).toContain('未確定');
});

it('keeps the generated copy editable and the export tab reachable while its original changes', async () => {
  const user = await open();
  const original = screen.getByTestId('free-text-original');
  fireEvent.change(original, { target: { value: 'Antecedentes: Sin asma. 1,5 mg' } });
  await user.click(screen.getByTestId('free-text-structure'));
  await user.click(screen.getByTestId('free-text-generate'));
  fireEvent.change(original, { target: { value: 'Antecedentes: asma. 2 mg' } });
  expect(screen.getByTestId('free-text-apply')).toBeDisabled();
  expect(screen.getByTestId('free-text-generate')).toBeDisabled();
  expect(screen.getByTestId('free-text-copy')).toBeDisabled();
  expect(screen.getByTestId('free-text-final')).toBeEnabled();
  expect(screen.getByRole('button', { name: TEXT_WORKSPACE_COPY.es.goExport })).toBeEnabled();
  expect((screen.getByTestId('free-text-final') as HTMLTextAreaElement).value).toContain('Sin asma. 1,5 mg');
  await user.click(screen.getByTestId('free-text-structure'));
  expect(screen.getByTestId('free-text-apply')).toBeEnabled();
  await user.click(screen.getByTestId('free-text-apply'));
  await user.click(screen.getByTestId('note-tab-history'));
  expect(screen.getByLabelText(/^Antecedentes/)).toHaveValue('asma. 2 mg');
});

it('removes copied feedback when the editable copy changes', async () => {
  const user = await open();
  fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'Copia sintética 1' } });
  vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  await user.click(screen.getByTestId('free-text-copy'));
  expect(screen.getByTestId('free-text-status')).toHaveTextContent(TEXT_WORKSPACE_COPY.es.copied);
  fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'Copia sintética 2' } });
  expect(screen.getByTestId('free-text-status')).not.toHaveTextContent(TEXT_WORKSPACE_COPY.es.copied);
});

it.each(['resolve', 'reject'] as const)('ignores late clipboard %s feedback for a previous copy version', async outcome => {
  const user = await open();
  fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'Copia sintética 1' } });
  let resolve!: () => void;
  let reject!: () => void;
  vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(() => new Promise<void>((ok, fail) => { resolve = ok; reject = fail; }));
  await user.click(screen.getByTestId('free-text-copy'));
  fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'Copia sintética 2' } });
  await act(async () => { if (outcome === 'resolve') resolve(); else reject(); });
  expect(screen.getByTestId('free-text-status')).not.toHaveTextContent(TEXT_WORKSPACE_COPY.es.copied);
  expect(screen.getByTestId('free-text-status')).not.toHaveTextContent(TEXT_WORKSPACE_COPY.es.copyFailed);
  expect(screen.getByTestId('free-text-final')).toHaveValue('Copia sintética 2');
});

it('opens the requested tab from the home deep link and ignores unknown values', async () => {
  await i18n.changeLanguage('es');
  const { unmount } = render(<MemoryRouter initialEntries={['/clinical-note?tab=mcdt']}><SettingsProvider><App /></SettingsProvider></MemoryRouter>);
  expect((await screen.findByTestId('note-tab-mcdt')).getAttribute('aria-current')).toBe('page');
  unmount();
  render(<MemoryRouter initialEntries={['/clinical-note?tab=desconocida']}><SettingsProvider><App /></SettingsProvider></MemoryRouter>);
  expect((await screen.findByTestId('note-tab-text')).getAttribute('aria-current')).toBe('page');
});

it('uses the edited final document in the note, shows the corrected value in the fields, and can undo it', async () => {
  const user = await open();
  fireEvent.change(screen.getByTestId('free-text-original'), { target: { value: SYNTHETIC } });
  await user.click(screen.getByTestId('free-text-structure'));
  await user.click(screen.getByTestId('free-text-apply'));
  await user.click(screen.getByTestId('free-text-generate'));
  const final = screen.getByTestId('free-text-final') as HTMLTextAreaElement;
  // The note already holds this text: nothing pending.
  expect((screen.getByTestId('free-text-use-final') as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(final, { target: { value: final.value.replace('disnea de 2 días', 'disnea de 3 días, corregida') } });
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  await user.click(screen.getByTestId('free-text-use-final'));
  await user.click(screen.getByTestId('note-tab-history'));
  expect((screen.getByLabelText('Motivo de consulta') as HTMLTextAreaElement).value).toBe('disnea de 3 días, corregida');
  await user.click(screen.getByTestId('note-tab-text'));
  await user.click(screen.getByTestId('free-text-undo-final'));
  await user.click(screen.getByTestId('note-tab-history'));
  expect((screen.getByLabelText('Motivo de consulta') as HTMLTextAreaElement).value).toBe('disnea de 2 días');
});

it('suggests apartados for text without headings, keeps them excluded until confirmed and never edits the original', async () => {
  const user = await open();
  const HEADLESS = 'Acude por disnea de 2 días.\nHTA y DM2, exfumador.\nAlergia a penicilina.\nPaciente colaborador.\n';
  const original = screen.getByTestId('free-text-original') as HTMLTextAreaElement;
  fireEvent.change(original, { target: { value: HEADLESS } });
  await user.click(screen.getByTestId('free-text-structure'));
  await user.click(screen.getByTestId('free-text-suggest'));
  expect(original.value).toBe(HEADLESS);
  const chips = screen.getAllByTestId('free-text-inferred');
  expect(chips.length).toBe(3);
  const boxes = within(screen.getByTestId('free-text-sections')).getAllByRole('checkbox') as HTMLInputElement[];
  expect(boxes.slice(0, 3).every(b => !b.checked)).toBe(true);
  await user.click(boxes[0]!);
  expect(screen.getAllByTestId('free-text-inferred').length).toBe(2);
  await user.click(screen.getByTestId('free-text-apply'));
  await user.click(screen.getByTestId('note-tab-history'));
  expect((screen.getByLabelText(/^Motivo/) as HTMLTextAreaElement).value).toContain('disnea');
  expect((screen.getByLabelText(/^Antecedentes/) as HTMLTextAreaElement).value).not.toContain('HTA');
});

it('keeps pending final course edits visible after switching to export and returns focus to apply them', async () => {
  const user = await open();
  fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'Evolución:\nSYNTHETIC_REVIEWED_PROGRESS' } });
  expect(screen.getByTestId('free-text-use-final')).toBeEnabled();
  await user.click(screen.getByTestId('note-tab-export'));
  const notice = screen.getByTestId('final-text-export-notice');
  expect(notice).toHaveTextContent('Evolución');
  await user.click(within(notice).getByRole('button', { name: 'Revisar texto final' }));
  expect(screen.getByTestId('free-text-final')).toHaveFocus();
  expect(screen.getByTestId('free-text-final')).toHaveValue('Evolución:\nSYNTHETIC_REVIEWED_PROGRESS');
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  await user.click(screen.getByTestId('free-text-use-final'));
  await user.click(screen.getByTestId('note-tab-export'));
  expect(screen.queryByTestId('final-text-export-notice')).toBeNull();
});

it('shows the read-only medication review in the plan tab and never writes to the note', async () => {
  const user = await open();
  await user.click(screen.getByTestId('note-tab-history'));
  fireEvent.change(screen.getByLabelText(/^Alergias/), { target: { value: 'penicilina' } });
  fireEvent.change(screen.getByLabelText(/^Medicación|^Tratamiento habitual|^Medicación habitual/), { target: { value: 'amoxicilina 500 mg cada 8 h\nmetformina 850 mg cada 12 h' } });
  await user.click(screen.getByTestId('note-tab-plan'));
  const card = await screen.findByTestId('medication-review');
  expect(card.textContent).toContain('amoxicilina');
  await user.click(screen.getByTestId('note-tab-history'));
  expect((screen.getByLabelText(/^Alergias/) as HTMLTextAreaElement).value).toBe('penicilina');
});
