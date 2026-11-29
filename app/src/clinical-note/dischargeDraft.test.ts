import { describe, expect, it } from 'vitest';
import { buildDischargeReportDraft, type DischargeDraftLabels, type DischargeDraftSource } from './dischargeDraft';

const labels: DischargeDraftLabels = { chief: 'CHIEF', hpi: 'HPI', pmh: 'PMH', allergies: 'ALLERGIES', chronicMedications: 'CHRONIC', exam: 'EXAM', problems: 'PROBLEMS', episodeTreatment: 'EPISODE', planDisposition: 'DISPOSITION' };
const empty: DischargeDraftSource = { chief: '', hpi: '', pmh: '', allergies: '', chronicMedications: '', exam: '', problems: '', episodeTreatment: [] };

describe('discharge report draft', () => {
  it('keeps only the blocks the physician wrote, verbatim and in a fixed order', () => {
    const text = buildDischargeReportDraft({ ...empty, hpi: ' SYNTHETIC_HPI ', chief: 'SYNTHETIC_CHIEF', allergies: '   ' }, labels);
    expect(text).toBe('CHIEF\nSYNTHETIC_CHIEF\n\nHPI\nSYNTHETIC_HPI');
  });
  it('is empty without data and invents nothing', () => {
    expect(buildDischargeReportDraft(empty, labels)).toBe('');
  });
  it('labels episode treatment as such and skips empty sections', () => {
    const text = buildDischargeReportDraft({ ...empty, episodeTreatment: [{ title: 'Medication', text: 'SYNTHETIC_PLAN' }, { title: 'Monitoring', text: ' ' }] }, labels);
    expect(text).toBe('EPISODE\nMedication: SYNTHETIC_PLAN');
    expect(text).not.toContain('Monitoring');
  });
  it('keeps the validated plan disposition in its own block, after the episode treatment', () => {
    const text = buildDischargeReportDraft({ ...empty, planDisposition: ' SYNTHETIC_DISPOSITION ', episodeTreatment: [{ title: 'Medication', text: 'SYNTHETIC_PLAN' }] }, labels);
    expect(text).toBe('EPISODE\nMedication: SYNTHETIC_PLAN\n\nDISPOSITION\nSYNTHETIC_DISPOSITION');
  });
  it('adds the reviewed TESTS results in their own last block, only when there are any', () => {
    const labelled = { ...labels, reviewedTests: 'TESTS' };
    expect(buildDischargeReportDraft({ ...empty, reviewedTests: ['anion-gap: 18 mmol/L', ' '] }, labelled)).toBe('TESTS\nanion-gap: 18 mmol/L');
    expect(buildDischargeReportDraft({ ...empty, planDisposition: 'D', reviewedTests: ['cockcroft-gault: 22 mL/min'] }, { ...labelled, planDisposition: 'DISPOSITION' }))
      .toBe('DISPOSITION\nD\n\nTESTS\ncockcroft-gault: 22 mL/min');
    expect(buildDischargeReportDraft({ ...empty, reviewedTests: [] }, labelled)).toBe('');
  });
});
