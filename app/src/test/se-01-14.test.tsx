import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {renderAt} from './render';
import ClinicalGuides from '../pages/ClinicalGuides';
import links from '../clinical-guides/evidenceLinks.json';
import {guideLanguageState,canonicalBlocks} from '../clinical-guides/guideLanguage';
import guides from '../data/generatedClinicalGuides.json';

/**
 * SE-01 a SE-14 · estado epiléptico del adulto y pediátrico. Comprueba que el
 * perfil español de producto está en el canon de las dos secciones con sus
 * discrepancias y huecos, que el adulto muestra el algoritmo secuenciado sin
 * rellenar el formulario, que el panel pediátrico llega hasta el límite de los
 * 40 minutos y que los huecos de traducción se declaran en lugar de ocultarse.
 */
const neuro=readFileSync(resolve(process.cwd(),'../clinical/modules/neurologic.md'),'utf8');
const adultSection=neuro.slice(neuro.indexOf('## status-epilepticus'),neuro.indexOf('## altered-consciousness'));
const special=readFileSync(resolve(process.cwd(),'../clinical/modules/special-populations.md'),'utf8');
const pedSection=special.slice(special.indexOf('## pediatric-status-epilepticus'),special.indexOf('## pediatric-shock'));
const open=(lang='es')=>renderAt('/guides/status-epilepticus',[{path:'/guides/:id',element:<ClinicalGuides/>}],lang);
const openPed=(lang='es')=>renderAt('/guides/pediatric-status-epilepticus',[{path:'/guides/:id',element:<ClinicalGuides/>}],lang);
const step=(container:Element,id:string)=>container.querySelector(`[data-se-step="${id}"]`)!;

describe('SE-01 a SE-14 · estado epiléptico del adulto y pediátrico',()=>{
  it('SE-01 · el lorazepam inyectable español consta con su indicación, su velocidad y su dilución',async()=>{
    const {container}=await open();
    const card=step(container,'spanish-products');
    expect(card.textContent).toContain('único producto español cuya indicación nombra el estatus epiléptico');
    expect(card.textContent).toContain('Velocidad máxima 2 mg/min');
    expect(card.textContent).toContain('no se mezcla con otros medicamentos en la misma jeringa');
    expect(adultSection).toContain('the only product whose section 4.1 names status epilepticus');
    expect(adultSection).toContain('**rate must not exceed 2 mg/min**');
    expect(pedSection).toContain('**must always be diluted** for intravenous use');
  });

  it('SE-02 · los 4 mg fijos de la ficha conviven con los 0,1 mg/kg del texto, sin elegir',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-se-discrepancy="lorazepam-adult-dose"]')!.textContent!;
    expect(text).toContain('4 mg IV fijos en el adulto');
    expect(text).toContain('frente a los 0,1 mg/kg hasta 4 mg del texto');
    expect(text).toContain('el tope de 4 mg coincide');
    expect(adultSection).toContain('a fixed dose rather than the 0.1 mg/kg capped at 4 mg above');
    expect(adultSection).toContain('both as printed, neither selected nor averaged');
    // La línea de primera línea del texto canónico no se cambia.
    expect(adultSection).toContain('lorazepam **0.1 mg/kg IV (max 4 mg)**');
  });

  it('SE-03 · el intervalo de 10-15 minutos de la ficha no retrasa la secuencia elegida',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-se-discrepancy="second-dose-interval"]')!.textContent!;
    expect(text).toContain('más de 10 a 15 minutos');
    expect(text).toContain('frente a los 5 a 10 minutos de las guías');
    expect(text).toContain('El máximo de 2 dosis es común');
    expect(text).toContain('no es motivo para esperar más que la secuencia elegida');
    expect(adultSection).toContain('**the label interval is no reason to wait longer than the selected sequence before the second dose or the second-line drug**');
    expect(pedSection).toContain('**the label interval is no reason to wait longer than the sequence in use before the second dose or the second-line drug**');
  });

  it('SE-04 · los avisos de excipientes y las contraindicaciones por edad constan en las dos secciones',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-se-warning="excipients"]')!.textContent!;
    expect(text).toContain('no se repiten en 24 horas en menores de 5 años');
    expect(text).toContain('contraindicado en recién nacidos');
    expect(adultSection).toContain('must not be repeated within 24 h in children under 5 years');
    expect(pedSection).toContain('**contraindicated in neonates**');
    expect(pedSection).toContain('except for status epilepticus');
  });

  it('SE-05 · el diazepam español aporta su máximo diario, su velocidad y la adsorción al PVC',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-se-discrepancy="diazepam-ceiling"]')!.textContent!;
    expect(text).toContain('0,15–0,25 mg/kg');
    expect(text).toContain('máximo de 3 mg/kg en 24 horas y sin tope por dosis');
    expect(text).toContain('0,5 a 1 ml/min');
    expect(text).toContain('adsorbe diazepam y baja la concentración un 50 %');
    expect(adultSection).toContain('**maximum of 3 mg/kg in 24 hours** and no per-dose ceiling');
    expect(pedSection).toContain('lowers the concentration by 50% or more');
  });

  it('SE-06 · el diazepam rectal español no está indicado por debajo de 10 kg',async()=>{
    const {container}=await openPed();
    const panel=container.querySelector('[data-testid="pediatric-priorities"]')!;
    expect(panel.textContent).toContain('no indicado por debajo de 10 kg ni del año');
    expect(panel.textContent).toContain('5 mg entre 10 y 15 kg o 10 mg por encima de 16 kg');
    expect(panel.textContent).toContain('sin retrasar la benzodiacepina');
    expect(pedSection).toContain('**not indicated in children below 10 kg (about 1 year)**');
    expect(pedSection).toContain('no Spanish presentation supports a 20 mg rectal dose');
    // La línea canónica con la dosis por peso no se cambia.
    expect(pedSection).toContain('rectal diazepam **0.5 mg/kg (max 20 mg)**');
  });

  it('SE-07 · el midazolam inyectable no tiene indicación anticonvulsiva en España',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-se-gap="midazolam-injection-offlabel"]')!.textContent!;
    expect(text).toContain('ninguna presentación española tiene indicación anticonvulsiva');
    expect(text).toContain('uso fuera de ficha en España');
    expect(text).toContain('La solución bucal es una presentación distinta');
    expect(adultSection).toContain('**No Spanish midazolam solution for injection carries an anticonvulsant indication**');
    expect(pedSection).toContain('**No Spanish midazolam solution for injection carries an anticonvulsant indication**');
  });

  it('SE-08 · la fosfenitoína no figura en el registro español',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-se-gap="no-fosphenytoin"]')!.textContent!;
    expect(text).toContain('no figura en el registro español');
    expect(text).toContain('no es ejecutable en España');
    expect(text).toContain('Eso no las vuelve intercambiables');
    expect(adultSection).toContain('**Fosphenytoin has no entry on the Spanish register**');
    expect(adultSection).toContain('cannot be executed in Spain');
    // La opción de la fuente sigue impresa.
    expect(adultSection).toContain('fosphenytoin **20 mg PE/kg IV, max 1,500 mg PE**');
  });

  it('SE-09 · la fenitoína española aporta carga, velocidades y preparación',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-se-discrepancy="phenytoin-load"]')!.textContent!;
    expect(text).toContain('unos 18 mg/kg');
    expect(text).toContain('sin máximo absoluto impreso');
    expect(text).toContain('5 a 10 mg/min');
    expect(text).toContain('diluir solo en suero fisiológico a 1–10 mg/ml');
    expect(text).toContain('salino antes y después');
    expect(adultSection).toContain('**approximately 18 mg/kg/24 h at a rate not above 50 mg/min**');
    expect(pedSection).toContain('at a rate below 1--3 mg/kg/min**');
    expect(adultSection).toContain('**only in physiological saline to a final concentration of 1--10 mg/mL**');
  });

  it('SE-10 · el levetiracetam intravenoso es uso fuera de ficha en España',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-se-gap="levetiracetam-offlabel"]')!.textContent!;
    expect(text).toContain('uso fuera de ficha en España');
    expect(text).toContain('100 ml como mínimo y perfusión de 15 minutos');
    expect(text).toContain('máximo de 1500 mg dos veces al día');
    expect(text).toContain('Nada de esto retrasa la segunda línea');
    expect(adultSection).toContain('**status epilepticus is off-label use in Spain**');
    expect(pedSection).toContain('**at least 100 mL with a 15-minute infusion**');
    expect(adultSection).toContain('levetiracetam **60 mg/kg IV, max 4,500 mg**');
  });

  it('SE-11 · valproato, lacosamida y fenobarbital con sus límites de ficha',async()=>{
    const {container}=await open();
    const val=container.querySelector('[data-se-discrepancy="valproate-daily-max"]')!.textContent!;
    expect(val).toContain('10 mg/kg IV lento en 3 a 5 minutos');
    expect(val).toContain('máximo de 25 mg/kg al día');
    expect(val).toContain('superan el máximo diario completo de la ficha');
    const lac=container.querySelector('[data-se-gap="lacosamide-not-studied"]')!.textContent!;
    expect(lac).toContain('no se ha estudiado en cuadros agudos como el estado epiléptico');
    const feno=container.querySelector('[data-se-gap="phenobarbital-no-load"]')!.textContent!;
    expect(feno).toContain('no imprime ninguna dosis de carga');
    expect(feno).toContain('3 a 5 mg/kg al día');
    expect(adultSection).toContain('**10 mg/kg by slow intravenous injection over 3--5 min**');
    expect(adultSection).toContain('**a loading dose has not been studied in acute conditions such as status epilepticus**');
    expect(pedSection).toContain('**prints no loading dose**');
  });

  it('SE-12 · el adulto muestra el algoritmo secuenciado entero, en orden y sin formulario',async()=>{
    const {container}=await open();
    const steps=[...container.querySelectorAll('[data-se-step]')].map(s=>s.getAttribute('data-se-step'));
    expect(steps).toEqual(['threshold','first-line','second-line','phenytoin','selection','nonconvulsive','refractory','specific-causes','spanish-products']);
    const guide=container.querySelector('[data-se-scope="status-epilepticus"]')!;
    expect(guide.querySelectorAll('input,select,textarea,button')).toHaveLength(0);
    expect(step(container,'threshold').textContent).toContain('5 minutos o más');
    expect(step(container,'refractory').textContent).toContain('no genera dosis ni programación de bomba');
    expect(container.querySelector('[data-se-limits]')!.textContent).toContain('un solo lector');
    const urls=new Set(links['status-epilepticus'].map(row=>row[1]));
    const shown=[...guide.querySelectorAll('a')].map(a=>a.getAttribute('href'));
    expect(shown.length).toBeGreaterThan(0);
    for(const href of shown) expect(urls).toContain(href);
    // Doce identificadores de fuente, diez direcciones distintas: las tres filas de ESETT comparten artículo.
    expect(new Set(shown).size).toBe(10);
  });

  it('SE-12 · la guía del adulto se muestra en portugués y no en los idiomas sin cobertura',async()=>{
    const pt=await open('pt');
    expect(pt.container.querySelectorAll('[data-se-step]')).toHaveLength(9);
    expect(pt.container.textContent).toContain('Estado de mal epilético do adulto');
    const fr=await open('fr');
    expect(fr.container.querySelectorAll('[data-se-step]')).toHaveLength(0);
  });

  it('SE-13 · el panel pediátrico llega hasta el límite de 40 minutos y las exclusiones',async()=>{
    const {container}=await openPed();
    const panel=container.querySelector('[data-testid="pediatric-priorities"]')!;
    expect(panel.textContent).toContain('Fenitoína IV 20 mg/kg (máx. 2 g)');
    expect(panel.textContent).toContain('fenobarbital 20 mg/kg (máx. 1 g)');
    expect(panel.textContent).toContain('Lacosamida 10 mg/kg, sin máximo ni tiempo de infusión impresos');
    expect(panel.textContent).toContain('no más tarde de 40 min desde el inicio');
    expect(panel.textContent).toContain('no autoriza a esperar más allá de los 40');
    expect(panel.textContent).toContain('excluye de forma expresa a los recién nacidos de menos de 1 mes');
    expect(panel.querySelectorAll('input,select,textarea,button')).toHaveLength(0);
    const ptPanel=(await openPed('pt')).container.querySelector('[data-testid="pediatric-priorities"]')!;
    expect(ptPanel.textContent).toContain('não depois de 40 min desde o início');
  });

  it('SE-14 · la cobertura declara cada bloque sin traducir en lugar de ocultarlo',async()=>{
    const guide=(guides as {id:string;sectionBody:string}[]).find(g=>g.id==='pediatric-status-epilepticus')!;
    const total=canonicalBlocks(guide.sectionBody).length;
    for(const lang of ['es','pt']){
      const state=guideLanguageState(guide as never,lang);
      expect(state.coverage).toBe('partial');
      expect(state.reason).toBe('draft_partial');
      expect(state.partial).toHaveLength(total);
      expect(state.partial!.filter(b=>b.text===null)).toHaveLength(16);
    }
    const gaps=guideLanguageState(guide as never,'es').partial!.filter(b=>b.text===null).map(b=>b.source);
    expect(gaps.filter(b=>b.includes('Spanish product information'))).toHaveLength(3);
  });
});
