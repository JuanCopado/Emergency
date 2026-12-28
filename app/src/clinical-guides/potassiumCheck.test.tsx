import { describe, expect, it, beforeEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import i18n, { LANGUAGES } from '../i18n';
import { getCanonicalGuide, type CanonicalGuide } from './canonical';
import { blockHash, canonicalBlocks, protectedTokens, translationCatalog } from './guideLanguage';
import { GuideReader } from './GuideReader';
import copyTable from './potassiumCheckCopy.json';
import protocol from './hypokalaemiaProtocol.json';
import { checkPotassium, hypoSeverity, ORDER_GATE, PEDIATRIC_WEIGHT_PLAUSIBLE_KG, POTASSIUM_BLOCKS, type PotassiumInput } from './potassiumCheck';

const guide = (id: string) => getCanonicalGuide(id) as CanonicalGuide;
const base: PotassiumInput = { population: 'adult', value: '1.2', unit: 'mmol/L', lower: '3.5', upper: '5.1', doubtful: false };

describe('issue #209 · K value check (logic)', () => {
  it('K 1.2 mmol/L is hypokalaemia in adults and children, never hyperkalaemia', () => {
    expect(checkPotassium(base)).toMatchObject({ kind: 'hypo', k: 1.2 });
    expect(checkPotassium({ ...base, population: 'pediatric', weightKg: '18' })).toMatchObject({ kind: 'hypo', k: 1.2 });
    expect(checkPotassium({ ...base, value: '1.2', unit: 'mEq/L' })).toMatchObject({ kind: 'hypo', k: 1.2 });
  });
  it('adult and paediatric safety data differ; paediatrics without weight keeps weight missing', () => {
    const adult = checkPotassium(base);
    const child = checkPotassium({ ...base, population: 'pediatric' });
    const childWeighed = checkPotassium({ ...base, population: 'pediatric', weightKg: '18' });
    expect(adult.kind === 'hypo' && adult.missing).not.toContain('weight');
    expect(child.kind === 'hypo' && child.missing).toContain('weight');
    expect(childWeighed.kind === 'hypo' && childWeighed.missing).not.toContain('weight');
    for (const item of ['age', 'renal', 'urine', 'ecg', 'magnesium', 'formulation', 'access', 'contraindications']) expect(adult.kind === 'hypo' && adult.missing).toContain(item);
  });
  it('negative controls: normal, high, wrong unit, non-numeric, missing or inverted interval, doubtful', () => {
    expect(checkPotassium({ ...base, value: '4.2' })).toEqual({ kind: 'normal', k: 4.2 });
    expect(checkPotassium({ ...base, value: '6.0' })).toMatchObject({ kind: 'hyper', ukkaSevere: false });
    expect(checkPotassium({ ...base, value: '6.5' })).toMatchObject({ kind: 'hyper', ukkaSevere: true });
    expect(checkPotassium({ ...base, population: 'pediatric', value: '7.0' })).toMatchObject({ kind: 'hyper', ukkaSevere: false });
    expect(checkPotassium({ ...base, unit: 'other' })).toEqual({ kind: 'invalid', issue: 'unit' });
    for (const value of ['', 'abc', '-1.2', '0', '1.2.3']) expect(checkPotassium({ ...base, value })).toEqual({ kind: 'invalid', issue: 'value' });
    expect(checkPotassium({ ...base, value: '4.2', lower: '' })).toEqual({ kind: 'invalid', issue: 'interval' });
    expect(checkPotassium({ ...base, lower: '', upper: '' })).toMatchObject({ kind: 'hypo', severity: 'severe', immediate: true });
    expect(checkPotassium({ ...base, value: '4.2', lower: '', upper: '' })).toEqual({ kind: 'needs_interval', k: 4.2 });
    expect(checkPotassium({ ...base, population: 'pediatric', value: '7.0', lower: '', upper: '' })).toEqual({ kind: 'needs_interval', k: 7 });
    expect(checkPotassium({ ...base, value: '6.5', lower: '', upper: '' })).toMatchObject({ kind: 'hyper', ukkaSevere: true });
    expect(checkPotassium({ ...base, value: '4.2', lower: '5.1', upper: '3.5' })).toEqual({ kind: 'invalid', issue: 'interval' });
    expect(checkPotassium({ ...base, doubtful: true })).toMatchObject({ kind: 'hypo', doubtful: true });
  });
  it('Work retest 07/12: an erroneous optional interval never hides a literal-threshold alert; it is flagged instead', () => {
    for (const [lower, upper] of [['3.5', ''], ['', '5.1'], ['5', '3.5'], ['3.5', '3.5'], ['abc', '5.1'], ['9'.repeat(310), '5.1']] as [string, string][]) {
      expect(checkPotassium({ ...base, lower, upper }), `${lower}|${upper}`).toMatchObject({ kind: 'hypo', severity: 'severe', immediate: true, intervalInvalid: true });
      expect(checkPotassium({ ...base, population: 'pediatric', lower, upper })).toMatchObject({ kind: 'hypo', severity: 'critical', immediate: true, intervalInvalid: true });
      expect(checkPotassium({ ...base, value: '6.5', lower, upper })).toMatchObject({ kind: 'hyper', ukkaSevere: true, intervalInvalid: true });
      // Without a literal-threshold result the erroneous interval stays an error: no classification is inferred from it.
      expect(checkPotassium({ ...base, value: '4.2', lower, upper })).toEqual({ kind: 'invalid', issue: 'interval' });
      expect(checkPotassium({ ...base, population: 'pediatric', value: '7.0', lower, upper })).toEqual({ kind: 'invalid', issue: 'interval' });
      expect(checkPotassium({ ...base, population: 'pediatric', ageGroup: 'neonate', lower, upper })).toEqual({ kind: 'out_of_scope', k: 1.2 });
    }
    expect(checkPotassium(base)).not.toHaveProperty('intervalInvalid');
    expect(checkPotassium({ ...base, lower: '', upper: '' })).not.toHaveProperty('intervalInvalid');
  });

  it('Work retest 07/12 (7492670599): a valid but contradictory interval never inverts a literal-threshold alert; it is flagged', () => {
    // Adult UKKA K ≥6.5: an interval placing K below its lower limit must not turn hyperkalaemia into hypokalaemia.
    for (const [value, lower, upper] of [['6.5', '7', '8'], ['7', '7.1', '8'], ['6.5', '6.6', '9']] as [string, string, string][]) {
      const r = checkPotassium({ ...base, value, lower, upper });
      expect(r, `${value}|${lower}|${upper}`).toMatchObject({ kind: 'hyper', ukkaSevere: true, intervalConflict: true });
      expect(r).not.toHaveProperty('intervalInvalid');
    }
    // Literal hypokalaemia (SPS/RCH): an interval placing K above its upper limit must not turn it into hyperkalaemia.
    expect(checkPotassium({ ...base, value: '2.4', lower: '1', upper: '2' })).toMatchObject({ kind: 'hypo', severity: 'severe', immediate: true, intervalConflict: true });
    expect(checkPotassium({ ...base, population: 'pediatric', value: '1.2', lower: '0.5', upper: '1' })).toMatchObject({ kind: 'hypo', severity: 'critical', immediate: true, intervalConflict: true });
    // Controls from the retest and consistent intervals: unchanged, no conflict flag.
    for (const [lower, upper] of [['3.5', '5.1'], ['6.5', '8'], ['', '']] as [string, string][]) {
      const r = checkPotassium({ ...base, value: '6.5', lower, upper });
      expect(r, `${lower}|${upper}`).toMatchObject({ kind: 'hyper', ukkaSevere: true });
      expect(r).not.toHaveProperty('intervalConflict');
    }
    expect(checkPotassium(base)).not.toHaveProperty('intervalConflict');
    expect(checkPotassium({ ...base, value: '3.6', lower: '3.7', upper: '5.1' })).toEqual(expect.objectContaining({ kind: 'hypo', severity: 'below_interval' }));
    expect(checkPotassium({ ...base, value: '3.6', lower: '3.7', upper: '5.1' })).not.toHaveProperty('intervalConflict');
    expect(checkPotassium({ ...base, value: '5.5', lower: '3.5', upper: '5.1' })).toMatchObject({ kind: 'hyper', ukkaSevere: false });
    // Paediatrics has no UKKA threshold. DEC-209-E1: an interval whose lower limit is above 3.5 mmol/L is implausible
    // and no longer turns K 7.0 into hypokalaemia (see the dedicated test below).
    expect(checkPotassium({ ...base, population: 'pediatric', value: '7', lower: '7.1', upper: '8' })).toEqual({ kind: 'needs_interval', k: 7, intervalImplausible: true });
  });
  it('NUM D domain 1–180 and retained DEC-209-E3 warning above 150, adults unaffected', () => {
    const ped = { ...base, population: 'pediatric' as const, value: '1.2', ageGroup: 'child' as const };
    for (const weightKg of ['150.01', '151', '180']) {
      const r = checkPotassium({ ...ped, weightKg });
      expect(r, weightKg).toMatchObject({ kind: 'hypo', severity: 'critical', weightUnusual: true });
      expect((r as { missing: string[] }).missing, weightKg).not.toContain('weight');
    }
    for (const weightKg of ['1', '18', '18.5', '150']) expect(checkPotassium({ ...ped, weightKg }), weightKg).not.toHaveProperty('weightUnusual');
    // Invalid weights stay missing and are not reported as unusual (Work retest 7494872663 unchanged).
    for (const weightKg of ['0.0001','0.5','0.99','181','9'.repeat(310), '0', 'abc', '']) {
      const r = checkPotassium({ ...ped, weightKg });
      expect(r).not.toHaveProperty('weightUnusual');
      expect((r as { missing: string[] }).missing).toContain('weight');
    }
    expect(checkPotassium({ ...base, value: '1.2', weightKg: '181' })).not.toHaveProperty('weightUnusual');
    expect(PEDIATRIC_WEIGHT_PLAUSIBLE_KG).toEqual({ min: 1, max: 150 });
  });
  it('DEC-209-E1 · paediatric interval with lower limit >3.5 mmol/L: warned as implausible, never used to classify; adults unchanged', () => {
    const ped = { ...base, population: 'pediatric' as const, weightKg: '18', ageGroup: 'child' as const };
    // Without a literal threshold the implausible interval classifies nothing (neither hypo nor hyper).
    for (const value of ['7', '9', '4', '3.6']) expect(checkPotassium({ ...ped, value, lower: '7.1', upper: '8' }), value).toEqual({ kind: 'needs_interval', k: Number(value), intervalImplausible: true });
    expect(checkPotassium({ ...ped, value: '3.8', lower: '4.1', upper: '5.3' })).toEqual({ kind: 'needs_interval', k: 3.8, intervalImplausible: true });
    // Literal RCH thresholds still classify; the flag is kept.
    expect(checkPotassium({ ...ped, value: '2.4', lower: '3.6', upper: '5' })).toMatchObject({ kind: 'hypo', severity: 'severe', immediate: true, intervalImplausible: true });
    expect(checkPotassium({ ...ped, value: '1.2', lower: '3.6', upper: '5' })).toMatchObject({ kind: 'hypo', severity: 'critical', intervalImplausible: true });
    // Boundary: a lower limit of exactly 3.5 mmol/L is plausible.
    for (const [value, kind] of [['3.4', 'hypo'], ['4', 'normal'], ['5.5', 'hyper']] as const) {
      const r = checkPotassium({ ...ped, value, lower: '3.5', upper: '5' });
      expect(r, value).toMatchObject({ kind });
      expect(r).not.toHaveProperty('intervalImplausible');
    }
    // Invalid intervals keep their own flag; adults are outside this decision.
    expect(checkPotassium({ ...ped, value: '2.4', lower: '5', upper: '4' })).toMatchObject({ kind: 'hypo', intervalInvalid: true });
    expect(checkPotassium({ ...base, value: '3.6', lower: '3.7', upper: '5.1' })).toEqual(expect.objectContaining({ kind: 'hypo', severity: 'below_interval' }));
    expect(checkPotassium({ ...base, value: '7', lower: '7.1', upper: '8' })).toMatchObject({ kind: 'hyper', ukkaSevere: true, intervalConflict: true });
    for (const r of [checkPotassium({ ...base, value: '3.6', lower: '3.7', upper: '5.1' }), checkPotassium({ ...base, value: '7', lower: '7.1', upper: '8' })]) expect(r).not.toHaveProperty('intervalImplausible');
  });
  it('Work retest 07/12: non-finite numbers are rejected for K, weight and interval', () => {
    const huge = '9'.repeat(310);
    expect(Number(huge)).toBe(Infinity);
    expect(checkPotassium({ ...base, value: huge })).toEqual({ kind: 'invalid', issue: 'value' });
    expect(checkPotassium({ ...base, value: `${huge}.5`, lower: '', upper: '' })).toEqual({ kind: 'invalid', issue: 'value' });
    expect(checkPotassium({ ...base, value: '4.2', upper: huge })).toEqual({ kind: 'invalid', issue: 'interval' });
    const child = checkPotassium({ ...base, population: 'pediatric', weightKg: huge });
    expect(child.kind === 'hypo' && child.missing).toContain('weight');
    for (const value of ['Infinity', 'NaN', '1e3', '0x10']) expect(checkPotassium({ ...base, value })).toEqual({ kind: 'invalid', issue: 'value' });
  });
  it('K 1.2 without interval, weight or forms: severe (adult, SPS) and critical (child, RCH), immediate in both', () => {
    const adult = checkPotassium({ population: 'adult', value: '1.2', unit: 'mmol/L', lower: '', upper: '', doubtful: false });
    const child = checkPotassium({ population: 'pediatric', value: '1.2', unit: 'mmol/L', lower: '', upper: '', doubtful: false });
    expect(adult).toMatchObject({ kind: 'hypo', severity: 'severe', immediate: true });
    expect(child).toMatchObject({ kind: 'hypo', severity: 'critical', immediate: true });
    expect(child.kind === 'hypo' && child.missing).toContain('weight');
  });
  it('severity thresholds come from the cited source of each population', () => {
    expect([3.4, 3.0, 2.9, 2.5, 2.4].map((k) => hypoSeverity('adult', k))).toEqual(['mild', 'mild', 'moderate', 'moderate', 'severe']);
    expect([3.4, 3.1, 3.0, 2.99, 2.5, 2.4, 2.0, 1.9].map((k) => hypoSeverity('pediatric', k))).toEqual(['mild', 'mild', 'mild', 'moderate', 'moderate', 'severe', 'severe', 'critical']);
    // DEC-209-B4: RCH lists 3.0 in both mild and moderate; exactly 3.0 is mild, moderate is 2.5 to <3.0 (adult SPS unchanged).
    expect(checkPotassium({ ...base, population: 'pediatric', ageGroup: 'child', value: '3.0' })).toMatchObject({ kind: 'hypo', severity: 'mild', immediate: false });
    expect(hypoSeverity('adult', 3.5)).toBeUndefined();
    expect(checkPotassium({ ...base, value: '3.6', lower: '3.7', upper: '5.1' })).toMatchObject({ kind: 'hypo', severity: 'below_interval', immediate: false });
  });
  it('neonates are out of scope; the paediatric order gate requires age group and weight, the adult one never weight', () => {
    expect(checkPotassium({ ...base, population: 'pediatric', ageGroup: 'neonate' })).toEqual({ kind: 'out_of_scope', k: 1.2 });
    expect(ORDER_GATE.pediatric).toEqual(expect.arrayContaining(['age', 'weight', 'renal', 'urine', 'magnesium', 'ecg', 'product']));
    expect(ORDER_GATE.adult).not.toContain('weight');
    expect(ORDER_GATE.adult).toEqual(expect.arrayContaining(['renal', 'urine', 'magnesium', 'ecg', 'product']));
  });
  it('protocol JSON: candidate, unreviewed, every step in 14 languages with the protected tokens of English', () => {
    expect(protocol._meta).toMatchObject({ status: 'candidate', review: 'pending_clinical_review', runtime_allowed: false, reviewedBy: null, clinicalStatus: 'CLINICALLY_PENDING' });
    for (const step of [...protocol.adult, ...protocol.pediatric] as { id: string; sources: string[]; text: Record<string, string> }[]) {
      for (const key of step.sources) expect(Object.keys(protocol.sources), step.id).toContain(key);
      for (const l of LANGUAGES) {
        expect(step.text[l.code], `${step.id} ${l.code}`).toBeTruthy();
        expect(protectedTokens(step.text[l.code]!), `${step.id} ${l.code}`).toBe(protectedTokens(step.text.en!));
      }
    }
  });
  it('protocol doses match the cited canonical module blocks; no mL/h figure; RCUK arrest regimen documented only', () => {
    const adultBlocks = canonicalBlocks(guide('potassium-emergencies').sectionBody).join(' ');
    const childBlocks = canonicalBlocks(guide('pediatric-electrolyte-emergencies').sectionBody).join(' ');
    const en = (list: { id: string; text: Record<string, string> }[], id: string) => list.find((s) => s.id === id)!.text.en!;
    expect(adultBlocks).toMatch(/10 mmol\/h/);
    expect(adultBlocks).toMatch(/20 mmol\/h/);
    expect(en(protocol.adult, 'a_iv_rate')).toMatch(/10 mmol\/h.*20 mmol\/h/);
    for (const token of ['1–2 mmol/kg', '20 mmol', '5 mmol/kg', '50 mmol']) expect(en(protocol.pediatric, 'p_oral')).toContain(token);
    for (const token of [/0\.2 mmol\/kg\/h/, /10 mmol\/h/, /0\.4 mmol\/kg\/h/, /20 mmol\/h/]) { expect(childBlocks).toMatch(token); expect(en(protocol.pediatric, 'p_iv')).toMatch(token); }
    expect(childBlocks).toMatch(/1(?:--|[–-])2 mmol\/kg\/dose, max 20 mmol\/dose/);
    for (const step of [...protocol.adult, ...protocol.pediatric]) expect(step.text.en).not.toMatch(/\d\s?mL\/h/);
    // DEC-209-B1: RCUK 2025 adult arrest regimen as documented information, no automatic order, never with a pulse.
    const arrest = protocol.adult.find((s) => s.id === 'a_arrest')!;
    expect(arrest.text.en).toMatch(/20 mmol IV\/IO over 2–3 min, followed by 10 mmol over 2 min/);
    expect(arrest.text.en).toMatch(/pending medical validation: no automatic order, volume, concentration or infusion rate/);
    expect(arrest.text.en).toMatch(/never in a patient with a pulse; not extrapolated to children/);
    expect(arrest.sources).toEqual(['rcuk2025', 'owner_20261207']);
    expect(protocol.pediatric.some((s) => /20 mmol IV\/IO/.test(s.text.en!))).toBe(false);
    // DEC-209-E2: RCUK 2025 paediatric arrest regimen, literal, as documented information; never the adult regimen.
    const childArrest = protocol.pediatric.find((s) => s.id === 'p_arrest')!;
    expect(childArrest.phase).toBe('arrest');
    expect(childArrest.sources).toEqual(['rcuk2025_ped', 'owner_20261207e']);
    expect(childArrest.text.en).toMatch(/severe hypokalaemia \(<2\.5 mmol\/L\), RCUK documents potassium 1 mmol\/kg \(max 30 mmol\) at 2 mmol\/min for 10 min, then the rest of the dose \(if necessary\) in 5–10 min/);
    expect(childArrest.text.en).toMatch(/until serum potassium is >2\.5 mmol\/L/);
    expect(childArrest.text.en).toMatch(/0\.5–1 mmol\/kg\/h, max 20 mmol\/h\): this differs from the RCH rates and is kept as a discrepancy, not applied outside arrest/);
    expect(childArrest.text.en).toMatch(/pending medical validation: no automatic order, volume, concentration or infusion rate is generated; the adult regimen is not used in children/);
    expect(protocol.sources.rcuk2025_ped.url).toBe('https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/paediatric-basic-life-support-guidelines');
    expect(protocol.pediatric.map((s) => s.id).slice(0, 3)).toEqual(['p_scope', 'p_immediate', 'p_arrest']);
    // DEC-209-B2: the SPS 20–40 mmol/L figure is a concentration; no dose, volume or mL/h is derived from it.
    expect(en(protocol.adult, 'a_iv_rate')).toMatch(/20–40 or 40 mmol\/L is a concentration: no mmol dose, volume or mL\/h is derived/);
    // DEC-209-B3: no invented admission/transfer criteria for adults.
    expect(en(protocol.adult, 'a_disposition')).toMatch(/not defined in the cited sources: local decision \(pending\)/);
    // DEC-209-B4 is stated explicitly in the paediatric severity step.
    expect(en(protocol.pediatric, 'p_severity')).toMatch(/RCH places exactly 3\.0 in both mild and moderate; Emergency classifies 3\.0 as mild and moderate as 2\.5 to <3\.0 mmol\/L/);
  });
  it('branch block indices point to the hypo/hyper paragraphs of each canonical module', () => {
    const adult = canonicalBlocks(guide('potassium-emergencies').sectionBody);
    const child = canonicalBlocks(guide('pediatric-electrolyte-emergencies').sectionBody);
    // 28/12/2026 (HK-09 a HK-13): la rama de la reposición gana la línea de perfil español del potasio y el magnesio.
    expect(POTASSIUM_BLOCKS.adult.hypo.map((i) => adult[i])).toEqual([
      expect.stringMatching(/^For hypokalemia/),
      expect.stringMatching(/^\*\*Spanish product information, potassium and magnesium replacement \(HK-09 to HK-13;/),
    ]);
    // Owner decisions CA-01, POT-01 and POT-02 (24/12/2026): the calcium-salt warning and the trial line belong to the hyperkalaemia branch.
    expect(POTASSIUM_BLOCKS.adult.hyper.map((i) => adult[i])).toEqual([
      expect.stringMatching(/^For hyperkalemic ECG toxicity/),
      expect.stringMatching(/^\*\*Check the calcium salt; the UKKA dose is 6\.8 mmol, not only a volume:\*\*/),
      expect.stringMatching(/^For severe hyperkalemia/),
      expect.stringMatching(/^Add nebulized salbutamol .* use sodium zirconium cyclosilicate in the emergency management of severe hyperkalemia/),
      expect.stringMatching(/^\*\*Salbutamol added to insulin-glucose/),
      expect.stringMatching(/^\[UKKA 2026\].*For haemodialysis patients/),
      // 28/12/2026 (HK-01 a HK-08): el perfil español de los fármacos de la hiperpotasemia distintos del calcio.
      expect.stringMatching(/^\*\*Spanish product information, hyperkalaemia drugs other than calcium \(HK-01 to HK-08;/),
    ]);
    expect([...POTASSIUM_BLOCKS.adult.general, ...POTASSIUM_BLOCKS.adult.hyper, ...POTASSIUM_BLOCKS.adult.hypo]).toEqual(adult.map((_, i) => i));
    expect(POTASSIUM_BLOCKS.pediatric.hypo.map((i) => child[i])).toEqual([
      expect.stringMatching(/^\*\*Hypokalaemia/),
      expect.stringMatching(/^\*\*IV potassium is high-risk/),
      expect.stringMatching(/^\*\*Spanish product information, paediatric potassium and magnesium replacement \(HK-09, HK-11, HK-13;/),
    ]);
    expect(POTASSIUM_BLOCKS.pediatric.hyper.some((i) => /hypok/i.test(child[i]!))).toBe(false);
    // Owner decision 3L-D2 (24/12/2026): the Spanish calcium-chloride label belongs to the paediatric hyperkalaemia branch.
    expect(POTASSIUM_BLOCKS.pediatric.hyper.map((i) => child[i])).toEqual([
      expect.stringMatching(/^\*\*Hyperkalaemia:\*\*/),
      expect.stringMatching(/^\*\*Membrane stabilization/),
      expect.stringMatching(/^\*\*3L-EL04 .*0\.091 mmol\/kg, NOT the 0\.14 mmol\/kg above/),
      expect.stringMatching(/^\*\*Shift potassium intracellularly/),
      expect.stringMatching(/^\*\*Spanish product information, paediatric hyperkalaemia \(HK-01, HK-03, HK-07, HK-08;/),
    ]);
  });
  it('copy exists for all 14 manifest languages with the same keys and protected tokens', () => {
    const table = copyTable as unknown as Record<string, Record<string, string>>;
    const keys = Object.keys(table.en!).sort();
    for (const l of LANGUAGES) {
      expect(Object.keys(table[l.code]!).sort(), l.code).toEqual(keys);
      expect(table[l.code]!.ukka, l.code).toMatch(/6\.5 mmol\/L/);
      expect(table[l.code]!.invalidUnit, l.code).toMatch(/mmol\/L.*mEq\/L/);
    }
    expect(copyTable._meta.review).toBe('machine_draft_unreviewed');
  });
});

describe('issue #209 · K value check in the guide DOM', () => {
  beforeEach(() => { localStorage.clear(); });
  const view = (id: string, lang: string) => render(<MemoryRouter><I18nextProvider i18n={i18n}><GuideReader guide={guide(id)} lang={lang} /></I18nextProvider></MemoryRouter>);
  const enter = (fields: Record<string, string>) => { for (const [id, value] of Object.entries(fields)) fireEvent.change(screen.getByTestId(`potassium-${id}`), { target: { value } }); };
  // 28/12/2026 (HK-01 a HK-13): los índices de POTASSIUM_BLOCKS son del canon, que ya tiene dos bloques más que el catálogo,
  // así que el texto traducido se busca por la huella del bloque y un hueco devuelve undefined en lugar de desplazar la lista.
  const draftBlocks = (id: string, lang: string, idx: number[]) => {
    const canon = canonicalBlocks(guide(id).sectionBody);
    const byHash = new Map(translationCatalog[id]!.locales[lang]!.blocks.map((b) => [b.source, b.text]));
    return idx.map((i) => byHash.get(blockHash(canon[i]!)));
  };
  const translated = (id: string, lang: string, idx: number[]) => draftBlocks(id, lang, idx).filter((t): t is string => !!t);

  it('only the two potassium guides show the check', () => {
    view('pediatric-shock', 'es');
    expect(screen.queryByTestId('potassium-check')).toBeNull();
  });

  it('ES adult · K 1,2 → hypokalaemia, hypo draft paragraphs only, no hyperkalaemia paragraphs, no order', async () => {
    await act(async () => { await i18n.changeLanguage('es'); });
    view('potassium-emergencies', 'es');
    expect(screen.getByTestId('potassium-check')).toHaveAttribute('data-population', 'adult');
    expect(screen.queryByTestId('potassium-weight')).toBeNull();
    enter({ value: '1.2', lower: '3.5', upper: '5.1' });
    const result = screen.getByTestId('potassium-result');
    expect(result).toHaveAttribute('data-kind', 'hypo');
    expect(within(result).getByTestId('potassium-direction')).toHaveTextContent('HIPOPOTASEMIA');
    expect(within(result).getByTestId('potassium-severity')).toBeInTheDocument();
    expect(within(result).getByTestId('potassium-draft-tag')).toBeInTheDocument();
    const items = within(within(result).getByTestId('potassium-blocks')).getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toHaveLength(2);
    expect(items[1]).toContain('10 mmol/h');
    const expected = draftBlocks('potassium-emergencies', 'es', [0, ...POTASSIUM_BLOCKS.adult.hypo]);
    expect(items[1]!.replace(/\s+/g, ' ')).toBe(expected[1]!.replace(/\*\*|`/g, '').replace(/\s+/g, ' '));
    for (const text of translated('potassium-emergencies', 'es', POTASSIUM_BLOCKS.adult.hyper)) expect(result.textContent).not.toContain(text.slice(0, 40));
    expect(screen.getByTestId('potassium-no-order')).toHaveTextContent('No se calcula dosis');
  });

  it('ES paediatric · K 1,2 without weight → hypokalaemia plus explicit no-weight block', async () => {
    await act(async () => { await i18n.changeLanguage('es'); });
    view('pediatric-electrolyte-emergencies', 'es');
    enter({ value: '1.2', lower: '3.5', upper: '5.0' });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'hypo');
    expect(screen.getByTestId('potassium-no-weight')).toBeInTheDocument();
    expect(within(screen.getByTestId('potassium-blocks')).getAllByRole('listitem'))
      .toHaveLength(translated('pediatric-electrolyte-emergencies', 'es', [...POTASSIUM_BLOCKS.pediatric.general, ...POTASSIUM_BLOCKS.pediatric.hypo]).length);
    expect(screen.getByTestId('potassium-blocks-gaps')).toHaveAttribute('data-gaps', '1');
    enter({ weight: '18' });
    expect(screen.queryByTestId('potassium-no-weight')).toBeNull();
    expect(screen.queryByTestId('potassium-ukka')).toBeNull();
  });

  it.each(LANGUAGES.map(l=>l.code))('%s · adult dialysis reference belongs only to the hyperkalaemia branch', async code=>{
    await act(async()=>{await i18n.changeLanguage(code);});
    view('potassium-emergencies',code);
    enter({value:'6.8',lower:'3.5',upper:'5.1'});
    const blocks=()=>screen.getByTestId('potassium-blocks');
    expect(blocks()).toHaveTextContent('18.1–18.3, 19.6');
    expect(within(blocks()).getByRole('link',{name:'UKKA 2026'})).toHaveAttribute('href',expect.stringContaining('#page=15'));
    enter({value:'1.2'});
    expect(blocks()).not.toHaveTextContent('19.6');
    expect(blocks()).toHaveTextContent('10 mmol/h');
    expect(blocks()).toHaveTextContent('20 mmol/h');
  });

  it('negative controls in the DOM: normal, wrong unit, missing interval, doubtful', async () => {
    await act(async () => { await i18n.changeLanguage('en'); });
    view('potassium-emergencies', 'en');
    enter({ value: '4.2', lower: '3.5', upper: '5.1' });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'normal');
    expect(screen.queryByTestId('potassium-blocks')).toBeNull();
    enter({ value: '1.2', unit: 'other' });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'invalid');
    enter({ value: '4.2', unit: 'mmol/L', lower: '' });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'invalid');
    // Work retest 07/12: the same erroneous interval with K 1.2 keeps the critical alert and shows the interval warning.
    enter({ value: '1.2' });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'hypo');
    expect(screen.getByTestId('potassium-immediate')).toBeInTheDocument();
    expect(screen.getByTestId('potassium-interval-warning')).toBeInTheDocument();
    expect(screen.getByTestId('potassium-order-blocked')).toBeInTheDocument();
    enter({ lower: '5', upper: '3.5' });
    expect(screen.getByTestId('potassium-immediate')).toBeInTheDocument();
    expect(screen.getByTestId('potassium-interval-warning')).toBeInTheDocument();
    enter({ value: '9'.repeat(310), lower: '3.5', upper: '5.1' });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'invalid');
    expect(screen.queryByTestId('potassium-direction')).toBeNull();
    enter({ value: '1.2', lower: '3.5' });
    expect(screen.queryByTestId('potassium-interval-warning')).toBeNull();
    fireEvent.click(screen.getByTestId('potassium-doubtful'));
    expect(screen.getByTestId('potassium-doubtful-note')).toBeInTheDocument();
    const items = within(screen.getByTestId('potassium-blocks')).getAllByRole('listitem').map((li) => li.textContent);
    expect(items[1]).toMatch(/^For hypokalemia/);
    enter({ value: '6.8' });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'hyper');
    expect(screen.getByTestId('potassium-ukka')).toBeInTheDocument();
  });

  it('ZH paediatric · K 1.2 → hypo draft paragraphs in Chinese (DEC-209-A phase 1), still labelled draft, no English, order gate blocked', async () => {
    await act(async () => { await i18n.changeLanguage('zh'); });
    view('pediatric-electrolyte-emergencies', 'zh');
    enter({ value: '1.2', lower: '3.5', upper: '5.1' });
    const result = screen.getByTestId('potassium-result');
    expect(result).toHaveAttribute('data-kind', 'hypo');
    expect(within(result).getByTestId('potassium-draft-tag')).toBeInTheDocument();
    const items = within(within(result).getByTestId('potassium-blocks')).getAllByRole('listitem').map((li) => li.textContent ?? '');
    expect(items).toHaveLength(translated('pediatric-electrolyte-emergencies', 'zh', [...POTASSIUM_BLOCKS.pediatric.general, ...POTASSIUM_BLOCKS.pediatric.hypo]).length);
    expect(items.join(' ')).toContain('0.2 mmol/kg/h，持续 3 h，最大 10 mmol/h');
    expect(result.textContent).not.toContain('IV potassium is high-risk');
    expect(screen.getByTestId('potassium-order-blocked')).toBeInTheDocument();
  });

  it.each(LANGUAGES.filter((l) => !['es', 'pt', 'en', 'zh'].includes(l.code)).map((l) => l.code))('%s · labels in the active language, canonical K 1.2 paragraphs as unreviewed draft (DEC-209-A phase 2), no English paragraphs', async (code) => {
    await act(async () => { await i18n.changeLanguage(code); });
    view('potassium-emergencies', code);
    const table = copyTable as unknown as Record<string, Record<string, string>>;
    expect(screen.getByTestId('potassium-check')).toHaveTextContent(table[code]!.title!);
    enter({ value: '1.2', lower: '3.5', upper: '5.1' });
    expect(screen.getByTestId('potassium-direction')).toHaveTextContent(table[code]!.hypo!);
    const result = screen.getByTestId('potassium-result');
    expect(within(result).getByTestId('potassium-draft-tag')).toHaveTextContent(table[code]!.draftTag!);
    const items = within(within(result).getByTestId('potassium-blocks')).getAllByRole('listitem').map((li) => li.textContent ?? '');
    const { general, hypo } = POTASSIUM_BLOCKS.adult;
    const texts = translated('potassium-emergencies', code, [...general, ...hypo]);
    expect(items).toHaveLength(texts.length);
    expect(items.at(-1)).toBe(texts.at(-1));
    // El párrafo de perfil español que falta en este idioma se declara, no se oculta.
    expect(screen.getByTestId('potassium-blocks-gaps')).toHaveAttribute('data-gaps', String(general.length + hypo.length - texts.length));
    expect(protectedTokens(items.at(-1)!)).toBe(protectedTokens(canonicalBlocks(getCanonicalGuide('potassium-emergencies')!.sectionBody)[hypo[0]!]!));
    expect(screen.getByTestId('potassium-check').textContent).not.toContain('For hypokalemia');
    expect(screen.getByTestId('potassium-immediate')).toHaveTextContent(table[code]!.immediateTitle!);
    const protocolBox = screen.getByTestId('potassium-protocol');
    expect(protocolBox).toHaveAttribute('data-lang', code);
    expect(screen.getByTestId('potassium-protocol-draft')).toBeInTheDocument();
    const steps = within(protocolBox).getAllByRole('listitem').filter((li) => li.hasAttribute('data-step'));
    expect(steps.map((li) => li.getAttribute('data-step'))).toEqual(protocol.adult.map((st) => st.id));
    steps.forEach((li, i) => {
      const text = (protocol.adult[i]!.text as Record<string, string>);
      expect(li.textContent).toContain(text[code]);
      expect(li.textContent).not.toContain(text.en!.slice(0, 30));
    });
    expect(screen.getByTestId('potassium-order-blocked')).toHaveTextContent(table[code]!.orderBlocked!);
  });

  it('a draft whose numbers no longer match is withdrawn: K 1.2 paragraphs fall back to the pending notice, never to English', async () => {
    await act(async () => { await i18n.changeLanguage('ru'); });
    const entry = translationCatalog['potassium-emergencies']!.locales.ru!;
    // El bloque traducido del canónico hypo[0], localizado por su huella: el catálogo tiene dos bloques menos que el canon.
    const hash = blockHash(canonicalBlocks(guide('potassium-emergencies').sectionBody)[POTASSIUM_BLOCKS.adult.hypo[0]!]!);
    const block = entry.blocks.find((x) => x.source === hash)!;
    const original = block.text;
    try {
      block.text = original.replace('10 mmol/h', '20 mmol/h');
      view('potassium-emergencies', 'ru');
      enter({ value: '1.2', lower: '3.5', upper: '5.1' });
      expect(screen.getByTestId('potassium-blocks-pending')).toBeInTheDocument();
      expect(screen.getByTestId('potassium-check').textContent).not.toContain('For hypokalemia');
    } finally { block.text = original; }
  });

  const adultSteps = protocol.adult.map((st) => st.id), childSteps = protocol.pediatric.map((st) => st.id);
  const stepIds = () => within(screen.getByTestId('potassium-protocol')).getAllByRole('listitem').filter((li) => li.hasAttribute('data-step')).map((li) => li.getAttribute('data-step'));

  it.each(['en', 'es'])('%s adult · K 1.2 with no interval: immediate alert, full algorithm, order blocked until gate, still not released', async (code) => {
    await act(async () => { await i18n.changeLanguage(code); });
    view('potassium-emergencies', code);
    enter({ value: '1.2' });
    const result = screen.getByTestId('potassium-result');
    expect(result).toHaveAttribute('data-kind', 'hypo');
    expect(screen.getByTestId('potassium-severity')).toHaveAttribute('data-severity', 'severe');
    expect(screen.getByTestId('potassium-severity')).toHaveTextContent('SPS');
    const alert = screen.getByRole('alert');
    expect(within(alert).getAllByRole('listitem')).toHaveLength(8);
    expect(stepIds()).toEqual(adultSteps);
    expect(screen.getByTestId('potassium-clinical-title')).toBeInTheDocument();
    expect(screen.getByTestId('potassium-order-blocked').getAttribute('data-missing')).toBe('renal urine magnesium ecg product');
    for (const item of ['renal', 'urine', 'magnesium', 'ecg', 'product']) fireEvent.click(screen.getByTestId(`potassium-gate-${item}`));
    expect(screen.queryByTestId('potassium-order-blocked')).toBeNull();
    expect(screen.getByTestId('potassium-order-pending')).toHaveTextContent('CLINICALLY_PENDING');
    expect(result.textContent).not.toMatch(/\d\s?mL\/h/);
    if (code === 'en') expect(screen.queryByTestId('potassium-protocol-draft')).toBeNull();
  });

  it.each(['en', 'es'])('%s adult · K 6.5 with a contradictory interval 7–8: hyperkalaemia kept (UKKA), explicit warning, never hypo, no order', async (code) => {
    await act(async () => { await i18n.changeLanguage(code); });
    view('potassium-emergencies', code);
    enter({ value: '6.5', lower: '7', upper: '8' });
    const result = screen.getByTestId('potassium-result');
    expect(result).toHaveAttribute('data-kind', 'hyper');
    expect(screen.getByTestId('potassium-ukka')).toBeInTheDocument();
    expect(screen.getByTestId('potassium-interval-conflict')).toHaveTextContent(copyTable[code as 'en' | 'es'].intervalConflict);
    expect(screen.queryByTestId('potassium-severity')).toBeNull();
    expect(screen.queryByTestId('potassium-order')).toBeNull();
    expect(screen.getByTestId('potassium-no-order')).toBeInTheDocument();
  });

  it('adult · literal hypokalaemia with a contradictory interval: hypo kept, warning, order blocked even after confirming every gate item', async () => {
    await act(async () => { await i18n.changeLanguage('en'); });
    view('potassium-emergencies', 'en');
    enter({ value: '2.4', lower: '1', upper: '2' });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'hypo');
    expect(screen.getByTestId('potassium-interval-conflict')).toBeInTheDocument();
    for (const item of ['renal', 'urine', 'magnesium', 'ecg', 'product']) fireEvent.click(screen.getByTestId(`potassium-gate-${item}`));
    expect(screen.getByTestId('potassium-order-blocked').getAttribute('data-missing')).toBe('interval');
    expect(screen.getByTestId('potassium-order-blocked')).toHaveTextContent(copyTable.en.gateInterval);
  });

  it('paediatric · K 1.2 with no interval and no weight: critical alert, paediatric algorithm only, age and weight block the order; neonate out of scope', async () => {
    await act(async () => { await i18n.changeLanguage('es'); });
    view('pediatric-electrolyte-emergencies', 'es');
    enter({ value: '1.2' });
    expect(screen.getByTestId('potassium-severity')).toHaveAttribute('data-severity', 'critical');
    expect(screen.getByTestId('potassium-severity')).toHaveTextContent('RCH');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByTestId('potassium-no-weight')).toBeInTheDocument();
    expect(stepIds()).toEqual(childSteps);
    expect(stepIds().some((id) => adultSteps.includes(id!))).toBe(false);
    expect(screen.getByTestId('potassium-order-blocked').getAttribute('data-missing')).toBe('age weight renal urine magnesium ecg product');
    enter({ age: 'child', weight: '18' });
    expect(screen.getByTestId('potassium-order-blocked').getAttribute('data-missing')).toBe('renal urine magnesium ecg product');
    enter({ age: 'neonate' });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'out_of_scope');
    expect(screen.getByTestId('potassium-out-of-scope')).toBeInTheDocument();
    expect(screen.queryByTestId('potassium-protocol')).toBeNull();
    expect(screen.queryByTestId('potassium-order')).toBeNull();
  });

  it.each(['en', 'es'])('%s paediatric · DEC-209-E1: K 7.0 with 7.1–8 is never hypokalaemia; implausible-interval alert, no algorithm, no order', async (code) => {
    await act(async () => { await i18n.changeLanguage(code); });
    view('pediatric-electrolyte-emergencies', code);
    enter({ value: '7', lower: '7.1', upper: '8', age: 'child', weight: '18' });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'needs_interval');
    expect(screen.getByTestId('potassium-interval-implausible')).toHaveTextContent(copyTable[code as 'en' | 'es'].intervalImplausible);
    expect(screen.getByRole('alert')).toBe(screen.getByTestId('potassium-interval-implausible'));
    expect(screen.queryByTestId('potassium-severity')).toBeNull();
    expect(screen.queryByTestId('potassium-protocol')).toBeNull();
    expect(screen.queryByTestId('potassium-order')).toBeNull();
  });

  it('paediatric · DEC-209-E1: literal K 2.4 with an implausible interval keeps the RCH severity and the alert; the order stays blocked by the interval', async () => {
    await act(async () => { await i18n.changeLanguage('en'); });
    view('pediatric-electrolyte-emergencies', 'en');
    enter({ value: '2.4', lower: '3.6', upper: '5', age: 'child', weight: '18' });
    expect(screen.getByTestId('potassium-severity')).toHaveAttribute('data-severity', 'severe');
    expect(screen.getByTestId('potassium-interval-implausible')).toBeInTheDocument();
    expect(stepIds()).toContain('p_arrest');
    for (const item of ['renal', 'urine', 'magnesium', 'ecg', 'product']) fireEvent.click(screen.getByTestId(`potassium-gate-${item}`));
    expect(screen.getByTestId('potassium-order-blocked').getAttribute('data-missing')).toBe('interval');
    enter({ lower: '3.5' });
    expect(screen.queryByTestId('potassium-interval-implausible')).toBeNull();
    expect(screen.queryByTestId('potassium-order-blocked')).toBeNull();
  });

  it.each(['en', 'es'])('%s paediatric · DEC-209-E3: weight 181 kg is blocked by NUM D; 180 retains the DEC-209-E3 warning', async (code) => {
    await act(async () => { await i18n.changeLanguage(code); });
    view('pediatric-electrolyte-emergencies', code);
    enter({ value: '1.2', age: 'child', weight: '181' });
    expect(screen.getByTestId('potassium-order-blocked').getAttribute('data-missing')).toContain('weight');
    expect(screen.queryByTestId('potassium-weight-unusual')).toBeNull();
    enter({weight:'180'});
    expect(screen.getByTestId('potassium-weight-unusual')).toHaveTextContent(copyTable[code as 'en' | 'es'].weightUnusual);
    expect(screen.queryByTestId('potassium-no-weight')).toBeNull();
    for (const item of ['renal', 'urine', 'magnesium', 'ecg', 'product']) fireEvent.click(screen.getByTestId(`potassium-gate-${item}`));
    expect(screen.queryByTestId('potassium-order-blocked')).toBeNull();
    expect(screen.getByTestId('potassium-order-pending')).toHaveTextContent('CLINICALLY_PENDING');
    enter({ weight: '18' });
    expect(screen.queryByTestId('potassium-weight-unusual')).toBeNull();
  });

  it('Work retest 7494872663: an overflowing paediatric weight keeps the weight reason in the gate, as in the logic', async () => {
    await act(async () => { await i18n.changeLanguage('en'); });
    view('pediatric-electrolyte-emergencies', 'en');
    const overflow = '9'.repeat(310);
    expect(Number(overflow)).toBe(Infinity);
    enter({ value: '1.2', age: 'child', weight: overflow });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'hypo');
    expect(screen.getByTestId('potassium-no-weight')).toBeInTheDocument();
    for (const item of ['renal', 'urine', 'magnesium', 'ecg', 'product']) fireEvent.click(screen.getByTestId(`potassium-gate-${item}`));
    expect(screen.getByTestId('potassium-order-blocked').getAttribute('data-missing')).toBe('weight');
    for (const bad of ['0', '0,0', '-3', 'abc', '']) {
      enter({ weight: bad });
      expect(screen.getByTestId('potassium-order-blocked').getAttribute('data-missing'), bad).toBe('weight');
    }
    enter({ weight: '18.5' });
    expect(screen.queryByTestId('potassium-order-blocked')).toBeNull();
    expect(screen.queryByTestId('potassium-no-weight')).toBeNull();
    expect(screen.getByTestId('potassium-order-pending')).toHaveTextContent('CLINICALLY_PENDING');
  });

  it('negative controls: no interval for normal or high value, hyperkalaemia keeps its own branch, change of patient and language', async () => {
    await act(async () => { await i18n.changeLanguage('en'); });
    const { unmount } = view('potassium-emergencies', 'en');
    enter({ value: '4.2' });
    expect(screen.getByTestId('potassium-needs-interval')).toBeInTheDocument();
    enter({ value: '6.8' });
    expect(screen.getByTestId('potassium-result')).toHaveAttribute('data-kind', 'hyper');
    expect(screen.queryByTestId('potassium-protocol')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByTestId('potassium-order')).toBeNull();
    enter({ value: '2.8', lower: '3.5', upper: '5.1' });
    expect(screen.getByTestId('potassium-severity')).toHaveAttribute('data-severity', 'moderate');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(stepIds()).toEqual(adultSteps);
    unmount();
    view('pediatric-electrolyte-emergencies', 'en');
    expect((screen.getByTestId('potassium-value') as HTMLInputElement).value).toBe('');
    enter({ value: '7.0' });
    expect(screen.getByTestId('potassium-needs-interval')).toBeInTheDocument();
    cleanup();
    await act(async () => { await i18n.changeLanguage('pt'); });
    view('pediatric-electrolyte-emergencies', 'pt');
    enter({ value: '1.2' });
    const steps = within(screen.getByTestId('potassium-protocol')).getAllByRole('listitem').filter((li) => li.hasAttribute('data-step'));
    expect(steps[0]!.textContent).toContain((protocol.pediatric[0]!.text as Record<string, string>).pt);
  });
});
