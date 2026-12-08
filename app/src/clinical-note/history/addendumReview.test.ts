import { describe, expect, it } from 'vitest';
import { RECON_FIELDS, reconcile, type ReconFieldState, type Reconciliation } from '../factReconciliation';
import { addedLines, addendumConflicts, addendumLabel, reviewedLineIndices } from './addendumReview';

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
    expect(addendumConflicts(['ClCr vigente: 28 mL/min.'], crcl)).toEqual([{ field: 'crcl', line: 'ClCr vigente: 28 mL/min.', stale: '28 mL/min', current: '45 mL/min', at: 23, row: 0 }]);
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
  // Gemini 07/12 (audit of b573d85e, W01C4-GEM-01/02): a parenthesis, bracket or phrase that mixes a historical word with an
  // assertion of current value, or negates the history («sin dato previo», «no histórico», «previo desconocido»), is no label.
  it('does not take a mixed historical/current segment or phrase as a label (es, pt, en)', () => {
    for (const line of [
      'ClCr 28 mL/min (previo desconocido, vigente actual).',
      'ClCr 28 mL/min (sin dato previo, valor vigente).',
      'Clearance 28 mL/min (previous unknown, current confirmed).',
      'ClCr 28 mL/min (anterior desconhecido, atual confirmado).',
      'ClCr (sin dato previo, valor vigente) 28 mL/min.',
      'ClCr 28 mL/min [sin dato previo; valor vigente confirmado].',
      'ClCr 28 mL/min (no histórico, vigente).',
      'ClCr 28 mL/min previo desconocido, vigente.',
      'ClCr 28 mL/min previo, vigente.',
      'ClCr previo desconocido 28 mL/min.',
      'ClCr 28 mL/min (no vigente, actual).',
    ]) expect(fields(line), line).toContain('crcl');
    // Plain labels keep resolving the value they follow or precede.
    for (const line of ['ClCr 28 mL/min (no vigente).', 'ClCr 28 mL/min (dato no vigente).', 'ClCr 28 mL/min (valor anterior).', 'ClCr 28 mL/min (histórico).',
      'ClCr 28 mL/min (não vigente).', 'Clearance 28 mL/min (not current).', 'ClCr 28 mL/min no vigente.', 'ClCr previo 28 mL/min.', 'Previous clearance 28 mL/min.',
      'ClCr 28 mL/min no vigente; vigente 45 mL/min.']) expect(fields(line), line).toEqual([]);
  });
  // Gemini 07/12 (W01C4-GEM-03): with «ClCr 28 vs 45 mL/min» in the history, the stale value keeps the shared unit in the
  // conflict and in the exact label, and that label resolves the occurrence.
  it('keeps the shared unit of «28 vs 45 mL/min» in the conflict and the label', () => {
    const shared = reconcile([{ id: 'h', docId: 'h', order: 1, text: 'ClCr 28 vs 45 mL/min.' }]);
    Object.assign(shared.crcl, { status: 'reconciled', value: '45' });
    const [conflict] = addendumConflicts(['ClCr vigente: 28 mL/min.'], shared);
    expect(conflict).toMatchObject({ field: 'crcl', stale: '28 mL/min', current: '45 mL/min' });
    const tag = addendumLabel('es', 'crcl', conflict!.stale, conflict!.current);
    expect(tag).toBe('[ClCr: dato no vigente 28 mL/min; valor vigente confirmado: 45 mL/min]');
    expect(addendumConflicts([`ClCr vigente: 28 mL/min ${tag}.`], shared)).toEqual([]);
  });
  // Gemini 07/12 (R-ADD-01): a field name on one line and its stale value on the next line is one statement.
  it('blocks a stale value written on the line after its field name, unless that line is a label', () => {
    expect(addendumConflicts(['ClCr al alta:', '28 mL/min.'], crcl)).toEqual([{ field: 'crcl', line: '28 mL/min.', stale: '28 mL/min', current: '45 mL/min', at: 9, row: 1 }]);
    // The name line can come from the history text (not an added line): the full report gives the previous line.
    expect(addendumConflicts(['28 mL/min.'], crcl, 'Situación al alta.\nClCr al alta:\n28 mL/min.')).toHaveLength(1);
    expect(addendumConflicts(['Peso al alta:', '- 78 kg'], both).map(item => item.field)).toEqual(['weight']);
    expect(addendumConflicts(['Aclaramiento de creatinina', '28'], crcl)).toHaveLength(1);
    // Gemini 07/12 (retest 7212e1eb, EXTRA-08): the same value line written twice; the second one follows the field name.
    expect(addendumConflicts(['28 mL/min.', 'ClCr al alta:', '28 mL/min.'], crcl)).toEqual([{ field: 'crcl', line: '28 mL/min.', stale: '28 mL/min', current: '45 mL/min', at: 9, row: 2 }]);
    expect(addendumConflicts(['28 mL/min.', '28 mL/min.'], crcl, '28 mL/min.\nClCr al alta:\n28 mL/min.')).toHaveLength(1);
    for (const lines of [['ClCr previo:', '28 mL/min.'], ['ClCr al alta:', '45 mL/min.'], ['ClCr al alta:', '28 mL/min (no vigente).'],
      ['ClCr al alta:', `28 mL/min ${addendumLabel('es', 'crcl', '28 mL/min', '45 mL/min')}.`], ['Paciente pluripatológico:', '28 mL/min.'],
      ['ClCr al alta:', '28 años.'], ['ClCr 45 mL/min al alta.', '28 mL/min.']]) expect(addendumConflicts(lines, crcl), lines.join(' / ')).toEqual([]);
  });
  it('lists only the lines the clinician added to the history text', () => {
    expect(addedLines('A\nB (28 no vigente)\nNota\n', 'A\nB (28 no vigente)')).toEqual(['Nota']);
    // Work 07/12 (retest 2c9eae94): occurrences are matched in order, not as a set of strings.
    expect(addedLines('A\nB\nA', 'A\nB')).toEqual(['A']);
    expect(addedLines('B\nA', 'A\nB')).toHaveLength(1);
    expect(addedLines('A\nB', 'A\nB')).toEqual([]);
  });
  // Work 07/12 (retest 2c9eae94, WORK-REPEAT-BASE / WORK-REORDER-BASE): real path addedLines → addendumConflicts.
  it('blocks a history line repeated or moved after a new field name, and keeps the original history and labels clean', () => {
    const base = 'ClCr previo:\n28 mL/min.\nClCr vigente: 45 mL/min.';
    const run = (report: string) => addendumConflicts(addedLines(report, base), crcl, report, base);
    const repeat = `${base}\nClCr al alta:\n28 mL/min.`;
    expect(addedLines(repeat, base)).toEqual(['ClCr al alta:', '28 mL/min.']);
    expect(run(repeat)).toEqual([{ field: 'crcl', line: '28 mL/min.', stale: '28 mL/min', current: '45 mL/min', at: 9, row: 4 }]);
    expect(run('ClCr previo:\nClCr vigente: 45 mL/min.\nClCr al alta:\n28 mL/min.').map(item => item.field)).toEqual(['crcl']);
    // A new field name inserted right before the unchanged history line «28 mL/min.» puts that line in a new context.
    expect(run('ClCr previo:\nClCr al alta:\n28 mL/min.\nClCr vigente: 45 mL/min.').map(item => item.field)).toEqual(['crcl']);
    // The label button resolves the conflict at the reviewed position, not at the history copy of the same line.
    expect(reviewedLineIndices(repeat, base)).toEqual([3, 4]);
    expect(reviewedLineIndices('ClCr previo:\nClCr al alta:\n28 mL/min.\nClCr vigente: 45 mL/min.', base)).toEqual([1, 2]);
    for (const report of [base, `${base}\nNota de evolución.`, `${base}\nClCr al alta:\n28 mL/min (no vigente).`,
      `${base}\nClCr al alta:\n45 mL/min.`, `${base}\nClCr al alta:\n28 mL/min ${addendumLabel('es', 'crcl', '28 mL/min', '45 mL/min')}.`,
      `Nota inicial.\n${base}`]) expect(run(report), report).toEqual([]);
  });
  // Work 07/12 (retest 8a820375, WORK-DELETE-CONTEXT): deleting only a history line changes the context of the next one.
  it('blocks an unchanged history line whose previous line was deleted, with neutral deletion controls', () => {
    const base = 'ClCr al alta:\nClCr previo:\n28 mL/min.\nClCr vigente: 45 mL/min.';
    const run = (report: string) => addendumConflicts(addedLines(report, base), crcl, report, base);
    const deleted = 'ClCr al alta:\n28 mL/min.\nClCr vigente: 45 mL/min.';
    expect(addedLines(deleted, base)).toEqual([]);
    expect(run(deleted)).toEqual([{ field: 'crcl', line: '28 mL/min.', stale: '28 mL/min', current: '45 mL/min', at: 9, row: 1 }]);
    expect(reviewedLineIndices(deleted, base)).toEqual([1]);
    // Same text written as a new addendum blocks too (unchanged behaviour).
    expect(run(`${base}\nClCr al alta:\n28 mL/min.`)).toHaveLength(1);
    // Neutral deletions: an unrelated line, the last line, the first line, or a deletion that leaves a historical label before the value.
    const neutral = 'ClCr previo:\nNota de evolución.\n28 mL/min.\nSin fiebre.\nClCr vigente: 45 mL/min.';
    const runNeutral = (report: string) => addendumConflicts(addedLines(report, neutral), crcl, report, neutral);
    for (const report of ['ClCr previo:\nNota de evolución.\n28 mL/min.\nClCr vigente: 45 mL/min.', 'ClCr previo:\nNota de evolución.\n28 mL/min.\nSin fiebre.',
      'Nota de evolución.\n28 mL/min.\nSin fiebre.\nClCr vigente: 45 mL/min.', 'ClCr previo:\n28 mL/min.\nSin fiebre.\nClCr vigente: 45 mL/min.', neutral]) {
      expect(runNeutral(report), report).toEqual([]);
    }
  });
  // Work 07/12 (lectura estática de 8a820375): two identical conflicts on different rows must keep distinct React keys.
  it('identical conflicts on different rows differ only by row, which the projection key includes', () => {
    const base = 'Historia base.';
    const report = `${base}\nClCr al alta:\n28 mL/min.\nClCr al alta:\n28 mL/min.`;
    const conflicts = addendumConflicts(addedLines(report, base), crcl, report, base);
    expect(conflicts.map(item => item.row)).toEqual([2, 4]);
    const keys = conflicts.map(item => `${item.field}-${item.row ?? -1}-${item.at}-${item.line}`);
    expect(new Set(keys).size).toBe(2);
  });
  // Gemini 07/12 (retest 656babec, DUP-07): the same line added twice, once without a field name and once after one. The
  // conflict carries the position of the copy in conflict, so the label goes on that copy and not on the first match.
  it('locates the conflicting copy of a line added twice', () => {
    const history = 'Historia base.';
    const report = 'Historia base.\n28 mL/min.\nClCr al alta:\n28 mL/min.';
    const conflicts = addendumConflicts(addedLines(report, history), crcl, report, history);
    expect(conflicts.map(item => [item.field, item.row])).toEqual([['crcl', 3]]);
    expect(reviewedLineIndices(report, history)).toContain(3);
    // The insertion case: the unchanged history line read in its new context is located at its own position.
    const base = 'ClCr previo:\n28 mL/min.\nClCr vigente: 45 mL/min.';
    const moved = 'ClCr previo:\nClCr al alta:\n28 mL/min.\nClCr vigente: 45 mL/min.';
    expect(addendumConflicts(addedLines(moved, base), crcl, moved, base).map(item => item.row)).toEqual([2]);
  });
});

// Work C8 (PR224 issuecomment-7509514584, on 86879662): «mL / min», «mL/ min» and «mL /min» were not read as the unit, so a correctly
// labelled stale value («ClCr 28 mL / min (no vigente)» or the exact label) still blocked. Spaces around «/» of a recognised unit are
// ignored only to compare; a label naming another unit (mg/dL for a clearance) still resolves nothing, and the text is never rewritten.
describe('Work C8 · unit written with spaces around «/»', () => {
  const units = ['mL/min', 'mL / min', 'mL/ min', 'mL /min'];
  const languages = ['es', 'pt', 'en'] as const;
  it.each(units)('%s: stale value blocks, labelled stale value and current value pass (es, pt, en)', unit => {
    for (const language of languages) {
      const label = addendumLabel(language, 'crcl', `28 ${unit}`, `45 ${unit}`);
      expect(addendumConflicts([`ClCr 28 ${unit}.`], crcl), language).toHaveLength(1);
      expect(addendumConflicts(['ClCr al alta:', `28 ${unit}.`], crcl), language).toHaveLength(1);
      expect(addendumConflicts([`ClCr 28 ${unit} ${label}.`], crcl), language).toEqual([]);
      expect(addendumConflicts([`ClCr 28 ${unit} (no vigente).`], crcl), language).toEqual([]);
      expect(addendumConflicts([`ClCr 45 ${unit}.`], crcl), language).toEqual([]);
      // Different units are never equated: a clearance label written in mg/dL resolves nothing.
      expect(addendumConflicts([`ClCr 28 ${unit} ${addendumLabel(language, 'crcl', '28 mg/dL', '45 mg/dL')}.`], crcl).length, language).toBeGreaterThan(0);
    }
  });
  it('the original text, spaces included, is kept in the conflict', () => {
    expect(addendumConflicts(['ClCr 28 mL / min.'], crcl)).toEqual([{ field: 'crcl', line: 'ClCr 28 mL / min.', stale: '28 mL/min', current: '45 mL/min', at: 16, row: 0 }]);
  });
});
