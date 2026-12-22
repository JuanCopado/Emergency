import { useCallback, useEffect, useState } from 'react';
import {useTranslation} from 'react-i18next';
import { numericText, type ClinicalDecimal, type NumericEntry } from './clinicalNumber';

/** Companion provenance for legacy form records. Raw strings remain raw; a
 * choice is usable only for the same literal, field, unit and form context. */
export function useNumericEntries(scope: string) {
  const {i18n}=useTranslation();
  const context = `${scope}\u0000${i18n.resolvedLanguage}`;
  const [entries, setEntries] = useState<Record<string, { context: string; value: ClinicalDecimal }>>({});
  useEffect(()=>setEntries(old=>Object.fromEntries(Object.entries(old).map(([key,saved])=>[key,saved.context===context?saved:{...saved,context:saved.context+'\u0000expired'}]))),[context]);
  const remember = useCallback((field: string, value: NumericEntry) => setEntries(old => {
    const next = { ...old };
    if (typeof value === 'object') next[field] = { context, value };
    else delete next[field];
    return next;
  }), [context]);
  const entry = useCallback((field: string, raw: string, unit: string): NumericEntry => {
    const saved = entries[field];
    if(saved?.context.startsWith(scope+'\u0000')&&saved.context!==context&&saved.value.unit===unit&&numericText(saved.value)===raw)
      return saved.value.origin.kind==='explicit_choice'||saved.value.origin.kind==='validated_text'?saved.value.origin.raw:raw;
    return saved?.context === context && saved.value.unit === unit && numericText(saved.value) === raw ? saved.value : raw;
  }, [context, entries,scope]);
  const clear=useCallback(()=>setEntries({}),[]);
  const forgetPrefix=useCallback((prefix:string)=>setEntries(old=>Object.fromEntries(Object.entries(old).filter(([key])=>!key.startsWith(prefix)))),[]);
  return { remember, entry, clear, forgetPrefix };
}
