import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {renderAt} from './render';
import ClinicalGuides from '../pages/ClinicalGuides';
import links from '../clinical-guides/evidenceLinks.json';

/**
 * PS-01 a PS-14 · sepsis pediátrica y lactante febril de 0 a 90 días. El canon
 * ya tenía el reloj del antimicrobiano, los bolos reevaluados, los vasoactivos
 * y las vías por edad, y ya avisaba de que la etiqueta dispensada puede ser más
 * estricta: lo que se comprueba aquí es que ese aviso genérico pasa a cifras
 * españolas concretas, que entran los fármacos que no tenían ninguna, y que
 * cada guía muestra un algoritmo secuenciado siempre visible, porque antes solo
 * había un esquema de tres pasos y únicamente en el modo de desarrollo.
 */
const mod=readFileSync(resolve(process.cwd(),'../clinical/modules/special-populations.md'),'utf8');
const sepsis=mod.slice(mod.indexOf('## pediatric-sepsis'),mod.indexOf('## pediatric-septic-shock-vasoactives')>0?mod.indexOf('## pediatric-septic-shock-vasoactives'):mod.indexOf('## pediatric-sepsis')+40000);
const infant=mod.slice(mod.indexOf('## febrile-infant-0-90-days'),mod.indexOf('## febrile-infant-0-90-days')+30000);
const open=(guide:string,lang='es')=>renderAt(`/guides/${guide}`,[{path:'/guides/:id',element:<ClinicalGuides/>}],lang);
const scope=(container:Element,guide:string)=>container.querySelector(`[data-ps-scope="${guide}"]`);
const step=(container:Element,id:string)=>container.querySelector(`[data-ps-step="${id}"]`)!;

describe('PS-01 a PS-14 · sepsis pediátrica y lactante febril',()=>{
  it('PS-01 · la ceftriaxona española se contraindica hasta las 41 semanas',async()=>{
    for(const guide of ['pediatric-sepsis','febrile-infant-0-90-days']){
      const {container}=await open(guide);
      const text=container.querySelector('[data-ps-discrepancy="ceftriaxone-preterm"]')!.textContent!;
      expect(text).toContain('41 semanas de edad posmenstrual');
    }
    expect(sepsis).toContain('**preterm infants up to a post-menstrual age of 41 weeks**');
    expect(sepsis).toContain('one week beyond the >40-week criterion');
    // El criterio del canon no se toca.
    expect(sepsis).toContain('corrected gestational age is >40 weeks');
  });

  it('PS-02 · también se contraindica en el término ictérico, hipoalbuminémico o acidótico',async()=>{
    const {container}=await open('pediatric-sepsis');
    const text=container.querySelector('[data-ps-warning="ceftriaxone-term-newborn"]')!.textContent!;
    expect(text).toContain('ictericia o hiperbilirrubinemia');
    expect(text).toContain('hipoalbuminémico o acidótico');
    expect(text).toContain('nunca para retrasar el antimicrobiano');
    expect(sepsis).toContain('and in those who are hypoalbuminaemic or acidotic**');
    expect(sepsis).toContain('bilirubin encephalopathy may follow');
  });

  it('PS-03 · el neonato de 0 a 14 días tiene un tope impreso de 50 mg/kg al día',async()=>{
    const {container}=await open('pediatric-sepsis');
    expect(step(container,'antimicrobials').textContent).toContain('50 mg/kg al día en el neonato de 0 a 14 días');
    expect(sepsis).toContain('**neonates aged 0--14 days must not exceed 50 mg/kg daily**');
    expect(sepsis).toContain('so the 80 mg/kg above sits inside the label');
  });

  it('PS-04 · la cefotaxima imprime 150 mg/kg al día, y 200 en riesgo vital',async()=>{
    const {container}=await open('pediatric-sepsis');
    const text=container.querySelector('[data-ps-discrepancy="cefotaxime-ceiling"]')!.textContent!;
    expect(text).toContain('hasta 150');
    expect(text).toContain('subir a 200 mg/kg al día');
    expect(text).toContain('corrige la anterior');
    expect(text).toContain('el límite que hay que registrar es el del prematuro');
    expect(sepsis).toContain('**50--100 mg/kg daily, up to 150 mg/kg, in divided doses**');
    expect(sepsis).toContain('rising to 200 mg/kg daily in individual life-threatening cases');
    expect(sepsis).toContain('the 150 mg/kg is not an absolute ceiling');
    expect(sepsis).toContain('the preterm limit, not a 150 mg/kg ceiling, is the product boundary to record');
  });

  it('PS-05 · en el prematuro la cefotaxima no excede 50 mg/kg al día',async()=>{
    const {container}=await open('febrile-infant-0-90-days');
    expect(container.querySelector('[data-ps-discrepancy="ceftriaxone-preterm"]')!.textContent)
      .toContain('no debe exceder 50 mg/kg al día en el prematuro');
    expect(sepsis).toContain('**not more than 50 mg/kg daily in preterm infants**');
    expect(infant).toContain('**not more than 50 mg/kg daily in preterm infants**');
  });

  it('PS-06 · la ampicilina inyectable no tiene ficha técnica publicada',async()=>{
    for(const guide of ['pediatric-sepsis','febrile-infant-0-90-days']){
      const {container}=await open(guide);
      const text=container.querySelector('[data-ps-gap="ampicillin-no-smpc"]')!.textContent!;
      expect(text).toContain('no tiene ficha técnica publicada en el registro español');
      expect(text).toContain('125 mg cada 6 horas');
    }
    expect(sepsis).toContain('**no published SmPC in the Spanish register**');
    expect(sepsis).toContain('**125 mg every 6 hours from 1 to 3 years**');
    expect(sepsis).toContain('An absent SmPC is a documentation gap');
  });

  it('PS-07 · la noradrenalina sí tiene pauta pediátrica impresa',async()=>{
    const {container}=await open('pediatric-sepsis');
    const text=step(container,'vasoactives').textContent!;
    expect(text).toContain('0,1 microgramos/kg/min');
    expect(text).toContain('hasta 1 microgramo/kg/min');
    expect(sepsis).toContain('**0.1 microgram/kg/min by intravenous infusion');
    // La regla canónica de no preferir uno u otro sigue intacta.
    expect(sepsis).toContain('insufficient evidence to prefer epinephrine over norepinephrine');
  });

  it('PS-08 · la vasopresina no se recomienda en niños ni lactantes',async()=>{
    const {container}=await open('pediatric-sepsis');
    const text=container.querySelector('[data-ps-discrepancy="vasopressin-paediatric"]')!.textContent!;
    expect(text).toContain('no se recomienda su uso en niños ni en lactantes');
    expect(text).toContain('no mejoró la supervivencia');
    expect(sepsis).toContain('**is not recommended in children and infants**');
    expect(sepsis).toContain('sits directly against the option of adding vasopressin');
  });

  it('PS-09 · el Ringer lactato no imprime ninguna dosis de bolo',async()=>{
    const {container}=await open('pediatric-sepsis');
    const text=container.querySelector('[data-ps-gap="ringer-no-bolus"]')!.textContent!;
    expect(text).toContain('100 ml/kg al día hasta 10 kg');
    expect(text).toContain('No imprime ninguna dosis de bolo de reanimación');
    expect(sepsis).toContain('**no resuscitation bolus at all**');
    // Los bolos del canon no cambian.
    expect(sepsis).toContain('**10--20 mL/kg per bolus**');
  });

  it('PS-10 · el aciclovir imprime la pauta del herpes neonatal',async()=>{
    const {container}=await open('febrile-infant-0-90-days');
    const text=step(container,'hsv').textContent!;
    expect(text).toContain('20 mg/kg por vía intravenosa cada 8 horas durante 21 días');
    expect(text).toContain('no una indicación nueva de empezar aciclovir');
    expect(infant).toContain('**20 mg/kg intravenously every 8 hours for 21 days in disseminated and CNS disease, or for 14 days in disease limited to skin and mucous membranes**');
  });

  it('PS-11 · la hidrocortisona tiene un suelo pediátrico de 25 mg diarios',async()=>{
    const {container}=await open('pediatric-sepsis');
    expect(step(container,'steroids').textContent).toContain('no debe descender por debajo de 25 mg diarios');
    expect(sepsis).toContain('**should not fall below 25 mg daily**');
    expect(sepsis).toContain('which the rule above does not make routine');
  });

  it('PS-12 · la sepsis pediátrica muestra su algoritmo en orden y sin plegar',async()=>{
    const {container}=await open('pediatric-sepsis');
    const flow=scope(container,'pediatric-sepsis')!;
    expect(flow).not.toBeNull();
    expect(flow.querySelectorAll('details').length).toBe(0);
    const order=[...flow.querySelectorAll('[data-ps-step]')].map(n=>n.getAttribute('data-ps-step'));
    expect(order).toEqual(['recognition','timing','antimicrobials','fluids','vasoactives','steroids','monitoring']);
    expect(step(container,'timing').textContent).toContain('idealmente dentro de 1 hora');
    expect(step(container,'monitoring').textContent).toContain('94-98 %');
  });

  it('PS-13 · el lactante febril muestra sus franjas de edad completas',async()=>{
    const {container}=await open('febrile-infant-0-90-days');
    const flow=scope(container,'febrile-infant-0-90-days')!;
    expect(flow.querySelectorAll('details').length).toBe(0);
    const order=[...flow.querySelectorAll('[data-ps-step]')].map(n=>n.getAttribute('data-ps-step'));
    expect(order).toEqual(['scope','tests','age-0-28','age-29-90','antimicrobials','hsv','viral']);
    expect(step(container,'tests').textContent).toContain('nunca por bolsa');
    expect(step(container,'age-0-28').textContent).toContain('observación hospitalaria es obligatoria');
  });

  it('PS-14 · cada guía enlaza solo sus fichas y respeta el idioma',async()=>{
    const ps=await open('pediatric-sepsis');
    const psLinks=[...scope(ps.container,'pediatric-sepsis')!.querySelectorAll('a[href*="cima.aemps.es"]')]
      .map(a=>a.getAttribute('href')!);
    expect(new Set(psLinks).size).toBe(7);
    const fi=await open('febrile-infant-0-90-days');
    const fiLinks=[...scope(fi.container,'febrile-infant-0-90-days')!.querySelectorAll('a[href*="cima.aemps.es"]')]
      .map(a=>a.getAttribute('href')!);
    expect(new Set(fiLinks).size).toBe(4);
    // El vasoactivo y el volumen pertenecen a la sepsis, no al lactante febril.
    expect(fiLinks.some(h=>h.includes('83405'))).toBe(false);
    expect(fiLinks.some(h=>h.includes('67843'))).toBe(false);
    const rows=links as Record<string,string[][]>;
    expect(rows['pediatric-sepsis']!.filter(r=>r[1]!.includes('cima.aemps.es')).length).toBe(8);
    expect(rows['febrile-infant-0-90-days']!.filter(r=>r[1]!.includes('cima.aemps.es')).length).toBe(4);
    const pt=await open('pediatric-sepsis','pt');
    expect(scope(pt.container,'pediatric-sepsis')!.textContent).toContain('sempre visível');
    const de=await open('pediatric-sepsis','de');
    expect(scope(de.container,'pediatric-sepsis')).toBeNull();
  });
});
