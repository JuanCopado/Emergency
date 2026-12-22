import {numericText,type ClinicalDecimal} from '../lib/clinicalNumber';
import {useClinicalUi} from '../i18n/useClinicalUi';
/** The returned representation is visible in the result and in browser printing. */
export function NumericProvenance({entries}:{entries?:Record<string,ClinicalDecimal>}){
 const ui=useClinicalUi();if(!entries||!Object.keys(entries).length)return null;
 return <div data-numeric-provenance><strong>{ui('Procedencia')}</strong><ul>{Object.entries(entries).map(([field,entry])=><li key={field} dir="ltr">{field}: {entry.origin.kind==='decimal_control'?numericText(entry):entry.origin.raw} → {numericText(entry)} {entry.unit}</li>)}</ul></div>;
}
