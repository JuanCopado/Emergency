export type EpisodePlanSlot={context:Record<string,string|boolean>;version:number;review:{snapshot:string;version:number;actionIds?:string[];complete?:boolean}|null};
export type EpisodePlanReview={condition:string;title:string;text:string;revision:number;stale:boolean;reviewedActionIds?:string[];medicationSafetyReviewed?:true};
