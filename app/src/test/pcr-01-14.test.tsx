import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {renderAt} from './render';
import ClinicalGuides from '../pages/ClinicalGuides';
import links from '../clinical-guides/evidenceLinks.json';
import {guideLanguageState,canonicalBlocks} from '../clinical-guides/guideLanguage';
import guides from '../data/generatedClinicalGuides.json';

/**
 * PCR-01 a PCR-14 · parada cardiaca del adulto y pediátrica. Comprueba que la
 * guía pediátrica muestra el algoritmo secuenciado completo sin rellenar
 * ningún formulario, que el perfil español de producto está en el canon de las
 * dos secciones con sus discrepancias y avisos, que el flujo visible del
 * adulto cubre hipotermia, embarazo, tóxicos, reanimación extracorpórea y
 * terminación, y que los huecos de traducción se declaran en lugar de
 * ocultarse.
 */
const ped=readFileSync(resolve(process.cwd(),'../clinical/modules/special-populations.md'),'utf8');
const pedSection=ped.slice(ped.indexOf('## pediatric-cardiac-arrest'),ped.indexOf('## pediatric-outpatient-medications'));
const cardio=readFileSync(resolve(process.cwd(),'../clinical/modules/cardiovascular.md'),'utf8');
const adultSection=cardio.slice(cardio.indexOf('## adult-cardiac-arrest'),cardio.indexOf('## undifferentiated-shock'));
const open=(lang='es')=>renderAt('/guides/pediatric-cardiac-arrest',[{path:'/guides/:id',element:<ClinicalGuides/>}],lang);
const openAdult=(lang='es')=>renderAt('/guides/adult-cardiac-arrest',[{path:'/guides/:id',element:<ClinicalGuides/>}],lang);
const step=(container:Element,id:string)=>container.querySelector(`[data-pcr-step="${id}"]`)!;

describe('PCR-01 a PCR-14 · parada cardiaca del adulto y pediátrica',()=>{
  it('PCR-01 · las dos concentraciones españolas de adrenalina, con la dilución que exige la ampolla',async()=>{
    const {container}=await open();
    const card=step(container,'spanish-products');
    expect(card.textContent).toContain('0,1 mg/ml');
    expect(card.textContent).toContain('1:10.000');
    expect(card.textContent).toContain('0,1 ml/kg (10 microgramos/kg)');
    expect(card.textContent).toContain('exige dilución previa');
    expect(card.textContent).toContain('no imprime posología pediátrica');
    expect(pedSection).toContain('two strengths and they are not interchangeable at the bedside');
    expect(adultSection).toContain('1 mg IV **after dilution to 1:10,000**');
  });

  it('PCR-02 · el límite de peso de la jeringa precargada aparece como aviso, no como nota al pie',async()=>{
    const {container}=await open();
    const warning=container.querySelector('[data-pcr-warning="syringe-weight-limit"]')!;
    expect(warning.textContent).toContain('no debe usarse por vía intravenosa ni intraósea en recién nacidos ni en niños de menos de 5 kg');
    expect(warning.textContent).toContain('no permite administrar menos de 0,5 ml');
    expect(warning.textContent).toContain('la ampolla de 1 mg/ml diluida');
    expect(pedSection).toContain('must not be used intravenously or intraosseously in newborns or in children below 5 kg');
  });

  it('PCR-03 · los cuatro intervalos de adrenalina se muestran etiquetados y sin promediar',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-pcr-discrepancy="adrenaline-interval"]')!.textContent!;
    expect(text).toContain('ERC 2025 cada 4 minutos');
    expect(text).toContain('RCUK cada 3-5 minutos');
    expect(text).toContain('0,1 mg/ml cada 3-5 minutos');
    expect(text).toContain('1 mg/ml cada 5 minutos');
    expect(text).toContain('quedan fuera de la redacción de la ampolla');
    expect(pedSection).toContain('ERC 2025 every 4 min, RCUK 2025 and V6 every 3--5 min, Aguettant every 3--5 min, B. Braun every 5 min');
  });

  it('PCR-04 · la vía intracardíaca de las fichas queda marcada como no utilizable',async()=>{
    const {container}=await open();
    const warning=container.querySelector('[data-pcr-warning="obsolete-routes"]')!.textContent!;
    expect(warning).toContain('vía intracardíaca');
    expect(warning).toContain('Ninguna guía de 2025 respalda esa vía y no debe usarse');
    expect(warning).toContain('cavidad ventricular');
    expect(pedSection).toContain('which no 2025 guideline supports and which is not to be used');
    expect(adultSection).toContain('that route is label notation only, no 2025 guideline supports it, and it is not to be used');
  });

  it('PCR-05 · la vía traqueal de la ficha se muestra con su dosis y como no recomendada por las guías',async()=>{
    const {container}=await open();
    const warning=container.querySelector('[data-pcr-warning="obsolete-routes"]')!.textContent!;
    expect(warning).toContain('vía traqueal como último recurso');
    expect(warning).toContain('1 ml/kg de 1:10.000 (100 microgramos/kg)');
    expect(warning).toContain('25 ml (2,5 mg)');
    expect(warning).toContain('las guías de 2025 tampoco recomiendan');
    expect(pedSection).toContain('at 1 mL/kg of 1:10,000 (100 µg/kg) to a maximum of 25 mL (2.5 mg)');
  });

  it('PCR-06 · Trangorex como única amiodarona intravenosa, con su diluyente exclusivo',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-pcr-discrepancy="amiodarone-15-min"]')!.textContent!;
    expect(text).toContain('dextrosa al 5 %');
    expect(text).toContain('prohíbe mezclar ningún otro producto');
    expect(container.textContent).toContain('única amiodarona intravenosa del registro');
    expect(adultSection).toContain('the only intravenous amiodarone on the Spanish register');
    expect(adultSection).toContain('300 mg (or 5 mg/kg) diluted in 20 mL of 5% dextrose');
  });

  it('PCR-07 · el intervalo de 15 minutos de la ficha no retrasa la dosis de la guía',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-pcr-discrepancy="amiodarone-15-min"]')!.textContent!;
    expect(text).toContain('antes de que pasen 15 minutos');
    expect(text).toContain('tras la quinta descarga, unos 4 minutos después');
    expect(text).toContain('no es motivo para omitir ni retrasar la dosis de la secuencia elegida');
    expect(pedSection).toContain('the label interval is no reason to withhold or delay the dose of the selected guideline sequence');
    expect(adultSection).toContain('**the label interval is no reason to withhold or delay the second amiodarone dose of the selected guideline sequence**');
  });

  it('PCR-08 · la amiodarona pediátrica consta como uso fuera de ficha, con el alcohol bencílico',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-pcr-gap="amiodarone-paediatric-offlabel"]')!.textContent!;
    expect(text).toContain('uso fuera de ficha en España');
    expect(text).toContain('no se ha establecido la seguridad ni la eficacia en pediatría');
    expect(text).toContain('alcohol bencílico 20 mg/ml');
    expect(text).toContain('síndrome de respiración jadeante mortal en recién nacidos');
    expect(pedSection).toContain('benzyl alcohol 20 mg/mL');
    expect(pedSection).toContain('its use is **off-label in Spain**');
  });

  it('PCR-09 · la lidocaína no tiene dosis antiarrítmica pediátrica en la ficha española',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-pcr-gap="lidocaine-no-paediatric-dose"]')!.textContent!;
    expect(text).toContain('no se recomienda en recién nacidos');
    expect(text).toContain('no imprime ninguna dosis antiarrítmica pediátrica');
    expect(text).toContain('anestesia local');
    expect(text).toContain('1 mg/kg de las guías no tiene respaldo de ficha española');
    expect(pedSection).toContain('it prints **no paediatric antiarrhythmic dose** at all');
  });

  it('PCR-10 · el magnesio aporta el máximo que la guía no imprime',async()=>{
    const {container}=await open();
    const card=step(container,'spanish-products');
    expect(card.textContent).toContain('25-50 mg/kg por vía intravenosa en bolo lento, con un máximo de 2 gramos');
    expect(card.textContent).toContain('perfusión de 10-20 minutos');
    expect(card.textContent).toContain('30-50 mg/kg sin máximo');
    expect(pedSection).toContain('**without a pulse 25--50 mg/kg by slow intravenous bolus, with a maximum dose of 2 grams**');
  });

  it('PCR-11 · el calcio aporta la dosis pediátrica para las excepciones del ERC',async()=>{
    const {container}=await open();
    const card=step(container,'spanish-products');
    expect(card.textContent).toContain('0,2 ml/kg con un máximo de 1 a 10 ml');
    expect(card.textContent).toContain('hipermagnesemia');
    expect(card.textContent).toContain('vía intravenosa lenta o intraósea, nunca por la vía intracardíaca');
    expect(pedSection).toContain('**0.2 mL/kg (maximum 1 to 10 mL)**');
    expect(adultSection).toContain('2--4 mL given rapidly in adults');
  });

  it('PCR-12 · el algoritmo pediátrico se ve entero, en orden y sin rellenar ningún formulario',async()=>{
    const {container}=await open();
    const steps=[...container.querySelectorAll('[data-pcr-step]')].map(s=>s.getAttribute('data-pcr-step'));
    expect(steps).toEqual(['recognition','bls','rhythm','defibrillation','drugs-nonshockable','drugs-shockable','monitored-exception','airway','reversible','special','post-rosc','stop','spanish-products']);
    const guide=container.querySelector('[data-pcr-scope="pediatric-cardiac-arrest"]')!;
    expect(guide.querySelectorAll('input,select,textarea,button')).toHaveLength(0);
    expect(step(container,'defibrillation').textContent).toContain('4 J/kg');
    expect(step(container,'drugs-shockable').textContent).toContain('amiodarona 5 mg/kg (máximo 300 mg)');
    expect(step(container,'stop').textContent).toContain('criterios de retirada');
    expect(container.querySelector('[data-pcr-limits]')!.textContent).toContain('un solo lector');
    const urls=new Set(links['pediatric-cardiac-arrest'].map(row=>row[1]));
    const shown=[...guide.querySelectorAll('a')].map(a=>a.getAttribute('href'));
    expect(shown.length).toBeGreaterThan(0);
    for(const href of shown) expect(urls).toContain(href);
    expect(new Set(shown).size).toBe(12);
  });

  it('PCR-12 · la guía se muestra en portugués y no en los idiomas sin cobertura',async()=>{
    const pt=await open('pt');
    expect(pt.container.querySelectorAll('[data-pcr-step]')).toHaveLength(13);
    expect(pt.container.textContent).toContain('Paragem cardíaca pediátrica');
    const fr=await open('fr');
    expect(fr.container.querySelectorAll('[data-pcr-step]')).toHaveLength(0);
  });

  it('PCR-13 · la cobertura declara cada bloque sin traducir en lugar de ocultarlo',async()=>{
    const guide=(guides as {id:string;sectionBody:string;sharedPreamble:string}[]).find(g=>g.id==='pediatric-cardiac-arrest')!;
    const total=canonicalBlocks(guide.sectionBody).length;
    for(const lang of ['es','pt']){
      const state=guideLanguageState(guide as never,lang);
      expect(state.coverage).toBe('partial');
      expect(state.reason).toBe('draft_partial');
      expect(state.partial).toHaveLength(total);
      expect(state.partial!.filter(b=>b.text===null)).toHaveLength(40);
    }
    // Las tres líneas nuevas del perfil español están entre los huecos declarados, no suprimidas del recuento.
    const gaps=guideLanguageState(guide as never,'es').partial!.filter(b=>b.text===null).map(b=>b.source);
    expect(gaps.filter(b=>b.includes('Spanish product information'))).toHaveLength(3);
  });

  it('PCR-14 · el flujo visible del adulto cubre hipotermia, embarazo, tóxicos, extracorpórea y terminación',async()=>{
    const {container}=await openAdult();
    const hypo=container.querySelector('[data-testid="adult-arrest-hypothermia"]')!.textContent!;
    expect(hypo).toContain('Por debajo de 30 °C');
    expect(hypo).toContain('no más de tres descargas');
    expect(hypo).toContain('6 a 10 minutos');
    const preg=container.querySelector('[data-testid="adult-arrest-pregnancy"]')!.textContent!;
    expect(preg).toContain('compresión aortocava');
    expect(preg).toContain('desplazamiento uterino manual hacia la izquierda');
    expect(preg).toContain('histerotomía de reanimación');
    expect(preg).toContain('completarla a los 5 minutos');
    const ecpr=container.querySelector('[data-testid="adult-arrest-ecpr"]')!.textContent!;
    expect(ecpr).toContain('hidroxocobalamina');
    expect(ecpr).toContain('atropina precoz en organofosforados');
    const tor=container.querySelector('[data-testid="adult-arrest-termination"]')!.textContent!;
    expect(tor).toContain('20 minutos de soporte avanzado');
    expect(tor).toContain('45 minutos de soporte avanzado');
    expect(tor).toContain('por debajo de 10 mmHg');
    expect(adultSection).toContain('persistent asystole despite 20 minutes of ALS');
    expect(adultSection).toContain('at least 45 minutes');
  });
});
