// F4 (decisión del propietario 10/12/2026). Datos ficticios.
import { describe, expect, it } from 'vitest';
import { emptyState, integrate, makeDoc, upsertDoc } from './engine';
import { demographicFill, demographicsProvenanceFor } from './demographicFill';

const fill = (text: string, current = { age: '', ageUnit: 'years' as const, sex: 'unknown' }) => {
  const state = upsertDoc(emptyState(), makeDoc({ id: 'paste', name: 'Texto pegado', kind: 'paste', text }));
  return demographicFill(integrate(state, { quickPasteId: 'paste' }), state, current);
};

describe('F4 · edad y sexo desde demografía explícita única', () => {
  it('campos vacíos + fuente explícita: se completan con cita literal y procedencia', () => {
    const f = fill('Varón de 52 años. Motivo de consulta: fiebre y tos.');
    expect(f.age).toMatchObject({ value: 52, source: 'Texto pegado' });
    expect(f.age?.quote).toMatch(/52 años/u);
    expect(f.sex).toMatchObject({ value: 'male', source: 'Texto pegado' });
    expect(f.sex?.quote).toMatch(/Varón/u);
    expect(f.conflicts).toEqual([]);
  });
  it('campos ya rellenos: nunca se sobrescriben', () => {
    const f = fill('Varón de 52 años.', { age: '60', ageUnit: 'years', sex: 'female' });
    expect(f.age).toBeNull();
    expect(f.sex).toBeNull();
  });
  it('dos edades distintas: no se completa y se señala el conflicto', () => {
    const f = fill('Varón de 52 años. Motivo de consulta: disnea.\nPaciente de 60 años, varón.');
    expect(f.age).toBeNull();
    expect(f.conflicts).toContain('age');
    expect(f.sex?.value).toBe('male');
  });
  it('sexos contradictorios: no se completa el sexo', () => {
    const f = fill('Varón de 52 años. Motivo: tos.\nMujer de 52 años.');
    expect(f.sex).toBeNull();
    expect(f.conflicts).toContain('sex');
    expect(f.age?.value).toBe(52);
  });
  it('sin fuente demográfica explícita: nada (no se infiere de diagnósticos ni tratamientos)', () => {
    const f = fill('Motivo de consulta: hiperplasia prostática. Tratamiento: tamsulosina 0,4 mg.');
    expect(f.age).toBeNull();
    expect(f.sex).toBeNull();
    expect(f.conflicts).toEqual([]);
  });
  it('la misma edad repetida no es contradictoria', () => {
    expect(fill('Varón de 52 años.\nVarón de 52 años, exfumador.').age?.value).toBe(52);
  });
  it('fragmento escrito con duda: no se completa', () => {
    const f = fill('¿Varón de 52 años? Motivo de consulta: tos.');
    expect(f.age).toBeNull();
    expect(f.sex).toBeNull();
  });
});

describe('F4 · procedencia en el payload', () => {
  const stored = { age: { value: 52, quote: '52 años', source: 'Texto pegado' }, sex: { value: 'male' as const, quote: 'Varón', source: 'Texto pegado' } };
  it('viaja mientras la nota conserva exactamente el valor completado', () => {
    expect(demographicsProvenanceFor(stored, 52, 'male')).toEqual({ demographics_provenance: stored });
  });
  it('se descarta la cita del campo que el médico edita a mano', () => {
    expect(demographicsProvenanceFor(stored, 53, 'male')).toEqual({ demographics_provenance: { age: null, sex: stored.sex } });
    expect(demographicsProvenanceFor(stored, 53, 'female')).toEqual({});
    expect(demographicsProvenanceFor(null, 52, 'male')).toEqual({});
  });
});

describe('C47 · contradicciones demográficas dentro de otro apartado (p. ej. tras «Motivo:»)', () => {
  it.each([
    'Varón de 52 años. Motivo: tos.\nEdad: 15 años.',
    'Varón de 52 años. Motivo de consulta: tos.\nEdad: 15 años.',
    'Varón de 52 años. Motivo: tos. Edad: 15 años.',
    'Varón de 52 años. Motivo: tos.\nIdade: 15 anos.',
    'Varón de 52 años. Motivo: paciente de 15 años con tos.',
  ])('no se completa la edad y el conflicto queda visible: %s', text => {
    const f = fill(text);
    expect(f.age).toBeNull();
    expect(f.conflicts).toContain('age');
    expect(f.sex?.value).toBe('male');
  });
  it('sexo contradictorio tras «Motivo:»: no se completa el sexo', () => {
    const f = fill('Varón de 52 años. Motivo: tos.\nSexo: mujer.');
    expect(f.sex).toBeNull();
    expect(f.conflicts).toContain('sex');
    expect(f.age?.value).toBe(52);
  });
  it('sin contradicción, «Motivo:» no impide el relleno inequívoco', () => {
    const f = fill('Varón de 52 años. Motivo: tos.\nEdad: 52 años.');
    expect(f.age?.value).toBe(52);
    expect(f.sex?.value).toBe('male');
    expect(f.conflicts).toEqual([]);
  });
});
