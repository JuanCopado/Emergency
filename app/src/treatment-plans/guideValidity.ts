import {useEffect,useReducer} from 'react';
import {isGuideKey} from '../clinical-guides/guidePlanKeys';
import paths from '../clinical-guides/decisionPaths.json';

export function guideDeadline(id:string|undefined){
  if(!id||!isGuideKey(id))return Infinity;
  const path=paths[id];
  return Date.parse(path.checked+'T00:00:00Z')+path.days*86400000;
}

export const guideExpired=(id:string|undefined,now=Date.now())=>!(now<guideDeadline(id));

// Refresh open views at the boundary and after suspension. The export guard also
// checks synchronously, so browser throttling cannot extend a receipt.
export function useGuideExpiry(id:string|undefined){
  const [,refresh]=useReducer((v:number)=>v+1,0);
  const expired=guideExpired(id);
  useEffect(()=>{
    if(!id||!isGuideKey(id)||expired)return;
    let timer:number;
    function schedule(){
      window.clearTimeout(timer);
      const remaining=guideDeadline(id)-Date.now();
      if(remaining>0)timer=window.setTimeout(schedule,Math.min(remaining,2147483647));
      else refresh();
    }
    schedule();
    document.addEventListener('visibilitychange',schedule);
    return ()=>{window.clearTimeout(timer);document.removeEventListener('visibilitychange',schedule);};
  },[id,expired]);
  return expired;
}
