import {useTranslation} from 'react-i18next';
import references from '../i18n/infusionReferences.json';
import { Fragment } from 'react';

/**
 * Use only exact, source-bound matches in the local review build; `backtick` module references become <code>.
 */
export function ClinicalText({ text, className = '' }: { text: string; className?: string }) {
  const {i18n}=useTranslation();
  const lang=i18n.resolvedLanguage ?? 'en';
  const draft=import.meta.env.DEV ? references[text as keyof typeof references]?.[['es','pt'].indexOf(lang)] : undefined;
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
