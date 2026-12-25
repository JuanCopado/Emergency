import {clinicalNumber,type ClinicalDecimal} from '../lib/clinicalNumber';
/** Revalidate the source of the existing months / 12 conversion. A derived
 * display decimal is never treated as a newly typed token or a manual choice. */
export function ageFromMonths(source:ClinicalDecimal|undefined,display?:string):number|null {
 if(!source)return null;
 const months=clinicalNumber(source,{unit:'months',minimum:'0',maximum:'1440'});
 if(months===null)return null;
 const years=months/12;
 return display===undefined||String(years)===display?years:null;
}
