import { describe, expect, it } from 'vitest';
import languages from '../i18n/locales/languages.json';
import { INTEGRATION_COPY } from './integrationCopy';

const leaves = (value: unknown, path = ''): [string, string][] => (typeof value === 'object' && value !== null
  ? Object.entries(value).flatMap(([key, child]) => leaves(child, `${path}/${key}`))
  : [[path, String(value)]]);
const placeholders = (text: string) => (text.match(/\{\{\w+\}\}/g) ?? []).sort().join(',');
const master = leaves(INTEGRATION_COPY.en);

describe('integration-panel copy in the 14 interface languages', () => {
  it('has an entry for every interface language and no extra one', () => {
    expect(Object.keys(INTEGRATION_COPY).sort()).toEqual(languages.map(entry => entry.code).sort());
  });
  it.each(languages.map(entry => entry.code))('%s has the same keys and placeholders as the English master and no empty text', code => {
    const own = leaves((INTEGRATION_COPY as Record<string, unknown>)[code]);
    expect(own.map(([path]) => path)).toEqual(master.map(([path]) => path));
    for (const [index, [path, text]] of own.entries()) {
      expect(text.trim(), `${code}${path}`).not.toBe('');
      expect(placeholders(text), `${code}${path}`).toBe(placeholders(master[index]?.[1] ?? ''));
    }
  });
  it.each(languages.map(entry => entry.code))('%s keeps the command and the SHA-256 wording unchanged', code => {
    const ocr = (INTEGRATION_COPY as Record<string, typeof INTEGRATION_COPY.en>)[code]!.ocr;
    expect(ocr.serviceDown).toContain('python3 app/src/clinical-note/ocr/sidecar/ocr_service.py');
    expect(ocr.serviceErrors.image_hash_mismatch).toContain('SHA-256');
  });
  it('translation and OCR validation are declared apart in every language', () => {
    for (const entry of languages) {
      const ocr = (INTEGRATION_COPY as Record<string, typeof INTEGRATION_COPY.en>)[entry.code]!.ocr;
      expect(ocr.translationNotValidation.length).toBeGreaterThan(10);
      expect(Object.keys(ocr.evidence).sort()).toEqual(['indicative', 'measured', 'none']);
    }
  });
});
