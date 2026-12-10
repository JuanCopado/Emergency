import {it,expect} from 'vitest';
import {emptyState,integrate,makeDoc,upsertDoc} from './engine';
import {demographicFill} from './demographicFill';
it('does not reapply the original demographics after an explicit override',()=>{
 let state=upsertDoc(emptyState(),makeDoc({id:'paste',name:'Synthetic',kind:'paste',text:'Varón de 52 años.'}));
 const item=integrate(state,{quickPasteId:'paste'}).items[0]!;
 state={...state,overrides:{[item.key]:{text:'Mujer de 60 años.'}}};
 const fill=demographicFill(integrate(state,{quickPasteId:'paste'}),state,{age:'',ageUnit:'years',sex:'unknown'});
 expect(fill.age).toBeNull();expect(fill.sex).toBeNull();
});
it('includes edited contradictory text in the conflict census of other unedited sources',()=>{
 let state=upsertDoc(emptyState(),makeDoc({id:'paste',name:'Synthetic',kind:'paste',text:'Varón de 52 años.'}));
 const item=integrate(state,{quickPasteId:'paste'}).items[0]!;
 state=upsertDoc({...state,overrides:{[item.key]:{text:'Mujer de 60 años.'}}},makeDoc({id:'second',name:'Other',kind:'paste',text:'Varón de 52 años.'}));
 const fill=demographicFill(integrate(state,{quickPasteId:'paste'}),state,{age:'',ageUnit:'years',sex:'unknown'});
 expect(fill.age).toBeNull();expect(fill.sex).toBeNull();expect(fill.conflicts).toEqual(['age','sex']);
});
