import { useEffect, useId, useRef, useState, type InputHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import messages from '../i18n/numericInput.json';
import { canonicalDecimal, clinicalNumber, decimalCandidates, numericText, structuredDecimal, validateClinicalDecimal, type NumericContract, type NumericEntry } from '../lib/clinicalNumber';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'min' | 'max'> & {
  value: NumericEntry;
  onChange: (value: NumericEntry) => void;
  contract: NumericContract;
  /** Patient/episode/field identity. Changing it drops every pending choice. */
  scope: string;
  /** OCR source text may stay visible on a unit edit; a structured choice never does. */
  retainSourceTextOnUnitChange?:boolean;
};

/** A reusable boundary between untrusted text and an explicit decimal intent.
 * Enter, blur and elapsed time never choose a candidate. */
export function ClinicalNumericInput({ value, onChange, contract, scope, retainSourceTextOnUnitChange=false, ...props }: Props) {
  const { i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'es').split('-')[0]!;
  const copy = messages[language as keyof typeof messages] ?? messages.en;
  const id = useId();
  const [fraction, setFraction] = useState<string | null>(null);
  const boundary = `${scope}\u0000${contract.unit}`;
  const previousBoundary = useRef(boundary);
  const fractionInput = useRef<HTMLInputElement>(null);
  const whole = useRef('');
  useEffect(() => {
    if (previousBoundary.current === boundary) return;
    const [oldScope]=previousBoundary.current.split('\u0000');
    previousBoundary.current = boundary;
    setFraction(null);
    if(retainSourceTextOnUnitChange&&oldScope===scope&&typeof value==='string')return;
    onChange('');
  }, [boundary, onChange,retainSourceTextOnUnitChange,scope,value]);
  const text = numericText(value);
  const accepted = clinicalNumber(value, contract);
  const candidates = typeof value === 'string' && fraction === null ? decimalCandidates(value) : null;
  const choose = (raw: string, interpretation: 'decimal' | 'integer') => {
    const selected = structuredDecimal(raw, contract.unit, { kind: 'explicit_choice', raw: text, interpretation });
    if (selected && validateClinicalDecimal(selected, contract) !== null) onChange(selected);
  };
  const cancel = () => { setFraction(null); whole.current = ''; onChange(''); };
  return <span className="block space-y-1" data-numeric-scope={scope} data-translation-status="machine_draft_unreviewed">
    <span className="flex items-center gap-1">
      <input {...props} type="text" inputMode="decimal" lang="en" dir="ltr" autoComplete="off" spellCheck={false}
        aria-invalid={props['aria-invalid'] || (text && accepted === null ? true : undefined)} value={fraction === null ? text : whole.current} onChange={event => {
          setFraction(null); onChange(event.target.value);
        }} onPaste={event=>{
          props.onPaste?.(event);
          if(event.defaultPrevented)return;
          event.preventDefault();
          const input=event.currentTarget;
          const start=input.selectionStart??0,end=input.selectionEnd??input.value.length;
          const raw=input.value.slice(0,start)+event.clipboardData.getData('text/plain')+input.value.slice(end);
          setFraction(null);onChange(raw);
        }} />
      <button type="button" className="btn-ghost" disabled={props.disabled || !(contract.signed?/^-?[0-9]+$/:/^[0-9]+$/).test(text)}
        onClick={() => { whole.current = text; setFraction(''); onChange(''); requestAnimationFrame(() => fractionInput.current?.focus()); }}>
        {copy[0]}
      </button>
    </span>
    {fraction !== null && <span className="flex items-center gap-1">
      <span aria-hidden="true">.</span>
      <input ref={fractionInput} className="input" inputMode="numeric" dir="ltr" aria-label={`${props['aria-label'] ?? ''} ${copy[5]}`} value={fraction}
        onChange={event => {
          const digits = event.target.value;
          setFraction(digits);
          const selected = structuredDecimal(whole.current + '.' + digits, contract.unit, { kind: 'decimal_control' },contract.signed);
          onChange(selected && validateClinicalDecimal(selected, contract) !== null ? selected : '');
        }} />
      <button type="button" className="btn-ghost" onClick={cancel}>{copy[2]}</button>
    </span>}
    <span className="block text-sm num" dir="ltr" aria-live="polite" aria-label={copy[1]}>
      {accepted === null ? '—' : typeof value === 'object' ? numericText(value) : (text.startsWith('-')&&accepted!==0?'-':'')+canonicalDecimal(text.replace(/^-/,''))} {contract.unit}
    </span>
    {text && accepted === null && !candidates && fraction === null && <span role="status">{copy[3]}</span>}
    {candidates && <span role="group" aria-labelledby={id} className="block border border-warn p-2">
      <span id={id}>{copy[1]}</span>
      {candidates.map((candidate, index) => {
        const interpretation = index === 0 ? 'decimal' : 'integer';
        const selected = structuredDecimal(candidate, contract.unit, { kind: 'explicit_choice', raw: text, interpretation });
        const valid = selected && validateClinicalDecimal(selected, contract) !== null;
        return <span key={interpretation} className="block">
          <button type="button" className="btn-ghost num" dir="ltr" disabled={!valid || props.disabled}
            onClick={() => choose(candidate, interpretation)}>{candidate} {contract.unit}</button>
          {!valid && <span role="note">{copy[3]}</span>}
        </span>;
      })}
      <button type="button" className="btn-ghost" onClick={cancel}>{copy[2]}</button>
    </span>}
    <span className="block text-xs text-muted" role="note">{copy[4]}</span>
  </span>;
}
