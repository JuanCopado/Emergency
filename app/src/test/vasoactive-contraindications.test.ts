import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import data from '../data/drugs.json';

const lines = readFileSync(resolve(process.cwd(), '../clinical/modules/cardiovascular.md'), 'utf8').split('\n');
const START: Record<string, string> = {
  norepinephrine: 'Norepinephrine (noradrenaline)', epinephrine: 'Epinephrine (adrenaline)', vasopressin: 'Vasopressin (argipressin)',
  dobutamine: 'Dobutamine', dopamine: 'Dopamine',
};
const canon = (id: string) => lines.find((line) => line.startsWith(`- **${START[id]}**, position`))!;
const drug = (id: string) => data.drugs.find((d) => d.id === id)!;

/** Key terms of each label (section 4.3), written out: they do not come from the app nor from the canon. */
const TERMS: Record<string, string[]> = {
  norepinephrine: ['Hypersensitivity', 'hypovolemia, except as an emergency measure', 'cyclopropane or halothane', 'Some Spanish labels add: gastrointestinal ulcer or bleeding, sulfite intolerance, profound hypoxia or hypercapnia'],
  epinephrine: ['Hypersensitivity', 'Do not use if the solution is discolored', 'B. Braun (CIMA 68552, 11/2019) also lists: heart failure', 'coronary insufficiency', 'most arrhythmias', 'hyperthyroidism', 'severe hypertension', 'pheochromocytoma', 'organic brain lesions', 'angle-closure glaucoma', 'cyclopropane', 'childbirth', 'no absolute contraindications'],
  vasopressin: ['Hypersensitivity to argipressin', '10 mL multiple-dose vial, also to chlorobutanol'],
  dobutamine: ['Hypersensitivity', 'sulfites', 'cardiac tamponade', 'severe aortic stenosis', 'constrictive pericarditis', 'hypertrophic obstructive cardiomyopathy', 'idiopathic hypertrophic subaortic stenosis', 'Hypovolemia, unless corrected', 'Uncontrolled severe ventricular arrhythmias', 'Pheochromocytoma'],
  dopamine: ['Hypersensitivity', 'Pheochromocytoma', 'Uncorrected atrial or ventricular tachyarrhythmias, or ventricular fibrillation'],
};
describe('vasoactive drugs: contraindications in canon and app', () => {
  it.each(Object.keys(TERMS))('%s: every term of the label, and the same sentences in both', (id) => {
    const app = drug(id).contraindications.join(' ');
    for (const term of TERMS[id]!) expect(app).toContain(term);
    for (const text of drug(id).contraindications) expect(canon(id)).toContain(text);
  });
  it('epinephrine opens with the emergency rule, before any list of diseases', () => {
    const { contraindicationsNote: note, contraindications: list } = drug('epinephrine') as { contraindicationsNote?: string; contraindications: string[] };
    expect(note).toMatch(/^In life-threatening emergencies, contraindications are relative/);
    expect(canon('epinephrine')).toContain(note);
    expect(list.join(' ')).not.toContain('contraindications are relative');
    expect(data.drugs.filter((d) => 'contraindicationsNote' in d).map((d) => d.id)).toEqual(['epinephrine', 'hydromorphone']);
  });
  it.each(['norepinephrine', 'epinephrine'])('%s: says that the US label lists none, as a caution and not as a contraindication', (id) => {
    const note = drug(id).cautions.filter((c) => /^The US label .*lists no contraindications/.test(c));
    expect(note).toHaveLength(1);
    expect(canon(id)).toContain(note[0]);
    expect(drug(id).contraindications.join(' ')).not.toMatch(/lists no contraindications/);
  });
  it('dobutamine leaves the stress-test list out and says so', () => {
    expect(drug('dobutamine').contraindications.join(' ')).not.toMatch(/infarction|dissection|aneurysm|angina|anemia/i);
    const note = drug('dobutamine').cautions.find((c) => c.includes('separate list of contraindications for cardiac stress testing, which is not shown here'));
    expect(note).toBeDefined();
    expect(canon('dobutamine')).toContain(note);
  });
  it('the canon gives the revision date of the label, apart from the date of the web page', () => {
    expect(canon('vasopressin')).toContain('revised 2/2023, DailyMed page updated 4/2026');
    expect(canon('dopamine')).toContain('revised 9/2023, DailyMed page updated 5/2026');
  });
});
