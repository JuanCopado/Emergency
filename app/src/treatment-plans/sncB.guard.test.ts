import {expect,it} from 'vitest';
import {buildGuideCase,guideBranches} from './guideCase';
import type {EpisodePlanFacts} from './episodePlanFacts';

const episode:EpisodePlanFacts={caseText:'Caso ficticio',values:{age:'48',weight:'75',crcl:'85'},facts:{},conflicts:[],blocking:false,allergies:'Sin alergias conocidas',meds:'',reconciliation:{},needsReview:[],baselines:[],notices:[]};
const selected={regimen:'normon-meningitis',reviewedRegimen:'normon-meningitis',resistance:true,vanRequest:true,vanProduct:'85651',vanPhase:'ordinary',vanMgKg:'20',vanDiluent:'saline',vanPregnancyExcluded:true,vanRenalStable:true,vanNoAminoglycoside:true,vanSevereAllergy:'no',vanConfirmed:true};
const branches=['bacterial-lp','bacterial-defer'];
const plan=(branch:string,caseText:string)=>{
  const b=guideBranches('cns-infection').find(b=>b.id===branch)!;
  return buildGuideCase('cns-infection',branch,Object.fromEntries(b.checks.map(c=>[c,'yes'])),{...episode,caseText},undefined,selected);
};

for(const branch of branches){
  it.each(['No embarazada. No confirmado','Not pregnant. Uncertain','Sin embarazo; dudoso','Sin diálisis. No confirmado','No embarazada. Por confirmar','Not pregnant. Unconfirmed'])('Exclusión contradicha '+branch+' %s',text=>{
    const p=plan(branch,text);
    expect(p.lines.map(l=>l.id)).toEqual(['guide-profile-normon-meningitis']);
    expect(p.missing.length).toBeGreaterThan(0);
  });
  it('No interpreta IV dentro de otra palabra como vía '+branch,()=>{
    const b=guideBranches('cns-infection').find(b=>b.id===branch)!;
    const p=buildGuideCase('cns-infection',branch,Object.fromEntries(b.checks.map(c=>[c,'yes'])),
      {...episode,meds:'FicticioXIVgentamicina'},undefined,{...selected,vanProduct:'78672'});
    expect(p.lines).toHaveLength(2);
  });
  it.each([
    'Gentamicina','IV\u200bGentamicina','IV\u2060Gentamicina','IV\u00adGentamicina',
    'Genta\u200bmicina','Tobra\u200bmicina','Amika\u200bcina','IVgentamicina','Gentamicin 5 mg/kg','Sin aminoglucósidos',
  ])('Concomitancia '+branch+' %s',meds=>{
    const b=guideBranches('cns-infection').find(b=>b.id===branch)!;
    for(const vanProduct of ['85651','67282','78672']){
      const p=buildGuideCase('cns-infection',branch,Object.fromEntries(b.checks.map(c=>[c,'yes'])),{...episode,meds},undefined,{...selected,vanProduct});
      expect(p.lines[0]?.name).toContain('Ceftriaxona');
      if(vanProduct==='78672'){
        expect(p.lines).toHaveLength(1);
        expect(p.missing.join(' ')).toContain('aminoglucósidos');
      }else{
        expect(p.lines).toHaveLength(2);
        expect(p.lines[1]?.administration).toMatch(/nefrotoxicidad.*ototoxicidad/u);
      }
    }
  });
}
