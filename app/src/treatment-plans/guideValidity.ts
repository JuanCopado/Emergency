import {useEffect,useReducer} from 'react';
import {isGuideKey} from '../clinical-guides/guidePlanKeys';
import paths from './guideReferencePaths';
import {evidenceWindow,extensionNotice} from './evidenceExtension';

function guideWindow(id:string|undefined,now:number){
  if(!id||!isGuideKey(id))return null;
  return evidenceWindow(id,paths[id].checked,paths[id].days,now);
}

/** End of the review window, or of the owner extension recorded for it. */
export const guideDeadline=(id:string|undefined,now=Date.now())=>guideWindow(id,now)?.end??Infinity;

export const guideExpired=(id:string|undefined,now=Date.now())=>!(now<guideDeadline(id,now));

/** Notice in the given language while the guide is current only by an owner extension. */
export function guideExtensionNotice(id:string|undefined,lang:string,now=Date.now()){
  const until=guideWindow(id,now)?.until;
  return until&&id&&isGuideKey(id)?extensionNotice(lang,paths[id].checked,until):null;
}

// Refresh open views at each boundary and after suspension. The export guard also
// checks synchronously, so browser throttling cannot extend a receipt.
export function useGuideExpiry(id:string|undefined){
  const [,refresh]=useReducer((v:number)=>v+1,0);
  const expired=guideExpired(id);
  const extended=!!guideWindow(id,Date.now())?.until;
  useEffect(()=>{
    if(!id||!isGuideKey(id)||expired)return;
    let timer:number;
    function schedule(){
      window.clearTimeout(timer);
      const now=Date.now(),current=guideWindow(id,now);
      if(!current)return;
      const remaining=(extended?current.end:current.due)-now;
      if(remaining>0)timer=window.setTimeout(schedule,Math.min(remaining,2147483647));
      else refresh();
    }
    schedule();
    document.addEventListener('visibilitychange',schedule);
    return ()=>{window.clearTimeout(timer);document.removeEventListener('visibilitychange',schedule);};
  },[id,expired,extended]);
  return expired;
}
