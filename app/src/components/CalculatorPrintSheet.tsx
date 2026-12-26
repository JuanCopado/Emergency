import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { activeLanguage, draftCopy } from '../i18n/draftCopy';
import type { GroupedCautions } from '../lib/cautionGroups';
import { ClinicalText } from './ClinicalText';

export interface PrintRow { label: string; value: ReactNode }
interface Props {
  drugName: string;
  printedAt: string;
  rows: PrintRow[];
  /** Null when data are missing or wrong: the sheet then says that no rate is printed and why. */
  result: { label: string; value: string; exact: string | null } | null;
  problems: string[];
  arithmetic: { formula: string; steps: PrintRow[] } | null;
  /** Same alerts as the screen, with or without a result. */
  alerts: ReactNode[];
  thresholds: string | null;
  notes: string[];
  contraindicationsNote?: string;
  contraindications: readonly string[];
  cautions: readonly string[];
  cautionGroups: GroupedCautions[] | null;
}

const Texts = ({ items }: { items: readonly string[] }) => <ul>{items.map((text, i) => <li key={i}><ClinicalText text={text} /></li>)}</ul>;

/** What the calculator shows, laid out for paper. It receives figures already formatted and calculates nothing. */
export function CalculatorPrintSheet({ drugName, printedAt, rows, result, problems, arithmetic, alerts, thresholds, notes, contraindicationsNote, contraindications, cautions, cautionGroups }: Props) {
  const { t, i18n } = useTranslation();
  const lang = activeLanguage(i18n.resolvedLanguage);
  return createPortal(
    <article className="calc-print-sheet" aria-hidden="true" data-testid="calc-print-sheet">
      {/* The thead repeats on every printed page, so no page loses the draft status or the drug. */}
      <table className="calc-print-frame">
        <thead><tr><td data-print-running-notice><div>{t('draft.short')} · {drugName} · {t('print.printedAt', { date: printedAt })}</div></td></tr></thead>
        <tbody><tr><td>
          <h1>{t('calc.title')} · {drugName}</h1>
          {lang !== 'en' && <p><strong>{draftCopy(lang).pendingDraft}</strong></p>}
          <p><strong>{t('print.noPatient')}</strong></p>
          <section className="calc-print-result" data-testid="calc-print-result">
            {result
              ? <><h2>{result.label}</h2><p className="calc-print-figure"><bdi dir="ltr">{result.value}</bdi></p>{result.exact && <p>{t('calc.exact')}: <bdi dir="ltr">{result.exact}</bdi></p>}</>
              : <><p><strong>{t('print.noRate')}</strong></p>{problems.length > 0 && <ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul>}</>}
          </section>
          {alerts.length > 0 && <section data-testid="calc-print-alerts"><h2>{t('calc.plaus.title')}</h2><ul>{alerts.map((a, i) => <li key={i}>{a}</li>)}</ul><p>{t('calc.plaus.math')}</p>{thresholds && <p>{thresholds}</p>}</section>}
          <section>
            <h2>{t('calc.inputs')}</h2>
            <dl>{rows.map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}</dl>
            {notes.length > 0 && <Texts items={notes} />}
          </section>
          {arithmetic && <section>
            <h2>{t('calc.arithmetic')}</h2>
            <p dir="ltr">{arithmetic.formula}</p>
            {arithmetic.steps.length > 0 && <><ol>{arithmetic.steps.map((s) => <li key={s.label}>{s.label}: <bdi dir="ltr">{s.value}</bdi></li>)}</ol><p>{t('calc.roundingNote')}</p></>}
          </section>}
          <section data-testid="calc-print-contraindications">
            <h2>{t('drug.contraindications')}</h2>
            {contraindicationsNote && <p><strong><ClinicalText text={contraindicationsNote} /></strong></p>}
            {contraindications.length > 0 ? <Texts items={contraindications} /> : <p><strong>{t('drug.contraindicationsNotListed')}</strong></p>}
          </section>
          {cautions.length > 0 && <section data-testid="calc-print-cautions">
            <h2>{t('drug.cautions')}</h2>
            {cautionGroups
              ? cautionGroups.map((g) => <div key={g.group}><h3>{t(`drug.cautionGroups.${g.group}`)}</h3><Texts items={g.cautions} /></div>)
              : <Texts items={cautions} />}
          </section>}
        </td></tr></tbody>
      </table>
    </article>,
    document.body,
  );
}
