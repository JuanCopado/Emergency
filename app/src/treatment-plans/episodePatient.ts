import type {PlanContextValue} from './planNumeric';
export type EpisodePlanSlot={context:Record<string,PlanContextValue>;version:number;review:{snapshot:string;version:number;actionIds?:string[];complete?:boolean}|null};
export type EpisodePlanReview={condition:string;title:string;text:string;revision:number;stale:boolean;reviewedActionIds?:string[];medicationSafetyReviewed?:true;
  /** F2: canonical source identifiers of the reviewed actions (resolved by the server, never title/URL). */
  evidenceRefs?:{catalog:'frequent'|'acute'|'fourPlan'|'guide';id:string}[]};
