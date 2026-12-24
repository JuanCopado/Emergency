import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import data from '../data/drugs.json';

const canon = readFileSync(resolve(process.cwd(), '../clinical/modules/cardiovascular.md'), 'utf8').split('\n').find((line) => line.startsWith('- **Levosimendan**, position'))!;
const drug = data.drugs.find((d) => d.id === 'levosimendan')!;

describe('levosimendan: the app says what the accepted canon says', () => {
  it.each(['severe hypotension/tachycardia', 'significant mechanical obstruction of ventricular filling or emptying', 'history of torsades de pointes', 'CrCl below 30 mL/min', 'severe hepatic impairment'])('contraindication: %s', (text) => {
    expect(canon).toContain(text);
    expect(drug.contraindications.join(' ')).toContain(text);
  });
  it('does not credit the SmPC with omitting the loading dose', () => {
    expect(canon).toContain('omitting the loading dose follows the ESC 2026 warning, not the SmPC');
    expect(drug.dosing.loading!.text).toContain('Omitting the loading dose is not an SmPC recommendation');
    expect(drug.dosing.loading!.text).not.toMatch(/or omit/);
    expect(drug.dosing.loading!.text).toMatch(/6 micrograms\/kg when already on IV inotropes\/vasodilators \(section 4\.2\).*more conservative regimen is advised \(section 4\.4\)/);
  });
  it('gives both monitoring periods with their conditions', () => {
    const cautions = drug.cautions.join(' ');
    for (const text of ['for at least 3 days after the end of the infusion or until clinically stable', 'for at least 5 days', 'may need more than 5 days with any sign of a persistent fall', 'may be shorter than 5 days if the patient is clinically stable', 'may need to be longer with mild-moderate renal/hepatic impairment']) {
      expect(canon).toContain(text);
      expect(cautions).toContain(text);
    }
    expect(canon).toContain('for at least 4--5 days after the end of the infusion');
    expect(cautions).toContain('for at least 4-5 days after the end of the infusion');
  });
  it('keeps the dose', () => {
    expect(drug.dosing.loading).toMatchObject({ doseMin: 6, doseMax: 12, durationMin: 10, optional: true });
    expect(drug.dosing.range).toMatchObject({ min: 0.05, max: 0.2 });
  });
});
