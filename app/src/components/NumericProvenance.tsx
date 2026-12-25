import {numericText,type ClinicalDecimal} from '../lib/clinicalNumber';
import {useTranslation} from 'react-i18next';
import labels from '../../../clinical/qa/numeric-provenance-labels.json';
/** The returned representation is visible in the result and in browser printing. */
export function NumericProvenance({entries}:{entries?:Record<string,ClinicalDecimal>}){
 const {i18n}=useTranslation();if(!entries||!Object.keys(entries).length)return null;
 const language=(i18n.resolvedLanguage??'es').split('-')[0]!;
 const copy=labels[language as keyof typeof labels];
 if(!copy)return <div data-numeric-provenance data-translation-status="pending" lang="en">Translation pending review</div>;
 return <div data-numeric-provenance data-translation-status={copy.review}><strong>{copy.title}</strong><p role="note">{copy.pending}</p><ul>{Object.entries(entries).map(([field,entry])=><li key={field}><bdi dir="ltr">{field}: {entry.origin.kind==='decimal_control'?numericText(entry):entry.origin.raw} → {numericText(entry)} {entry.unit}</bdi>{field in copy.fields&&<> · {copy.fields[field as keyof typeof copy.fields]}</>}</li>)}</ul></div>;
}
