import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import data from '../data/drugs.json';

const canon = readFileSync(resolve(process.cwd(), '../clinical/modules/cardiovascular.md'), 'utf8').split('\n').find((line) => line.startsWith('- **Levosimendan**, position'))!;
const drug = data.drugs.find((d) => d.id === 'levosimendan')!;

describe('levosimendan: the app says what the accepted canon says', () => {
  it.each(['hypersensitivity to levosimendan or any of the excipients', 'severe hypotension/tachycardia', 'significant mechanical obstruction of ventricular filling or emptying', 'history of torsades de pointes', 'CrCl below 30 mL/min', 'severe hepatic impairment'])('contraindication: %s', (text) => {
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
  it.each(['correct severe hypovolemia and low serum potassium before the infusion, and monitor serum potassium during treatment', 'use with caution and strict ECG monitoring with ongoing coronary ischemia, a prolonged QT interval of any cause or medicines that prolong it', 'use with caution with atrial fibrillation with rapid ventricular response or potentially life-threatening arrhythmias', 'levosimendan has not been studied in cardiogenic shock'])('section 4.4 precaution: %s', (text) => {
    expect(canon).toContain(text);
    expect(drug.cautions.join(' ')).toContain(text);
  });
  it('canon only: reconciles cardiogenic-shock use with the SmPC', () => {
    expect(canon).toContain('levosimendan has not been studied in cardiogenic shock. The SmPC therefore does not support use in cardiogenic shock. ACC 2025 Table 2 (2I-V044; ungraded, descriptive; not FDA approved for clinical use in the United States) lists levosimendan among agents used in cardiogenic shock with a range of 0.05--0.2 micrograms/kg/min, without a loading dose, starting dose or duration; this listing is not a recommendation. The 0.1 micrograms/kg/min and 24 hours above come from SmPC section 4.2, for acutely decompensated severe chronic heart failure, not from ACC 2025 (owner decision 2026-12-24).');
    expect(canon).toContain('pathway, where any use is outside the SmPC, no loading dose is used. SmPC infusion (section 4.2), for acutely decompensated severe chronic heart failure: 0.1 micrograms/kg/min (range 0.05--0.2) for a recommended 24 hours.');
    expect(canon).toContain('SmPC infusion arithmetic, not a `cardiogenic-shock` regimen, 70 kg at 0.1 micrograms/kg/min: 0.1 x 70 x 60 = 420 micrograms/h; 420 / 25 = 16.8 mL/h');
    expect(canon).toContain('ACC 2025 (p. 11) advises using vasoactive medications in cardiogenic shock at the lowest possible dose that supports adequate perfusion and for the shortest possible duration; its Table 2 shows decreased systemic vascular resistance and blood pressure with levosimendan, and the SmPC contraindicates levosimendan in severe hypotension (section 4.3) (owner decision 2026-12-24).');
    expect(drug.cautions.join(' ')).not.toContain('2I-V044');
  });
  it('gives the section 4.2 response rule in canon and app', () => {
    const cautions = drug.cautions.join(' ');
    for (const text of ['minutes of a dose adjustment, and as clinically indicated', 'lower the infusion rate to 0.05 micrograms/kg/min or stop the infusion']) {
      expect(canon).toContain(text);
      expect(cautions).toContain(text);
    }
    expect(canon).toContain('assess the response with the loading dose or within 30--60 minutes');
    expect(cautions).toContain('assess the response with the loading dose or within 30-60 minutes');
  });
  it('says how long the effects last after stopping, in canon and app', () => {
    const cautions = drug.cautions.join(' ');
    const rest = 'partly because of active metabolites, so they can continue after the infusion is stopped; the exact duration of all of them has not been determined';
    expect(canon).toContain(`hemodynamic effects generally last 7--10 days, ${rest}`);
    expect(cautions).toContain(`hemodynamic effects generally last 7-10 days, ${rest}`);
  });
  it('gives the renal and hepatic precaution in canon and app', () => {
    const text = 'use with caution in mild-moderate renal impairment (active metabolite concentrations may rise, and data on their elimination are limited) and in mild-moderate hepatic impairment (exposure to the metabolites may be prolonged); in both, the hemodynamic effect may be more pronounced and prolonged.';
    expect(canon).toContain(text);
    expect(drug.cautions.join(' ')).toContain(text);
  });
  it.each([
    "do not use in children or adolescents under 18 years",
    "during treatment, monitor ECG, blood pressure, heart rate and urine output",
    "the infusion rate may be raised to 0.2 micrograms/kg/min if the initial dose is tolerated and a greater hemodynamic effect is needed",
    "no information is available on use in restrictive cardiomyopathy, hypertrophic cardiomyopathy, severe mitral valve insufficiency, myocardial rupture, cardiac tamponade or right ventricular infarction",
    "hemoglobin and hematocrit may fall; use with special caution in patients with ischemic cardiovascular disease and concurrent anemia",
    "each 5 mL vial contains 3925 mg of ethanol (about 98% v/v), which is harmful in alcohol addiction; take it into account in pregnancy, breastfeeding and high-risk groups such as patients with liver disease or epilepsy; it may alter the effect of other medicines, and the effects of the alcohol may be reduced because the infusion is usually given slowly over 24 hours"])('remaining SmPC point in canon and app: %s', (text) => {
    expect(canon).toContain(text);
    expect(drug.cautions.join(' ')).toContain(text);
  });
  it('gives the limited-experience warning in canon and app', () => {
    const text = 'experience with repeated administration is limited, as is experience with concurrent use of other vasoactive agents, including inotropes (except digoxin); assess benefit and risk individually for each patient';
    expect(canon).toContain(text);
    expect(drug.cautions.join(' ')).toContain(text);
  });
  it.each([
    "hospital use only, in an inpatient unit with monitoring facilities and experience with inotropic agents",
    "give the infusion by the intravenous route only, through a peripheral or central line",
    "experience is limited in patients with severe heart failure awaiting heart transplantation"])('closing SmPC point in canon and app: %s', (text) => {
    expect(canon).toContain(text);
    expect(drug.cautions.join(' ')).toContain(text);
  });
  it.each([
    "dilute before administration",
    "a fall in systolic and diastolic blood pressure may be an initial hemodynamic effect; use with caution in patients with low baseline systolic and diastolic blood pressure or at risk of hypotensive episodes, for whom a more conservative dosing regimen is recommended; the physician must adapt the dose and duration of treatment to the condition and response of the patient",
  ])('dilution and hypotension warning in canon and app: %s', (text) => {
    expect(canon).toContain(text);
    expect(drug.cautions.join(' ')).toContain(text);
  });
  it('keeps the dose', () => {
    expect(drug.dosing.loading).toMatchObject({ doseMin: 6, doseMax: 12, durationMin: 10, optional: true });
    expect(drug.dosing.range).toMatchObject({ min: 0.05, max: 0.2 });
  });
});
