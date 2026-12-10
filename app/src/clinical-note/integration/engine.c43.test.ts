import { describe, expect, it } from 'vitest';
import { emptyState, integrate, makeDoc, upsertDoc } from './engine';

// C43 (E2E relevo OpenCode, caso ficticio): «Diagnóstico provisional:» no era un encabezado reconocido y el diagnóstico
// quedaba dentro de Exploración física, con «Diagnósticos documentados» vacío. Solo cambia el apartado donde se muestra
// un fragmento literal ya existente; no se infiere ningún dato.
const CASE = 'Varón de 52 años. Motivo de consulta: fiebre, tos y disnea de 3 días de evolución. Alergias medicamentosas: no conocidas. Constantes: PA 124/76 mmHg, FC 108 lpm, FR 24 rpm, SpO2 92 % basal, temperatura 38,2 °C. Peso 80 kg. Exploración: crepitantes en base pulmonar derecha, sin trabajo respiratorio grave. Diagnóstico provisional: neumonía adquirida en la comunidad, pendiente de radiografía.';
const sections = (text: string) => {
  const note = integrate(upsertDoc(emptyState(), makeDoc({ id: 'c43', name: 'c43', kind: 'text', text })));
  const by = (section: string) => note.items.filter(item => item.section === section).map(item => item.text).join(' | ');
  return { by };
};

describe('C43 · encabezado «Diagnóstico provisional» y equivalentes pt/en', () => {
  it('el diagnóstico provisional va a Diagnósticos documentados y no a Exploración física', () => {
    const { by } = sections(CASE);
    expect(by('diagnoses')).toContain('neumonía adquirida en la comunidad');
    expect(by('exam')).toContain('crepitantes en base pulmonar derecha');
    expect(by('exam')).not.toMatch(/neumon|Diagnóstico provisional/u);
    expect(by('vitals')).toContain('SpO2 92 %');
    expect(by('chief')).toContain('fiebre, tos y disnea de 3 días de evolución');
  });
  it.each([
    ['Diagnóstico provisional: neumonía adquirida en la comunidad.', 'neumonía adquirida en la comunidad'],
    ['Diagnóstico provisório: pneumonia adquirida na comunidade.', 'pneumonia adquirida na comunidade'],
    ['Provisional diagnosis: community-acquired pneumonia.', 'community-acquired pneumonia'],
    ['Working diagnosis: community-acquired pneumonia.', 'community-acquired pneumonia'],
  ])('%s', (line, expected) => {
    const { by } = sections(`Exploración: crepitantes en base derecha. ${line}`);
    expect(by('diagnoses')).toContain(expected);
    expect(by('exam')).not.toContain(expected);
  });
});

// W1 (revisión Work C43 sobre aea98830): recortar el encabezado no puede borrar la provisionalidad escrita.
// Diagnóstico de trabajo sin otra marca de duda frente a diagnóstico confirmado; sin inferir diagnósticos.
describe('C43/W1 · la provisionalidad explícita permanece visible y trazable', () => {
  const dx = (text: string) => integrate(upsertDoc(emptyState(), makeDoc({ id: 'w1', name: 'w1', kind: 'text', text })))
    .items.filter(item => item.section === 'diagnoses');
  const free = (text: string) => integrate(upsertDoc(emptyState(), makeDoc({ id: 'w1f', name: 'w1f', kind: 'paste', text })))
    .items.filter(item => item.section === 'diagnoses');
  it.each([
    ['Diagnóstico provisional: neumonía adquirida en la comunidad.', /Diagnóstico provisional/u],
    ['Diagnóstico provisório: pneumonia adquirida na comunidade.', /Diagnóstico provisório/u],
    ['Provisional diagnosis: community-acquired pneumonia.', /Provisional diagnosis/u],
    ['Working diagnosis: community-acquired pneumonia.', /Working diagnosis/u],
  ])('misma línea · %s', (line, label) => {
    for (const items of [dx(line), free(line)]) {
      expect(items).toHaveLength(1);
      expect(items[0]!.text).toMatch(label);
      expect(items[0]!.provisional).toBe(true);
      expect(items[0]!.uncertain).toBe(true);
    }
  });
  it('encabezado en su propia línea: todos los diagnósticos que siguen quedan marcados como provisionales', () => {
    const items = dx('Diagnóstico provisional:\nNeumonía adquirida en la comunidad.\nInsuficiencia respiratoria leve.');
    expect(items.map(item => item.provisional)).toEqual([true, true]);
  });
  it('diagnóstico confirmado: sin marca provisional ni de duda', () => {
    for (const items of [dx('Diagnóstico: neumonía adquirida en la comunidad.'), free('Diagnóstico: neumonía adquirida en la comunidad.')]) {
      expect(items).toHaveLength(1);
      expect(items[0]!.text).not.toMatch(/provisional/iu);
      expect(items[0]!.provisional).toBeUndefined();
      expect(items[0]!.uncertain).toBeUndefined();
    }
  });
  it('un encabezado posterior cierra el ámbito provisional', () => {
    const text = 'Diagnóstico provisional:\nNeumonía adquirida en la comunidad.\nDiagnóstico principal:\nEPOC.';
    expect(dx(text).map(item => [item.text.trim(), item.provisional ?? false])).toEqual([['Neumonía adquirida en la comunidad.', true], ['EPOC.', false]]);
  });
});

// C44: «Diagnóstico de trabajo» (es) y «Diagnóstico de trabalho» (pt) caían en Exploración y sin marca provisional
// (reproducido en aa386765). Mismo tratamiento que «Diagnóstico provisional»; sin inferir diagnósticos.
describe('C44 · «diagnóstico de trabajo / de trabalho» como diagnóstico provisional', () => {
  const run = (kind: 'text' | 'paste', text: string) => integrate(upsertDoc(emptyState(), makeDoc({ id: 'c44', name: 'c44', kind, text }))).items;
  it.each([
    ['Diagnóstico de trabajo: neumonía adquirida en la comunidad.', 'neumonía adquirida en la comunidad', /Diagnóstico de trabajo/u],
    ['Diagnóstico de trabalho: pneumonia adquirida na comunidade.', 'pneumonia adquirida na comunidade', /Diagnóstico de trabalho/u],
  ])('%s', (line, expected, label) => {
    for (const kind of ['text', 'paste'] as const) {
      const items = run(kind, `Exploración: crepitantes en base derecha. ${line}`);
      const dx = items.filter(item => item.section === 'diagnoses');
      expect(dx).toHaveLength(1);
      expect(dx[0]!.text).toContain(expected);
      expect(dx[0]!.text).toMatch(label);
      expect(dx[0]!.provisional).toBe(true);
      expect(dx[0]!.uncertain).toBe(true);
      expect(items.filter(item => item.section === 'exam').map(item => item.text).join(' ')).not.toContain(expected);
    }
  });
  it('«trabajo respiratorio» en Exploración no abre un ámbito diagnóstico', () => {
    const items = run('text', 'Exploración: sin trabajo respiratorio grave.');
    expect(items.filter(item => item.section === 'diagnoses')).toHaveLength(0);
  });
});
