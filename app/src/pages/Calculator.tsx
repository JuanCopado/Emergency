import { clinicalNumber, numericText, type NumericEntry } from '../lib/clinicalNumber';
import UrgentPicker from './UrgentPicker';
import {DobutamineReview} from '../components/EvidenceReview';
import {IvReference} from '../components/IvReference';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useScopedSearchParams } from '../lib/useScopedSearchParams';
import { clearCaseHandoff, peekCaseHandoff } from '../lib/caseMemory';
import { CalculatorPrintSheet, type PrintRow } from '../components/CalculatorPrintSheet';
import { ClinicalDraftNotice } from '../components/ClinicalDraftNotice';
import { ClinicalText } from '../components/ClinicalText';
import { Icon } from '../components/Icon';
import { NumberField } from '../components/NumberField';
import { defaultPreparation, drugs, getDrug } from '../data';
import { DOSE_UNITS, type AmountUnit, type DoseUnit, type Drug, type Preparation } from '../data/schema';
import { groupCautions, GROUPS_BEFORE_INPUTS, type GroupedCautions } from '../lib/cautionGroups';
import { computedMagnitude, displayNumber, displayValue } from '../lib/displayDecimal';
import { numericInputReason } from '../lib/inputReason';
import { infusionLabel, prepLabel } from '../lib/prepLabel';
import { useClinicalUi } from '../i18n/useClinicalUi';
import { parsePatientWeight } from '../lib/patientWeight';
import { assessBolus, assessConcentration, assessDose, assessTitrationRange, assessUnitFamily, PLAUSIBILITY_THRESHOLDS, type DosePlausibility } from '../lib/plausibility';
import { useEpisodeWeight } from '../clinical-note/draft';
import {
  buildTitrationTable,
  computeBolus,
  concentrationFromAmount,
  convertDose,
  doseToRate,
  isWeightBasedUnit,
  rateToDose,
  unitsCompatible,
  type CalcStep,
  type Concentration,
} from '../lib/infusion';
import { titrationDefaults } from '../lib/titration';
import { useFormat } from '../lib/useFormat';
import { usePrintSheet } from '../lib/usePrintSheet';

type Direction = 'forward' | 'reverse';
const CUSTOM = 'custom';
const QUOTE_MARK = '\u0001';

function compatibleDoseUnits(drug: Drug, conc: Concentration): DoseUnit[] {
  const perKg = isWeightBasedUnit(drug.doseUnit);
  return DOSE_UNITS.filter((u) => unitsCompatible(u, conc.unit) && isWeightBasedUnit(u) === perKg);
}

function initialDose(drug: Drug): string {
  const v = drug.dosing.start?.min ?? drug.dosing.range?.min ?? drug.workedExamples[0]?.dose;
  return v !== undefined && v !== null ? String(v) : '';
}

// Never present a positive result as zero. Do not change the pump rounding or arithmetic.
function positiveDisplay(value: number, formatted: string, locale: string) {
  return value > 0 && /^0([.,]0+)?$/.test(formatted) ? displayValue(computedMagnitude(value), locale) : formatted;
}

export default function Calculator({ initial, embedded = false }: { initial?: { drug?: string; weight?: string; dose?: string }; embedded?: boolean } = {}) {
  const { t, i18n } = useTranslation();
  const ui = useClinicalUi();
  const baseFormat = useFormat();
  const f = { ...baseFormat, num: (v: number, precision = 3) =>
    displayNumber(v,baseFormat.locale,precision) };
  // Weight handed over from FAST arrives through memory and stays in this screen's own state, never in the URL.
  const [handoff] = useState(() => (embedded ? null : peekCaseHandoff('calculator')));
  useEffect(() => { if (handoff) clearCaseHandoff(); }, [handoff]);
  const seed = handoff ? { ...(handoff.drug ? { drug: handoff.drug } : {}), ...(handoff.weightKg !== undefined ? { weight: String(handoff.weightKg) } : {}) } : { ...(initial?.drug ? { drug: initial.drug } : {}), ...(initial?.weight ? { weight: initial.weight } : {}), ...(initial?.dose ? { dose: initial.dose } : {}) };
  const [params, setParams] = useScopedSearchParams(embedded || Boolean(handoff), seed);

  const initialDrug = getDrug(params.get('drug')) ?? getDrug('norepinephrine') ?? (drugs[0] as Drug);
  const [panel,setPanel]=useState(false);
  const review=import.meta.env.DEV&&!embedded&&['es','pt'].includes(i18n.resolvedLanguage??'');
  const [drugId, setDrugId] = useState(initialDrug.id);
  const drug = getDrug(drugId) ?? initialDrug;
  const cautionGroups = groupCautions(drug.id, drug.cautions);
  const groupsAfter = cautionGroups?.filter((g) => !GROUPS_BEFORE_INPUTS.includes(g.group)) ?? [];

  const initialPrep = drug.preparations.find((p) => p.id === params.get('prep'))?.id ?? defaultPreparation(drug).id;
  const [prepId, setPrepId] = useState<string>(initialPrep);
  const [customAmount, setCustomAmount] = useState<NumericEntry>('');
  const [customAmountUnit, setCustomAmountUnit] = useState<AmountUnit>(drug.doseUnit.startsWith('units') ? 'units' : 'mg');
  const [customVolume, setCustomVolume] = useState<NumericEntry>('');
  // Weight already written in the current episode pre-fills an empty field (never over a handed-over or typed weight);
  // it stays editable, is shown as taken from the episode, and typing drops that mark.
  const episodeWeight = useEpisodeWeight();
  const [weightFromEpisode, setWeightFromEpisode] = useState(() => !embedded && !params.get('weight') && episodeWeight !== null);
  const [weight, setWeightValue] = useState<NumericEntry>(handoff?.numericEntries?.weight??params.get('weight') ?? (!embedded && episodeWeight ? episodeWeight : ''));
  const setWeight = (value: NumericEntry) => { setWeightFromEpisode(false); setWeightValue(value); };
  const [direction, setDirection] = useState<Direction>('forward');
  const [dose, setDose] = useState<NumericEntry>(params.get('dose') ?? initialDose(drug));
  const [doseUnit, setDoseUnit] = useState<DoseUnit>(drug.doseUnit);
  const [rate, setRate] = useState<NumericEntry>('');
  const [bolusCheck, setBolusCheck] = useState<NumericEntry>('');

  const defaults = titrationDefaults(drug);
  const [tFrom, setTFrom] = useState<NumericEntry>(String(defaults.from));
  const [tTo, setTTo] = useState<NumericEntry>(String(defaults.to));
  const [tStep, setTStep] = useState<NumericEntry>(String(defaults.step));

  // The URL keeps only the drug and the preparation; the weight and the dose typed for a patient stay in this screen's
  // state (a legacy link that still carries them is read once and rewritten without them).
  useEffect(() => {
    const next = new URLSearchParams();
    next.set('drug', drugId);
    if (prepId !== CUSTOM) next.set('prep', prepId);
    if (next.toString() !== params.toString()) setParams(next, { replace: true });
  }, [drugId, prepId, params, setParams]);

  const selectDrug = (id: string) => {
    const d = getDrug(id);
    if (!d) return;
    setDrugId(d.id);
    setPrepId(defaultPreparation(d).id);
    setDoseUnit(d.doseUnit);
    setDose(initialDose(d));
    // A new drug always starts from its dose: the reverse mode is never carried over.
    setDirection('forward');
    setRate('');
    setBolusCheck('');
    // The amount and volume typed for one drug are never offered for another.
    setCustomAmount('');
    setCustomVolume('');
    setCustomAmountUnit(d.doseUnit.startsWith('units') ? 'units' : 'mg');
    const td = titrationDefaults(d);
    setTFrom(String(td.from));
    setTTo(String(td.to));
    setTStep(String(td.step));
  };

  const preparation: Preparation | null = drug.preparations.find((p) => p.id === prepId) ?? null;

  // Resolve concentration (standard or custom amount/volume)
  const concResult = useMemo((): { conc: Concentration | null; error: string | null } => {
    if (preparation) return { conc: preparation.concentration, error: null };
    const a = clinicalNumber(customAmount, {unit:customAmountUnit});
    const v = clinicalNumber(customVolume, {unit:'mL'});
    if (a === null || v === null) return { conc: null, error: null };
    try {
      return { conc: concentrationFromAmount(a, customAmountUnit, v), error: null };
    } catch {
      return { conc: null, error: t('calc.errors.concentration') };
    }
  }, [preparation, customAmount, customVolume, customAmountUnit, t]);
  const conc = concResult.conc;

  const unitOptions = conc ? compatibleDoseUnits(drug, conc) : [drug.doseUnit];
  const effectiveDoseUnit = unitOptions.includes(doseUnit) ? doseUnit : drug.doseUnit;

  const weightNum = parsePatientWeight(weight);
  const reasonText = (v: NumericEntry) => { const r = numericInputReason(numericText(v)); return r ? ` ${t(`calc.errors.reason.${r}`)}` : ''; };
  const weightError = weight && weightNum === null ? `${t('calc.errors.weight')}${reasonText(weight)}` : null;
  const weightKg = weightNum !== null && !weightError ? weightNum : null;
  const needsWeight = isWeightBasedUnit(effectiveDoseUnit);
  let weightHint = needsWeight ? t('calc.weightRequired') : t('calc.weightNotNeeded');
  if (weightFromEpisode) weightHint = t('calc.weightFromEpisode');

  const doseNum = clinicalNumber(dose, {unit:effectiveDoseUnit});
  const doseError = dose && (doseNum === null || doseNum <= 0) ? `${t('calc.errors.dose')}${reasonText(dose)}` : null;
  const rateNum = clinicalNumber(rate, {unit:'mL/h'});
  const rateError = rate && (rateNum === null || rateNum <= 0) ? `${t('calc.errors.rate')}${reasonText(rate)}` : null;

  const forward = useMemo(() => {
    if (direction !== 'forward' || !conc || doseNum === null || doseError) return null;
    try {
      return doseToRate({ dose: doseNum, doseUnit: effectiveDoseUnit, concentration: conc, weightKg });
    } catch {
      return null;
    }
  }, [direction, conc, doseNum, doseError, effectiveDoseUnit, weightKg]);

  const reverse = useMemo(() => {
    if (direction !== 'reverse' || !conc || rateNum === null || rateError) return null;
    try {
      return rateToDose({ mlPerHour: rateNum, doseUnit: effectiveDoseUnit, concentration: conc, weightKg });
    } catch {
      return null;
    }
  }, [direction, conc, rateNum, rateError, effectiveDoseUnit, weightKg]);

  // Dose expressed in the drug's reference unit, to compare with the source range/max.
  const currentDoseRef = useMemo(() => {
    const v = direction === 'forward' ? doseNum : reverse?.status === 'ok' ? reverse.dose : null;
    if (v === null || v === undefined) return null;
    try {
      return convertDose(v, effectiveDoseUnit, drug.doseUnit, weightKg);
    } catch {
      return null;
    }
  }, [direction, doseNum, reverse, effectiveDoseUnit, drug.doseUnit, weightKg]);

  // Clinical plausibility is kept apart from the arithmetic: it only compares with limits documented in the catalog.
  const dosePlaus = assessDose(drug, currentDoseRef);
  const concPlaus = preparation ? null : assessConcentration(drug, conc);
  const ratioText = (r: number) => (r >= 10 ? f.num(Math.round(r)) : f.num(Math.round(r * 100) / 100));
  // In right-to-left text a number with its unit is kept as one left-to-right run (bidi isolate) so it reads in order.
  const rtl = i18n.dir() === 'rtl';
  const refParts = (value: number, unit: string, digits?: number) => ({ reference: `${rtl ? '\u2066' : ''}${f.num(value, digits)}`, unit: `${f.unit(unit)}${rtl ? '\u2069' : ''}` });
  const limitParts = (value: number, unit: string, digits?: number) => { const p = refParts(value, unit, digits); return { value: p.reference, unit: p.unit }; };
  type PlausLevel = 'strong' | 'warn' | 'info';
  const doseMessage = (p: DosePlausibility): { level: PlausLevel; text: string } | null => {
    if (p.kind === 'above' && p.level !== 'over') {
      return {
        level: p.level,
        text: t(p.level === 'strong' ? 'calc.plaus.highStrong' : 'calc.plaus.highWarn', {
          ratio: ratioText(p.ratio), ...refParts(p.reference, drug.doseUnit), basis: t(`calc.plaus.basis.${p.basis}`),
        }),
      };
    }
    if (p.kind === 'below' && p.level !== 'under') {
      return {
        level: p.level,
        text: t(p.level === 'strong' ? 'calc.plaus.lowStrong' : 'calc.plaus.lowWarn', { ratio: ratioText(p.ratio), ...refParts(p.reference, drug.doseUnit) }),
      };
    }
    return null;
  };
  const magnitudeAlert = doseMessage(dosePlaus);

  // The documented-limit warnings stay, except when the magnitude alert already cites the same reference (no double alert).
  const warnings: string[] = [];
  if (currentDoseRef !== null) {
    const maxV = drug.dosing.max?.value ?? null;
    const r = drug.dosing.range;
    const coveredByMagnitude = dosePlaus.kind === 'above' && magnitudeAlert !== null;
    if (!coveredByMagnitude) {
      if (maxV !== null && currentDoseRef > maxV * (1 + 1e-9))
        warnings.push(t('calc.warn.aboveMax', limitParts(maxV, drug.doseUnit)));
      else if (r?.max !== null && r?.max !== undefined && currentDoseRef > r.max * (1 + 1e-9))
        warnings.push(t('calc.warn.aboveRange', limitParts(r.max, drug.doseUnit)));
    }
    const lower = drug.dosing.range?.min ?? drug.dosing.start?.min ?? null;
    if (lower !== null && currentDoseRef < lower * (1 - 1e-9) && !(dosePlaus.kind === 'below' && magnitudeAlert !== null))
      warnings.push(t('calc.warn.belowRange', limitParts(lower, drug.doseUnit)));
  }

  const plausItems: Array<{ key: string; level: PlausLevel; text: string; quote?: string }> = [];
  if (magnitudeAlert) plausItems.push({ key: dosePlaus.kind === 'above' ? 'high' : 'low', ...magnitudeAlert });
  else if (dosePlaus.kind === 'no-reference') plausItems.push({ key: 'none', level: 'info', text: t('calc.plaus.noReference') });
  if (dosePlaus.kind === 'above' && magnitudeAlert && drug.dosing.max && drug.dosing.max.value === null && drug.dosing.max.text) {
    plausItems.push({ key: 'nomax', level: 'info', text: t('calc.plaus.noMaximum', { text: QUOTE_MARK }), quote: drug.dosing.max.text });
  }
  if (concPlaus?.kind === 'differs') {
    plausItems.push({
      key: 'conc', level: 'warn',
      text: t('calc.plaus.concentration', { ratio: ratioText(concPlaus.ratio), ...refParts(concPlaus.nearest.value, concPlaus.nearest.unit, 4) }),
    });
  }
  const unitFamily = assessUnitFamily(drug, doseUnit, effectiveDoseUnit, conc);
  if (unitFamily.kind === 'fallback') {
    plausItems.push({ key: 'unit', level: 'warn', text: t('calc.plaus.unitFallback', { selected: f.unit(unitFamily.selected), effective: f.unit(unitFamily.effective) }) });
  } else if (unitFamily.kind === 'concentration-family') {
    plausItems.push({ key: 'unit', level: 'strong', text: t('calc.plaus.unitFamily', { concentrationUnit: f.unit(unitFamily.concentrationUnit), doseUnit: f.unit(unitFamily.doseUnit) }) });
  }
  // A valid entry with nothing to flag never reads as an approval: say what the check does and does not mean.
  if (currentDoseRef !== null && plausItems.length === 0 && warnings.length === 0) {
    plausItems.push({ key: 'ok', level: 'info', text: t('calc.plaus.ok') });
  }

  const plausText = (it: { text: string; quote?: string }) => it.quote !== undefined ? (
    <span>
      {it.text.split(QUOTE_MARK)[0]}
      <ClinicalText text={it.quote} />
      {it.text.split(QUOTE_MARK)[1]}
    </span>
  ) : it.text;

  const plausThresholds = plausItems.some((it) => it.level !== 'info') ? t('calc.plaus.thresholds', {
    warn: PLAUSIBILITY_THRESHOLDS.highWarn, strong: PLAUSIBILITY_THRESHOLDS.highStrong,
    lowWarn: PLAUSIBILITY_THRESHOLDS.lowWarn, lowStrong: PLAUSIBILITY_THRESHOLDS.lowStrong, conc: PLAUSIBILITY_THRESHOLDS.concentrationWarn,
  }) : null;

  const table = useMemo(() => {
    const from = clinicalNumber(tFrom, {unit:drug.doseUnit});
    const to = clinicalNumber(tTo, {unit:drug.doseUnit});
    const step = clinicalNumber(tStep, {unit:drug.doseUnit});
    if (!conc || from === null || to === null || step === null) return [];
    try {
      return buildTitrationTable({ from, to, step, doseUnit: drug.doseUnit, concentration: conc, weightKg });
    } catch {
      return [];
    }
  }, [tFrom, tTo, tStep, conc, drug.doseUnit, weightKg]);

  const titrationRange = assessTitrationRange(drug, clinicalNumber(tFrom, {unit:drug.doseUnit}), clinicalNumber(tTo, {unit:drug.doseUnit}));
  const titrationItems: Array<{ key: string; level: PlausLevel; text: string }> = [];
  for (const [key, end, raw] of [['from', titrationRange.from, clinicalNumber(tFrom, {unit:drug.doseUnit})], ['to', titrationRange.to, clinicalNumber(tTo, {unit:drug.doseUnit})]] as const) {
    const message = doseMessage(end);
    if (message && raw !== null) titrationItems.push({ key, level: message.level, text: `${t('calc.plaus.titrationEnd', limitParts(raw, drug.doseUnit, 4))} ${message.text}` });
  }

  const loading = drug.dosing.loading;
  // The label may give the loading dose from another presentation (milrinone: 1 mg/mL vial), not from the infusion on screen.
  const loadingConc = loading?.concentration ?? conc;
  const bolus = useMemo(() => {
    if (!loading || weightKg === null) return null;
    const massConc = loadingConc && !loadingConc.unit.startsWith('units') ? loadingConc : null;
    try {
      return {
        min: computeBolus({ dosePerKg: loading.doseMin, unit: loading.unit, weightKg, concentration: massConc, durationMin: loading.durationMin }),
        max:
          loading.doseMax !== loading.doseMin
            ? computeBolus({ dosePerKg: loading.doseMax, unit: loading.unit, weightKg, concentration: massConc, durationMin: loading.durationMin })
            : null,
      };
    } catch {
      return null;
    }
  }, [loading, weightKg, loadingConc]);
  const bolusDose = clinicalNumber(bolusCheck, {unit:drug.dosing.loading?.unit ?? drug.doseUnit});
  const bolusPlaus = loading ? assessBolus(drug, bolusDose, loading.unit) : ({ kind: 'no-reference' } as const);
  const bolusMessage = ((): { level: PlausLevel; text: string } | null => {
    if (bolusPlaus.kind === 'above' && bolusPlaus.level !== 'plain') {
      return { level: bolusPlaus.level, text: t(bolusPlaus.level === 'strong' ? 'calc.plaus.bolusHighStrong' : 'calc.plaus.bolusHighWarn', { ratio: ratioText(bolusPlaus.ratio), ...refParts(bolusPlaus.reference, loading?.unit ?? '') }) };
    }
    if (bolusPlaus.kind === 'below' && bolusPlaus.level !== 'plain') {
      return { level: bolusPlaus.level, text: t(bolusPlaus.level === 'strong' ? 'calc.plaus.bolusLowStrong' : 'calc.plaus.bolusLowWarn', { ratio: ratioText(bolusPlaus.ratio), ...refParts(bolusPlaus.reference, loading?.unit ?? '') }) };
    }
    if (bolusPlaus.kind === 'above') return { level: 'warn', text: t('calc.warn.aboveRange', limitParts(bolusPlaus.reference, loading?.unit ?? '')) };
    if (bolusPlaus.kind === 'below') return { level: 'warn', text: t('calc.warn.belowRange', limitParts(bolusPlaus.reference, loading?.unit ?? '')) };
    if (bolusPlaus.kind === 'within') return { level: 'info', text: t('calc.plaus.ok') };
    return null;
  })();


  // Use the engine's actual pump rounding only for the final forward rate.
  const rateDetail = (v: number) => forward?.status === 'ok' && forward.mlPerHourDisplay === 0 && v > 0
    ? displayValue(computedMagnitude(v), f.locale) : f.num(v, 4);
  const stepText = (s: CalcStep): string => {
    const n = (v: number) => f.num(v, 4);
    switch (s.kind) {
      case 'weight-multiply':
        return `${n(s.dose)} ${f.unit(s.doseUnit)} × ${n(s.weightKg)} kg = ${n(s.result)} ${f.unit(s.resultUnit)}`;
      case 'per-min-to-per-hour':
        return `${n(s.value)} ${f.unit(s.valueUnit)} × 60 min/h = ${n(s.result)} ${f.unit(s.resultUnit)}`;
      case 'convert-amount':
        return `${n(s.value)} ${f.unit(s.from)}/h = ${n(s.result)} ${f.unit(s.to)}/h`;
      case 'divide-concentration':
        return `${n(s.amountPerHour)} ${f.unit(s.amountUnit)}/h ÷ ${n(s.concentration)} ${f.unit(s.concentrationUnit)} = ${rateDetail(s.result)} mL/h`;
    }
  };
  const stepLabel = (s: CalcStep) => t(`calc.steps.${s.kind}`);

  const drugName = t(`drugNames.${drug.id}`, { defaultValue: drug.name });
  const [printedAt, print] = usePrintSheet(!embedded && !(review && panel));
  const printSheet = () => {
    if (!printedAt) return null;
    const ltr = (text: string) => <bdi dir="ltr">{text}</bdi>;
    const problems = [weightError, doseError && direction === 'forward' ? doseError : null, rateError && direction === 'reverse' ? rateError : null, concResult.error].filter((x): x is string => Boolean(x));
    const calculated = direction === 'forward' ? forward : reverse;
    if (calculated?.status === 'needs-weight' && !weightError) problems.push(t('calc.noWeightTitle'));
    if (!conc && !concResult.error) problems.push(t('calc.needConcentration'));
    if (!calculated && problems.length === 0) problems.push(t(direction === 'forward' ? 'calc.enterDose' : 'calc.enterRate'));
    const ready = problems.length === 0;
    const typed = (value: number | null) => displayValue(Number(value), f.locale);
    const doseLine = `${typed(doseNum)} ${f.unit(effectiveDoseUnit)}`;
    let result: { label: string; value: string; exact: string | null } | null = null;
    if (ready && forward?.status === 'ok') result = { label: t('calc.pumpRate'), value: `${positiveDisplay(forward.mlPerHour, f.rate(forward.mlPerHourDisplay), f.locale)} mL/h`, exact: `${rateDetail(forward.mlPerHour)} mL/h` };
    if (ready && reverse?.status === 'ok') result = { label: t('calc.deliveredDose'), value: `${f.num(reverse.dose, 3)} ${f.unit(effectiveDoseUnit)}`, exact: null };
    const rows: PrintRow[] = [
      { label: t('calc.preparation'), value: preparation ? prepLabel(preparation.label, ui) : t('calc.custom') },
      ...(conc && !preparation ? [{ label: t('prep.amount'), value: ltr(`${typed(clinicalNumber(customAmount, { unit: customAmountUnit }))} ${f.unit(customAmountUnit)}`) }, { label: t('prep.finalVolume'), value: ltr(`${typed(clinicalNumber(customVolume, { unit: 'mL' }))} mL`) }] : []),
      ...(preparation ? [
        { label: t('prep.amount'), value: preparation.amount ? ltr(`${f.num(preparation.amount.value)} ${f.unit(preparation.amount.unit)}`) : t('common.amountNotStated') },
        { label: t('prep.finalVolume'), value: preparation.finalVolumeMl ? ltr(`${f.num(preparation.finalVolumeMl)} mL`) : t('common.volumeNotStated') },
      ] : []),
      ...(conc ? [{ label: t('prep.concentration'), value: ltr(`${f.num(conc.value, 4)} ${f.unit(conc.unit)}`) }] : []),
      { label: t('prep.diluent'), value: preparation?.diluent ? <ClinicalText text={preparation.diluent} /> : t('common.notInSource') },
      ...(weightKg !== null ? [{ label: t('calc.weight'), value: ltr(`${typed(weightKg)} kg`) }] : []),
      ...(doseNum !== null && direction === 'forward' ? [{ label: t('calc.dose'), value: ltr(doseLine) }] : []),
      ...(result && direction === 'reverse' ? [{ label: t('calc.rate'), value: ltr(`${typed(rateNum)} mL/h`) }] : []),
    ];
    return (
      <CalculatorPrintSheet
        drugName={drugName}
        printedAt={new Intl.DateTimeFormat(f.locale, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short', numberingSystem: 'latn' }).format(printedAt)}
        rows={rows}
        result={result}
        problems={problems}
        arithmetic={result && forward?.status === 'ok' ? { formula: f.unit(translatedFormula(forward.formula, i18n.resolvedLanguage)), steps: forward.steps.map((s) => ({ label: stepLabel(s), value: stepText(s) })) }
          : result && conc && reverse?.status === 'ok' ? { formula: `${typed(rateNum)} mL/h × ${f.num(conc.value, 4)} ${f.unit(conc.unit)} = ${f.num(reverse.amountPerHour, 4)} ${f.unit(reverse.amountUnit)}/h`, steps: [] } : null}
        alerts={[...warnings.map((w) => <strong>{w}</strong>), ...plausItems.map((it) => it.level === 'info' ? plausText(it) : <strong>{plausText(it)}</strong>)]}
        thresholds={plausThresholds}
        notes={preparation?.note ? [preparation.note] : []}
        contraindicationsNote={drug.contraindicationsNote}
        contraindications={drug.contraindications}
        cautions={drug.cautions}
        cautionGroups={cautionGroups}
      />
    );
  };

  const amountUnits: AmountUnit[] = drug.doseUnit.startsWith('units') ? ['units'] : ['mg', 'mcg', 'ng'];
  const currentRowDose = direction === 'forward' ? currentDoseRef : null;

  return (
    <div className="space-y-4">
      {review?<><h1 className="text-xl font-bold">{i18n.resolvedLanguage==='pt'?'Medicação de urgência':'Medicación de urgencias'}</h1>
        <UrgentPicker active={panel} onPanel={setPanel} onInfusion={selectDrug}/>
        {!panel&&<h2 className="text-base font-bold">{t('calc.title')}</h2>}
      </>:<header>
        {embedded ? <h2 className="text-xl font-bold">{t('calc.title')}</h2> : <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t('calc.title')}</h1>}
        <p className="mt-1 text-muted">{t('calc.subtitle')}</p>
      </header>}

      {!embedded && (!review || !panel) && <button type="button" className="btn-ghost" onClick={print} data-testid="calc-print">{t('print.action')}</button>}
      {printSheet()}

      {(!review||!panel)&&<ClinicalDraftNotice />}

      {(!review||!panel)&&<section className="card space-y-2 p-4 sm:p-5" aria-label={t('drug.contraindications')} data-testid="calc-contraindications">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-danger">
          <Icon name="x" size={16} className="shrink-0" />
          {t('drug.contraindications')}
        </h2>
        {drug.contraindicationsNote && <p className="flex gap-2 text-sm font-semibold text-warn" data-testid="calc-contraindications-note">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
          <ClinicalText text={drug.contraindicationsNote} />
        </p>}
        {drug.contraindications.length > 0 ? (
          <ul className="space-y-2 text-sm">
            {drug.contraindications.map((c, i) => (
              <li key={i} className="flex gap-2">
                <Icon name="x" size={16} className="mt-0.5 shrink-0 text-danger" />
                <ClinicalText text={c} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex gap-2 text-sm font-semibold text-warn" data-testid="calc-contraindications-not-listed">
            <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
            <span>{t('drug.contraindicationsNotListed')}</span>
          </p>
        )}
      </section>}

      {(!review||!panel)&&drug.cautions.length>0&&<section className="card space-y-2 p-4 sm:p-5" aria-label={t('drug.cautions')} data-testid="calc-cautions">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-warn">
          <Icon name="alert" size={16} className="shrink-0" />
          {t('drug.cautions')}
        </h2>
        {groupsAfter.length > 0 && <p className="text-sm font-semibold text-warn" data-testid="calc-more-cautions">{t('drug.moreCautionsBelow')}</p>}
        {cautionGroups ? <CautionGroups groups={cautionGroups.filter((g) => GROUPS_BEFORE_INPUTS.includes(g.group))} /> : <CautionList cautions={drug.cautions} />}
      </section>}

      {(!review||!panel)&&<div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {/* ------- Inputs ------- */}
        <form className="card space-y-5 p-4 sm:p-5" onSubmit={(e) => e.preventDefault()} aria-label={t('calc.inputs')}>
          <div>
            <label htmlFor="calc-drug" className="label">
              {t('calc.drug')}
            </label>
            <select id="calc-drug" className="input" value={drugId} onChange={(e) => selectDrug(e.target.value)} data-testid="calc-drug">
              {(['vasoactive-inotrope', 'icu-sedation-analgesia'] as const).map((c) => (
                <optgroup key={c} label={t(`categories.${c}`)}>
                  {drugs
                    .filter((d) => d.category === c)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {t(`drugNames.${d.id}`, { defaultValue: d.name })}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
            {drug.id==="dobutamine"&&<DobutamineReview/>}
            <IvReference key={drug.id} id={drug.id} />
      <p className="mt-1.5 text-xs">
              <Link to={`/drugs/${drug.id}`} className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline">
                {t('calc.viewMonograph')}
              </Link>
            </p>
          </div>

          <fieldset>
            <legend className="label">{t('calc.preparation')}</legend>
            <div className="space-y-2">
              {drug.preparations.map((p) => (
                <label
                  key={p.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition ${prepId === p.id ? 'border-primary bg-primary/5 ring-1 ring-primary/40' : 'border-border hover:bg-surface-2'}`}
                >
                  <input type="radio" name="prep" value={p.id} checked={prepId === p.id} onChange={() => setPrepId(p.id)} className="mt-1 h-4 w-4 accent-[rgb(var(--c-primary))]" />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="font-semibold">{prepLabel(p.label, ui)}</span>
                      <span className="num font-bold">
                        {f.num(p.concentration.value)} {f.unit(p.concentration.unit)}
                      </span>
                    </span>
                    <span className="num block text-xs text-muted">
                      {p.amount ? `${f.num(p.amount.value)} ${f.unit(p.amount.unit)}` : t('common.amountNotStated')}
                      {' / '}
                      {p.finalVolumeMl ? `${f.num(p.finalVolumeMl)} mL` : t('common.volumeNotStated')}
                    </span>
                  </span>
                </label>
              ))}
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition ${prepId === CUSTOM ? 'border-primary bg-primary/5 ring-1 ring-primary/40' : 'border-border hover:bg-surface-2'}`}
              >
                <input type="radio" name="prep" value={CUSTOM} checked={prepId === CUSTOM} onChange={() => setPrepId(CUSTOM)} className="mt-1 h-4 w-4 accent-[rgb(var(--c-primary))]" />
                <span className="font-semibold">{t('calc.custom')}</span>
              </label>
            </div>
            {prepId === CUSTOM && (
              <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-surface-2 p-3">
                <NumberField label={t('prep.amount')} contract={{unit:customAmountUnit}} scope={`calculator:customAmount`} value={customAmount} onChange={setCustomAmount} testId="custom-amount" />
                <div>
                  <label htmlFor="custom-unit" className="label">
                    {t('calc.amountUnit')}
                  </label>
                  <select id="custom-unit" className="input" value={customAmountUnit} onChange={(e) => setCustomAmountUnit(e.target.value as AmountUnit)}>
                    {amountUnits.map((u) => (
                      <option key={u} value={u}>
                        {f.unit(u)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <NumberField label={t('prep.finalVolume')} contract={{unit:'mL'}} scope={`calculator:customVolume`} value={customVolume} onChange={setCustomVolume} suffix="mL" error={concResult.error} testId="custom-volume" />
                </div>
                <p className="col-span-2 text-xs text-muted">
                  {conc ? (
                    <>
                      {t('prep.concentration')}: <span className="num font-bold text-fg">{f.num(conc.value, 4)} {f.unit(conc.unit)}</span>
                    </>
                  ) : (
                    t('calc.customHint')
                  )}
                </p>
              </div>
            )}
          </fieldset>

          <NumberField
            label={t('calc.weight')}
            contract={{unit:'kg',minimum:'1',maximum:'180'}} scope={`calculator:weight`} value={weight}
            onChange={setWeight}
            suffix="kg"
            error={weightError}
            hint={weightHint}
            testId="calc-weight"
            large
          />

          <div>
            <div className="label">{t('calc.direction')}</div>
            <div role="radiogroup" aria-label={t('calc.direction')} className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
              {(['forward', 'reverse'] as const).map((d) => (
                <label
                  key={d}
                  className={`flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg px-3 text-sm font-semibold transition focus-within:outline focus-within:outline-2 focus-within:outline-primary ${direction === d ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg'}`}
                >
                  <input type="radio" name="calc-direction" value={d} checked={direction === d} onChange={() => setDirection(d)} className="sr-only" />
                  {t(`calc.${d}`)}
                </label>
              ))}
            </div>
          </div>

          {direction === 'forward' ? (
            <div className="grid grid-cols-[1fr_auto] items-end gap-2">
              <NumberField key={drugId+':dose'} label={t('calc.dose')} contract={{unit:effectiveDoseUnit}} scope={`calculator:dose`} value={dose} onChange={setDose} error={doseError} testId="calc-dose" large />
              <DoseUnitSelect options={unitOptions} value={effectiveDoseUnit} onChange={setDoseUnit} />
            </div>
          ) : (
            <div className="space-y-3">
              <NumberField key={drugId+':rate'} label={t('calc.rate')} contract={{unit:'mL/h'}} scope={`calculator:rate`} value={rate} onChange={setRate} suffix="mL/h" error={rateError} testId="calc-rate" large />
              <DoseUnitSelect options={unitOptions} value={effectiveDoseUnit} onChange={setDoseUnit} label={t('calc.outputUnit')} />
            </div>
          )}

          {(drug.dosing.start || drug.dosing.range || drug.dosing.max) && (
            <div className="rounded-xl border border-border p-3 text-xs">
              <p className="section-title mb-1.5">{t('calc.reference')}</p>
              <ul className="num space-y-0.5">
                {drug.dosing.start && (
                  <li>
                    {t('dosing.start')}: <bdi dir="ltr"><b>{f.range(drug.dosing.start.min, drug.dosing.start.max)} {f.unit(drug.doseUnit)}</b></bdi>
                  </li>
                )}
                {drug.dosing.range && (
                  <li>
                    {t('dosing.range')}: <bdi dir="ltr"><b>{f.range(drug.dosing.range.min, drug.dosing.range.max)} {f.unit(drug.doseUnit)}</b></bdi>
                  </li>
                )}
                {drug.dosing.max?.value !== null && drug.dosing.max?.value !== undefined && (
                  <li>
                    {t('dosing.max')}: <bdi dir="ltr"><b className="text-danger">{f.num(drug.dosing.max.value)} {f.unit(drug.doseUnit)}</b></bdi>
                  </li>
                )}
                {drug.dosing.titration && (
                  <li className="text-muted">
                    {t('dosing.titration')}: <ClinicalText text={drug.dosing.titration.text} />
                  </li>
                )}
              </ul>
            </div>
          )}
        </form>

        {/* ------- Results ------- */}
        <div className="space-y-4" aria-live="polite">
          <section aria-labelledby="calc-result" className="card overflow-hidden" data-testid="calc-result">
            <h2 id="calc-result" className="sr-only">
              {t('calc.result')}
            </h2>
            {!conc ? (
              <p className="p-5 text-sm text-muted">{t('calc.needConcentration')}</p>
            ) : direction === 'forward' ? (
              !forward ? (
                <p className="p-5 text-sm text-muted">{t('calc.enterDose')}</p>
              ) : forward.status === 'needs-weight' ? (
                <NeedsWeight formula={forward.formula} />
              ) : (
                <div>
                  <div className="bg-primary/10 p-5">
                    <p className="section-title">{t('calc.pumpRate')}</p>
                    <p dir="ltr" className="mt-1 flex items-baseline gap-2 rtl:justify-end">
                      <span className="num text-5xl font-extrabold tracking-tight text-primary" data-testid="rate-display">
                        {positiveDisplay(forward.mlPerHour, f.rate(forward.mlPerHourDisplay), f.locale)}
                      </span>
                      <span className="text-xl font-bold text-primary">mL/h</span>
                    </p>
                    <p className="num mt-1 text-sm text-muted">
                      {t('calc.exact')}: <bdi dir="ltr">{rateDetail(forward.mlPerHour)} mL/h · {f.num(Number(doseNum), 4)} {f.unit(effectiveDoseUnit)}
                      {weightKg && needsWeight ? ` · ${f.num(weightKg)} kg` : ''}</bdi>
                    </p>
                  </div>
                  <Steps steps={forward.steps} formula={forward.formula} render={stepText} label={stepLabel} />
                </div>
              )
            ) : !reverse ? (
              <p className="p-5 text-sm text-muted">{t('calc.enterRate')}</p>
            ) : reverse.status === 'needs-weight' ? (
              <NeedsWeight formula={reverse.formula} />
            ) : (
              <div className="bg-primary/10 p-5">
                <p className="section-title">{t('calc.deliveredDose')}</p>
                <p dir="ltr" className="mt-1 flex flex-wrap items-baseline gap-2 rtl:justify-end">
                  <span className="num text-5xl font-extrabold tracking-tight text-primary" data-testid="dose-display">
                    {f.num(reverse.dose, 3)}
                  </span>
                  <span className="text-xl font-bold text-primary">{f.unit(effectiveDoseUnit)}</span>
                </p>
                <p className="num mt-1 text-sm text-muted">
                  {displayValue(rateNum ?? 0, f.locale)} mL/h × {f.num(conc.value, 4)} {f.unit(conc.unit)} = {f.num(reverse.amountPerHour, 4)} {f.unit(reverse.amountUnit)}/h
                </p>
              </div>
            )}
            {warnings.length > 0 && (
              <ul className="space-y-1 border-t border-border bg-warn-bg p-4 text-sm font-semibold text-warn" role="alert">
                {warnings.map((w) => (
                  <li key={w} className="flex gap-2">
                    <Icon name="alert" size={18} className="shrink-0" /> {w}
                  </li>
                ))}
              </ul>
            )}
            {plausItems.length > 0 && (
              <div className="space-y-1 border-t border-border p-4 text-sm" data-testid="plausibility" aria-label={t('calc.plaus.title')}>
                <p className="section-title">{t('calc.plaus.title')}</p>
                {plausItems.map((it) => (
                  <p
                    key={it.key}
                    role={it.level === 'info' ? 'note' : 'alert'}
                    data-level={it.level}
                    data-testid={`plausibility-${it.key}`}
                    className={
                      it.level === 'strong'
                        ? 'flex gap-2 rounded-lg border-2 border-warn bg-warn-bg p-3 font-bold text-warn'
                        : it.level === 'warn'
                          ? 'flex gap-2 rounded-lg bg-warn-bg p-3 font-semibold text-warn'
                          : 'text-muted'
                    }
                  >
                    {it.level !== 'info' && <Icon name="alert" size={18} className="shrink-0" />}{' '}
                    {plausText(it)}
                  </p>
                ))}
                <p className="text-xs text-muted">{t('calc.plaus.math')}</p>
                {plausThresholds && (
                  <p className="text-xs text-muted" data-testid="plausibility-thresholds">
                    {plausThresholds}
                  </p>
                )}
              </div>
            )}
          </section>

          {groupsAfter.length > 0 && (
            <section aria-live="off" aria-labelledby="cautions-after-title" className="card space-y-2 p-4 sm:p-5" data-testid="calc-cautions-after-result">
              <h2 id="cautions-after-title" className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-warn">
                <Icon name="alert" size={16} className="shrink-0" />
                {t('drug.cautionsDuringAfter')}
              </h2>
              <CautionGroups groups={groupsAfter} />
            </section>
          )}

          {conc && (
            <section aria-labelledby="prep-summary" className="card p-4 sm:p-5">
              <h2 id="prep-summary" className="mb-3 text-base font-bold">
                {t('calc.preparationSummary')}
              </h2>
              <dl className="grid grid-cols-3 gap-3 text-sm">
                <div className="rounded-xl bg-surface-2 p-3">
                  <dt className="text-xs text-muted">{t('prep.amount')}</dt>
                  <dd className="num font-bold">
                    {preparation
                      ? preparation.amount
                        ? `${f.num(preparation.amount.value)} ${f.unit(preparation.amount.unit)}`
                        : '—'
                      : `${displayValue(clinicalNumber(customAmount, {unit:customAmountUnit}) ?? Number.NaN, f.locale)} ${f.unit(customAmountUnit)}`}
                  </dd>
                </div>
                
                <div className="rounded-xl bg-surface-2 p-3">
                  <dt className="text-xs text-muted">{t('prep.finalVolume')}</dt>
                  <dd className="num font-bold">
                    {preparation ? (preparation.finalVolumeMl ? `${f.num(preparation.finalVolumeMl)} mL` : '—') : `${displayValue(clinicalNumber(customVolume, {unit:'mL'}) ?? Number.NaN, f.locale)} mL`}
                  </dd>
                </div>
                <div className="rounded-xl bg-surface-2 p-3">
                  <dt className="text-xs text-muted">{t('prep.concentration')}</dt>
                  <dd className="num font-bold">
                    {f.num(conc.value, 4)} {f.unit(conc.unit)}
                  </dd>
                </div>
                <div className="col-span-3 rounded-xl bg-surface-2 p-3">
                  <dt className="text-xs text-muted">{t('prep.diluent')}</dt>
                  <dd className="text-sm font-semibold leading-snug">
                    {preparation?.diluent ? <ClinicalText text={preparation.diluent} /> : <span className="italic text-muted">{t('common.notInSource')}</span>}
                  </dd>
                </div>
              </dl>
              {preparation?.note && (
                <p className="mt-3 text-xs text-muted">
                  <ClinicalText text={preparation.note} />
                </p>
              )}
            </section>
          )}

          {loading && (
            <section aria-labelledby="bolus-title" className="card p-4 sm:p-5">
              <h2 id="bolus-title" className="flex items-center gap-2 text-base font-bold">
                <Icon name="syringe" size={18} /> {drug.id==='midazolam' ? t('dosing.loadingIcu') : t('bolus.title')}
                {loading.optional && <span className="text-xs font-semibold text-muted">({t('bolus.optional')})</span>}
              </h2>
              <p className="mt-1 text-xs text-muted">{t('bolus.noRate')}</p>
              {bolus ? (
                <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
                  <div className="rounded-xl bg-surface-2 p-3">
                    <dt className="text-xs text-muted">{t('bolus.dose')}</dt>
                    <dd className="num font-bold">
                      {f.num(bolus.min.amount)}
                      {bolus.max ? `–${f.num(bolus.max.amount)}` : ''} {f.unit(bolus.min.amountUnit)}
                    </dd>
                    <dd className="num text-xs text-muted">
                      {f.range(loading.doseMin, loading.doseMax)} {f.unit(loading.unit)}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-surface-2 p-3">
                    <dt className="text-xs text-muted">{t('bolus.volume')}</dt>
                    <dd className="num font-bold">
                      {bolus.min.volumeMl !== null ? `${f.num(bolus.min.volumeMl, 2)}${bolus.max?.volumeMl ? `–${f.num(bolus.max.volumeMl, 2)}` : ''} mL` : '—'}
                    </dd>
                    <dd className="num text-xs text-muted">{loadingConc ? `@ ${f.num(loadingConc.value, 4)} ${f.unit(loadingConc.unit)}` : ''}</dd>
                  </div>
                  <div className="rounded-xl bg-surface-2 p-3">
                    <dt className="text-xs text-muted">{t('bolus.time')}</dt>
                    <dd className="num font-bold">{loading.durationMin ? `${loading.durationMin} min` : <span className="text-xs font-normal italic text-muted">{t('common.notInSource')}</span>}</dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-3 text-sm text-muted">{t('calc.weightRequired')}</p>
              )}
              <div className="mt-3">
                <NumberField key={drugId+':bolusCheck'} label={t('bolus.check', { unit: f.unit(loading.unit) })} contract={{unit:drug.dosing.loading?.unit ?? drug.doseUnit}} scope={`calculator:bolusCheck`} value={bolusCheck} onChange={setBolusCheck} hint={t('bolus.checkHint')} testId="bolus-check" />
                {bolusMessage && (
                  <p role={bolusMessage.level === 'info' ? 'note' : 'alert'} data-level={bolusMessage.level} data-testid="bolus-plausibility"
                    className={bolusMessage.level === 'strong' ? 'mt-2 flex gap-2 rounded-lg border-2 border-warn bg-warn-bg p-3 text-sm font-bold text-warn' : bolusMessage.level === 'warn' ? 'mt-2 flex gap-2 rounded-lg bg-warn-bg p-3 text-sm font-semibold text-warn' : 'mt-2 text-sm text-muted'}>
                    {bolusMessage.level !== 'info' && <Icon name="alert" size={18} className="shrink-0" />} {bolusMessage.text}
                  </p>
                )}
              </div>
              <p className="mt-3 text-xs text-muted">
                <ClinicalText text={loading.text} />
              </p>
              {loading.volumeNote && (
                <p className="mt-3 flex gap-2 rounded-lg bg-warn-bg p-3 text-sm font-semibold text-warn" role="note" data-testid="loading-volume-note">
                  <Icon name="alert" size={18} className="mt-0.5 shrink-0" />
                  <ClinicalText text={loading.volumeNote} />
                </p>
              )}
            </section>
          )}

          <section aria-labelledby="titration-title" className="card p-4 sm:p-5">
            <h2 id="titration-title" className="text-base font-bold">
              {t('titration.title')}
            </h2>
            <p className="mt-1 text-xs text-muted">{t('titration.note')}</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <NumberField key={drugId+':tFrom'} label={t('titration.from')} contract={{unit:drug.doseUnit}} scope={`calculator:tFrom`} value={tFrom} onChange={setTFrom} />
              <NumberField key={drugId+':tTo'} label={t('titration.to')} contract={{unit:drug.doseUnit}} scope={`calculator:tTo`} value={tTo} onChange={setTTo} />
              <NumberField key={drugId+':tStep'} label={t('titration.step')} contract={{unit:drug.doseUnit}} scope={`calculator:tStep`} value={tStep} onChange={setTStep} />
            </div>
            {titrationItems.map((it) => (
              <p key={it.key} role="alert" data-level={it.level} data-testid={`titration-plausibility-${it.key}`}
                className={`mt-3 flex gap-2 rounded-lg p-3 text-sm ${it.level === 'strong' ? 'border-2 border-warn bg-warn-bg font-bold text-warn' : 'bg-warn-bg font-semibold text-warn'}`}>
                <Icon name="alert" size={18} className="shrink-0" /> {it.text}
              </p>
            ))}
            {table === null ? (
              <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm text-muted">{t('titration.needsWeight')}</p>
            ) : table.length === 0 ? (
              <p className="mt-3 text-sm text-muted">{t('titration.invalid')}</p>
            ) : (
              <div className="mt-3 max-h-[420px] overflow-auto rounded-xl border border-border" tabIndex={0} /* NOSONAR S6845: scrollable region must be keyboard reachable (WCAG 2.1.1; axe scrollable-region-focusable) */ role="region" aria-label={t('titration.title')}>
                <table className="w-full text-sm" data-testid="titration-table">
                  <caption className="sr-only">{t('titration.title')}</caption>
                  <thead className="sticky top-0 bg-surface-2 text-xs uppercase tracking-wide text-muted">
                    <tr>
                      <th scope="col" className="px-3 py-2 text-left font-semibold">
                        {t('calc.dose')} ({f.unit(drug.doseUnit)})
                      </th>
                      <th scope="col" className="px-3 py-2 text-right font-semibold">mL/h</th>
                    </tr>
                  </thead>
                  <tbody>
                    {table.map((r) => {
                      const current = currentRowDose !== null && Math.abs(r.dose - currentRowDose) < 1e-9;
                      return (
                        <tr key={r.dose} className={`border-t border-border ${current ? 'bg-primary/10 font-bold text-primary' : ''}`} aria-current={current ? 'true' : undefined}>
                          <td className="num px-3 py-2">{f.num(r.dose, 4)}</td>
                          <td className="num px-3 py-2 text-right font-semibold">{positiveDisplay(r.mlPerHour, f.rate(r.mlPerHourDisplay), f.locale)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>}
    </div>
  );
}

function DoseUnitSelect({ options, value, onChange, label }: { options: DoseUnit[]; value: DoseUnit; onChange: (u: DoseUnit) => void; label?: string }) {
  const { t } = useTranslation();
  const f = useFormat();
  return (
    <div>
      <label htmlFor="dose-unit" className={label ? 'label' : 'sr-only'}>
        {label ?? t('calc.doseUnit')}
      </label>
      <select id="dose-unit" className="input num min-w-[140px] font-semibold" value={value} onChange={(e) => onChange(e.target.value as DoseUnit)} data-testid="dose-unit">
        {options.map((u) => (
          <option key={u} value={u}>
            {f.unit(u)}
          </option>
        ))}
      </select>
    </div>
  );
}

function translatedFormula(formula: string, lang?: string) {
  return formula.replace(/\b(?:dose|weight|concentration|rate)\b/g, (term) => infusionLabel(term, lang) ?? term);
}
function CautionList({ cautions }: { cautions: readonly string[] }) {
  return (
    <ul className="space-y-2 text-sm">
      {cautions.map((c, i) => (
        <li key={i} className="flex gap-2">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0 text-warn" />
          <ClinicalText text={c} />
        </li>
      ))}
    </ul>
  );
}
function CautionGroups({ groups }: { groups: readonly GroupedCautions[] }) {
  const { t } = useTranslation();
  return <>{groups.map(({ group, cautions }) => (
    <div key={group} className="space-y-2 pt-2" data-testid={`caution-group-${group}`}>
      <h3 className="text-sm font-bold">{t(`drug.cautionGroups.${group}`)}</h3>
      <CautionList cautions={cautions} />
    </div>
  ))}</>;
}
function NeedsWeight({ formula }: { formula: string }) {
  const { t,i18n } = useTranslation();
  const f = useFormat();
  return (
    <div className="p-5" data-testid="needs-weight">
      <p className="flex items-center gap-2 font-bold text-warn">
        <Icon name="alert" size={20} /> {t('calc.noWeightTitle')}
      </p>
      <p className="mt-1 text-sm text-muted">{t('calc.noWeightBody')}</p>
      <p dir="ltr" className="mt-3 rounded-xl bg-surface-2 p-3 font-mono text-sm">{f.unit(translatedFormula(formula,i18n.resolvedLanguage))}</p>
    </div>
  );
}

function Steps({ steps, formula, render, label }: { steps: CalcStep[]; formula: string; render: (s: CalcStep) => string; label: (s: CalcStep) => string }) {
  const { t,i18n } = useTranslation();
  const f = useFormat();
  return (
    <div className="p-5">
      <p className="section-title">{t('calc.arithmetic')}</p>
      <p dir="ltr" className="mt-2 rounded-lg bg-surface-2 px-3 py-2 font-mono text-xs text-muted">{f.unit(translatedFormula(formula,i18n.resolvedLanguage))}</p>
      <ol className="mt-3 space-y-2">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3 text-sm">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">{i + 1}</span>
            <span className="min-w-0">
              <span className="block text-xs text-muted">{label(s)}</span>
              <span className="num block break-words font-mono font-semibold">{render(s)}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-muted">{t('calc.roundingNote')}</p>
    </div>
  );
}

