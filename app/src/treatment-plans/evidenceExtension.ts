// Static import: a file with broken JSON syntax fails the build (fail closed). Only its shape is checked at run time.
import document from '../../../clinical/references/evidence-review-extensions.json';
import copy from '../../../clinical/qa/evidence-extension-notice.json';

// Same rule as clinical/scripts/evidence_extensions.py. Both read clinical/tests/evidence-extension-cases.json.
const DAY=86400000;
// Owner decisions OP-03 and OP-04 (2026-12-23, issue #209, comment 8018631813).
export const MAX_EXTENSION_DAYS=30;
const REQUIRED=['granted_by','owner_response_literal','record','limitations'] as const;

/** A wrong shape (no object, or `extensions` not a plain object) grants nothing. */
function readExtensions(content:unknown):Record<string,unknown>{
  const extensions=(content as {extensions?:unknown}|null)?.extensions;
  return typeof extensions==='object'&&extensions!==null&&!Array.isArray(extensions)?extensions as Record<string,unknown>:{};
}

function day(value:unknown):number|null{
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const time=Date.parse(value+'T00:00:00Z');
  return Number.isNaN(time)||new Date(time).toISOString().slice(0,10)!==value?null:time;
}

/**
 * Last day of a valid owner extension of the review window, or null. It is never an evidence review.
 * At most MAX_EXTENSION_DAYS from the grant, and never beyond MAX_EXTENSION_DAYS after the review fell due.
 */
export function ownerExtensionUntil(extension:unknown,checked:string,days:number,now:number):string|null{
  if(typeof extension!=='object'||extension===null)return null;
  const record=extension as Record<string,unknown>;
  if(record.evidence_reviewed!==false)return null;
  if(!REQUIRED.every(key=>{const value=record[key];return typeof value==='string'&&/[\p{L}\p{N}]/u.test(value);}))return null;
  const start=day(checked),granted=day(record.granted_on),until=day(record.until);
  if(start===null||granted===null||until===null)return null;
  const due=start+days*DAY;
  if(until<granted||until-granted>MAX_EXTENSION_DAYS*DAY||until-due>MAX_EXTENSION_DAYS*DAY||granted>now)return null;
  return record.until as string;
}

/** Limits are midnight UTC. Without a valid extension, `end` is `due`. */
export function evidenceWindow(id:string,checked:string,days:number,now:number){
  const due=Date.parse(checked+'T00:00:00Z')+days*DAY;
  const records=readExtensions(document);
  const until=Object.hasOwn(records,id)?ownerExtensionUntil(records[id],checked,days,now):null;
  const end=until?Date.parse(until+'T00:00:00Z')+DAY:due;
  const extended=until!==null&&end>due;
  return {due,end:extended?end:due,until:extended&&now>=due&&now<end?until:null};
}

type Language=keyof typeof copy.notices;
export function extensionNotice(lang:string,checked:string,until:string){
  const code:Language=Object.hasOwn(copy.notices,lang)?lang as Language:'es';
  const {text,review}=copy.notices[code];
  return {lang:code,review,text:text.replace('{checked}',checked).replace('{until}',until)};
}
