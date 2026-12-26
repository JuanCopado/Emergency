import {wireValues} from './numeric-transport-oracle';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PediatricOutpatient from '../pages/PediatricOutpatient';
import { findRegimen, pediatricCatalog, type Fields } from '../pediatrics/catalog';
import { ageRestriction, calculatePlan, checkedHistory, confirmedBatch as structuredConfirmedBatch, curatedPlanGroups, defaultAntipyretics, parsePlanAge, patientNumberFields, planLines, planReviewable,
  sharedFacts, snapshotPlan as structuredSnapshotPlan, type Answers, type Line } from '../pediatrics/batchPlan';
import { renderAt } from './render';

const amoxicillin = 'amoxicillin-aom';
const ibuprofen = 'ibuprofen-pain-fever-home';
const paracetamol = 'paracetamol-pain-fever-home';
const text = (value: string) => value;
const context: Answers = { age_months: '60', actual_weight_kg: '15', allergies_status: 'none',
  active_medications_status: 'list', active_medications: 'Registro literal A, Registro literal B' };
const line = (id: string, values: Answers = {}): Line => ({ regimen: findRegimen(id)!, indicated: true, values });

function answer(body: unknown, status = 200) {
  return { status, ok: status >= 200 && status < 300, json: async () => body } as Response;
}

function mockCalculation(regimen_id: string, additions: Fields = {}, alerts: unknown[] = [], status = 'OK') {
  return { blocked: false, result: { regimen_id, status: 'calculated', dose_mg: 12.34, ...additions },
    safety: { prescription_status: status, alerts } };
}

afterEach(() => vi.restoreAllMocks());

describe('canonical batch request projection', () => {
  it('offers 25 unique canonical alternatives in 11 groups while retaining the 89-record catalogue', () => {
    expect(curatedPlanGroups).toHaveLength(11);
    const ids = curatedPlanGroups.flatMap(group => [...group.ids]);
    expect(new Set(ids).size).toBe(25);
    expect(ids.every(findRegimen)).toBe(true);
    expect(pediatricCatalog.regimens).toHaveLength(89);
  });

  it('projects the same patient once and includes all other selections in both orders', () => {
    for (const rows of [[line(amoxicillin), line(ibuprofen)], [line(ibuprofen), line(amoxicillin)]]) {
      const snapshots = snapshotPlan(rows, { ...context, dehydrated: 'no' }, text);
      const antibiotic = snapshots.find(row => row.regimen.id === amoxicillin)?.body.patient;
      const pain = snapshots.find(row => row.regimen.id === ibuprofen)?.body.patient;
      expect(antibiotic).toEqual({
        age_months: 60, actual_weight_kg: 15, allergies: [], active_medications: ['Registro literal A', 'Registro literal B', 'ibuprofen'],
      });
      expect(pain).toEqual({
        age_months: 60, actual_weight_kg: 15, allergies: [], dehydrated: false,
        active_medications: ['Registro literal A', 'Registro literal B', 'amoxicillin'],
      });
    }
  });

  it('requires explicit ideal weight only for the registered exception, with separate cotejo when different', () => {
    expect(() => snapshotPlan([line(paracetamol)], context, text)).toThrow(/peso ideal explícito/);
    expect(() => snapshotPlan([line(paracetamol)], { ...context, age_months: '12', actual_weight_kg: '9' }, text)).toThrow(/peso ideal explícito/);
    expect(() => snapshotPlan([line(paracetamol)], { ...context, ideal_weight_kg: '14' }, text)).toThrow(/Coteja/);
    const rows = snapshotPlan([line(amoxicillin), line(paracetamol)], { ...context, ideal_weight_kg: '14', weight_reviewed: 'yes' }, text);
    expect(rows[0]?.body.patient).not.toHaveProperty('ideal_weight_kg');
    expect(rows[1]?.body.patient).toMatchObject({ age_months: 60, actual_weight_kg: 15, ideal_weight_kg: 14 });
  });

  it('preserves explicit false eligibility, consolidates identical risks, and refuses empty/duplicate selections', () => {
    const cefalexin = line('cefalexin-gas-sore-throat-nonimmediate-penicillin-allergy');
    const azithromycin = line('azithromycin-gas-sore-throat-immediate-beta-lactam-allergy');
    const facts = sharedFacts([cefalexin, azithromycin]);
    expect(facts.get('immediate_or_severe_beta_lactam_allergy')?.map(item => item.equals)).toEqual([false, true]);
    expect(facts.get('suspected_sepsis')).toHaveLength(1);
    expect(snapshotPlan([cefalexin], { ...context, immediate_or_severe_beta_lactam_allergy: 'no' }, text)[0]?.body.patient)
      .toHaveProperty('immediate_or_severe_beta_lactam_allergy', false);
    expect(snapshotPlan([azithromycin], context, text)[0]?.body.patient)
      .not.toHaveProperty('immediate_or_severe_beta_lactam_allergy');
    expect(() => snapshotPlan([], context, text)).toThrow(/al menos una/);
    expect(() => snapshotPlan([line(amoxicillin), line('amoxicillin-cap-outpatient')], context, text)).toThrow(/duplicados/);
    expect(() => snapshotPlan([line(amoxicillin), line('phenazone-lidocaine-aom-pain')], context, text)).toThrow(/pauta principal/);
    expect(() => snapshotPlan([{ ...line(amoxicillin), indicated: false }], context, text)).toThrow(/indicación/);
  });

  it('distinguishes confirmed absence, explicitly listed ingredients and unreviewed data', () => {
    for (const entry of ['', 'no', 'no.', '--', 'N/A', 'desconocido', 'no consta', 'Ninguna conocida'])
      expect(checkedHistory({ allergies_status: 'list', allergies: entry }, 'allergies')).toBeUndefined();
    expect(checkedHistory({ allergies: 'Ingrediente A' }, 'allergies')).toBeUndefined();
    expect(checkedHistory({ allergies_status: 'none' }, 'allergies')).toEqual([]);
    expect(checkedHistory({ allergies_status: 'list', allergies: 'Marca desconocida, Ingrediente no normalizado' }, 'allergies'))
      .toEqual(['Marca desconocida', 'Ingrediente no normalizado']);
    expect(() => snapshotPlan([line(amoxicillin)], { ...context, active_medications: 'no' }, text)).toThrow(/por separado/);
  });

  it('abstains from the disputed twelve-month option and preserves canonical age boundaries', () => {
    const disputed = findRegimen('ciprofloxacin-aoe-ge1y-intact-tm')!;
    expect(parsePlanAge('')).toBeNull();
    expect(parsePlanAge('0')).toBe(0);
    expect(parsePlanAge('216')).toBeNull();
    expect(ageRestriction(disputed, 12)).toMatch(/>1 año/);
    expect(ageRestriction(disputed, 13)).toBe('');
    expect(ageRestriction(findRegimen('ciprofloxacin-dexamethasone-aoe-ge1y')!, 12)).toBe('');
    const younger = findRegimen('cetirizine-urticaria-6to11mo')!;
    expect([5, 6, 11, 12].map(age => Boolean(ageRestriction(younger, age)))).toEqual([true, false, false, true]);
  });

  it('omits unconfirmed or external concentrations until the exact product checks are satisfied', () => {
    const body = (values: Answers) => snapshotPlan([line(ibuprofen, values)], context, text)[0]?.body;
    expect(body({ concentration: '20' })).not.toHaveProperty('product');
    expect(body({ concentration: '20', product_selection: 'external', product_verified: 'yes' })).not.toHaveProperty('product');
    expect(body({ concentration: '20', product_verified: 'yes' })).toHaveProperty('product', {
      concentration_mg_per_ml: 20, external_concentration_verified: false,
    });
    expect(body({ concentration: '21', product_selection: 'external', product_verified: 'yes', external_verified: 'yes' }))
      .toHaveProperty('product', { concentration_mg_per_ml: 21, external_concentration_verified: true });
  });

  it('keeps external preferences separate from the registry and omits product until the exact sheet is checked', () => {
    const otitis = planLines('middle', amoxicillin, [], {});
    const throat = planLines('gas', 'amoxicillin-gas-sore-throat-adherence', [], {});
    const pain = planLines('pain', '', [paracetamol, ibuprofen], {});
    expect(otitis[0]?.values).toMatchObject({ concentration: '100', product_selection: 'preferred-external' });
    expect(throat[0]?.values).toMatchObject({ concentration: '100', product_selection: '100' });
    expect(pain.map(row => row.values.concentration)).toEqual(['40', '20']);
    expect(() => confirmedBatch(otitis, context, false, text)).toThrow(/antes de calcular/);
    expect(() => confirmedBatch(otitis, { ...context, requires_admission: 'unknown' }, true, text)).toThrow(/pendientes/);
    const confirmed = confirmedBatch(otitis, context, true, text)[0]?.body;
    expect(confirmed?.patient).toMatchObject({ requires_admission: false, clinically_unstable: false });
    expect(confirmed).not.toHaveProperty('product');
    expect(confirmedBatch(otitis, context, true, text, true)[0]?.body.product)
      .toEqual({ concentration_mg_per_ml: 100, external_concentration_verified: true });
    const recorded = planLines('middle', amoxicillin, [], { [amoxicillin]: { concentration: '50', product_selection: '50' } });
    expect(confirmedBatch(recorded, context, true, text)[0]?.body.product)
      .toEqual({ concentration_mg_per_ml: 50, external_concentration_verified: false });
    expect(() => confirmedBatch(pain, { ...context, ideal_weight_kg: '14' }, true, text)).toThrow(/pendientes/);
    const onlyPain = confirmedBatch(pain, { ...context, ideal_weight_kg: '14', ibuprofen_age_weight_product_checked:'yes' }, true, text);
    expect(onlyPain[0]?.body.patient).toHaveProperty('home_analgesia_antipyresis_appropriate', true);
    expect(onlyPain[0]?.body).not.toHaveProperty('product');
    const influenza = planLines('influenza', 'oseltamivir-influenza-ge1y', [], {});
    expect(() => confirmedBatch(influenza, context, true, text)).toThrow(/pendientes/);
    const exception = confirmedBatch(otitis, { ...context, requires_admission: 'yes' }, true, text)[0]?.body;
    expect(exception?.patient).toHaveProperty('requires_admission', true);
  });

  it('defaults only the eligible compatible antipyretics for each age and indication', () => {
    expect(defaultAntipyretics('middle', 60)).toEqual([paracetamol, ibuprofen]);
    expect(defaultAntipyretics('pain', 2)).toEqual([]);
    expect(defaultAntipyretics('pain', 3)).toEqual([paracetamol]);
    expect(defaultAntipyretics('urticaria', 60)).toEqual([paracetamol]);
    expect(defaultAntipyretics('middle', 0)).toEqual([]);
    expect(defaultAntipyretics('middle', null)).toEqual([]);
  });

  it('keeps the registry NSAID caution in the urticaria plan and asks for its separate review', () => {
    for (const [id, age] of [['cetirizine-urticaria-6to11mo', '8'], ['cetirizine-urticaria-ge1y', '60']] as const) {
      expect(() => snapshotPlan([line(id), line(ibuprofen)], { ...context, age_months: age }, text)).toThrow(/precaución sobre AINE/);
      expect(snapshotPlan([line(id)], { ...context, age_months: age }, text)).toHaveLength(1);
    }
  });

  it('asks for one renal measurement even when both the value gate and organ rule need it', () => {
    for (const id of ['nitrofurantoin-cystitis-nice-3d', 'nitrofurantoin-cystitis-smpc-7d']) {
      const regimen = findRegimen(id)!;
      expect(patientNumberFields(regimen, { known_renal_impairment: 'yes' }).filter(field => field === 'egfr_mL_min')).toHaveLength(1);
      expect(snapshotPlan([line(id)], { ...context, known_renal_impairment: 'yes', egfr_mL_min: '90' }, text)[0]?.body.patient)
        .toHaveProperty('egfr_mL_min', 90);
    }
  });
});

describe('batch result states', () => {
  it('retains HTTP 200 STOP by regimen and errors separately, without retry or a reviewable plan', async () => {
    const stop = { severity: 'STOP', code: 'SYNTHETIC', message: 'Bloqueo sintético', action: 'Revisar' };
    const fetcher = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(answer({ blocked: true, safety: { prescription_status: 'BLOCKED', alerts: [stop] } }))
      .mockResolvedValueOnce(answer({ error: 'Revisión caducada' }, 409));
    const snapshot = snapshotPlan([line(amoxicillin), line(ibuprofen)], context, text);
    const rows = await calculatePlan(snapshot, new AbortController().signal);
    expect(rows[0]?.response?.safety.alerts).toEqual([stop]);
    expect(rows[1]?.error).toBe('Revisión caducada');
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(planReviewable(rows)).toBe(false);
  });

  it('bounds a stalled line, aborts the request, and preserves a sibling result', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch')
      .mockImplementationOnce(() => new Promise(() => {}))
      .mockResolvedValueOnce(answer(mockCalculation(ibuprofen)));
    const rows = await calculatePlan(snapshotPlan([line(amoxicillin), line(ibuprofen)], context, text), new AbortController().signal, 20);
    expect(rows[0]?.error).toMatch(/tiempo de espera/);
    expect(fetcher.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    expect(rows[1]?.response?.result?.regimen_id).toBe(ibuprofen);
    expect(planReviewable(rows)).toBe(false);
  });

  it('fail-closes on a mismatched regimen or an incomplete API envelope', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(answer(mockCalculation(ibuprofen)))
      .mockResolvedValueOnce(answer({ blocked: false, result: { regimen_id: ibuprofen, status: 'calculated' } }));
    const rows = await calculatePlan(snapshotPlan([line(amoxicillin), line(ibuprofen)], context, text), new AbortController().signal);
    expect(rows.every(row => row.error?.includes('incompleta'))).toBe(true);
  });

  it('rejects an apparently successful oral result with volume but without dose and a topical result without source instructions', async () => {
    const topical = 'mupirocin-localized-impetigo';
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(answer({ ...mockCalculation(amoxicillin), result: {
        regimen_id: amoxicillin, status: 'calculated', volume_per_dose: { exact_ml: 0.125, concentration_mg_per_ml: 50 },
      } }))
      .mockResolvedValueOnce(answer(mockCalculation(topical)));
    const signal = new AbortController().signal;
    const oral = await calculatePlan(snapshotPlan([line(amoxicillin)], context, text), signal);
    const local = await calculatePlan(snapshotPlan([line(topical)], context, text), signal);
    const rows = [...oral, ...local];
    expect(rows.every(row => row.error?.includes('incompleta'))).toBe(true);
    expect(planReviewable(rows)).toBe(false);
  });
});

const change = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const baseUi = async () => {
  await renderAt('/pediatrics?plan=otitis', [{ path: '/pediatrics', element: <PediatricOutpatient /> }], 'es');
  change(screen.getByLabelText('Edad en meses'), '60');
  change(screen.getByLabelText('Peso real (kg)'), '15');
  change(screen.getByLabelText('Alergias'), 'none');
  change(screen.getByLabelText('Medicación actual'), 'none');
};
const selectOtitis = (keepPreferences = false) => {
  change(screen.getByLabelText('Patología o indicación'), 'middle');
  fireEvent.click(screen.getByRole('radio', { name: /^amoxicilina$/i }));
  if (!keepPreferences) {
    fireEvent.click(screen.getByRole('checkbox', { name: /^paracetamol$/i }));
    fireEvent.click(screen.getByRole('checkbox', { name: /^ibuprofeno$/i }));
    change(within(screen.getByRole('group', { name: /^amoxicilina$/i })).getByLabelText(/Presentación exacta/), '50');
  }
};
const calculate = () => fireEvent.click(screen.getByRole('button', { name: 'Calcular seleccionados' }));
const confirmContext = () => screen.getByRole('checkbox', { name: /He valorado la idoneidad ambulatoria/ });

describe('plan through the development entry point', () => {
  it('sends three reciprocal lines after one confirmation, labels PRN, and clears results when the product changes', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const input = wireValues(JSON.parse(String(init?.body)));
      const isPain = input.regimen_id !== amoxicillin;
      return answer(mockCalculation(input.regimen_id, { volume_per_dose: {
        exact_ml: 0.123, concentration_mg_per_ml: input.product.concentration_mg_per_ml,
      }, total_doses: 5,
        estimated_total_course_ml: 0.615, frequency: isPain ? 'as needed' : 'source frequency' }));
    });
    await baseUi();
    expect(screen.getByRole('button', { name: 'Calcular seleccionados' })).toBeDisabled();
    selectOtitis(true);
    change(screen.getByLabelText(/verificado edad, peso y producto para el ibuprofeno/i), 'yes');
    expect(screen.getByRole('checkbox', { name: /^ibuprofeno$/i })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /^paracetamol$/i })).toBeChecked();
    const antibiotic = within(screen.getByRole('group', { name: /^amoxicilina$/i }));
    const pain = within(screen.getByRole('group', { name: /^ibuprofeno$/i }));
    const parac = within(screen.getByRole('group', { name: /^paracetamol$/i }));
    expect(antibiotic.getByLabelText(/Presentación exacta/)).toHaveValue('preferred-external');
    expect(antibiotic.getByLabelText(/Concentración de la presentación externa/)).toHaveValue('100');
    expect(pain.getByLabelText(/Presentación exacta/)).toHaveValue('20');
    expect(parac.getByLabelText(/Presentación exacta/)).toHaveValue('preferred-external');
    expect(parac.getByLabelText(/Concentración de la presentación externa/)).toHaveValue('40');
    const external = screen.getByLabelText(/He comprobado los envases y las fichas técnicas/);
    expect(external).not.toBeChecked();
    fireEvent.click(external);
    change(pain.getByLabelText(/Duración elegida/), '2');
    change(parac.getByLabelText(/Duración elegida/), '2');
    expect(screen.getByLabelText('Peso ideal explícito (kg)')).toHaveValue('');
    change(screen.getByLabelText('Peso ideal explícito (kg)'), '14');
    expect(screen.getByText('Precauciones y excepciones')).toBeVisible();
    expect(screen.getByText(/¿Requiere ingreso\?/)).not.toBeVisible();
    calculate();
    expect(fetcher).not.toHaveBeenCalled();
    fireEvent.click(confirmContext());
    calculate();
    await screen.findByRole('table', { name: 'Cálculos de las pautas elegidas' });
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(fetcher.mock.calls.map(([, init]) => wireValues(JSON.parse(String(init?.body)))).map(body => [
      body.regimen_id, body.patient.active_medications, body.source_revision,
    ])).toEqual([
      [amoxicillin, ['paracetamol', 'ibuprofen'], pediatricCatalog.source_revision],
      [paracetamol, ['amoxicillin', 'ibuprofen'], pediatricCatalog.source_revision],
      [ibuprofen, ['amoxicillin', 'paracetamol'], pediatricCatalog.source_revision],
    ]);
    expect(screen.getAllByText('Máximo teórico si se usa a demanda')).toHaveLength(2);
    expect(screen.getAllByText(/evita administrarlos a la vez/)).toHaveLength(2);
    expect(within(screen.getByRole('table')).queryByText(/envases/)).not.toBeInTheDocument();
    change(antibiotic.getByLabelText(/Presentación exacta/), 'external');
    expect(confirmContext()).not.toBeChecked();
    expect(external).not.toBeChecked();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('aborts and discards old results when the age or the inclusion changes while requests are pending', async () => {
    let resolve!: (response: Response) => void;
    const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise(done => { resolve = done; }));
    await baseUi();
    selectOtitis();
    fireEvent.click(confirmContext());
    calculate();
    expect(fetcher).toHaveBeenCalledTimes(1);
    change(screen.getByLabelText('Edad en meses'), '61');
    expect(fetcher.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    await act(async () => resolve(answer(mockCalculation(amoxicillin))));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Calcular seleccionados' })).toBeDisabled();
    expect(screen.getByLabelText('Medicación actual')).toHaveValue('none');
  });

  it('keeps excluded alternatives mutually exclusive and visibly abstains at the exact edge', async () => {
    await baseUi();
    selectOtitis();
    expect(screen.getByRole('radio', { name: /(?:fenazona|phenazone)/i })).toBeDisabled();
    fireEvent.click(within(screen.getByRole('group', {name:'Antibiótico · solo si está indicado'})).getByRole('button',{name:'Quitar selección de este grupo'}));
    fireEvent.click(screen.getByRole('radio', { name: /(?:fenazona|phenazone)/i }));
    expect(screen.getByRole('radio', { name: /^amoxicilina$/i })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: /(?:fenazona|phenazone)/i })).toBeChecked();
    change(screen.getByLabelText('Edad en meses'), '12');
    change(screen.getByLabelText('Patología o indicación'), 'external');
    expect(screen.getByText(/A los 12 meses.*la posología incluye un año/)).toBeVisible();
    expect(screen.getByRole('radio', { name: /^ciprofloxacin 2 mg\/mL ear/i })).toBeDisabled();
    expect(screen.getByRole('radio', { name: /dexamet(?:h)?ason[ae]/i })).toBeEnabled();
  });

  it('clears analgesia on a group change and disables only the cited NSAID in urticaria', async () => {
    await baseUi();
    selectOtitis();
    fireEvent.click(screen.getByRole('checkbox', { name: /^ibuprofeno$/i }));
    expect(screen.getByRole('checkbox', { name: /^ibuprofeno$/i })).toBeChecked();
    change(screen.getByLabelText('Patología o indicación'), 'urticaria');
    expect(screen.getByLabelText('Peso real (kg)')).toHaveValue('15');
    expect(screen.queryByRole('checkbox', { name: /^ibuprofeno$/i })).not.toBeInTheDocument();
    const eligible = screen.getAllByRole('radio', { name: /^cetirizin[ae]$/i }).find(radio => !(radio as HTMLInputElement).disabled);
    expect(eligible).toBeDefined();
    if (eligible) fireEvent.click(eligible);
    expect(screen.queryByRole('checkbox', { name: /^ibuprofeno$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /^paracetamol$/i })).not.toBeInTheDocument();
  });

  it('revalidates the reviewed snapshot and blocks PDF if safety changed', async () => {
    const result = { volume_per_dose: { exact_ml: 0.125, concentration_mg_per_ml: 50 } };
    const approved = mockCalculation(amoxicillin, result);
    const caution = { severity: 'ALERT', code: 'SYNTHETIC', message: 'Aviso distinto', action: 'Revisar' };
    const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(answer(approved))
      .mockResolvedValueOnce(answer(mockCalculation(amoxicillin, result, [caution], 'REVIEW_REQUIRED')));
    const print = vi.spyOn(window, 'print').mockImplementation(() => {
      expect(document.querySelector('.family-sheet')).not.toBeNull();
    });
    await baseUi();
    selectOtitis();
    fireEvent.click(confirmContext());
    calculate();
    await screen.findByRole('table');
    fireEvent.click(screen.getByRole('button', { name: /Validar plan completo/ }));
    expect(document.querySelector('.family-sheet')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Imprimir o guardar/ }));
    await screen.findByText(/El resultado o las alertas cambiaron/);
    expect(print).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Imprimir o guardar/ })).not.toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[0]?.[1]?.body).toBe(fetcher.mock.calls[1]?.[1]?.body);
    expect(document.querySelector('.family-sheet')).toBeNull();
  });

  it('prints complete medication detail, sources and review context without collapsible sections', async () => {
    const result = { volume_per_dose: { exact_ml: 0.125, concentration_mg_per_ml: 50 },
      administration: 'Instrucción de administración sintética', source: 'Fuente sintética',
      source_url: 'https://example.invalid/source', cautions: ['Precaución sintética'] };
    const alert = { severity: 'ALERT', message: 'Aviso sintético', action: 'Revisar' };
    const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer(mockCalculation(amoxicillin, result, [alert], 'REVIEW_REQUIRED')));
    let captured: HTMLElement | undefined;
    const print = vi.spyOn(window, 'print').mockImplementation(() => {
      captured = document.querySelector<HTMLElement>('.family-sheet')?.cloneNode(true) as HTMLElement | undefined;
    });
    await baseUi();
    selectOtitis();
    fireEvent.click(confirmContext());
    calculate();
    await screen.findByRole('table');
    fireEvent.click(screen.getByRole('button', { name: /Validar plan completo/ }));
    fireEvent.click(screen.getByRole('button', { name: /Imprimir o guardar/ }));
    await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(captured?.querySelector('details')).toBeNull();
    expect(captured?.querySelector('.family-sheet__overview thead')).toHaveTextContent('SIMULACIÓN · NO USAR EN PACIENTES');
    expect(captured?.querySelector('.family-sheet__detail')).toHaveTextContent('Medidas de apoyo y seguimiento');
    const details = captured?.querySelector('.family-sheet__chapter .family-sheet__detail');
    expect(details?.querySelector('thead')).toHaveTextContent(/SIMULACIÓN.*amoxicilina.*Edad en meses 60.*15/i);
    expect(details?.querySelector('tbody')).toHaveTextContent('Fuente sintética');
    expect(details?.querySelector('tbody')).toHaveTextContent('https://example.invalid/source');
    expect(details?.querySelector('tbody')).toHaveTextContent('Precaución sintética');
    expect(details?.querySelector('tbody')).toHaveTextContent('Aviso sintético');
    const administration = [...(details?.querySelectorAll('tr') ?? [])].find(row => row.textContent?.includes('Administración / alimentos'));
    expect(administration).toHaveTextContent('Instrucción de administración sintética');
  });

  it('does not mount plan in the embedded panel', async () => {
    await renderAt('/pediatrics?plan=otitis', [{ path: '/pediatrics', element: <PediatricOutpatient embedded /> }], 'es');
    await waitFor(() => expect(screen.getByLabelText('Pautas disponibles')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /Plan pediátrico por patología/ })).not.toBeInTheDocument();
  });
});

const snapshotPlan:typeof structuredSnapshotPlan=(...args)=>wireValues(structuredSnapshotPlan(...args));
const confirmedBatch:typeof structuredConfirmedBatch=(...args)=>wireValues(structuredConfirmedBatch(...args));
