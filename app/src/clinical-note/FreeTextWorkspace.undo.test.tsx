import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import FreeTextWorkspace from './FreeTextWorkspace';
import { ClinicalNoteDraftProvider } from './draft';
import { TEXT_WORKSPACE_COPY } from './textWorkspaceCopy';
import type { NoteField } from './textStructuring';

const initial: Record<NoteField, string> = {
  chief: 'Motivo original', hpi: 'Historia original', pmh: '', meds: '',
  allergies: 'Entrada original', exam: '', problems: '', plan: '',
};
const applied = vi.fn();
const goExport = vi.fn();

function Fields() {
  const [current, setCurrent] = useState(initial);
  return <>
    <label>Nota: chief<input value={current.chief} readOnly /></label>
    <label>Nota: hpi<input value={current.hpi} onChange={event => setCurrent(previous => ({ ...previous, hpi: event.target.value }))} /></label>
    <FreeTextWorkspace current={current} onApply={(next, changed) => { applied(next, changed); setCurrent(next); }} onGoExport={goExport} hasIdentifier={() => false} />
  </>;
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('es');
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('reviewed final text: selective undo and visible limitations', () => {
  it('restores an untouched field and preserves a later correction, with named feedback', async () => {
    const user = userEvent.setup();
    render(<ClinicalNoteDraftProvider><Fields /></ClinicalNoteDraftProvider>);
    fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'Motivo de consulta: Motivo aplicado\nEnfermedad actual: Historia aplicada' } });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(screen.getByTestId('free-text-use-final'));
    fireEvent.change(screen.getByLabelText('Nota: hpi'), { target: { value: 'Corrección posterior del médico' } });
    await user.click(screen.getByTestId('free-text-undo-final'));
    expect(screen.getByLabelText('Nota: chief')).toHaveValue('Motivo original');
    expect(screen.getByLabelText('Nota: hpi')).toHaveValue('Corrección posterior del médico');
    expect(applied).toHaveBeenLastCalledWith(expect.objectContaining({ hpi: 'Corrección posterior del médico' }), ['chief']);
    expect(screen.getByTestId('free-text-status')).toHaveTextContent('Se ha restaurado el contenido anterior de: Motivo de consulta.');
    expect(screen.getByTestId('free-text-status')).toHaveTextContent('Se han conservado las ediciones posteriores de: Enfermedad actual.');
    expect(screen.queryByTestId('free-text-undo-final')).not.toBeInTheDocument();
  });

  it('shows unsupported blocks and an explicit empty heading even when Apply is disabled, without blocking the export route', async () => {
    const user = userEvent.setup();
    render(<ClinicalNoteDraftProvider><Fields /></ClinicalNoteDraftProvider>);
    fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'Pruebas: Resultado sintético corregido\nEvolución: Evolución sintética\nAlergias:\n' } });
    expect(screen.getByTestId('free-text-use-final')).toBeDisabled();
    const warnings = screen.getByTestId('free-text-final-warnings');
    expect(warnings).toHaveTextContent('Esta acción no sustituye estos bloques: Pruebas complementarias, Evolución.');
    expect(warnings).toHaveTextContent('la nota conserva su contenido: Alergias.');
    await user.click(screen.getByRole('button', { name: TEXT_WORKSPACE_COPY.es.goExport }));
    expect(goExport).toHaveBeenCalledOnce();
    expect(applied).not.toHaveBeenCalled();
  });

  it('localizes new review feedback in Arabic while retaining the existing workspace fallback', async () => {
    await i18n.changeLanguage('ar');
    render(<ClinicalNoteDraftProvider><Fields /></ClinicalNoteDraftProvider>);
    fireEvent.change(screen.getByTestId('free-text-final'), { target: { value: 'Tests without a heading' } });
    expect(screen.getByTestId('free-text-final-warnings')).toHaveTextContent(TEXT_WORKSPACE_COPY.ar.finalReviewTitle);
    expect(screen.getByTestId('free-text-final-warnings')).toHaveTextContent(TEXT_WORKSPACE_COPY.ar.finalIgnoredWarning.replace('{{fields}}', TEXT_WORKSPACE_COPY.ar.labels.unassigned));
    expect(screen.getByRole('button', { name: TEXT_WORKSPACE_COPY.en.goExport })).toBeInTheDocument();
  });
});
