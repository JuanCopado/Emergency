/**
 * Generic structural labels of a preparation ("Standard", "Fluid-restricted"…) and the "Critical check:" prefix are
 * shown in the interface language. Clinical notes, doses, volumes and concentrations are never touched; any label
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

export function prepLabel(label: string, ui: (source: string) => string): string {
  const match = /^([A-Za-z -]+?)(\s*\([^)]*\))?$/.exec(label.trim());
  const key = match?.[1];
  if (!key || !(key in GENERIC)) return label;
  return `${ui(GENERIC[key]!)}${match?.[2] ?? ''}`;
}

export function cautionText(text: string, ui: (source: string) => string): string {
  return text.startsWith('Critical check:') ? `${ui('Verificación crítica')}:${text.slice('Critical check:'.length)}` : text;
}
