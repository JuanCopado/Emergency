import { describe, expect, it } from 'vitest';
import { emptyAcuteContext, nitrateConfirmation, verifiedAcutePlan } from '../treatment-plans/verifiedAcutePlan';
import { emptyFourContext, verifiedFourPlan } from '../treatment-plans/verifiedFourPlan';
import { emptyFrequentContext, verifiedFrequentPlan } from '../treatment-plans/verifiedFrequentPlan';

const adult = {
  caseText: 'Caso sintético', scope: 'standard', allergy: 'none',
  weight: '110', crcl: '55', sbp: '120', spo2: '96',
  contextReviewed: true, preparationVerified: true, respiratoryRisk: 'no',
};
const pe = (weight: string, crcl: string) => verifiedFourPlan('embolia-pulmonar', {
  ...emptyFourContext, ...adult, branch: 'low', option: 'fondaparinux',
  bleeding: 'no', recentAnticoagulant: 'no', hit: 'no', riskReviewed: true, weight, crcl,
});
const sepsis = (sbp: string, phenotype = 'sepsis') => verifiedAcutePlan('sepsis-shock', {
  ...emptyAcuteContext, ...adult, sbp, phenotype, focus: 'urine', resistance: 'low',
  mrsa: 'no', betaMode: 'smpc', betaReason: 'Decisión sintética documentada', obesity: 'no',
});
const eap = (sbp: string, nitrateHemodynamics = '', nitrateContra = 'no', phenotype = 'hypertensive') =>
  verifiedAcutePlan('edema-agudo-pulmon', {
    ...emptyAcuteContext, ...adult, sbp, phenotype, nitrateContra, nitrateHemodynamics,
    priorLoop: 'no', furoDose: '20',
  });
const asthma = (ipratropium: string, branch = 'moderate', spo2 = '96', pef = '65', careSetting = 'ed') =>
  verifiedFrequentPlan('asma-adulto', {
    ...emptyFrequentContext, ...adult, age: '46', branch, ipratropium, spo2, pef, careSetting,
    swallow: 'safe', reviewed: true, products: true, criteria: true,
  });

describe('TEP · fondaparinux', () => {
  it.each(['30', '40', '50'])('omits the automatic proposal at 110 kg and ClCr %s', crcl => {
    const plan = pe('110', crcl);
    expect(plan.lines).not.toContainEqual(expect.objectContaining({id:'fondaparinux'}));
    expect(plan.missing).toContainEqual(expect.stringContaining('valoración individual'));
  });
  it.each([['100','40','7,5'],['110','50,1','10'],['110','55','10']])(
    'keeps the accepted dose at %s kg and ClCr %s', (weight, crcl, dose) => {
      expect(pe(weight,crcl).lines).toContainEqual(expect.objectContaining({id:'fondaparinux',dose:`${dose} mg por dosis`}));
    },
  );
  it('keeps the contraindication below 30 and omits a proposal with unknown renal function', () => {
    expect(pe('110','29').missing).toContainEqual(expect.stringContaining('contraindicado'));
    for(const crcl of ['29','']){
      expect(pe('110',crcl).lines).not.toContainEqual(expect.objectContaining({id:'fondaparinux'}));
    }
  });
});

describe('Sepsis · reconcile hypotension', () => {
  it.each(['75','90'])('blocks ordinary review at PAS %s without suppressing urgent treatment', sbp => {
    const plan=sepsis(sbp);
    expect(plan.initial[0]).toContain('Escalada urgente');
    expect(plan.missing).toContainEqual(expect.stringContaining('conciliar el perfil'));
    expect(plan.lines.filter(line=>line.id!=='oxygen')).toEqual(sepsis('120').lines.filter(line=>line.id!=='oxygen'));
    expect(plan.lines).not.toContainEqual(expect.objectContaining({id:'noradrenaline'}));
  });
  it.each(['90,1','120'])('does not add the discordance alert at PAS %s', sbp => {
    expect(sepsis(sbp).missing.join(' ')).not.toContain('conciliar el perfil');
  });
  it('retains the separately selected shock route', () => {
    const plan=sepsis('90','shock');
    expect(plan.lines).toContainEqual(expect.objectContaining({id:'noradrenaline'}));
    expect(plan.missing.join(' ')).not.toContain('conciliar el perfil');
  });
});

describe('EAP · nitrate indication and haemodynamic compatibility', () => {
  it.each([['100',nitrateConfirmation('100')],['110',nitrateConfirmation('110')],['',''],['180','incompatible'],['100',nitrateConfirmation('180')],['90',nitrateConfirmation('90')]])(
    'omits nitrate with PAS %s and missing, incompatible, stale or hypotensive assessment', (sbp, confirmation) => {
      const plan=eap(sbp,confirmation);
      expect(plan.lines).not.toContainEqual(expect.objectContaining({id:'nitroglycerin'}));
      expect(plan.missing.length).toBeGreaterThan(0);
    },
  );
  it('requires compatibility at the current pressure and exclusion of contraindications', () => {
    expect(eap('180',nitrateConfirmation('180')).lines).toContainEqual(
      expect.objectContaining({id:'nitroglycerin',dose:'Inicio20–25 microgramos/min'}),
    );
    expect(eap('180',nitrateConfirmation('180'),'yes').lines).not.toContainEqual(expect.objectContaining({id:'nitroglycerin'}));
  });
  it('keeps the shock route separate', () => {
    const plan=eap('85',nitrateConfirmation('85'),'no','shock');
    expect(plan.lines).toContainEqual(expect.objectContaining({id:'noradrenaline'}));
    expect(plan.lines).not.toContainEqual(expect.objectContaining({id:'nitroglycerin'}));
  });
});

describe('Asthma · ipratropium by care setting', () => {
  it.each(['moderate','severe'])('recommends the combination in ED for %s presentation', branch => {
    const provisional=asthma('',branch);
    expect(provisional.warnings.join(' ')).toContain('recomienda SABA más ipratropio');
    expect(provisional.lines.some(line=>line.id==='ipratropium')).toBe(false);
    expect(asthma('include',branch).lines).toContainEqual(expect.objectContaining({
      id:'ipratropium',dose:'4 pulsaciones (80 microgramos)',sources:['ginaEd'],
    }));
  });
  it('conditions the primary-care addition on need and avoids assuming a setting', () => {
    const primary=asthma('','moderate','96','65','primary');
    expect(primary.warnings.join(' ')).toContain('depende de necesidad y disponibilidad');
    expect(primary.lines.some(line=>line.id==='ipratropium')).toBe(false);
    expect(asthma('include','moderate','96','65','primary').lines).toContainEqual(expect.objectContaining({
      id:'ipratropium',sources:['gina'],
    }));
    expect(asthma('include','moderate','96','65','').missing.join(' ')).toContain('atención primaria');
  });
  it.each(['unavailable','omit','contraindicated'])('keeps other urgent treatment when ipratropium is %s', decision => {
    const plan=asthma(decision,'severe','89','40');
    expect(plan.lines.map(line=>line.id)).toEqual(['salbutamol','prednisolone','oxygen','controller']);
    expect(plan.missing).toEqual([]);
  });
  it('retains escalation when moderate severity contradicts the measurements', () => {
    const plan=asthma('include','moderate','89','40');
    expect(plan.missing.join(' ')).toContain('reevaluar gravedad');
    expect(plan.lines.map(line=>line.id)).not.toContain('ipratropium');
    expect(plan.lines.map(line=>line.id)).toContain('salbutamol');
  });
});
