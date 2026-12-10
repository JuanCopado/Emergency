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
