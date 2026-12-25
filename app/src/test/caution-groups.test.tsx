import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Calculator from '../pages/Calculator';
import { drugs, getDrug } from '../data';
import { CAUTION_FRAGMENTS, CAUTION_GROUPS, groupCautions } from '../lib/cautionGroups';
import { LANGUAGES } from '../i18n';
import { renderAt } from './render';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
/** Expected texts, written out so the test does not compare the interface with itself: before, limits, during, after, lower title, pointer. */
const TEXTS: Record<string, string[]> = {
  en: ["Check before starting", "Limits of use", "During the infusion", "After stopping the infusion", "Cautions during and after the infusion", "More cautions follow the result: during the infusion and after stopping it."],
  es: ["Comprobar antes de empezar", "Límites de uso", "Durante la perfusión", "Después de suspender la perfusión", "Precauciones durante y después de la perfusión", "Hay más precauciones tras el resultado: durante la perfusión y después de suspenderla."],
  pt: ["Verificar antes de começar", "Limites de utilização", "Durante a perfusão", "Depois de suspender a perfusão", "Precauções durante e depois da perfusão", "Há mais precauções a seguir ao resultado: durante a perfusão e depois de a suspender."],
  zh: ["开始前核对", "使用限制", "输注期间", "停止输注后", "输注期间及输注后的注意事项", "结果下方还有更多注意事项：输注期间和停止输注后。"],
  fr: ["À vérifier avant de commencer", "Limites d'utilisation", "Pendant la perfusion", "Après l'arrêt de la perfusion", "Précautions pendant et après la perfusion", "D'autres précautions figurent après le résultat : pendant la perfusion et après son arrêt."],
  de: ["Vor Beginn prüfen", "Anwendungsgrenzen", "Während der Infusion", "Nach Beenden der Infusion", "Vorsichtsmaßnahmen während und nach der Infusion", "Weitere Vorsichtsmaßnahmen folgen nach dem Ergebnis: während der Infusion und nach deren Beenden."],
  it: ["Verificare prima di iniziare", "Limiti d'uso", "Durante l'infusione", "Dopo la sospensione dell'infusione", "Precauzioni durante e dopo l'infusione", "Altre precauzioni seguono il risultato: durante l'infusione e dopo la sua sospensione."],
  ru: ["Проверить перед началом", "Ограничения применения", "Во время инфузии", "После прекращения инфузии", "Меры предосторожности во время и после инфузии", "Другие меры предосторожности указаны после результата: во время инфузии и после её прекращения."],
  ja: ["開始前の確認", "使用上の制限", "投与中", "投与中止後", "投与中および投与後の注意事項", "結果の後に続きの注意事項があります：投与中および投与中止後。"],
  ko: ["시작 전 확인", "사용 제한", "주입 중", "주입 중단 후", "주입 중 및 주입 후 주의사항", "결과 아래에 추가 주의사항이 있습니다: 주입 중 및 주입 중단 후."],
  hi: ["शुरू करने से पहले जाँचें", "उपयोग की सीमाएँ", "इन्फ्यूज़न के दौरान", "इन्फ्यूज़न रोकने के बाद", "इन्फ्यूज़न के दौरान और बाद की सावधानियाँ", "परिणाम के बाद और सावधानियाँ हैं: इन्फ्यूज़न के दौरान और उसे रोकने के बाद।"],
  tr: ["Başlamadan önce kontrol edin", "Kullanım sınırları", "İnfüzyon sırasında", "İnfüzyon durdurulduktan sonra", "İnfüzyon sırasında ve sonrasında önlemler", "Sonuçtan sonra başka önlemler de var: infüzyon sırasında ve durdurulduktan sonra."],
  id: ["Periksa sebelum memulai", "Batasan penggunaan", "Selama infus", "Setelah infus dihentikan", "Kewaspadaan selama dan setelah infus", "Ada kewaspadaan lain setelah hasil: selama infus dan setelah infus dihentikan."],
  ar: ["يُتحقق منه قبل البدء", "حدود الاستخدام", "أثناء التسريب", "بعد إيقاف التسريب", "الاحتياطات أثناء التسريب وبعده", "توجد احتياطات أخرى بعد النتيجة: أثناء التسريب وبعد إيقافه."],
};
const at = [{ path: '/calculator', element: <Calculator /> }];
const levo = getDrug('levosimendan')!;
const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('precauciones del levosimendán por momento de uso', () => {
  it('cada precaución corresponde a un solo fragmento y cada fragmento a una sola precaución', () => {
    const all = CAUTION_GROUPS.flatMap((g) => [...CAUTION_FRAGMENTS.levosimendan![g]]);
    expect(all).toHaveLength(levo.cautions.length);
    for (const c of levo.cautions) expect(all.filter((x) => c.includes(x)), c).toHaveLength(1);
    for (const x of all) expect(levo.cautions.filter((c) => c.includes(x)), x).toHaveLength(1);
  });

  it('una precaución nueva sin grupo se muestra en pantalla antes de los datos, no se pierde', async () => {
    levo.cautions.push('New unmapped caution.');
    try {
      await renderAt('/calculator?drug=levosimendan', at, 'en');
      expect(screen.getByTestId('caution-group-before')).toHaveTextContent('New unmapped caution.');
      expect(follows(screen.getByTestId('caution-group-before'), screen.getByTestId('calc-drug'))).toBe(true);
    } finally { levo.cautions.pop(); }
  });

  it('sin precauciones no hay grupos ni tarjeta vacía', () => {
    expect(groupCautions('levosimendan', [])).toBeNull();
    expect(groupCautions('levosimendan', [levo.cautions[0]!])!.map((g) => g.group)).toEqual(['limits']);
  });

  it('solo se agrupa el levosimendán', () => {
    expect(drugs.filter((d) => groupCautions(d.id, d.cautions)).map((d) => d.id)).toEqual(['levosimendan']);
  });

  it('muestra las 21 precauciones una sola vez, cada una en su grupo, alrededor de los datos y el resultado', async () => {
    await renderAt('/calculator?drug=levosimendan', at, 'en');
    expect(levo.cautions).toHaveLength(21);
    for (const c of levo.cautions) expect(document.body.textContent!.split(c), c).toHaveLength(2);
    for (const g of CAUTION_GROUPS) {
      const shown = [...screen.getByTestId(`caution-group-${g}`).querySelectorAll('li')].map((n) => n.textContent!);
      const fragments = CAUTION_FRAGMENTS.levosimendan![g];
      expect(shown).toHaveLength(fragments.length);
      for (const x of fragments) expect(shown.filter((s) => s.includes(x)), x).toHaveLength(1);
    }
    expect(screen.getByTestId('caution-group-before')).toHaveTextContent('3925 mg of ethanol');
    expect(document.querySelector('details [data-testid^="caution-group-"]')).toBeNull();
    const order = ['calc-contraindications', 'calc-more-cautions', 'caution-group-before', 'caution-group-limits', 'calc-drug', 'calc-result', 'caution-group-during', 'caution-group-after'].map((id) => screen.getByTestId(id));
    for (let i = 1; i < order.length; i++) expect(follows(order[i - 1]!, order[i]!), String(i)).toBe(true);
    expect(screen.getByRole('region', { name: 'Cautions & safety' })).not.toBe(screen.getByRole('region', { name: 'Cautions during and after the infusion' }));
  });

  it.each(drugs.filter((d) => d.id !== 'levosimendan' && d.cautions.length > 0).map((d) => d.id))('%s conserva su lista única', async (id) => {
    await renderAt(`/calculator?drug=${id}`, at, 'en');
    const shown = [...screen.getByTestId('calc-cautions').querySelectorAll('li')].map((n) => n.textContent);
    expect(shown).toEqual(getDrug(id)!.cautions.map((c) => c.replaceAll('`', '')));
    expect(screen.queryByTestId('calc-more-cautions')).not.toBeInTheDocument();
    expect(document.querySelector('[data-testid^="caution-group-"]')).toBeNull();
    expect(screen.queryByTestId('calc-cautions-after-result')).not.toBeInTheDocument();
  });

  it.each(LANGUAGES.filter((l) => l.code !== 'en').map((l) => [l.code, l.htmlLang] as const))('%s: títulos y textos en su idioma, sin inglés no pedido', async (lang, htmlLang) => {
    vi.stubEnv('DEV', false);
    await renderAt('/calculator?drug=levosimendan', at, lang);
    const items = () => [...document.querySelectorAll('[data-testid^="caution-group-"] li')];
    expect(items()).toHaveLength(levo.cautions.length);
    await waitFor(() => { for (const li of items()) expect(li.querySelector(`[lang="${htmlLang}"]`)).not.toBeNull(); });
    for (const li of items()) expect(li.querySelector('[lang="en"]')).toBeNull();
    for (const c of levo.cautions) expect(document.body.textContent).not.toContain(c);
    const shown = [...CAUTION_GROUPS.map((g) => screen.getByTestId(`caution-group-${g}`).querySelector('h3')!.textContent),
      screen.getByTestId('calc-cautions-after-result').querySelector('h2')!.textContent, screen.getByTestId('calc-more-cautions').textContent];
    expect(shown).toEqual(TEXTS[lang]);
  });
});
