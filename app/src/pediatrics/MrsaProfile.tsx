import type { Regimen } from './catalog';

export function MrsaProfile({ regimen, values, change, label }: {
  regimen: Regimen; values: Record<string, string>; label: string;
  change: (field: string, value: string) => void;
}) {
  if (regimen.id !== 'tmp-smx-mrsa-skin') return null;
  return <label className="block">{label} · TMP/SMX
    <select className="input" data-field="mrsa_profile" value={values.mrsa_profile ?? 'queensland'}
      onChange={event => change('mrsa_profile', event.target.value)}>
      <option value="queensland">Queensland · CHQ-GDL-01202</option>
      <option value="rch-2026">RCH Melbourne · 2026-10 · (3)</option>
    </select>
  </label>;
}
