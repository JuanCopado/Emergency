import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import ClinicalHistoryWorkspace from './ClinicalHistoryWorkspace';
import { hasLocalIdentifierLabel } from '../privacy';
import { HC02_BATCHES, P1_FULL_BATCHES } from './__fixtures__/hcCase';

beforeAll(async () => { await i18n.changeLanguage('es'); });
const addBatch = (text: string) => {
  fireEvent.change(screen.getByTestId('hc-input'), { target: { value: text } });
  fireEvent.click(screen.getByTestId('hc-add'));
};

describe('ClinicalHistoryWorkspace (HC-LIBRE)', () => {
  it('free text in batches -> structured history -> review -> export, with originals and provenance kept', () => {
    const onUseAsReport = vi.fn((text: string) => (text ? 'added' as const : 'exists' as const));
    render(<ClinicalHistoryWorkspace onUseAsReport={onUseAsReport} hasIdentifier={hasLocalIdentifierLabel} />);
    for (const batch of HC02_BATCHES) addBatch(batch);
    expect(screen.getAllByTestId('hc-batch')).toHaveLength(3);
    expect(screen.getAllByTestId('hc-original')[0]?.textContent).toBe(HC02_BATCHES[0]);
    expect(within(screen.getByTestId('hc-section-chief')).getByText(/Mujer de 79 años traída por fiebre/)).toBeTruthy();
    expect(screen.getByTestId('hc-section-tests').textContent).toContain('Creatinina: 1,9 mg/dL');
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
    expect(sent).toContain('Creatinina: 1,9 mg/dL (ref. aportada 0,7–1,2; por encima del intervalo aportado)');
    // A new batch changes the version: the review is invalidated, naming only the sections that changed.
    addBatch('Plan: ingreso en medicina interna.');
    expect(screen.getByTestId('hc-review-invalid').textContent).toContain('Plan, interconsultas y destino documentado');
    expect(screen.getByTestId('hc-review-invalid').textContent).not.toContain('Pruebas complementarias');
    expect((screen.getByTestId('hc-use-report') as HTMLButtonElement).disabled).toBe(true);
  });

  it('P1: the panel marks stopped medication and unconfirmed findings, and asks about the contradictory drug', () => {
    render(<ClinicalHistoryWorkspace />);
    for (const batch of P1_FULL_BATCHES) addBatch(batch);
    const meds = within(screen.getByTestId('hc-section-allergies_meds'));
    expect(meds.getByText('Suspendió el apixabán hace 4 días por gingivorragia.').parentElement?.textContent).toContain('(Medicación previa o suspendida, no actual)');
    expect(meds.getByText('apixabán 5 mg cada 12 h').parentElement?.textContent).not.toContain('no actual');
    expect(within(screen.getByTestId('hc-section-hpi')).getByText(/Posible síncope/).parentElement?.textContent).toContain('(no confirmado)');
    expect(screen.getByTestId('hc-conflicts').textContent).toContain('apixabán: consta como medicación habitual y como suspendido');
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
