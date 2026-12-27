import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import data from '../data/drugs.json';

const lines = readFileSync(resolve(process.cwd(), '../clinical/modules/procedures-pharmacology.md'), 'utf8').split('\n');
const START: Record<string, string> = {
  propofol: '- **Propofol**:', midazolam: '- **Midazolam**:', ketamine: '- **Ketamine infusion (adjunct)**:', fentanyl: '- **Fentanyl** (',
  remifentanil: '- **Remifentanil**:', morphine: '- **Morphine and hydromorphone**:', hydromorphone: '- **Morphine and hydromorphone**:',
};
const canon = (id: string) => lines.find((line) => line.startsWith(START[id]!) && line.includes('owner decisions CS-0 to CS-7'))!;
const drug = (id: string) => data.drugs.find((d) => d.id === id)! as { contraindicationsNote?: string; contraindications: string[]; cautions: string[] };
const list = (id: string) => drug(id).contraindications.join(' ');

/** Key terms of each label, written out: they do not come from the app nor from the canon. */
const TERMS: Record<string, string[]> = {
  propofol: ['Hypersensitivity to propofol, soy, peanut', 'intensive care in patients aged 16 years or younger', '5 mg/mL (0.5%) presentation is contraindicated for sedation in intensive care'],
  midazolam: ['other benzodiazepines', 'Only for conscious sedation: severe respiratory failure or acute respiratory depression'],
  ketamine: ['Hypersensitivity to ketamine', 'rise in blood pressure could be a serious hazard', 'Eclampsia or preeclampsia'],
  fentanyl: ['other opioids', 'Respiratory failure without mechanical ventilation (Spanish label Kalceks', 'Fentanest (CIMA 41764, 02/2024) adds: traumatic brain injury, raised intracranial pressure or coma; and children under 2 years', 'other Spanish labels reviewed do not list them'],
  remifentanil: ['Epidural or intrathecal injection, because the product contains glycine', 'other fentanyl analogues', 'only drug to induce anesthesia'],
  morphine: ['hypersensitivity to morphine or any of the excipients', 'Respiratory depression or severe obstructive respiratory disease', 'infection at the injection site or a severe coagulation disorder', 'acute bronchial asthma', 'within 14 days', 'head injury or raised intracranial pressure', 'coma', 'liver disease', 'renal or biliary tract spasm', 'paralytic ileus', 'ulcerative colitis', 'acute alcoholism', 'within 10 days', 'anoxia, especially with cyanosis', 'excessive bronchial secretions'],
  hydromorphone: ['Hypersensitivity', 'hypoxia or hypercapnia', 'chronic obstructive pulmonary disease', 'severe bronchial asthma', 'Coma or cor pulmonale', 'Acute abdomen or paralytic ileus', 'within two weeks'],
};
describe('sedatives and opioids: contraindications in canon and app', () => {
  it.each(Object.keys(TERMS))('%s: every term of the label, and the same sentences in both', (id) => {
    for (const term of TERMS[id]!) expect(list(id)).toContain(term);
    for (const text of drug(id).contraindications) expect(canon(id)).toContain(text);
  });
  it.each(Object.keys(TERMS))('%s: the canon list holds no sentence that the app leaves out', (id) => {
    const start = id === 'morphine' ? '**Morphine:** ' : id === 'hydromorphone' ? '**Hydromorphone:** ' : 'owner decisions CS-0 to CS-7, 2026-12-26): ';
    let rest = canon(id).slice(canon(id).indexOf(start) + start.length).split(/ (?:US label read on DailyMed|UK label: emc)/)[0]!;
    for (const text of [drug(id).contraindicationsNote ?? '', ...drug(id).contraindications, ...drug(id).cautions]) rest = rest.replace(text, '');
    expect(rest.trim()).toBe('');
  });
  it('morphine: each MAO inhibitor interval stays with its own label', () => {
    const [braun, serra] = ['B. Braun', 'Serra'].map((name) => drug('morphine').contraindications.filter((c) => c.includes(name)));
    expect(braun).toHaveLength(1);
    expect(serra).toHaveLength(1);
    expect(braun![0]).toContain('within 14 days');
    expect(braun![0]).not.toContain('10 days');
    expect(serra![0]).toContain('within 10 days');
    expect(serra![0]).not.toContain('14 days');
  });
  it('hydromorphone opens by saying that Spain has no injectable product and that the list is British', () => {
    const note = drug('hydromorphone').contraindicationsNote;
    expect(note).toMatch(/^CIMA \(Spain\) lists no injectable hydromorphone\. This list comes from the UK label Palladone 2 mg\/mL/);
    expect(canon('hydromorphone')).toContain(note);
  });
  it.each([['propofol', 'anaphylaxis to eggs'], ['midazolam', 'acute narrow-angle glaucoma'], ['morphine', 'gastrointestinal obstruction'], ['hydromorphone', 'gastrointestinal obstruction'], ['hydromorphone', 'acute bronchial asthma without monitoring'], ['hydromorphone', 'sulfite'], ['hydromorphone', 'high-potency formulation, patients who are not opioid tolerant']])('%s: what only the US label adds is a caution, with its country', (id, term) => {
    const note = drug(id).cautions.filter((c) => c.includes(term) && c.startsWith('The US label'));
    expect(note).toHaveLength(1);
    expect(canon(id)).toContain(note[0]);
    expect(list(id)).not.toContain(term);
  });
  it('propofol says that the anesthesia and procedure contraindications are not shown', () => {
    const note = drug('propofol').cautions.find((c) => c.includes('contraindications for anesthesia and procedures, which are not shown here'));
    expect(note).toBeDefined();
    expect(canon('propofol')).toContain(note);
  });
});
