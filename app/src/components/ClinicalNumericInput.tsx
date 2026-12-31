import { useEffect, useId, useRef, useState, type InputHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import messages from '../i18n/numericInput.json';
import { canonicalDecimal, clinicalNumber, decimalCandidates, numericText, structuredDecimal, validateClinicalDecimal, type NumericContract, type NumericEntry } from '../lib/clinicalNumber';

// Distinguish a rejected edit from an intentionally empty optional field.
const INVALID_EDIT = '—';
function pastedText(data: DataTransfer | null): string | null {
  const raw = data?.getData?.('text/plain');
  return raw && !/\s/u.test(raw) ? raw : null;
}

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'min' | 'max'> & {
  value: NumericEntry;
  onChange: (value: NumericEntry) => void;
  contract: NumericContract;
  /** Patient/episode/field identity. Changing it drops every pending choice. */
  scope: string;
  /** OCR source text may stay visible on a unit edit; a structured choice never does. */
  retainSourceTextOnUnitChange?:boolean;
  /** Localised visible unit; never used to parse, validate or send a quantity. */
  unitPresentation?:{label:string;notice:string};
};

/** A reusable boundary between untrusted text and an explicit decimal intent.
 * Enter, blur and elapsed time never choose a candidate. */
export function ClinicalNumericInput({ value, onChange, contract, scope, retainSourceTextOnUnitChange=false, unitPresentation, ...props }: Props) {
  const { i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'es').split('-')[0]!;
  const copy = messages[language as keyof typeof messages] ?? messages.en;
  const displayUnit=unitPresentation?.label??contract.unit;
  const id = useId();
  const [fraction, setFraction] = useState<string | null>(null);
  const boundary = `${scope}\u0000${contract.unit}\u0000${language}`;
  const previousBoundary = useRef(boundary);
  const fractionInput = useRef<HTMLInputElement>(null);
  const whole = useRef('');
  const emitted = useRef<NumericEntry>(value);
  const emit = (next:NumericEntry) => { emitted.current=next; onChange(next); };
  const fieldLabel=props['aria-label']??props.name??scope;
  useEffect(()=>{
    // A parent reset (including changing drug with the same unit) is distinct
    // from the value just emitted by the fractional control itself.
    if(value!==emitted.current){setFraction(null);whole.current='';emitted.current=value;}
  },[value]);
  useEffect(() => {
    if (previousBoundary.current === boundary) return;
    const [oldScope,oldUnit,oldLanguage]=previousBoundary.current.split('\u0000');
    previousBoundary.current = boundary;
    setFraction(null);
    if(oldScope===scope&&oldUnit===contract.unit&&oldLanguage!==language){
      onChange(typeof value==='object'&&(value.origin.kind==='explicit_choice'||value.origin.kind==='validated_text')?value.origin.raw:typeof value==='object'?numericText(value):value);return;
    }
    if(retainSourceTextOnUnitChange&&oldScope===scope){
      onChange(typeof value==='object'&&value.origin.kind!=='decimal_control'?value.origin.raw:typeof value==='object'?numericText(value):value);return;
    }
    onChange('');
  }, [boundary, onChange,retainSourceTextOnUnitChange,scope,value,contract.unit,language]);
  const text = numericText(value);
  const accepted = clinicalNumber(value, contract);
  const candidates = typeof value === 'string' && fraction === null ? decimalCandidates(value) : null;
  const choose = (raw: string, interpretation: 'decimal' | 'integer') => {
    const selected = structuredDecimal(raw, contract.unit, { kind: 'explicit_choice', raw: text, interpretation });
    if (selected && validateClinicalDecimal(selected, contract) !== null) onChange(selected);
  };
  const cancel = () => { setFraction(null); whole.current = ''; emit(''); };
  return <span className="block space-y-1" data-numeric-scope={scope} data-translation-status="machine_draft_unreviewed">
    <span id={`${id}-field`} className="sr-only">{fieldLabel}</span>
    <span className="flex items-center gap-1">
      <input {...props} type="text" inputMode="decimal" lang="en" dir="ltr" autoComplete="off" spellCheck={false}
        aria-describedby={[props['aria-describedby'], text && accepted === null && !candidates && fraction === null ? `${id}-invalid` : undefined].filter(Boolean).join(' ') || undefined}
        aria-invalid={props['aria-invalid'] || (text && accepted === null ? true : undefined)} value={fraction === null ? text : whole.current} onChange={event => {
          setFraction(null); emit(event.target.value);
        }} onPaste={event=>{
          props.onPaste?.(event);
          if(event.defaultPrevented)return;
          event.preventDefault();
          if (props.disabled || props.readOnly) return;
          const pasted = pastedText(event.clipboardData);
          if (pasted === null) {
            setFraction(null);
            emit(INVALID_EDIT);
            return;
          }
          const input=event.currentTarget;
          const start=input.selectionStart??0,end=input.selectionEnd??input.value.length;
          const raw=input.value.slice(0,start)+pasted+input.value.slice(end);
          setFraction(null);emit(raw);
        }} />
      <button type="button" className="btn-ghost" disabled={props.disabled || !(contract.signed?/^-?[0-9]+$/:/^[0-9]+$/).test(text)}
        aria-describedby={`${id}-field`}
        onClick={() => { whole.current = text; setFraction(''); emit(INVALID_EDIT); requestAnimationFrame(() => fractionInput.current?.focus()); }}>
        {copy[0]}
      </button>
    </span>
    {fraction !== null && <span className="flex items-center gap-1">
      <span aria-hidden="true">.</span>
      <input ref={fractionInput} className="input" inputMode="numeric" dir="ltr" aria-label={`${fieldLabel} ${copy[5]}`} value={fraction}
        disabled={props.disabled}
        onPaste={event => {
          // Single-line inputs silently join digits across pasted line breaks.
          // Invalidate the old fraction before the browser can collapse them.
          if (props.disabled || props.readOnly) { event.preventDefault(); return; }
          if (pastedText(event.clipboardData) === null) {
            event.preventDefault();
            setFraction('');
            emit(INVALID_EDIT);
          }
        }}
        aria-invalid={accepted===null} aria-describedby={[props['aria-describedby'], accepted===null ? `${id}-invalid` : undefined].filter(Boolean).join(' ') || undefined}
        onChange={event => {
          const digits = event.target.value;
          setFraction(digits);
          const selected = structuredDecimal(whole.current + '.' + digits, contract.unit, { kind: 'decimal_control' },contract.signed);
          emit(selected && validateClinicalDecimal(selected, contract) !== null ? selected : INVALID_EDIT);
        }} />
      <button type="button" className="btn-ghost" disabled={props.disabled} aria-describedby={`${id}-field`} onClick={cancel}>{copy[2]}</button>
      {accepted===null&&<span id={`${id}-invalid`} role="status">{copy[3]}</span>}
    </span>}
    <span className="block text-sm num" dir="ltr" aria-live="polite" aria-atomic="true">
      {accepted === null ? '—' : typeof value === 'object' ? numericText(value) : (text.startsWith('-')&&accepted!==0?'-':'')+canonicalDecimal(text.replace(/^-/,''))} {displayUnit}
    </span>
    {typeof value==='object'&&accepted!==null&&value.origin.kind!=='decimal_control'&&<span className="block text-xs num" dir="ltr" data-numeric-origin>{value.origin.raw} → {numericText(value)} {displayUnit}</span>}
    {text && accepted === null && !candidates && fraction === null && <span id={`${id}-invalid`} role="status">{copy[3]}</span>}
    {candidates && <span role="group" aria-labelledby={id} aria-live="polite" className="block border border-warn p-2">
      <span id={id}>{copy[1]}</span>
      {candidates.map((candidate, index) => {
        const interpretation = index === 0 ? 'decimal' : 'integer';
        const selected = structuredDecimal(candidate, contract.unit, { kind: 'explicit_choice', raw: text, interpretation });
        const valid = selected && validateClinicalDecimal(selected, contract) !== null;
        return <span key={interpretation} className="block">
          <button type="button" className="btn-ghost num" dir="ltr" disabled={!valid || props.disabled} aria-describedby={`${id}-field${!valid?` ${id}-${interpretation}-reason`:''}`}
            onClick={() => choose(candidate, interpretation)}>{candidate} {displayUnit}</button>
          {!valid && <span id={`${id}-${interpretation}-reason`} role="note">{copy[3]}</span>}
        </span>;
      })}
      <button type="button" className="btn-ghost" disabled={props.disabled} aria-describedby={`${id}-field`} onClick={cancel}>{copy[2]}</button>
    </span>}
    {unitPresentation&&<span className="block text-xs text-muted" role="note" data-unit-translation-status="machine_draft_unreviewed">{unitPresentation.notice}</span>}
    <span className="block text-xs text-muted" role="note">{copy[4]}</span>
  </span>;
}
