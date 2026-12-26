import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Calculator from '../pages/Calculator';
import { drugs, getDrug } from '../data';
import { LANGUAGES } from '../i18n';
import { renderAt } from './render';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
/** Expected texts, written out so the test does not compare the interface with itself. */
const TITLES: Record<string, string> = {
  fr: "Contre-indications",
  de: "Gegenanzeigen",
  it: "Controindicazioni",
  ru: "Противопоказания",
  ja: "禁忌",
  ko: "금기",
  hi: "प्रतिनिर्देश",
  tr: "Kontrendikasyonlar",
  id: "Kontraindikasi",
  ar: "موانع الاستعمال",
  es: "Contraindicaciones",
  pt: "Contraindicações",
  zh: "禁忌证",
};
const NOT_LISTED: Record<string, string> = {
  en: "Contraindications are not listed in this calculator; check the product information.",
  es: "Contraindicaciones no recogidas en esta calculadora; consulte la ficha técnica.",
  pt: "Contraindicações não incluídas nesta calculadora; consulte o RCM.",
  zh: "本计算器未列出禁忌证；请查阅药品说明书。",
  fr: "Les contre-indications ne sont pas répertoriées dans ce calculateur ; consulter le RCP.",
  de: "Gegenanzeigen sind in diesem Rechner nicht aufgeführt; Fachinformation beachten.",
  it: "Le controindicazioni non sono riportate in questo calcolatore; consultare il riassunto delle caratteristiche del prodotto.",
  ru: "Противопоказания не приведены в этом калькуляторе; см. инструкцию к препарату.",
  ja: "この計算ツールには禁忌は記載されていません。添付文書を確認してください。",
  ko: "이 계산기에는 금기가 기재되어 있지 않습니다. 제품 설명서를 확인하십시오.",
  hi: "इस कैलकुलेटर में प्रतिनिर्देश सूचीबद्ध नहीं हैं; औषधि की उत्पाद जानकारी देखें।",
  tr: "Kontrendikasyonlar bu hesaplayıcıda yer almaz; kısa ürün bilgisine bakın.",
  id: "Kontraindikasi tidak dicantumkan dalam kalkulator ini; periksa informasi produk.",
  ar: "موانع الاستعمال غير مدرجة في هذه الحاسبة؛ راجع معلومات المنتج الدوائي.",
};
const at = [{ path: '/calculator', element: <Calculator /> }];
const withList = drugs.filter((d) => d.contraindications.length > 0).map((d) => d.id);
const withoutList = drugs.filter((d) => d.contraindications.length === 0).map((d) => d.id);

describe('calculadora · contraindicaciones', () => {
  it('los fármacos con lista propia son siete: cinco vasoactivos, levosimendán y dexmedetomidina', () => {
    expect([...withList].sort()).toEqual(['dexmedetomidine', 'dobutamine', 'dopamine', 'epinephrine', 'levosimendan', 'norepinephrine', 'vasopressin']);
  });

  it.each(withList)('%s: muestra todas, antes de las precauciones y de los datos', async (id) => {
    await renderAt(`/calculator?drug=${id}`, at, 'en');
    const block = screen.getByTestId('calc-contraindications');
    expect(block).toHaveTextContent('Contraindications');
    expect(block.querySelectorAll('li')).toHaveLength(getDrug(id)!.contraindications.length);
    for (const text of getDrug(id)!.contraindications) expect(block.textContent).toContain(text);
    for (const later of ['calc-cautions', 'calc-drug'])
      expect(block.compareDocumentPosition(screen.getByTestId(later)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each(withoutList)('%s: sin lista propia, lo dice en lugar de callar', async (id) => {
    await renderAt(`/calculator?drug=${id}`, at, 'en');
    const block = screen.getByTestId('calc-contraindications');
    expect(block).toHaveTextContent(NOT_LISTED.en!);
    expect(block.querySelectorAll('li')).toHaveLength(0);
  });

  it('el aviso de lista ausente cambia al cambiar de fármaco', async () => {
    await renderAt('/calculator?drug=milrinone', at, 'es');
    expect(screen.getByTestId('calc-contraindications')).toHaveTextContent(NOT_LISTED.es!);
    fireEvent.change(screen.getByTestId('calc-drug'), { target: { value: 'levosimendan' } });
    expect(screen.queryByTestId('calc-contraindications-not-listed')).not.toBeInTheDocument();
    expect(screen.getByTestId('calc-contraindications').querySelectorAll('li')).toHaveLength(1);
    fireEvent.change(screen.getByTestId('calc-drug'), { target: { value: 'milrinone' } });
    expect(screen.getByTestId('calc-contraindications-not-listed')).toBeInTheDocument();
  });

  it.each(LANGUAGES.map((l) => l.code))('%s: aviso de lista ausente en su idioma', async (lang) => {
    await renderAt('/calculator?drug=ketamine', at, lang);
    expect(screen.getByTestId('calc-contraindications-not-listed')).toHaveTextContent(NOT_LISTED[lang]!);
  });

  it.each(LANGUAGES.filter((l) => l.code !== 'en').flatMap((l) => withList.map((id) => [l.code, id, l.htmlLang, l.dir] as const)))('%s, %s: título y texto en su idioma, sin inglés no pedido', async (lang, id, htmlLang, dir) => {
    vi.stubEnv('DEV', false);
    await renderAt(`/calculator?drug=${id}`, at, lang);
    const block = screen.getByTestId('calc-contraindications');
    const list = getDrug(id)!.contraindications;
    await waitFor(() => expect(block.querySelectorAll(`[lang="${htmlLang}"][dir="${dir}"]`)).toHaveLength(list.length));
    expect(block.querySelectorAll('[lang="en"]')).toHaveLength(0);
    for (const text of list) expect(block.textContent).not.toContain(text);
    const title = block.querySelector('h2')!.textContent;
    expect(title).toBe(TITLES[lang]);
  });
});
