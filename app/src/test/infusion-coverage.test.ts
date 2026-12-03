import {expect,it} from 'vitest';
import db from '../data/drugs.json';
import translations from '../i18n/infusionReferences.json';
for (const d of db.drugs) it('has ES and PT source matches for '+d.id,()=>{
 const m=db.modules[d.moduleId as keyof typeof db.modules];
 const y=d.dosing;
 const texts=[...m.rules,m.evidence.primarySource,m.evidence.note,...d.cautions,...d.contraindications,d.position,y.start?.text,y.max?.text,y.range?.text,y.titration?.text,y.loading?.text,y.weaning,y.organAdjustment,...(y.alternativeDosing??[]),...d.preparations.flatMap(p=>[p.note,p.diluent]),...[...d.workedExamples,...d.bolusExamples].map(e=>e.text)];
 for(const text of texts)if(typeof text==='string'&&text){
   const pair=translations[text as keyof typeof translations];
   expect(pair,text).toHaveLength(2);
   for(const translated of pair)expect(translated.trim(),text).not.toBe('');
 }
});
