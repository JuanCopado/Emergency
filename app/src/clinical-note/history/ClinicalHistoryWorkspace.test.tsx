import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import ClinicalHistoryWorkspace from './ClinicalHistoryWorkspace';
import { hasLocalIdentifierLabel } from '../privacy';
import { HC02_BATCHES as ORIGINAL_HC02, P1_FULL_BATCHES as ORIGINAL_P1 } from './__fixtures__/hcCase';

const canonicalFixture=(text:string)=>text.replace(/(\d),(?=\d)/g,'$1.');
const HC02_BATCHES=ORIGINAL_HC02.map(canonicalFixture),P1_FULL_BATCHES=ORIGINAL_P1.map(canonicalFixture);
beforeAll(async () => { await i18n.changeLanguage('es'); });
const addBatch = (text: string) => {
  fireEvent.change(screen.getByTestId('hc-input'), { target: { value: text } });
  fireEvent.click(screen.getByTestId('hc-add'));
};

describe('ClinicalHistoryWorkspace (HC-LIBRE)', () => {
  it('a direct identifier label shows the privacy notice with the warn token (Work 7677565564)', () => {
    render(<ClinicalHistoryWorkspace onUseAsReport={vi.fn(() => 'added' as const)} hasIdentifier={hasLocalIdentifierLabel} />);
    fireEvent.change(screen.getByTestId('hc-input'), { target: { value: 'NHC: 000000\nDolor torácico.' } });
    const notice = screen.getByText(/etiqueta de identificador directo/);
    expect(notice.getAttribute('role')).toBe('status');
    expect(notice.className).toMatch(/(^|\s)text-warn(\s|$)/);
    fireEvent.change(screen.getByTestId('hc-input'), { target: { value: 'Dolor torácico.' } });
    expect(screen.queryByText(/etiqueta de identificador directo/)).toBeNull();
  });

  it('free text in batches -> structured history -> review -> export, with originals and provenance kept', () => {
    const onUseAsReport = vi.fn((text: string) => (text ? 'added' as const : 'exists' as const));
    render(<ClinicalHistoryWorkspace onUseAsReport={onUseAsReport} hasIdentifier={hasLocalIdentifierLabel} />);
    for (const batch of HC02_BATCHES) addBatch(batch);
    expect(screen.getAllByTestId('hc-batch')).toHaveLength(3);
    expect(screen.getAllByTestId('hc-original')[0]?.textContent).toBe(HC02_BATCHES[0]);
    expect(within(screen.getByTestId('hc-section-chief')).getByText(/Mujer de 79 años traída por fiebre/)).toBeTruthy();
    expect(screen.getByTestId('hc-section-tests').textContent).toContain('Creatinina: 1.9 mg/dL');
    // Provenance of an entry is shown on demand.
    const chief = within(screen.getByTestId('hc-section-chief'));
    fireEvent.click(chief.getByText('Fuente'));
    expect(chief.getByTestId('hc-source').textContent).toContain('aportación 2');
    // Export is gated by the review of the current version.
    expect((screen.getByTestId('hc-use-report') as HTMLButtonElement).disabled).toBe(true);
    // Serial BP (92/54 at triage, 108/62 at 2 h) is an open critical item: review stays blocked until the clinician confirms one.
    expect((screen.getByTestId('hc-reviewed') as HTMLInputElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('hc-reviewed'));
    fireEvent.click(screen.getByTestId('hc-use-report'));
    expect(onUseAsReport).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByTestId('hc-recon-confirm-bp').find(button => button.textContent?.includes('108/62'))!);
    expect(screen.queryByTestId('hc-review-recon-blocked')).toBeNull();
    fireEvent.click(screen.getByTestId('hc-reviewed'));
    fireEvent.click(screen.getByTestId('hc-use-report'));
    expect(onUseAsReport).toHaveBeenCalledTimes(1);
    const sent = onUseAsReport.mock.calls[0]?.[0] ?? '';
    expect(sent).toContain('1. DATOS IDENTIFICATIVOS Y DEMOGRÁFICOS');
    expect(sent).toContain('Creatinina: 1.9 mg/dL (ref. aportada 0.7–1.2; por encima del intervalo aportado)');
    // A new batch changes the version: the review is invalidated, naming only the sections that changed.
    addBatch('Plan: ingreso en medicina interna.');
    expect(screen.getByTestId('hc-review-invalid').textContent).toContain('Plan, interconsultas y destino documentado');
    expect(screen.getByTestId('hc-review-invalid').textContent).not.toContain('Pruebas complementarias');
    expect(screen.getByTestId('hc-review-invalid').className).toMatch(/(^|\s)text-warn(\s|$)/);
    expect((screen.getByTestId('hc-use-report') as HTMLButtonElement).disabled).toBe(true);
  });

  it('HC-WITHDRAW-01: withdrawing the only batch keeps it listed as withdrawn and recoverable, and restoring it invalidates the review', () => {
    const onUseAsReport = vi.fn((text: string) => (text ? 'added' as const : 'exists' as const));
    render(<ClinicalHistoryWorkspace onUseAsReport={onUseAsReport} />);
    const only = 'Motivo de consulta: fiebre de 2 días.';
    addBatch(only);
    fireEvent.click(screen.getByTestId('hc-reviewed'));
    expect((screen.getByTestId('hc-use-report') as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByTestId('hc-withdraw'));
    expect(screen.queryAllByTestId('hc-batch')).toHaveLength(0);
    // The withdrawn batch stays registered as withdrawn, with an accessible action to recover it.
    expect(screen.getByTestId('hc-withdrawn').textContent).toContain('Retiradas (recuperables)');
    const restoreButton = screen.getByTestId('hc-restore');
    expect(restoreButton.getAttribute('aria-label')).toContain(only);
    expect((screen.getByTestId('hc-use-report') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(restoreButton);
    expect(screen.queryByTestId('hc-withdrawn')).toBeNull();
    expect(screen.getAllByTestId('hc-batch')).toHaveLength(1);
    expect(screen.getByTestId('hc-original').textContent).toBe(only);
    const chief = within(screen.getByTestId('hc-section-chief'));
    fireEvent.click(chief.getByText('Fuente'));
    expect(chief.getByTestId('hc-source').textContent).toContain('aportación 1');
    // The earlier review never carries over to the restored history: it must be reviewed again.
    expect((screen.getByTestId('hc-use-report') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('hc-use-report'));
    expect(onUseAsReport).not.toHaveBeenCalled();
  });

  it('HC-WITHDRAW-01: a restored batch returns to its original position, so its batch number and temporality are kept', () => {
    render(<ClinicalHistoryWorkspace />);
    for (const batch of HC02_BATCHES) addBatch(batch);
    const chiefSource = () => {
      const chief = within(screen.getByTestId('hc-section-chief'));
      if (!chief.queryByTestId('hc-source')) fireEvent.click(chief.getByText('Fuente'));
      return chief.getByTestId('hc-source').textContent;
    };
    expect(chiefSource()).toContain('aportación 2');
    fireEvent.click(screen.getAllByTestId('hc-withdraw')[0]!);
    expect(screen.getAllByTestId('hc-batch')).toHaveLength(2);
    fireEvent.click(screen.getByTestId('hc-restore'));
    // Restored as batch 1 (not appended as the newest batch), so later batches keep their numbers.
    expect(screen.getAllByTestId('hc-original').map(node => node.textContent)).toEqual([...HC02_BATCHES]);
    expect(chiefSource()).toContain('aportación 2');
  });

  it('P1: the panel marks stopped medication and unconfirmed findings, and asks about the contradictory drug', () => {
    render(<ClinicalHistoryWorkspace />);
    for (const batch of P1_FULL_BATCHES) addBatch(batch);
    const meds = within(screen.getByTestId('hc-section-allergies_meds'));
    expect(meds.getByText('Suspendió el apixabán hace 4 días por gingivorragia.').parentElement?.textContent).toContain('(Medicación previa o suspendida, no actual)');
    expect(meds.getByText('apixabán 5 mg cada 12 h').parentElement?.textContent).not.toContain('no actual');
    expect(within(screen.getByTestId('hc-section-hpi')).getByText(/Posible síncope/).parentElement?.textContent).toContain('(no confirmado)');
    expect(screen.getByTestId('hc-conflicts').textContent).toContain('apixabán: consta como medicación habitual y como suspendido');
    // Work 7677565564: the conflict alert uses the defined `warn` token (Tailwind drops `warning`).
    expect(screen.getByTestId('hc-conflicts').className).toMatch(/(^|\s)border-warn(\s|$)/);
    expect((screen.getByTestId('hc-final') as HTMLTextAreaElement).value).toContain('¿Toma actualmente apixabán?');
    expect(screen.queryByTestId('hc-unclassified')).toBeNull();
    const background = within(screen.getByTestId('hc-section-background'));
    expect(background.getByText('Madre con cáncer de mama.').parentElement?.textContent).toContain('(Antecedentes familiares)');
    expect(background.getByText('hipertensión arterial, fibrilación auricular').parentElement?.textContent).not.toContain('familiares');
  });

  it('keeps the clinician final text when the structure changes and warns instead of overwriting', () => {
    render(<ClinicalHistoryWorkspace />);
    addBatch('Acude por mareo desde esta mañana.');
    const final = screen.getByTestId('hc-final') as HTMLTextAreaElement;
    fireEvent.change(final, { target: { value: `${final.value}\nNota del médico.` } });
    addBatch('Peso 70 kg.');
    expect((screen.getByTestId('hc-final') as HTMLTextAreaElement).value).toContain('Nota del médico.');
    expect(screen.getByTestId('hc-stale').textContent).toContain('Exploración física y constantes');
  });
});
