import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { drugs, getDrug } from '../data';
import { LANGUAGES } from '../i18n';
import Calculator from '../pages/Calculator';
import { renderAt } from './render';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });
const at = [{ path: '/calculator', element: <Calculator /> }];
const type = (id: string, value: string) => fireEvent.change(screen.getByTestId(id), { target: { value } });
const beforePrint = () => act(() => { window.dispatchEvent(new Event('beforeprint')); });
const afterPrint = () => act(() => { window.dispatchEvent(new Event('afterprint')); });
const sheet = () => screen.getByTestId('calc-print-sheet');
const plain = (x: string) => x.replaceAll('`', '');
const NO_RATE = 'No infusion rate is printed: complete or correct the data first.';

/** Expected texts, written out: button, printed at, no patient, no rate, unsupported screen. */
const TEXTS: Record<string, [string, string, string, string, string]> = {
  en: ["Print / PDF", "Printed:", "This sheet does not identify the patient: check who it belongs to.", "No infusion rate is printed: complete or correct the data first.", "This screen is not set up for printing. If it has its own print or PDF button, use that."],
  es: ["Imprimir / PDF", "Impreso:", "Esta hoja no identifica al paciente: compruebe a quién corresponde.", "No se imprime ninguna velocidad: complete o corrija antes los datos.", "Esta pantalla no está preparada para imprimir. Si tiene su propio botón de imprimir o PDF, úselo."],
  pt: ["Imprimir / PDF", "Impresso:", "Esta folha não identifica o doente: confirme a quem pertence.", "Não é impresso nenhum ritmo: complete ou corrija primeiro os dados.", "Este ecrã não está preparado para impressão. Se tiver o seu próprio botão de imprimir ou PDF, use-o."],
  zh: ["打印 / PDF", "打印时间：", "本页不含患者身份信息：请核对属于哪位患者。", "未打印输注速率：请先补全或更正数据。", "此页面不支持打印。如页面自带打印或 PDF 按钮，请使用该按钮。"],
  fr: ["Imprimer / PDF", "Imprimé :", "Cette feuille n'identifie pas le patient : vérifier à qui elle correspond.", "Aucun débit n'est imprimé : compléter ou corriger d'abord les données.", "Cet écran n'est pas prévu pour l'impression. S'il possède son propre bouton d'impression ou PDF, l'utiliser."],
  de: ["Drucken / PDF", "Gedruckt:", "Dieses Blatt identifiziert den Patienten nicht: Zuordnung prüfen.", "Es wird keine Infusionsrate gedruckt: zuerst die Daten ergänzen oder korrigieren.", "Diese Ansicht ist nicht zum Drucken eingerichtet. Falls sie eine eigene Druck- oder PDF-Schaltfläche hat, diese verwenden."],
  it: ["Stampa / PDF", "Stampato:", "Questo foglio non identifica il paziente: verificare a chi appartiene.", "Non viene stampata alcuna velocità: completare o correggere prima i dati.", "Questa schermata non è predisposta per la stampa. Se ha un proprio pulsante di stampa o PDF, usare quello."],
  ru: ["Печать / PDF", "Напечатано:", "Этот лист не идентифицирует пациента: проверьте, к кому он относится.", "Скорость инфузии не печатается: сначала заполните или исправьте данные.", "Этот экран не подготовлен для печати. Если на нём есть своя кнопка печати или PDF, используйте её."],
  ja: ["印刷 / PDF", "印刷日時：", "この用紙には患者を特定する情報がありません。どの患者のものか確認してください。", "注入速度は印刷されません。先にデータを入力または修正してください。", "この画面は印刷に対応していません。画面に専用の印刷または PDF ボタンがある場合は、それを使用してください。"],
  ko: ["인쇄 / PDF", "인쇄 일시:", "이 용지에는 환자 식별 정보가 없습니다. 어느 환자의 것인지 확인하십시오.", "주입 속도는 인쇄되지 않습니다. 먼저 데이터를 입력하거나 수정하십시오.", "이 화면은 인쇄용으로 준비되어 있지 않습니다. 자체 인쇄 또는 PDF 버튼이 있으면 그것을 사용하십시오."],
  hi: ["प्रिंट / PDF", "प्रिंट का समय:", "यह पृष्ठ रोगी की पहचान नहीं बताता: जाँचें कि यह किसका है।", "इन्फ्यूज़न दर प्रिंट नहीं की जाती: पहले डेटा पूरा करें या सुधारें।", "यह स्क्रीन प्रिंट के लिए तैयार नहीं है। यदि इसका अपना प्रिंट या PDF बटन है, तो उसका उपयोग करें।"],
  tr: ["Yazdır / PDF", "Yazdırıldı:", "Bu sayfa hastanın kimliğini göstermez: kime ait olduğunu kontrol edin.", "İnfüzyon hızı yazdırılmaz: önce verileri tamamlayın veya düzeltin.", "Bu ekran yazdırmaya uygun değil. Kendi yazdırma veya PDF düğmesi varsa onu kullanın."],
  id: ["Cetak / PDF", "Dicetak:", "Lembar ini tidak mengidentifikasi pasien: periksa milik siapa.", "Laju infus tidak dicetak: lengkapi atau perbaiki data terlebih dahulu.", "Layar ini tidak disiapkan untuk dicetak. Jika ada tombol cetak atau PDF sendiri, gunakan tombol itu."],
  ar: ["طباعة / PDF", "طُبع في:", "هذه الورقة لا تحدد هوية المريض: تحقق ممن تخصه.", "لا يُطبع معدل التسريب: أكمل البيانات أو صححها أولًا.", "هذه الشاشة غير مهيأة للطباعة. إذا كان لها زر طباعة أو PDF خاص بها، فاستخدمه."],
};

describe('hoja de impresión de la calculadora', () => {
  it('solo existe mientras se imprime, con el botón o desde el menú del navegador', async () => {
    const print = vi.fn(() => { window.dispatchEvent(new Event('beforeprint')); });
    vi.stubGlobal('print', print);
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    expect(screen.queryByTestId('calc-print-sheet')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('calc-print'));
    expect(print).toHaveBeenCalledTimes(1);
    expect(sheet().parentElement).toBe(document.body);
    afterPrint();
    expect(screen.queryByTestId('calc-print-sheet')).not.toBeInTheDocument();
    beforePrint();
    expect(sheet()).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('levosimendán: mismas cifras que la pantalla, datos completos, contraindicaciones y las 21 precauciones una sola vez', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    type('calc-weight', '70');
    const onScreen = screen.getByTestId('rate-display').textContent!;
    beforePrint();
    const text = sheet().textContent!;
    expect(screen.getByTestId('calc-print-result')).toHaveTextContent(`Pump rate${onScreen} mL/hExact: 16.8 mL/h`);
    for (const part of ['12.5 mg', '500 mL', '25 mcg/mL', 'Glucose 5%', '70 kg', '0.1 mcg/kg/min', '0.1 mcg/kg/min × 70 kg = 7 mcg/min', '7 mcg/min × 60 min/h = 420 mcg/h', '420 mcg/h ÷ 25 mcg/mL = 16.8 mL/h', 'does not identify the patient', 'Printed: ']) expect(text).toContain(part);
    const drug = getDrug('levosimendan')!;
    expect(drug.cautions).toHaveLength(21);
    for (const c of [...drug.cautions, ...drug.contraindications]) expect(text.split(plain(c)), c).toHaveLength(2);
    expect(sheet().querySelector('thead')).toHaveTextContent(/Levosimendan/);
    expect(sheet().querySelector('details, button, input')).toBeNull();
  });

  it.each(drugs.map((d) => d.id))('%s: lleva todas sus precauciones y su lista de contraindicaciones, o el aviso de que falta', async (id) => {
    await renderAt(`/calculator?drug=${id}`, at, 'en');
    beforePrint();
    const drug = getDrug(id)!;
    for (const c of drug.cautions) expect(screen.getByTestId('calc-print-cautions').textContent).toContain(plain(c));
    const block = screen.getByTestId('calc-print-contraindications').textContent!;
    if (drug.contraindications.length) for (const c of drug.contraindications) expect(block).toContain(plain(c));
    else expect(block).toContain('Contraindications are not listed in this calculator');
  });

  const noRate = async (reason: string) => {
    beforePrint();
    const block = screen.getByTestId('calc-print-result');
    expect(block).toHaveTextContent(NO_RATE);
    expect(block).toHaveTextContent(reason);
    expect(block.querySelector('.calc-print-figure')).toBeNull();
    expect(sheet().textContent).not.toMatch(/\d mL\/h/);
  };

  it('sin peso no imprime velocidad', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    await noRate('No weight');
  });
  it('con un peso no válido no imprime velocidad, tampoco en un fármaco de dosis fija', async () => {
    await renderAt('/calculator?drug=vasopressin', at, 'en');
    type('calc-weight', '999');
    await noRate('Enter a weight between');
  });
  it('con una dosis no válida no imprime velocidad', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    type('calc-weight', '70'); type('calc-dose', '0');
    await noRate('Enter a positive number');
  });
  it('sin dosis no imprime velocidad', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    type('calc-weight', '70'); type('calc-dose', '');
    await noRate('Enter a dose');
  });
  it('con la concentración propia a medias no imprime velocidad', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    type('calc-weight', '70');
    fireEvent.click(screen.getByText('Custom concentration'));
    type('custom-amount', '12.5');
    await noRate('Select a preparation');
  });

  it('con cantidad cero en la concentración propia no imprime velocidad', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    type('calc-weight', '70');
    fireEvent.click(screen.getByText('Custom concentration'));
    type('custom-amount', '0'); type('custom-volume', '250');
    await noRate('positive');
  });
  it('en el cálculo inverso sin velocidad escrita no imprime dosis administrada', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    type('calc-weight', '70');
    fireEvent.click(screen.getByText('mL/h → dose'));
    type('calc-rate', '');
    await noRate('Enter');
  });
  it('sin peso, una dosis excesiva imprime su alerta y la dosis escrita, pero no la velocidad', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    type('calc-dose', '10');
    const shown = screen.getByTestId('plausibility-high').textContent!.trim();
    await noRate('No weight');
    expect(screen.getByTestId('calc-print-alerts').textContent).toContain(shown);
    expect(screen.getByTestId('calc-print-alerts').textContent).toContain(screen.getByTestId('plausibility-thresholds').textContent!);
    expect(sheet()).toHaveTextContent('10 mcg/kg/min');
  });
  it('sin peso, una concentración propia muy distinta de la habitual imprime su alerta', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    fireEvent.click(screen.getByText('Custom concentration'));
    type('custom-amount', '1250'); type('custom-volume', '50');
    const shown = screen.getByTestId('plausibility-conc').textContent!.trim();
    await noRate('No weight');
    expect(screen.getByTestId('calc-print-alerts').textContent).toContain(shown);
  });

  it('concentración propia: imprime la cantidad, el volumen y la velocidad de la pantalla', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    type('calc-weight', '70');
    fireEvent.click(screen.getByText('Custom concentration'));
    type('custom-amount', '12.5'); type('custom-volume', '250');
    beforePrint();
    expect(screen.getByTestId('calc-print-result')).toHaveTextContent(`8.4 mL/h`);
    expect(screen.getByTestId('calc-print-result')).toHaveTextContent(`${screen.getByTestId('rate-display').textContent} mL/h`);
    for (const part of ['Custom concentration', '12.5 mg', '250 mL', '0.05 mg/mL']) expect(sheet()).toHaveTextContent(part);
  });

  it('cálculo inverso: imprime la dosis administrada y la velocidad escrita', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    type('calc-weight', '70');
    fireEvent.click(screen.getByText('mL/h → dose'));
    type('calc-rate', '16.8');
    beforePrint();
    expect(screen.getByTestId('calc-print-result')).toHaveTextContent('Delivered dose0.1 mcg/kg/min');
    expect(sheet()).toHaveTextContent('16.8 mL/h × 25 mcg/mL = 420 mcg/h');
  });

  it('una dosis por encima del máximo imprime también su alerta', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    type('calc-weight', '70'); type('calc-dose', '10');
    const shown = screen.getByTestId('plausibility-high').textContent!.trim();
    beforePrint();
    expect(screen.getByTestId('calc-print-alerts').textContent).toContain(shown);
  });

  it('dentro de otra pantalla no ofrece imprimir ni monta la hoja', async () => {
    await renderAt('/calculator?drug=levosimendan', [{ path: '/calculator', element: <Calculator embedded initial={{ drug: 'levosimendan', weight: '70' }} /> }], 'en');
    expect(screen.queryByTestId('calc-print')).not.toBeInTheDocument();
    beforePrint();
    expect(screen.queryByTestId('calc-print-sheet')).not.toBeInTheDocument();
  });

  it.each(LANGUAGES.map((l) => [l.code, l.htmlLang] as const))('%s: hoja y avisos en su idioma, sin inglés no pedido', async (lang, htmlLang) => {
    vi.stubEnv('DEV', false);
    await renderAt('/calculator?drug=levosimendan', [{ path: '/calculator', element: <Calculator /> }], lang);
    if (lang !== 'en') await waitFor(() => expect(document.querySelector('[data-state="draft"]')).not.toBeNull());
    beforePrint();
    const [action, printed, patient, rate, unsupported] = TEXTS[lang]!;
    expect(screen.getByTestId('calc-print')).toHaveTextContent(action);
    expect(sheet().querySelector('thead')).toHaveTextContent(printed);
    expect(sheet()).toHaveTextContent(patient);
    expect(screen.getByTestId('calc-print-result')).toHaveTextContent(rate);
    expect(screen.getByTestId('print-unsupported')).toHaveTextContent(unsupported);
    if (lang === 'en') return;
    expect(sheet().querySelectorAll('[lang="en"]')).toHaveLength(0);
    expect(sheet().querySelectorAll(`ul [lang="${htmlLang}"]`).length).toBeGreaterThanOrEqual(22);
    for (const c of getDrug('levosimendan')!.cautions) expect(sheet().textContent).not.toContain(c);
  });
});

describe('pantallas sin hoja de impresión', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
  it('el aviso cede ante cualquier hoja que exista en la app', () => {
    const rule = css.match(/body:not\(:has\(([^)]*)\)\) \{\s*& > :not\(\.print-unsupported\)/)![1]!;
    for (const name of new Set([...css.matchAll(/\.([a-z-]+-(?:print|guide|module)-sheet|clinical-(?:guide|module)-sheet|[a-z]+-print-(?:sheet|root))\b/g)].map((m) => m[1]!))) expect(rule).toContain(`.${name}`);
    expect(rule).toContain('[data-quick-reference]');
  });
});
