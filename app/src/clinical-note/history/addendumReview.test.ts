import { describe, expect, it } from 'vitest';
import { RECON_FIELDS, type ReconFieldState, type Reconciliation } from '../factReconciliation';
import { addedLines, addendumConflicts, addendumLabel } from './addendumReview';

// Work 07/12 (70721ee4): only reconciled-away critical values stated without a label are flagged; nothing is rewritten.
function reconciliation(entries: Partial<Record<keyof Reconciliation, Partial<ReconFieldState>>>): Reconciliation {
  const base = Object.fromEntries(RECON_FIELDS.map(field => [field, {
    field, status: 'absent', value: null, candidate: null, options: [], written: {}, superseded: [], observations: [], calcAllowed: false, needsReview: false, fingerprint: '',
  }])) as unknown as Reconciliation;
  for (const [field, entry] of Object.entries(entries)) Object.assign(base[field as keyof Reconciliation], entry);
  return base;
}
const crcl = reconciliation({ crcl: { status: 'reconciled', value: '45', options: ['28', '45'], written: { 28: '28 mL/min', 45: '45 mL/min' } } });

describe('addendum review against the reconciled history', () => {
  it('flags an unlabelled statement of the value no longer current, with the confirmed value', () => {
    expect(addendumConflicts(['ClCr vigente: 28 mL/min.'], crcl)).toEqual([{ field: 'crcl', line: 'ClCr vigente: 28 mL/min.', stale: '28 mL/min', current: '45 mL/min', at: 23 }]);
    expect(addendumConflicts(['Aclaramiento de creatinina 28,0 mL/min'], crcl)).toHaveLength(1);
  });
  it('accepts the current value, a labelled historical value, other fields and other numbers', () => {
    expect(addendumConflicts(['ClCr 45 mL/min al alta.'], crcl)).toEqual([]);
    expect(addendumConflicts(['ClCr previo 28 mL/min (no vigente).'], crcl)).toEqual([]);
    expect(addendumConflicts(['ClCr vigente: 28 mL/min [ClCr: dato no vigente 28 mL/min; valor vigente confirmado: 45 mL/min].'], crcl)).toEqual([]);
    // Work 07/12 (41ffa703): the old free-form bracket is not the exact label and no longer resolves anything.
    expect(addendumConflicts(['ClCr vigente: 28 mL/min. [dato no vigente; valor vigente confirmado: 45 mL/min]'], crcl)).toHaveLength(1);
    expect(addendumConflicts(['Paciente de 28 años.', 'ClCr 128 mL/min', 'ClCr 2,8 mL/min'], crcl)).toEqual([]);
  });
  it('does nothing while the field is not reconciled by the clinician', () => {
    const open = reconciliation({ crcl: { status: 'conflicted', value: null, options: ['28', '45'] } });
    expect(addendumConflicts(['ClCr vigente: 28 mL/min.'], open)).toEqual([]);
  });
  it('handles decimal values written with a comma', () => {
    const creatinine = reconciliation({ creatinine: { status: 'reconciled', value: '1.2', options: ['1.6', '1.2'], written: { '1.6': '1,6 mg/dL', '1.2': '1,2 mg/dL' } } });
    expect(addendumConflicts(['Creatinina 1,6 mg/dL.'], creatinine)).toHaveLength(1);
    expect(addendumConflicts(['Creatinina 1,2 mg/dL.'], creatinine)).toEqual([]);
  });
  // Work 07/12 (retest of 391f94f7): a historical word of another proposition, or a label written for another field, must
  // not exempt a stale value; each label resolves one field at one occurrence.
  const both = reconciliation({
    crcl: { status: 'reconciled', value: '45', options: ['28', '45'], written: { 28: '28 mL/min', 45: '45 mL/min' } },
    weight: { status: 'reconciled', value: '80', options: ['78', '80'], written: { 78: '78 kg', 80: '80 kg' } },
  });
  const fields = (line: string) => addendumConflicts([line], both).map(conflict => conflict.field).sort();
  it('does not let a historical word of another proposition exempt the value (es, pt, en)', () => {
    expect(fields('Antecedente de tos previa; ClCr vigente: 28 mL/min.')).toEqual(['crcl']);
    expect(fields('Tosse anterior; ClCr atual: 28 mL/min.')).toEqual(['crcl']);
    expect(fields('Previous cough; current clearance: 28 mL/min.')).toEqual(['crcl']);
    expect(fields('Antecedente de tos previa, ClCr vigente 28 mL/min.')).toEqual(['crcl']);
    expect(fields('ClCr 28 mL/min previo a la diálisis.')).toEqual(['crcl']);
  });
  it('does not let the label of one field exempt another field of the same line', () => {
    expect(fields('ClCr previo 28 mL/min (no vigente); peso vigente: 78 kg.')).toEqual(['weight']);
    // A bracket confirming 45 mL/min after the weight sentence labels neither the weight nor the ClCr stated before «;».
    expect(fields('ClCr vigente: 28 mL/min; peso vigente: 78 kg. [dato no vigente; valor vigente confirmado: 45 mL/min]')).toEqual(['crcl', 'weight']);
    // One label word for two fields is ambiguous: both stay blocked.
    expect(fields('ClCr y peso previos: 28 mL/min y 78 kg.')).toEqual(['crcl', 'weight']);
    // A label word that belongs to another number.
    expect(fields('ClCr previo 45 y actual 28 mL/min.')).toEqual(['crcl']);
  });
  it('accepts a label tied to the field and the occurrence, in es, pt and en', () => {
    expect(fields('ClCr previo 28 mL/min; peso anterior 78 kg.')).toEqual([]);
    expect(fields('ClCr não vigente: 28 mL/min.')).toEqual([]);
    expect(fields('Previous clearance 28 mL/min; weight 78 kg (not current).')).toEqual([]);
    expect(fields('ClCr 28 mL/min [ClCr: dato no vigente 28 mL/min; valor vigente confirmado: 45 mL/min]; peso 78 kg [peso: dato no vigente 78 kg; valor vigente confirmado: 80 kg].')).toEqual([]);
    expect(fields('ClCr 28 mL/min [ClCr: dado não vigente 28 mL/min; valor vigente confirmado: 45 mL/min]; weight 78 kg [weight: not current 78 kg; confirmed current value: 80 kg].')).toEqual([]);
  });
  it('resolves two fields only when each one is labelled, in either order', () => {
    const line = 'ClCr vigente: 28 mL/min; peso vigente: 78 kg.';
    const label = (text: string, field: 'crcl' | 'weight', tag: string) => {
      const conflict = addendumConflicts([text], both).find(item => item.field === field)!;
      return `${text.slice(0, conflict.at)} ${tag}${text.slice(conflict.at)}`;
    };
    const crclTag = addendumLabel('es', 'crcl', '28 mL/min', '45 mL/min');
    const weightTag = addendumLabel('es', 'weight', '78 kg', '80 kg');
    const crclFirst = label(line, 'crcl', crclTag);
    expect(fields(crclFirst)).toEqual(['weight']);
    const weightFirst = label(line, 'weight', weightTag);
    expect(fields(weightFirst)).toEqual(['crcl']);
    expect(fields(label(crclFirst, 'weight', weightTag))).toEqual([]);
    expect(fields(label(weightFirst, 'crcl', crclTag))).toEqual([]);
    expect(label(weightFirst, 'crcl', crclTag)).toBe(`ClCr vigente: 28 mL/min ${crclTag}; peso vigente: 78 kg ${weightTag}.`);
    // A label for the other field's value, in the wrong place, resolves nothing.
    expect(fields(`ClCr vigente: 28 mL/min ${weightTag}; peso vigente: 78 kg ${crclTag}.`)).toEqual(['crcl', 'weight']);
  });
  it('re-evaluates labels against the current reconciliation', () => {
    const relabelled = reconciliation({ crcl: { status: 'reconciled', value: '50', options: ['28', '45', '50'], written: { 28: '28 mL/min', 45: '45 mL/min', 50: '50 mL/min' } } });
    expect(addendumConflicts(['ClCr 28 mL/min [ClCr: dato no vigente 28 mL/min; valor vigente confirmado: 45 mL/min].'], relabelled).map(item => item.stale)).toEqual(['28 mL/min', '45 mL/min']);
  });
  // Work 07/12 (retest of 41ffa703): a bracket is a label only if it is exactly the generated one for this field, stale value
  // and current value; a bracket or parenthesis that asserts a current value is never hidden from the scan.
  it('accepts only the exact label for the field, the stale value and the current value', () => {
    expect(fields('ClCr vigente: 28 mL/min [dato no vigente: 28 mL/min; peso vigente confirmado: 45 kg].')).toContain('crcl');
    expect(fields('ClCr vigente: 28 mL/min [dato no vigente: 45 mL/min; valor vigente confirmado: 28 mL/min].')).toContain('crcl');
    expect(fields('ClCr vigente: 28 mL/min [ClCr: dato no vigente 45 mL/min; valor vigente confirmado: 28 mL/min].')).toContain('crcl');
    expect(fields('ClCr vigente: 28 mL/min [peso: dato no vigente 28 mL/min; valor vigente confirmado: 45 mL/min].')).toContain('crcl');
    expect(fields('ClCr vigente: 28 mL/min [ClCr: dato no vigente 28 kg; valor vigente confirmado: 45 mL/min].')).toContain('crcl');
    expect(fields('Peso vigente: 78 kg [ClCr: dato no vigente 28 mL/min; valor vigente confirmado: 45 mL/min].')).toEqual(['weight']);
  });
  it('does not hide a current statement inside a bracket or parenthesis (es, pt, en)', () => {
    expect(fields('ClCr (previo desconocido, vigente 28 mL/min).')).toContain('crcl');
    expect(fields('ClCr (anterior desconhecido, atual 28 mL/min).')).toContain('crcl');
    expect(fields('Clearance (previous unknown, current 28 mL/min).')).toContain('crcl');
    expect(fields('ClCr [histórico: vigente 28 mL/min].')).toContain('crcl');
    expect(fields('ClCr vigente 28 mL/min, anterior 45 mL/min.')).toContain('crcl');
    expect(fields('ClCr previo vigente 28 mL/min.')).toContain('crcl');
    // A parenthesis with a label word and no number is still a label right after the value.
    expect(fields('ClCr 28 mL/min (no vigente).')).toEqual([]);
  });
  it('labels a value inside a bracket or parenthesis after that segment, one exact label per occurrence', () => {
    const label = (text: string) => {
      const conflict = addendumConflicts([text], both).find(item => item.field === 'crcl');
      return conflict ? `${text.slice(0, conflict.at)} ${addendumLabel('es', 'crcl', '28 mL/min', '45 mL/min')}${text.slice(conflict.at)}` : text;
    };
    for (const line of ['ClCr (previo desconocido, vigente 28 mL/min).', 'ClCr vigente: 28 mL/min [dato no vigente: 45 mL/min; valor vigente confirmado: 28 mL/min].', 'ClCr (vigente 28 mL/min; al alta 28 mL/min).']) {
      let text = line;
      for (let step = 0; step < 6 && fields(text).includes('crcl'); step++) text = label(text);
      expect(fields(text)).toEqual([]);
      expect(text.startsWith(line.slice(0, line.indexOf('28')))).toBe(true);
    }
    expect(label('ClCr (previo desconocido, vigente 28 mL/min).')).toBe(`ClCr (previo desconocido, vigente 28 mL/min) ${addendumLabel('es', 'crcl', '28 mL/min', '45 mL/min')}.`);
    // Two occurrences in one parenthesis need two labels.
    expect(fields(`ClCr (vigente 28 mL/min; al alta 28 mL/min) ${addendumLabel('es', 'crcl', '28 mL/min', '45 mL/min')}.`)).toEqual(['crcl']);
  });
  it('lists only the lines the clinician added to the history text', () => {
    expect(addedLines('A\nB (28 no vigente)\nNota\n', 'A\nB (28 no vigente)')).toEqual(['Nota']);
  });
});
