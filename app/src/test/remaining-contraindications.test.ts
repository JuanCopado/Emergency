import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import data from '../data/drugs.json';

const lines = readFileSync(resolve(process.cwd(), '../clinical/modules/cardiovascular.md'), 'utf8').split('\n');
const START: Record<string, string> = { milrinone: '- **Milrinone**, position', phenylephrine: '- **Phenylephrine**, position', 'angiotensin-ii': '- **Angiotensin II** (only if' };
const HEADER = 'owner decisions CT-0 to CT-5, 2026-12-26): ';
const canon = (id: string) => lines.find((line) => line.startsWith(START[id]!))!;
const drug = (id: string) => data.drugs.find((d) => d.id === id)!;
const list = (id: string) => drug(id).contraindications.join(' ');

/** Key terms of each label, written out: they do not come from the app nor from the canon. */
const TERMS: Record<string, string[]> = {
  milrinone: ['Hypersensitivity to milrinone or any of the excipients', 'Severe hypovolemia'],
  phenylephrine: ['Hypersensitivity to phenylephrine or any of the excipients', 'Severe hypertension or peripheral vascular disease', 'ischemic gangrene or vascular thrombosis', 'Non-selective MAO inhibitors, also within 2 weeks', 'fatal hyperthermia', 'Severe hyperthyroidism', 'without requiring it to be severe'],
  'angiotensin-ii': ['Hypersensitivity to angiotensin II or any of the excipients'],
};
/** What the label only warns about (section 4.4), or only the US label says: a caution, never a contraindication. */
const CAUTIONS: [string, string][] = [
  ['milrinone', 'severe obstructive aortic or pulmonary valve disease or hypertrophic subaortic stenosis'], ['milrinone', 'acute phase of myocardial infarction'],
  ['phenylephrine', 'severe heart failure or cardiogenic shock'], ['phenylephrine', 'lists no contraindications'],
  ['angiotensin-ii', 'does not recommend it in cardiogenic shock'], ['angiotensin-ii', 'lists no contraindications'], ['angiotensin-ii', 'VTE prophylaxis'],
];
/** Openings of the cautions added with these lists; the earlier ones stay elsewhere in the canon line. */
const ADDED = ['The Spanish label', 'The EU label', 'The US label', 'Of the US phenylephrine labels'];
describe('milrinone, phenylephrine and angiotensin II: contraindications in canon and app', () => {
  it.each(Object.keys(TERMS))('%s: every term of the label, and the same sentences in both, in both directions', (id) => {
    for (const term of TERMS[id]!) expect(list(id)).toContain(term);
    let rest = canon(id).split(HEADER)[1]!.split(' US label: DailyMed')[0]!;
    for (const text of drug(id).contraindications) {
      expect(rest).toContain(text);
      rest = rest.replace(text, '');
    }
    for (const text of drug(id).cautions.filter((c) => /label/.test(c) && ADDED.some((start) => c.startsWith(start)))) {
      expect(rest).toContain(text);
      rest = rest.replace(text, '');
    }
    expect(rest.trim()).toBe('');
  });
  it.each(CAUTIONS)('%s: «%s» is a caution', (id, term) => {
    expect(drug(id).cautions.filter((c) => c.includes(term))).toHaveLength(1);
    expect(list(id)).not.toContain(term);
  });
  it('angiotensin II: marketed in Spain, Portugal not verified, in both', () => {
    for (const text of [drug('angiotensin-ii').position, canon('angiotensin-ii')]) {
      expect(text).toContain('authorised in the EU and listed as marketed in Spain');
      expect(text).toContain('availability in Portugal not verified');
    }
  });
  it('the canon gives the revision date of the US phenylephrine labels, apart from the date of the web page', () => {
    expect(canon('phenylephrine')).toContain('revised 4/2025, DailyMed page updated 7/2026');
    expect(lines.find((line) => line.startsWith('- **Phenylephrine, another current US label'))).toContain('revised 4/2024, DailyMed page updated 8/2026');
  });
});
