import {useTranslation} from 'react-i18next';
import references from '../i18n/infusionReferences.json';
import { Fragment } from 'react';

/**
 * Closed list of clinical texts whose ES/PT translation was approved by the owner and is served in production too.
 * Approved by Dr. Juan Copado Ceballos on 2026-12-18 (epinephrine off-label notice only); do not expand this list
 * without an explicit owner decision. Every other clinical translation stays limited to the local review build (DEV).
 */
const OWNER_APPROVED_PRODUCTION_TEXTS: ReadonlySet<string> = new Set([
  'Off-label in Spain (IV infusion in shock): the label of Adrenalina B. Braun 1 mg/mL (CIMA 68552) contains no continuous intravenous infusion regimen; for Adrenalina Basi 1 mg/mL (CIMA 89175) only the indications section was reviewed, and it does not include infusion in shock. Use as a vasopressor/inotropic infusion requires explicit physician indication, an institutional protocol and continuous hemodynamic monitoring. In Portugal and other jurisdictions the regulatory status is pending verification in the local product label (do not extrapolate).',
]);

/**
 * Use only exact, source-bound matches in the local review build, plus the owner-approved production exception above;
 * `backtick` module references become <code>.
 */
export function ClinicalText({ text, className = '' }: { text: string; className?: string }) {
  const {i18n}=useTranslation();
  const lang=i18n.resolvedLanguage ?? 'en';
  const translationAllowed=import.meta.env.DEV||OWNER_APPROVED_PRODUCTION_TEXTS.has(text);
  const draft=translationAllowed ? references[text as keyof typeof references]?.[['es','pt'].indexOf(lang)] : undefined;
  const parts = (draft ?? text).split(/(`[^`]+`)/g);
  return (
    <span lang={draft ? lang : "en"} className={className}>
      {parts.map((p, i) =>
        p.startsWith('`') && p.endsWith('`') ? (
          <code key={i} className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[0.85em]">
            {p.slice(1, -1)}
          </code>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </span>
  );
}
