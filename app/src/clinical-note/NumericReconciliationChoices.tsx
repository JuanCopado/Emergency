import {useTranslation} from 'react-i18next';
import copy from '../i18n/numericInput.json';
import {unreadNumberText} from './narrativeNumberError';
import {clinicalNumber,decimalCandidates,numericText,structuredDecimal} from '../lib/clinicalNumber';
import {numericCells,type NumericChoices} from './numericReconciliation';
import type {ReconFieldState} from './factReconciliation';

/** Resolves only the interpretation of a token already present in the source.
 * It neither edits that source nor performs the separate medical confirmation. */
export default function NumericReconciliationChoices({state,onChange}:{state:ReconFieldState;onChange:(choices:NumericChoices,language:string)=>void}){
  const {i18n}=useTranslation();
  const language=i18n.resolvedLanguage??'es';
  const labels=copy[(i18n.resolvedLanguage??'es').split('-')[0] as keyof typeof copy]??copy.en;
  return <>{state.needsReview&&state.observations.some(observation=>observation.weightUnread)&&<span role="note" className="block" data-testid="weight-rewrite">{unreadNumberText(language)}</span>}{state.observations.flatMap(observation=>{
    const original=observation.originalValue!==undefined?{...observation,value:observation.originalValue,numericInvalid:true as const}:observation;
    return numericCells(original).flatMap((cell,index)=>{
      const pair=decimalCandidates(cell.raw);if(!pair)return [];
      const current=state.numericChoices?.[cell.key];
      return [<span key={cell.key} role="group" aria-label={labels[1]} className="block border p-2" data-translation-status="machine_draft_unreviewed">
        <bdi>{cell.raw} {cell.contract.unit}</bdi>{' · '}{observation.docId}
        {current&&<bdi> → {numericText(current)} {cell.contract.unit}</bdi>}
        {pair.map((quantity,at)=>{
          const value=structuredDecimal(quantity,cell.contract.unit,{kind:'explicit_choice',raw:cell.raw,interpretation:at===0?'decimal':'integer'});
          const valid=value&&clinicalNumber(value,cell.contract)!==null;
          return <span key={at} className="block"><button type="button" className="btn-ghost" data-testid={`numeric-recon-${state.field}-${index}-${at}`}
            disabled={!valid} aria-pressed={Boolean(current&&value&&numericText(current)===numericText(value))}
            onClick={()=>{if(value&&valid)onChange({...state.numericChoices,[cell.key]:value},language);}}><bdi>{quantity} {cell.contract.unit}</bdi></button>
            {!valid&&<span>{labels[3]}</span>}</span>;
        })}
        <button type="button" className="btn-ghost" onClick={()=>{const next={...state.numericChoices};delete next[cell.key];onChange(next,language);}}>{labels[2]}</button>
        <span className="block text-xs">{labels[4]}</span>
      </span>];
    });
  })}</>;
}
