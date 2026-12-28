import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {renderAt} from './render';
import ClinicalGuides from '../pages/ClinicalGuides';
import links from '../clinical-guides/evidenceLinks.json';
import {guideLanguageState,canonicalBlocks} from '../clinical-guides/guideLanguage';
import guides from '../data/generatedClinicalGuides.json';

/**
 * HK-01 a HK-14 · urgencias del potasio, adulto y pediátrico. Comprueba que el
 * perfil español de producto está en el canon de las dos secciones con sus
 * discrepancias y huecos, que el adulto muestra el algoritmo secuenciado sin
 * rellenar el formulario de PotassiumCheck, que el panel pediátrico cubre el
 * desplazamiento, la eliminación y la reposición, y que los huecos de
 * traducción se declaran en lugar de ocultarse.
 */
const renal=readFileSync(resolve(process.cwd(),'../clinical/modules/renal-metabolic.md'),'utf8');
const adultSection=renal.slice(renal.indexOf('## potassium-emergencies'),renal.indexOf('## calcium-magnesium-emergencies'));
const special=readFileSync(resolve(process.cwd(),'../clinical/modules/special-populations.md'),'utf8');
const pedSection=special.slice(special.indexOf('## pediatric-electrolyte-emergencies'),special.indexOf('## pediatric-shock'));
const open=(lang='es')=>renderAt('/guides/potassium-emergencies',[{path:'/guides/:id',element:<ClinicalGuides/>}],lang);
const openPed=(lang='es')=>renderAt('/guides/pediatric-electrolyte-emergencies',[{path:'/guides/:id',element:<ClinicalGuides/>}],lang);
const step=(container:Element,id:string)=>container.querySelector(`[data-hk-step="${id}"]`)!;

describe('HK-01 a HK-14 · urgencias del potasio, adulto y pediátrico',()=>{
  it('HK-01 · la insulina rápida española no tiene indicación de hiperpotasemia',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-hk-gap="insulin-offlabel"]')!.textContent!;
    expect(text).toContain('Ninguna insulina rápida española tiene indicación de hiperpotasemia');
    expect(text).toContain('la palabra potasio no aparece en su sección 4.2');
    expect(text).toContain('uso fuera de ficha en España');
    expect(adultSection).toContain('**Soluble insulin carries no hyperkalaemia indication in Spain.**');
    expect(adultSection).toContain('potassium is not named anywhere in their section 4.2');
    expect(pedSection).toContain('**Soluble insulin carries no hyperkalaemia indication in Spain**');
    // La pauta canónica no se cambia.
    expect(adultSection).toContain('soluble insulin 10 units in glucose 25 g by IV infusion over 15--30 minutes');
  });

  it('HK-02 · el tope impreso del salbutamol es de 10 mg, frente a los 10-20 mg del canon',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-hk-discrepancy="salbutamol-ceiling"]')!.textContent!;
    expect(text).toContain('su tope impreso es de 10 mg, no de 20');
    expect(text).toContain('2 ml sin diluir, que son 10 mg');
    expect(text).toContain('hasta 4 veces al día');
    expect(text).toContain('superan la ficha en su extremo alto');
    expect(adultSection).toContain('**Nebulised salbutamol carries no hyperkalaemia indication either, and its printed ceiling is 10 mg, not 20.**');
    expect(adultSection).toContain('The 10--20 mg above therefore exceeds the Spanish label at its upper end');
    expect(adultSection).toContain('nebulized salbutamol 10--20 mg');
  });

  it('HK-03 · el salbutamol pediátrico va por edad y las dos bandas constan juntas',async()=>{
    const {container}=await openPed();
    const panel=container.querySelector('[data-testid="pediatric-priorities"]')!;
    expect(panel.textContent).toContain('por debajo de 12 años 2,5 mg, hasta 5 mg por encima de 18 meses');
    expect(panel.textContent).toContain('eficacia incierta por debajo de 18 meses');
    expect(panel.textContent).toContain('un niño puede caer en una distinta en cada una');
    expect(panel.textContent).toContain('Nunca en monoterapia');
    expect(pedSection).toContain('**Nebulised salbutamol is labelled by age, not by weight, and only for bronchospasm.**');
    expect(pedSection).toContain('clinical efficacy **uncertain below 18 months**');
    expect(pedSection).toContain('**2.5 mg if <=25 kg**');
  });

  it('HK-04 · la glucosa hipertónica española pide vía central',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-hk-warning="hypertonic-central"]')!.textContent!;
    expect(text).toContain('se administran preferentemente por vía central');
    expect(text).toContain('la única excepción periférica impresa es el tratamiento de urgencia de la hipoglucemia');
    expect(text).toContain('sin exceder 100 gotas por minuto');
    expect(adultSection).toContain('**Hypertonic glucose is labelled for a central line.**');
    expect(adultSection).toContain('the printed peripheral exception being the emergency treatment of hypoglycaemia alone');
    expect(adultSection).toContain('50 mL of 50%, 125 mL of 20%, or 250 mL of 10%');
  });

  it('HK-05 y HK-06 · los quelantes tardan horas y uno lo dice en su ficha',async()=>{
    const {container}=await open();
    const removal=step(container,'removal');
    expect(removal.querySelector('[data-hk-warning="binders-are-slow"]')!.textContent).toContain('entre 4 y 7 horas');
    expect(removal.querySelector('[data-hk-warning="binders-are-slow"]')!.textContent).toContain('no debe reemplazar el tratamiento de emergencia');
    const scope=container.querySelector('[data-hk-gap="binder-scope"]')!.textContent!;
    expect(scope).toContain('el ciclosilicato (Lokelma) está indicado solo en adultos');
    expect(scope).toContain('el patirómero (Veltassa) se indica desde los 12 años');
    expect(adultSection).toContain('**The binders are slower than the algorithm reads.**');
    expect(adultSection).toContain('indicated for hyperkalaemia **in adults only**');
    expect(adultSection).toContain('**must not replace emergency treatment for life-threatening hyperkalaemia**');
  });

  it('HK-07 · el resincalcio es el único quelante con pauta pediátrica aguda en España',async()=>{
    const {container}=await open();
    expect(container.querySelector('[data-hk-gap="binder-scope"]')!.textContent).toContain('único con pauta pediátrica aguda en España, hasta 1 g/kg al día');
    const ped=await openPed();
    const panel=ped.container.querySelector('[data-testid="pediatric-priorities"]')!;
    expect(panel.textContent).toContain('hasta 1 g/kg al día en varias tomas');
    expect(panel.textContent).toContain('no se suspende en zumos');
    expect(panel.textContent).toContain('Ningún quelante sustituye al calcio');
    expect(adultSection).toContain('the only Spanish binder printing an **acute paediatric regimen, up to 1 g/kg/day in divided doses**');
    expect(adultSection).toContain('which sits against the advice above not to use calcium resonium routinely');
    // El canon no cambia su regla.
    expect(adultSection).toContain('Do not routinely use calcium resonium');
  });

  it('HK-08 · el bicarbonato español no imprime indicación de hiperpotasemia',async()=>{
    const {container}=await open();
    expect(container.querySelector('[data-hk-warning="magnesium-indication"]')!.textContent).toContain('no imprime ninguna indicación de hiperpotasemia');
    expect(adultSection).toContain('**Sodium bicarbonate prints no hyperkalaemia indication at all:**');
    expect(adultSection).toContain('which matches the rule above that bicarbonate is not routine without a separate acid-base indication');
    expect(pedSection).toContain('**Sodium bicarbonate prints no hyperkalaemia indication:**');
  });

  it('HK-09 · el cloruro de potasio imprime un máximo de 15 mmol/h que el canon supera',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-hk-discrepancy="potassium-rate"]')!.textContent!;
    expect(text).toContain('la velocidad no debe sobrepasar nunca los 15 mmol/h');
    expect(text).toContain('10 mmol/h considerada segura');
    expect(text).toContain('quedan por encima de ese tope');
    expect(text).toContain('sin elegir entre ellos');
    expect(adultSection).toContain('the rate **must never exceed 15 mmol/h**');
    expect(adultSection).toContain('The short emergency rate of up to 20 mmol/h above is therefore above the Spanish ceiling');
    expect(pedSection).toContain('the rate **must never exceed 15 mmol/h**');
    // Las velocidades canónicas siguen impresas.
    expect(adultSection).toContain('a short emergency rate up to 20 mmol/h');
    expect(pedSection).toContain('**0.4 mmol/kg/h for 1--2 h, max 20 mmol/h**');
  });

  it('HK-10 · concentración máxima, máximo diario y la regla de diluir siempre',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-hk-discrepancy="potassium-rate"]')!.textContent!;
    expect(text).toContain('solo tras dilución, concentración máxima de 50 mmol/l');
    expect(text).toContain('el máximo en el adulto es de 150 mmol al día');
    expect(adultSection).toContain('"ADMINISTRACION INTRAVENOSA SOLAMENTE TRAS LA DILUCION"');
    expect(adultSection).toContain('a maximum diluted concentration of **50 mmol/L of potassium**');
    expect(adultSection).toContain('caps the adult dose at **150 mmol/day**');
  });

  it('HK-11 · en niños la seguridad del cloruro de potasio no está del todo establecida',async()=>{
    const {container}=await openPed();
    const panel=container.querySelector('[data-testid="pediatric-priorities"]')!;
    expect(panel.textContent).toContain('la seguridad y la eficacia no están del todo establecidas');
    expect(panel.textContent).toContain('máximo de 3 mmol/kg o 40 mmol/m²');
    expect(panel.textContent).toContain('Nunca en bolo y nunca lavar una vía con potasio');
    expect(pedSection).toContain('safety and efficacy are **not fully established**');
    expect(pedSection).toContain('**3 mmol of potassium per kg of body weight, or 40 mmol/m2**');
  });

  it('HK-12 · las bolsas prediluidas no alcanzan la velocidad del canon, con el cálculo declarado',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-hk-gap="premixed-dilute"]')!.textContent!;
    expect(text).toContain('Calculado, no impreso');
    expect(text).toContain('unos 4,8 mEq/h');
    expect(text).toContain('no alcanza los 10 mmol/h dentro de su propio máximo');
    expect(text).toContain('40 a 96 mEq al día');
    expect(adultSection).toContain('**The ready-prepared Spanish bags are dilute.**');
    expect(adultSection).toContain('it cannot reach 10 mmol/h within its own printed maximum');
    expect(adultSection).toContain('**5--12 capsules daily in 2--3 doses (40--96 mEq/day) for treatment**');
  });

  it('HK-13 · el magnesio lleva la indicación que corresponde, con su equivalencia y su cálculo',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-hk-warning="magnesium-indication"]')!.textContent!;
    expect(text).toContain('hipopotasemia aguda asociada a hipomagnesemia');
    expect(text).toContain('1,5 g, es decir 6 mmol o 12 mEq');
    const ped=await openPed();
    const panel=ped.container.querySelector('[data-testid="pediatric-priorities"]')!;
    expect(panel.textContent).toContain('0,4 mmol/kg equivalen a 0,8 mEq/kg');
    expect(panel.textContent).toContain('Esto no cambia la dosis de arriba');
    expect(adultSection).toContain('**acute hypokalaemia associated with hypomagnesaemia**');
    expect(adultSection).toContain('one 10 mL ampoule is 1.5 g = 6 mmol = 12 mEq');
    expect(pedSection).toContain('0.4 mmol/kg of magnesium equals 0.8 mEq/kg');
  });

  it('HK-14 · el adulto muestra el algoritmo secuenciado entero, en orden y sin formulario',async()=>{
    const {container}=await open();
    const steps=[...container.querySelectorAll('[data-hk-step]')].map(s=>s.getAttribute('data-hk-step'));
    expect(steps).toEqual(['recognition','cardioprotection','shift','removal','dialysis','hypokalaemia','spanish-products']);
    const guide=container.querySelector('[data-hk-scope="potassium-emergencies"]')!;
    expect(guide.querySelectorAll('input,select,textarea,button')).toHaveLength(0);
    expect(step(container,'recognition').textContent).toContain('Un ECG normal no excluye el riesgo de arritmia');
    expect(step(container,'cardioprotection').querySelector('[data-hk-warning="calcium-not-lowering"]')!.textContent).toContain('no baja el potasio');
    expect(step(container,'hypokalaemia').querySelector('[data-hk-warning="never-push"]')!.textContent).toContain('nunca escribir el potasio solo en ml');
    expect(container.querySelector('[data-hk-limits]')!.textContent).toContain('un solo lector');
    const urls=new Set(links['potassium-emergencies'].map(row=>row[1]));
    const shown=[...guide.querySelectorAll('a')].map(a=>a.getAttribute('href'));
    expect(shown.length).toBeGreaterThan(0);
    for(const href of shown) expect(urls).toContain(href);
  });

  it('HK-14 · la guía del adulto se muestra en portugués y no en los idiomas sin cobertura',async()=>{
    const pt=await open('pt');
    expect(pt.container.querySelectorAll('[data-hk-step]')).toHaveLength(7);
    expect(pt.container.textContent).toContain('Emergências do potássio no adulto');
    const de=await open('de');
    expect(de.container.querySelectorAll('[data-hk-step]')).toHaveLength(0);
  });

  it('HK-14 · el panel pediátrico cubre desplazamiento, eliminación y reposición, sin formulario',async()=>{
    const {container}=await openPed();
    const panel=container.querySelector('[data-testid="pediatric-priorities"]')!;
    expect(panel.textContent).toContain('glucosa al 10 % 5 mL/kg IV');
    expect(panel.textContent).toContain('insulina de acción corta 0,1 unidades/kg IV, máx. 10 unidades');
    expect(panel.textContent).toContain('nunca del vial concentrado');
    expect(panel.textContent).toContain('1–2 mmol/kg por dosis, máx. 20 mmol por dosis');
    expect(panel.textContent).toContain('Planta general 0,2 mmol/kg/h');
    expect(panel.querySelectorAll('input,select,textarea,button')).toHaveLength(0);
    const fr=(await openPed('fr')).container.querySelector('[data-testid="pediatric-priorities"]')!;
    expect(fr.textContent).toContain('ne doit jamais dépasser 15 mmol/h');
  });

  it('HK-14 · la cobertura declara los dos huecos de cada guía en lugar de ocultarlos',async()=>{
    for(const id of ['potassium-emergencies','pediatric-electrolyte-emergencies']){
      const guide=(guides as {id:string;sectionBody:string}[]).find(g=>g.id===id)!;
      const total=canonicalBlocks(guide.sectionBody).length;
      for(const lang of ['es','pt','de','ja']){
        const state=guideLanguageState(guide as never,lang);
        expect(state.coverage,`${id}/${lang}`).toBe('partial');
        expect(state.reason).toBe('draft_partial');
        expect(state.partial).toHaveLength(total);
        expect(state.partial!.filter(b=>b.text===null)).toHaveLength(2);
        for(const gap of state.partial!.filter(b=>b.text===null)) expect(gap.source).toContain('Spanish product information');
      }
      expect(guideLanguageState(guide as never,'en').coverage).toBe('complete');
    }
  });
});
