import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import ClinicalScores from '../pages/ClinicalScores';
import FastScoreAnswer from '../pages/FastScoreAnswer';
import { nihssHelpFor } from '../pages/nihss-assessment';
import { renderAt } from './render';

// Mirror NIHSS_ITEM_MAX, ordered as in the canonical API form.
const items = [
  ['1a_loc', '1a. Nivel de consciencia', 3],
  ['1b_loc_questions', '1b. Preguntas', 2],
  ['1c_loc_commands', '1c. Órdenes', 2],
  ['2_best_gaze', '2. Mirada', 2],
  ['3_visual', '3. Campos visuales', 3],
  ['4_facial_palsy', '4. Paresia facial', 3],
  ['5a_left_arm', '5a. Brazo izquierdo', 4],
  ['5b_right_arm', '5b. Brazo derecho', 4],
  ['6a_left_leg', '6a. Pierna izquierda', 4],
  ['6b_right_leg', '6b. Pierna derecha', 4],
  ['7_limb_ataxia', '7. Ataxia', 2],
  ['8_sensory', '8. Sensibilidad', 2],
  ['9_best_language', '9. Lenguaje', 3],
  ['10_dysarthria', '10. Disartria', 2],
  ['11_extinction_inattention', '11. Extinción/inatención', 2],
] as const;
const officialUN = new Set(['5a_left_arm', '5b_right_arm', '6a_left_leg', '6b_right_leg', '7_limb_ataxia', '10_dysarthria']);
const catalog = {
  revision: 'nihss-synthetic', total_scales: 1, total_formulas: 0, evidence: { status: 'yellow' },
  scores: [{
    id: 'nihss', name: 'NIHSS', version: 'NIHSS NINDS 2024', measures: 'Déficit neurológico', use: 'Uso de simulación',
    source_url: 'https://www.ninds.nih.gov/sites/default/files/documents/NIH-Stroke-Scale_updatedFeb2024_508.pdf',
    fields: items.map(([key, label, max]) => ({
      key: 'items.' + key, label, type: 'choice', optional: false,
      options: [...Array.from({ length: max + 1 }, (_, value) => ({ value, label: String(value) })), { value: 'UN', label: 'No evaluable (UN)' }],
    })),
  }],
};
const response = (data: unknown) => new Response(JSON.stringify(data));
const fields = () => Array.from(document.querySelectorAll<HTMLSelectElement>('select[data-field^="items."]'));
const mount = (element = <ClinicalScores />) => renderAt('/scores?score=nihss', [{ path: '/scores', element }], 'es');

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('renders an accessible examination and all 57 anchors beside the canonical NIHSS fields', async () => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => response(catalog));
  await mount();
  await screen.findByText(/Ayuda de exploración NIHSS en español/);
  expect(fields()).toHaveLength(items.length);
  let anchors = 0;
  for (const [index, [key, label, max]] of items.entries()) {
    const field = fields()[index]!;
    const help = nihssHelpFor('nihss', 'items.' + key)!;
    expect(field.dataset.field).toBe('items.' + key);
    expect(field).toHaveAccessibleName(label);
    expect(field).toHaveAccessibleDescription(expect.stringContaining(help.examination));
    expect(document.getElementById(field.getAttribute('aria-describedby')!)).toHaveAttribute('lang', 'es');
    expect(field).toHaveValue('');
    expect(Array.from(field.options, item => item.value)).toEqual([
      '', ...Array.from({ length: max + 1 }, (_, value) => String(value)), JSON.stringify('UN'),
    ]);
    const numeric = Array.from(field.options).slice(1, -1);
    anchors += numeric.length;
    expect(numeric.map(o => o.textContent)).toEqual(numeric.map(o => o.value + ' · ' + help.anchors[o.value]));
    const details = field.parentElement!.querySelector('details')!;
    expect(details.open).toBe(false);
    details.open = true;
    expect(within(details).getByRole('link', { name: /NINDS/ })).toHaveAttribute('href', expect.stringMatching(/March2025_508c\.pdf#page=[3-8]$/));
    expect(within(details).getByText(help.caveat)).toBeVisible();
    const un = field.options.item(field.options.length - 1);
    expect(un).toHaveTextContent(officialUN.has(key) ? 'No evaluable según el instrumento (sin total)' : 'Abstención técnica (sin total)');
  }
  expect(anchors).toBe(57);
  expect(screen.getByRole('link', { name: /desde página 10/ })).toHaveAttribute('href', expect.stringMatching(/#page=10$/));
  expect(screen.getByRole('link', { name: /desde página 13/ })).toHaveAttribute('href', expect.stringMatching(/#page=13$/));
});

it('blocks blank fields and submits the original numeric and UN values without a fabricated total', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementationOnce(async () => response(catalog))
    .mockImplementationOnce(async () => response({
      score_id: 'nihss', revision: catalog.revision, result: { id: 'nihss', status: 'untestable_item_present', total: null, display: 'Resultado sin total' },
      clinical_status: 'CLINICALLY_PENDING',
    }));
  await mount();
  await screen.findByText(/Ayuda de exploración NIHSS/);
  fireEvent.click(screen.getByRole('button', { name: 'Calcular' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('campo requerido');
  expect(fetcher).toHaveBeenCalledTimes(1);

  const expected: Record<string, number | string> = {};
  for (const field of fields()) {
    const key = field.dataset.field!;
    const value = key === 'items.2_best_gaze' ? 'UN' : 0;
    expected[key] = value;
    fireEvent.change(field, { target: { value: JSON.stringify(value) } });
  }
  fireEvent.click(screen.getByRole('button', { name: 'Calcular' }));
  const result = await screen.findByRole('region', { name: 'Resultado e interpretación' });
  expect(result).toHaveTextContent('Resultado sin total');
  expect(result).toHaveTextContent('CLINICALLY_PENDING');
  expect(JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body))).toEqual({
    score_id: 'nihss', revision: catalog.revision, values: expected,
  });
  fireEvent.click(screen.getByRole('button', { name: 'Reiniciar' }));
  for (const field of fields()) expect(field).toHaveValue('');
});

it('keeps documentary entry keyed to the canonical labels in the embedded form', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => response(catalog));
  await mount(<ClinicalScores scoreId="nihss" embedded />);
  await screen.findByText(/Ayuda de exploración NIHSS/);
  fireEvent.click(screen.getByRole('radio', { name: 'Importar PDF o analítica' }));
  fireEvent.change(screen.getByLabelText('O pegue una analítica'), {
    target: { value: '1a. Nivel de consciencia: 1\n5a. Brazo izquierdo: No evaluable (UN)' },
  });
  expect(screen.getByRole('combobox', { name: '1a. Nivel de consciencia' })).toHaveValue('1');
  expect(screen.getByRole('combobox', { name: '5a. Brazo izquierdo' })).toHaveValue(JSON.stringify('UN'));
  expect(screen.getByRole('combobox', { name: '5b. Brazo derecho' })).toHaveValue('');
  const alertness = screen.getByRole('combobox', { name: '1a. Nivel de consciencia' });
  const leftArm = screen.getByRole('combobox', { name: '5a. Brazo izquierdo' });
  const numericLabel = within(alertness).getByRole('option', { name: '1 · Despierta con estímulo leve' }).textContent;
  const abstentionLabel = within(leftArm).getByRole('option', { name: /No evaluable según el instrumento/ }).textContent;
  fireEvent.change(screen.getByLabelText('O pegue una analítica'), {
    target: { value: `1a. Nivel de consciencia: ${numericLabel}\n5a. Brazo izquierdo: ${abstentionLabel}` },
  });
  expect(alertness).toHaveValue('1');
  expect(leftArm).toHaveValue(JSON.stringify('UN'));
  expect(screen.getByRole('combobox', { name: '5b. Brazo derecho' })).toHaveValue('');
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it('shows the same NIHSS assessment in FAST with Spanish language metadata and no inferred score', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => response(catalog));
  await renderAt('/fast', [{ path: '/fast', element: <FastScoreAnswer scoreId="nihss" text="NIHSS" /> }], 'en');
  await screen.findByText(/Ayuda de exploración NIHSS/);
  expect(screen.getByText(/Ayuda de exploración NIHSS/).closest('[lang]')).toHaveAttribute('lang', 'es');
  expect(fields()).toHaveLength(items.length);
  const leftArm = screen.getByRole('combobox', { name: '5a. Left arm' });
  expect(leftArm).toHaveAccessibleDescription(expect.stringContaining('Observar 10 s'));
  expect(within(leftArm).getByRole('option', { name: '0 · Mantiene 10 s' })).toHaveAttribute('lang', 'es');
  for (const field of fields()) expect(field).toHaveValue('');
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
});
