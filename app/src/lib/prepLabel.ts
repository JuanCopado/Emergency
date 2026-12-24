import i18n, { textDirection } from '../i18n';
import labels from '../i18n/infusionLabels.json';
/**
 * Generic structural labels of a preparation ("Standard", "Fluid-restricted"…) are shown in the active language. Clinical notes, doses, volumes and concentrations are never touched; any label
 * that is not an exact generic term (optionally followed by a bracketed detail) stays as written in the source.
 */
const GENERIC: Record<string, string> = {
  Standard: 'Estándar',
  Dilute: 'Diluida',
  'Fluid-restricted': 'Restricción de volumen',
  'Fluid restriction': 'Restricción de volumen',
  Premix: 'Premezcla',
  Alternative: 'Alternativa',
  Label: 'Según etiqueta',
};

/** Labels of a preparation in the active language; they are part of the calculator drafts (see i18n/infusionTexts). */
export function infusionLabel(term: string, lang: string | undefined): string | undefined {
  return (labels as Record<string, Record<string, string>>)[term]?.[lang ?? ''];
}

export function prepLabel(label: string, ui: (source: string) => string): string {
  const lang = i18n.resolvedLanguage;
  const undiluted = /^(\S+) undiluted$/.exec(label);
  const word = undiluted && infusionLabel('undiluted', lang);
  if (undiluted && word) return `${undiluted[1]} ${word}`;
  const match = /^([A-Za-z -]+?)(\s*\([^)]*\))?$/.exec(label.trim());
  const key = match?.[1];
  if (!key) return label;
  const translated = infusionLabel(key, lang) ?? (key in GENERIC ? ui(GENERIC[key]!) : undefined);
  // A left-to-right mark keeps "(200 mL)" in order next to an Arabic label.
  const detail = textDirection(lang) === 'rtl' ? (match?.[2] ?? '').replace('(', '(\u200e') : match?.[2] ?? '';
  return translated ? `${translated}${detail}` : label;
}
