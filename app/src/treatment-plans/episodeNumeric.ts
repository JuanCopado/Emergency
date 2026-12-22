import {ageFromMonths} from './convertedAge';
import {clinicalNumber,numericText} from '../lib/clinicalNumber';
import type {EpisodePlanFacts} from './episodePlanFacts';

/** Existing guide engines consume the effective quantity, never a reparsed
 * display token. Units and provenance are revalidated at this boundary too. */
export function episodeNumber(episode:EpisodePlanFacts,field:'age'|'weight'|'crcl'):number {
  const raw=episode.values[field];if(raw===undefined)return NaN;
  if(field==='age'&&episode.numericEntries?.ageMonths)return ageFromMonths(episode.numericEntries.ageMonths,raw)??NaN;
  const unit=field==='age'?'years':field==='weight'?'kg':'mL/min';
  const entry=episode.numericEntries?.[field];
  const value=entry&&numericText(entry)===raw?entry:raw;
  return clinicalNumber(value,{unit,...(field==='weight'?{minimum:'1',maximum:'180'}:{}),...(field==='age'?{maximum:'120'}:{})})??NaN;
}
