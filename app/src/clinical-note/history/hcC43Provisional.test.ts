import { describe, expect, it } from 'vitest';
import { emptyState, integrate, makeDoc, upsertDoc } from '../integration/engine';
import { planFieldApplication } from '../integration/reports';
import { buildClinicalHistory } from './clinicalHistory';
import { renderHistory } from './historyDocument';

// C43/W1: historia libre y nota clásica conservan «provisional» y lo distinguen de un diagnóstico confirmado. Datos ficticios.
const state = (text: string) => upsertDoc(emptyState(), makeDoc({ id: 'h1', name: 'A1', kind: 'paste', text }));
const dxEntries = (text: string) => Object.values(buildClinicalHistory(state(text)).sections).flat().filter(entry => entry.section === 'diagnoses');

describe('C43/W1 · historia libre y nota clásica', () => {
  it('historia: diagnóstico provisional = no confirmado; confirmado = documentado', () => {
    expect(dxEntries('Diagnóstico provisional: neumonía adquirida en la comunidad.').map(entry => entry.certainty)).toEqual(['suspected']);
    expect(dxEntries('Diagnóstico provisional:\nNeumonía adquirida en la comunidad.').map(entry => entry.certainty)).toEqual(['suspected']);
    expect(dxEntries('Diagnóstico: neumonía adquirida en la comunidad.').map(entry => entry.certainty)).toEqual(['documented']);
  });
  it('documento de historia (es): la palabra provisional y la marca «no confirmado» son visibles', () => {
    const text = renderHistory(buildClinicalHistory(state('Diagnóstico provisional: neumonía adquirida en la comunidad.')), { language: 'es', withSources: false });
    expect(text).toContain('Diagnóstico provisional: neumonía adquirida en la comunidad.');
    expect(text).toContain('no confirmado');
  });
  it('nota clásica: el campo Problemas conserva el encabezado provisional escrito, también en línea aparte', () => {
    const empty = { chief: '', hpi: '', pmh: '', allergies: '', meds: '', exam: '', problems: '', plan: '' } as Parameters<typeof planFieldApplication>[1];
    const labels = new Proxy({}, { get: (_t, key) => String(key) }) as Parameters<typeof planFieldApplication>[2];
    const same = planFieldApplication(integrate(state('Diagnóstico provisional: neumonía adquirida en la comunidad.')), empty, labels).next.problems;
    const own = planFieldApplication(integrate(state('Diagnóstico provisional:\nNeumonía adquirida en la comunidad.')), empty, labels).next.problems;
    const confirmed = planFieldApplication(integrate(state('Diagnóstico: neumonía adquirida en la comunidad.')), empty, labels).next.problems;
    expect(same).toContain('Diagnóstico provisional: neumonía adquirida en la comunidad.');
    expect(own).toMatch(/Diagnóstico provisional: Neumonía adquirida en la comunidad\./u);
    expect(confirmed).not.toMatch(/provisional/iu);
  });
});

describe('C44 · «diagnóstico de trabajo» en la historia libre', () => {
  it('no confirmado en la historia y visible en el documento', () => {
    expect(dxEntries('Diagnóstico de trabajo: neumonía adquirida en la comunidad.').map(entry => entry.certainty)).toEqual(['suspected']);
    expect(dxEntries('Diagnóstico de trabalho: pneumonia adquirida na comunidade.').map(entry => entry.certainty)).toEqual(['suspected']);
    const text = renderHistory(buildClinicalHistory(state('Diagnóstico de trabajo: neumonía adquirida en la comunidad.')), { language: 'es', withSources: false });
    expect(text).toContain('Diagnóstico de trabajo: neumonía adquirida en la comunidad.');
    expect(text).toContain('no confirmado');
  });
});
