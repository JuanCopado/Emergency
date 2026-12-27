import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Calculator from '../pages/Calculator';
import DrugDetail from '../pages/DrugDetail';
import { drugs, getDrug } from '../data';
import { LANGUAGES } from '../i18n';
import { renderAt } from './render';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); while (restore.length) restore.pop()!(); });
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
/** Emergency rule of epinephrine, written out. */
const NOTE: Record<string, string> = {
  es: "En emergencias con peligro de muerte, las contraindicaciones son relativas",
  pt: "Em emergências com risco de vida, as contraindicações são relativas",
  zh: "在危及生命的紧急情况下，禁忌证是相对的",
  fr: "Dans les urgences mettant la vie en danger, les contre-indications sont relatives",
  de: "In lebensbedrohlichen Notfällen sind Gegenanzeigen relativ",
  it: "Nelle emergenze con pericolo di vita le controindicazioni sono relative",
  ru: "При угрожающих жизни неотложных состояниях противопоказания являются относительными",
  ja: "生命を脅かす緊急時には、禁忌は相対的である",
  ko: "생명을 위협하는 응급상황에서 금기는 상대적이다",
  hi: "जानलेवा आपात स्थितियों में निषेध सापेक्ष होते हैं",
  tr: "Yaşamı tehdit eden acil durumlarda kontrendikasyonlar görecelidir",
  id: "Dalam keadaan darurat yang mengancam jiwa, kontraindikasi bersifat relatif",
  ar: "في الطوارئ المهددة للحياة تكون موانع الاستعمال نسبية",
  en: "In life-threatening emergencies, contraindications are relative",
};
const at = [{ path: '/calculator', element: <Calculator /> }];
const withList = drugs.filter((d) => d.contraindications.length > 0).map((d) => d.id);
/** Every drug has its own list now: the notice stays as a guard, tested on a drug whose list is emptied for the test. */
const emptied = (id: string) => { const drug = getDrug(id)!; const list = drug.contraindications; drug.contraindications = []; restore.push(() => { drug.contraindications = list; }); };
const restore: (() => void)[] = [];

describe('calculadora · contraindicaciones', () => {
  it('los 17 fármacos tienen lista propia', () => {
    expect(withList).toHaveLength(17);
    expect(drugs).toHaveLength(17);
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

  it('un fármaco sin lista propia lo dice en lugar de callar', async () => {
    const id = 'milrinone';
    emptied(id);
    await renderAt(`/calculator?drug=${id}`, at, 'en');
    const block = screen.getByTestId('calc-contraindications');
    expect(block).toHaveTextContent(NOT_LISTED.en!);
    expect(block.querySelectorAll('li')).toHaveLength(0);
  });

  it('el aviso de lista ausente cambia al cambiar de fármaco', async () => {
    emptied('milrinone');
    await renderAt('/calculator?drug=milrinone', at, 'es');
    expect(screen.getByTestId('calc-contraindications')).toHaveTextContent(NOT_LISTED.es!);
    fireEvent.change(screen.getByTestId('calc-drug'), { target: { value: 'levosimendan' } });
    expect(screen.queryByTestId('calc-contraindications-not-listed')).not.toBeInTheDocument();
    expect(screen.getByTestId('calc-contraindications').querySelectorAll('li')).toHaveLength(1);
    fireEvent.change(screen.getByTestId('calc-drug'), { target: { value: 'milrinone' } });
    expect(screen.getByTestId('calc-contraindications-not-listed')).toBeInTheDocument();
  });

  it.each(LANGUAGES.map((l) => l.code))('%s: aviso de lista ausente en su idioma', async (lang) => {
    emptied('milrinone');
    await renderAt('/calculator?drug=milrinone', at, lang);
    expect(screen.getByTestId('calc-contraindications-not-listed')).toHaveTextContent(NOT_LISTED[lang]!);
  });

  it.each(LANGUAGES.filter((l) => l.code !== 'en').flatMap((l) => withList.map((id) => [l.code, id, l.htmlLang, l.dir] as const)))('%s, %s: título y texto en su idioma, sin inglés no pedido', async (lang, id, htmlLang, dir) => {
    vi.stubEnv('DEV', false);
    await renderAt(`/calculator?drug=${id}`, at, lang);
    const block = screen.getByTestId('calc-contraindications');
    const list = getDrug(id)!.contraindications;
    await waitFor(() => expect(block.querySelectorAll(`[lang="${htmlLang}"][dir="${dir}"]`)).toHaveLength(list.length + (getDrug(id)!.contraindicationsNote ? 1 : 0)));
    expect(block.querySelectorAll('[lang="en"]')).toHaveLength(0);
    for (const text of list) expect(block.textContent).not.toContain(text);
    const title = block.querySelector('h2')!.textContent;
    expect(title).toBe(TITLES[lang]);
  });

  it.each(LANGUAGES.map((l) => l.code))('%s, adrenalina: la regla de emergencia va primero, como aviso y sin cruz, en pantalla, hoja impresa y ficha', async (lang) => {
    vi.stubEnv('DEV', false);
    const drug = getDrug('epinephrine')!;
    const checkBlock = async (block: HTMLElement, noteId: string) => {
      const note = within(block).getByTestId(noteId);
      if (lang !== 'en') await waitFor(() => expect(note.querySelector('[data-state="draft"]')).not.toBeNull());
      expect(note.textContent).toContain(NOTE[lang]!);
      expect(note.closest('li')).toBeNull();
      expect(note.compareDocumentPosition(block.querySelector('ul')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    };
    await renderAt('/calculator?drug=epinephrine', at, lang);
    const block = screen.getByTestId('calc-contraindications');
    await checkBlock(block, 'calc-contraindications-note');
    expect(block.querySelectorAll('li')).toHaveLength(drug.contraindications.length);
    act(() => { window.dispatchEvent(new Event('beforeprint')); });
    const sheet = screen.getByTestId('calc-print-contraindications');
    expect(sheet.textContent).toContain(NOTE[lang]!);
    expect(sheet.querySelector('ul')!.textContent).not.toContain(NOTE[lang]!);
    cleanup();
    await renderAt('/drugs/epinephrine', [{ path: '/drugs/:id', element: <DrugDetail /> }], lang);
    await checkBlock(document.getElementById('sec-cautions')!.closest('section') ?? document.body, 'drug-contraindications-note');
  });

  it('los demás fármacos no muestran esa regla', async () => {
    await renderAt('/calculator?drug=norepinephrine', at, 'en');
    expect(screen.queryByTestId('calc-contraindications-note')).not.toBeInTheDocument();
  });
});
