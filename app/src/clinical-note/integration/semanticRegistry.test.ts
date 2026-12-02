import { afterEach, describe, expect, it } from 'vitest';
import { makeDoc } from './engine';
import { clearProviders, fromLineSelector, listProviders, registerProvider, rejectProvider, suggest, type LineSelector } from './semanticRegistry';
import { declarationOf, unreliableLanguages } from '../ocr/support';

const doc = makeDoc({ id: 'd1', name: 'd1', kind: 'text', text: 'Dolor toracico opresivo desde hace 2 h.\nSin fiebre.\nHemoglobina 9,8 g/dL', scanned: false });

describe('semantic registry (line-selection mode)', () => {
  afterEach(() => clearProviders());
  it('returns only original lines and marks every suggestion as needing human review', async () => {
    const selector: LineSelector = { id: 'fake-small', version: '0', local: true, select: async () => [{ docId: 'd1', line: 1, section: 'hpi' }, { docId: 'd1', line: 99, section: 'hpi' }] };
    registerProvider(fromLineSelector(selector), 'test');
    const result = await suggest([doc], 'fake-small');
    expect(result.accepted.map(a => a.quote)).toEqual(['Dolor toracico opresivo desde hace 2 h.']);
    expect(result).toMatchObject({ requiresHumanReview: true, autonomous: false, rejected: [] });
  });
  it('a provider that proposes text not in the source is rejected by verification, never shown', async () => {
    registerProvider({ id: 'liar', version: '0', local: true, propose: async () => [{ docId: 'd1', section: 'labs', quote: 'Hemoglobina 12,0 g/dL' }] }, 'test');
    const result = await suggest([doc], 'liar');
    expect(result.accepted).toEqual([]);
    expect(result.rejectionRate).toBe(1);
  });
  it('a rejected provider cannot be used; registering never adopts it', async () => {
    registerProvider({ id: 'qwen2.5-1.5b', version: 'q4', local: true, propose: async () => [] }, 'measured unusable alone');
    expect(listProviders()[0]).toMatchObject({ status: 'candidate' });
    rejectProvider('qwen2.5-1.5b', 'not sufficient as autonomous engine');
    await expect(suggest([doc], 'qwen2.5-1.5b')).rejects.toThrow(/rejected/);
  });
});

describe('language declarations', () => {
  it('only es and pt have measured OCR evidence; ar and hi are unsupported; translations are never validated', () => {
    expect(declarationOf('es')).toMatchObject({ ocr: 'label', ocrEvidence: 'measured', extraction: 'verified' });
    expect(declarationOf('ar')).toMatchObject({ ocr: 'unsupported' });
    expect(declarationOf('hi')).toMatchObject({ ocr: 'unsupported' });
    expect(declarationOf('ru')).toMatchObject({ ocr: 'order', ocrEvidence: 'indicative', machineTranslationValidated: false });
    expect(unreliableLanguages()).toEqual(expect.arrayContaining(['ar', 'hi', 'zh', 'en']));
    expect(unreliableLanguages()).not.toContain('es');
  });
});
