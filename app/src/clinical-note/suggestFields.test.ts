import { expect, it } from 'vitest';
import { structureText } from './textStructuring';
import { classifyFragment, suggestFields } from './suggestFields';

// Synthetic, no real data. Ground truth per fragment, in order.
const CASES: [string, string | null][] = [
  ['Acude por dolor torácico de 2 horas.\n', 'chief'],
  ['Refiere opresión desde hace 2 horas.\n', 'hpi'],
  ['HTA y DM2, exfumador.\n', 'pmh'],
  ['Alergia a penicilina.\n', 'allergies'],
  ['En tratamiento con enalapril 10 mg.\n', 'meds'],
  ['TA 150/90, FC 88, SpO2 97%.\n', 'exam'],
  ['Hb 11,2 y creatinina 1,4.\n', 'tests'],
  ['Sospecha de síndrome coronario agudo.\n', 'problems'],
  ['Se solicita seriación de troponina.\n', 'plan'],
  ['10:30 sin dolor.\n', 'evolution'],
  ['Paciente colaborador.\n', null],
];

it('classifies synthetic fragments with no wrong destination and flags the rest as unassigned', () => {
  let right = 0;
  for (const [text, expected] of CASES) {
    const got = classifyFragment(text);
    expect(got, text).toBe(expected);
    if (got === expected) right += 1;
  }
  expect(right).toBe(CASES.length);
});

it('stays lossless, excludes suggestions by default and leaves ambiguous fragments unassigned', () => {
  const original = CASES.map(([t]) => t).join('');
  const base = structureText(original);
  expect(base).toHaveLength(1);
  const suggested = suggestFields(base);
  expect(suggested.map(s => s.raw).join('')).toBe(original);
  expect(suggested.length).toBeGreaterThan(5);
  for (const s of suggested.filter(s => s.inferred)) expect(s.include).toBe(false);
  expect(suggested.some(s => s.field === 'unassigned' && s.body.includes('colaborador'))).toBe(true);
  expect(classifyFragment('Alergia a penicilina; en tratamiento con enalapril.')).toBeNull();
});

it('does not touch sections that have a heading', () => {
  const base = structureText('Antecedentes: HTA\nAlergia a penicilina.\n');
  const out = suggestFields(base);
  expect(out).toEqual(base);
});

it('A01 suggests an excluded evolution only when a current-source event matches the entire fragment', () => {
  const event = 'Dos horas después, durante la observación en urgencias, refiere que la tos ha cedido.';
  const sections = structureText(event);
  expect(suggestFields(sections)).toMatchObject([{ field: 'unassigned' }]);
  expect(suggestFields(sections, raw => raw === event)).toMatchObject([{ raw: event, field: 'evolution', inferred: true, include: false }]);
  const next = 'Tras dos horas de observación en urgencias, la disnea ha mejorado.';
  expect(suggestFields(structureText(`${event}\n${next}`), () => true).map(section => section.body)).toEqual([event, next]);
  const headed = structureText(`Plan: ${event}`);
  expect(suggestFields(headed, () => true)).toEqual(headed);
  expect(classifyFragment(event.replace('la tos', 'el padre'), () => true)).toBeNull();
  expect(classifyFragment(event.replace('la tos', 'el conflicto familiar'), () => true)).toBeNull();
});
