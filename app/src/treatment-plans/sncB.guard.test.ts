import {expect,it} from 'vitest';
import {needsBetaLactamReview} from './guideRegimens';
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
    'Gentamicin','Gentamicine','Gentamisin','جنتاميسين','जेंटामाइसिन','겐타마이신',
    'Aminoglykoside','Aminosides','Aminoglikozid','Amikasin','Tobramisin','Aminoglikosida',
    'аминогликозид','амикацин','тобрамицин','канамицин','неомицин','плазомицин','стрептомицин',
    '氨基糖苷','阿米卡星','妥布霉素','卡那霉素','新霉素','普拉佐米星','链霉素',
    'アミノグリコシド','アミカシン','トブラマイシン','カナマイシン','ネオマイシン','プラゾマイシン','ストレプトマイシン',
    '아미노글리코사이드','아미카신','토브라마이신','카나마이신','네오마이신','플라조마이신','스트렙토마이신',
    'أمينوغليكوزيد','أميكاسين','توبراميسين','كاناميسين','نيومايسين','نيوميسين','بلازوميسين','ستربتوميسين',
    'एमिनोग्लाइकोसाइड','एमिकासिन','अमिकासिन','टोब्रामाइसिन','कैनामाइसिन','नियोमाइसिन','प्लाज़ोमाइसिन','स्ट्रेप्टोमाइसिन',
    'EVgentamicina','IMgentamicina','INHtobramicina','гентамицин','庆大霉素','ゲンタマイシン',
    'itgentamicina','ivtgentamicina','nebtobramicina','scgentamicina','con\u200bami\ufff0kacina',
    'aminoglikozit','netilmisin','sisomisin','plazomisin','нетилмицин','сизомицин',
    '胺基糖苷','胺基醣苷','氨基糖甙','慶大黴素','妥布黴素','鏈黴素','奈替米星','依替米星',
    'アミノ配糖体','아미노글리코시드','겐타미신','أمينوجليكوزيد','जेन्टामाइसिन',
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

for(const branch of branches){
  it.each([
    ['caseText',Array.from({length:260},(_,i)=>'A\u200b'+i+'\u200bZ').join(' ')],
    ['meds','IV\u200bGenta\u200bmicina'],['meds','IV Genta\u200bmicina'],
    ['meds','Previo\u200bGenta\u200bmicina'],['meds','Previo\u2060Amika\u00adcina'],
    ['caseText','Paciente\u200bEmba\u200brazada'],['caseText','Paciente Emba\u200brazada'],
    ['caseText','Emba\u200brazada\u200bhoy'],['caseText','En\u200bHemodia\u200blisis\u200bhoy'],
    ['caseText','En\u200bTC\u200bRR\u200bhoy'],['caseText','TC\u200bRR\u200bhoy'],
    ['caseText','En\u200bHemodia\u200blisis'],['caseText','En Hemodia\u200blisis'],
  ] as const)('Límites combinados '+branch+' %s %s',(key,text)=>{
    const b=guideBranches('cns-infection').find(b=>b.id===branch)!;
    const p=buildGuideCase('cns-infection',branch,Object.fromEntries(b.checks.map(c=>[c,'yes'])),
      {...episode,[key]:text},undefined,{...selected,vanProduct:'78672'});
    expect(p.lines.map(l=>l.id)).toEqual(['guide-profile-normon-meningitis']);
    expect(p.missing.length).toBeGreaterThan(0);
  });
}

for(const branch of branches){
  it.each(['Paciente embara\u3164zada','PD por Parkinson. On PD','避孕套。怀孕','避孕套破裂',
    '避孕套，破裂','避孕套：破了','避孕套（破裂）','避孕套\n破了',
    'No\u200bembara\u200bzada. HCG positiva','No\u200bembara\u200bzada. Pendiente de confirmar',
  ])('v57 · retención '+branch+' %s',text=>{
    const p=plan(branch,text);
    expect(p.lines).toHaveLength(1);
    expect(p.missing.length).toBeGreaterThan(0);
  });
  it.each(['避孕套','PD por Parkinson','Pendiente de iniciar antibiótico. No embarazada',
    'No\u200bembara\u200bzada',
  ])('v57 · control '+branch+' %s',text=>{
    const p=plan(branch,text);
    expect(p.lines).toHaveLength(2);
    expect(p.missing).toHaveLength(0);
  });
}

for(const branch of branches){
  it.each(['ce\u200bftriaxona','ce\u2060ftriaxona','peni\u200bcilina','peni\u00adcilina',
    'amoxi\ufeffcilina','PN\u200bC','ce\u3164ftriaxona','a\u200bpeni\u200bcilina','pe\ufff0nicilina',
    'be\u200bta-lactamicos','beta-lac\u200btamicos','be\u200bta lactámicos','b\u200beta-lactam',
  ])('v57 · guarda betalactámica '+branch+' %s',drug=>{
    const allergies='Anafilaxia a vancomicina. Alergia a '+drug;
    const b=guideBranches('cns-infection').find(b=>b.id===branch)!;
    const p=buildGuideCase('cns-infection',branch,Object.fromEntries(b.checks.map(c=>[c,'yes'])),
      {...episode,allergies},undefined,{regimen:'normon-meningitis',reviewedRegimen:'normon-meningitis',
        vanSevereAllergy:'yes',vanAllergyHistory:allergies});
    expect(p.lines).toHaveLength(0);
    expect(p.missing.join(' ')).toContain('betalactámicos');
    expect(needsBetaLactamReview('Anafilaxia a '+drug)).toBe(true);
  });
}
it.each(['Látex','Cefalea','Ambu\u200blatorio','Cefalea. Alergia a látex','cefalea\u200bintensa','cefalea\u034fintensa',
  'cefalea\u00adintensa','cefalorraquideo\u200bnormal','cefa\u200blea\u200bintensa',
])('v57 · sin señal betalactámica %s',text=>{
  expect(needsBetaLactamReview(text)).toBe(false);
});
it.each(['alergia\u200bbe\u200bta-lactamicos','alergia\u200bbeta-lac\u200btamicos',
  'alergia\u200bpe\ufff0nicilina','cefalea\u200bintensa; alergia a ce\u200bftriaxona',
  'alergia\u034fpenicilina','látex\ufe0famoxicilina','alergia\ufe0fcefazolina','alergia\u034fPNC',
  'alergia\u034fbeta-lactamicos','alergia\u034fpe\u034fnicilina','alergia\u{e0100}ampicilina',
  'alergia\u3164be\u3164ta-lactam',
])('v57 · señales entre límites mixtos %s',text=>expect(needsBetaLactamReview(text)).toBe(true));
