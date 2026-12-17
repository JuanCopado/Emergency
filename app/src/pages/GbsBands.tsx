const labels: Record<string, string> = {
  es: 'Equivalencia BUN derivada · una cifra decimal',
  en: 'Derived BUN equivalent · one decimal place',
  pt: 'Equivalência de BUN derivada · uma casa decimal',
  zh: '换算的 BUN 等效值 · 显示一位小数',
  fr: 'Équivalence BUN dérivée · une décimale',
  de: 'Abgeleiteter BUN-Wert · eine Dezimalstelle',
  it: 'Equivalenza BUN derivata · un decimale',
  ru: 'Расчётный эквивалент BUN · один десятичный знак',
  ja: 'BUN 換算値 · 小数第1位まで表示',
  ko: 'BUN 환산값 · 소수점 첫째 자리 표시',
  hi: 'परिकलित BUN समतुल्य · एक दशमलव स्थान',
  tr: 'Türetilmiş BUN eşdeğeri · tek ondalık basamak',
  id: 'Nilai BUN hasil konversi · satu angka desimal',
  ar: 'قيمة BUN المكافئة المشتقة · منزلة عشرية واحدة',
};

export function GbsBands({ lang, bands }: { lang: string; bands: string[] }) {
  const locale = Object.hasOwn(labels, lang) ? lang : 'es';
  const decimal = new Intl.NumberFormat(locale).formatToParts(1.5).find(p => p.type === 'decimal')?.value ?? '.';
  return <aside lang={locale} className="space-y-1">
    <p>{labels[locale]}</p>
    <div dir="ltr">
      <p>Urea mmol/L × 2{decimal}8 = BUN mg/dL</p>
      <ul>{bands.map(row => <li key={row}>{row.replaceAll('.', decimal)}</li>)}</ul>
    </div>
  </aside>;
}
