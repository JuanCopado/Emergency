import { describe, expect, it } from 'vitest';
import languages from '../i18n/locales/languages.json';
import { INTEGRATION_COPY } from './integrationCopy';

const leaves = (value: unknown, path = ''): [string, string][] => (typeof value === 'object' && value !== null
  ? Object.entries(value).flatMap(([key, child]) => leaves(child, `${path}/${key}`))
  : [[path, String(value)]]);
const placeholders = (text: string) => (text.match(/\{\{\w+\}\}/g) ?? []).sort().join(',');
const master = leaves(INTEGRATION_COPY.en);
const ocrFallback = {
  es: ['no disponible', 'PDF con texto', 'transcripción revisada'],
  en: ['unavailable', 'text PDF', 'reviewed transcript'],
  pt: ['indisponível', 'PDF com texto', 'transcrição revista'],
  zh: ['未提供OCR', '含文本的PDF', '已核对的转录文本'],
  fr: ['indisponible', 'PDF avec texte', 'transcription vérifiée'],
  de: ['nicht verfügbar', 'PDF mit Text', 'geprüfte Abschrift'],
  it: ['non disponibile', 'PDF con testo', 'trascrizione verificata'],
  ru: ['недоступно', 'PDF с текстом', 'проверенную расшифровку'],
  ja: ['利用できません', 'テキスト付きPDF', '確認済みの転記'],
  ko: ['사용할 수 없습니다', '텍스트가 있는 PDF', '검토한 전사문'],
  hi: ['उपलब्ध नहीं है', 'टेक्स्ट वाला PDF', 'जाँचा हुआ प्रतिलेख'],
  tr: ['kullanılamıyor', 'Metin içeren PDF', 'incelenmiş bir döküm'],
  id: ['tidak tersedia', 'PDF berisi teks', 'transkrip yang telah diperiksa'],
  ar: ['لا يتوفر', 'PDF ذا نص', 'نصًا منسوخًا ومُراجعًا'],
} satisfies Record<keyof typeof INTEGRATION_COPY, [string, string, string]>;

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
  it.each(languages.map(entry => entry.code as keyof typeof INTEGRATION_COPY))('%s explains unavailable OCR and the reviewed import options', code => {
    const { ocr } = INTEGRATION_COPY[code];
    for (const message of [ocr.serviceDown, ocr.serviceErrors.unavailable]) {
      for (const phrase of ocrFallback[code]) expect(message).toContain(phrase);
    }
    for (const help of [ocr.serviceDown, ocr.serviceErrors.unavailable, ocr.loadHint, ocr.loadDocumentHint]) {
      expect(help).not.toMatch(/\bpython(?:3(?:\.\d+)?)?\b|\.py\b|\b8768\b/i);
    }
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
