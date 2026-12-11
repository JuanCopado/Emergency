// C47 «recorrido 6/8»: con «Alergias: no conocidas./NKDA./ninguna.» seguido de una neumonía con lóbulo («NAC LID.»), la
// neumonía se asignaba a alergias, la nota marcaba allergy_contradiction y el plan NAC no grave ocultaba el campo de
// alergia con valor vacío: doxiciclina y paracetamol quedaban retenidos («Aclarar alergia…») sin forma de aclararlo en
// el plan. Casos SINTÉTICOS. Sin cambios de dosis, productos ni guardas.
// CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
import {describe,expect,it} from 'vitest';
import {contextForPlan,episodeActionBlocks,episodePlanFacts,isEpisodeField} from '../treatment-plans/episodePlanFacts';
import {emptyFrequentContext,verifiedFrequentPlan,type FrequentContext} from '../treatment-plans/verifiedFrequentPlan';
import {emptyState} from '../clinical-note/integration/engine';

const ALLERGY_HOLD='Aclarar alergia a los fármacos seleccionados; si existe, elegir estrategia apta fuera de este candidato.';
const facts=(allergy:string,tail:string)=>episodePlanFacts({episodeId:'synthetic-C47-6de8',sourceRevision:1,
  workspaceText:`Varón de 52 años, 78 kg. ${allergy} ${tail} PA 124/76 mmHg.`,
  integration:emptyState(),age:'',ageUnit:'years',therapyWeight:'',allergies:'',meds:''});
// Formulario del recorrido OpenCode, con las tres confirmaciones marcadas (valores de entrada, no pautas nuevas).
const form=(allergy:string,support:string):FrequentContext=>({...emptyFrequentContext,caseText:'Caso sintético',age:'52',weight:'78',
  allergy,scope:'standard',redFlags:'no',option:'doxycycline',crcl:'95',support,reviewed:true,products:true,criteria:true});
const plan=(episode:ReturnType<typeof facts>,local:FrequentContext)=>{
  const p=verifiedFrequentPlan('nac-no-grave',contextForPlan(local,episode));
  return {...p,episodeBlocks:episodeActionBlocks(episode,p.lines)};
};

describe('C47 recorrido 6/8 · NAC no grave desde la historia',()=>{
  for(const tail of ['NAC LID.','Neumonía LID.','Neumonía adquirida en la comunidad LID.'])
    for(const allergy of ['Alergias: no conocidas.','Alergias: NKDA.','Alergias: ninguna.'])
      it(`${allergy} ${tail} → sin conflicto de alergia; doxiciclina y paracetamol no retenidos por alergia`,()=>{
        const episode=facts(allergy,tail);
        expect(episode.conflicts).not.toContain('allergy');
        expect(isEpisodeField(episode,'allergy')).toBe(false);
        const p=plan(episode,form('none','paracetamol'));
        expect(p.missing).not.toContain(ALLERGY_HOLD);
        expect(p.lines.map(l=>l.id).sort()).toEqual(['doxycycline','paracetamol']);
        expect(p.episodeBlocks.filter(b=>b.reason.includes('alergia'))).toEqual([]);
      });

  it('control: la alergia del plan sin aclarar sigue reteniendo los tratamientos',()=>{
    const p=plan(facts('Alergias: no conocidas.','NAC LID.'),form('','paracetamol'));
    expect(p.missing).toContain(ALLERGY_HOLD);
  });
  it('control: alergia presente en el plan mantiene la retención',()=>{
    const p=plan(facts('Alergias: no conocidas.','NAC LID.'),form('present','paracetamol'));
    expect(p.missing).toContain(ALLERGY_HOLD);
  });
  it('control: «sin alergias conocidas salvo penicilina» conserva la penicilina y bloquea amoxicilina',()=>{
    const episode=facts('Alergias: sin alergias conocidas salvo penicilina.','NAC LID.');
    expect(episode.values.allergy).toBeUndefined();
    const p=verifiedFrequentPlan('nac-no-grave',contextForPlan({...form('none','none'),option:'amoxicillin'},episode));
    expect(episodeActionBlocks(episode,p.lines).some(b=>b.targets.includes('amoxicillin')&&b.reason.includes('alergia'))).toBe(true);
  });
});
