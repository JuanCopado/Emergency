import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {renderAt} from './render';
import ClinicalGuides from '../pages/ClinicalGuides';
import links from '../clinical-guides/evidenceLinks.json';

/**
 * AE-01 a AE-14 · asma de riesgo vital y agudización de EPOC. El canon ya tenía
 * la rama de riesgo vital, la ventilación y la monitorización: lo que se
 * comprueba aquí es que el perfil español de producto entra en las dos
 * secciones con sus discrepancias y huecos, y que cada guía muestra un
 * algoritmo secuenciado siempre visible, sin formulario y sin pasos plegados,
 * porque antes solo había un esquema de tres pasos y únicamente en desarrollo.
 */
const mod=readFileSync(resolve(process.cwd(),'../clinical/modules/infection-respiratory.md'),'utf8');
const asthma=mod.slice(mod.indexOf('## acute-severe-asthma'),mod.indexOf('## copd-exacerbation'));
const copd=mod.slice(mod.indexOf('## copd-exacerbation'),mod.indexOf('## life-threatening-hemoptysis'));
const open=(guide:string,lang='es')=>renderAt(`/guides/${guide}`,[{path:'/guides/:id',element:<ClinicalGuides/>}],lang);
const scope=(container:Element,guide:string)=>container.querySelector(`[data-ae-scope="${guide}"]`);
const step=(container:Element,id:string)=>container.querySelector(`[data-ae-step="${id}"]`)!;

describe('AE-01 a AE-14 · asma y EPOC, perfil español y algoritmo visible',()=>{
  it('AE-01 · el salbutamol nebulizado imprime hasta cuatro veces al día',async()=>{
    const {container}=await open('acute-severe-asthma');
    const text=container.querySelector('[data-ae-discrepancy="salbutamol-frequency"]')!.textContent!;
    expect(text).toContain('de 2,5 a 5 mg diluidos, o 10 mg sin diluir');
    expect(text).toContain('hasta cuatro veces al día');
    expect(text).toContain('la diferencia es de frecuencia y no de dosis');
    expect(asthma).toContain('**may be repeated up to 4 times a day**');
    // La pauta canónica de la guía no se toca.
    expect(asthma).toContain('salbutamol 6--10 puffs of 100 micrograms by pMDI/spacer');
  });

  it('AE-02 · el envase de ipratropio se elige entre 250 y 500 microgramos',async()=>{
    const {container}=await open('acute-severe-asthma');
    const text=container.querySelector('[data-ae-discrepancy="ipratropium-vial"]')!.textContent!;
    expect(text).toContain('de 250 y de 500 microgramos');
    expect(text).toContain('el envase se elige y no se da por supuesto');
    expect(asthma).toContain('**250 micrograms**');
    expect(asthma).toContain('**500 micrograms**');
  });

  it('AE-03 · el ipratropio español solo está indicado por encima de 12 años',async()=>{
    const {container}=await open('acute-severe-asthma');
    expect(step(container,'bronchodilators').textContent).toContain('mayores de 12 años');
    expect(asthma).toContain('**in adults and children over 12 years**');
    expect(asthma).toContain('**daily doses above 2 mg must be given only under medical supervision**');
  });

  it('AE-04 · la prednisona española recoge el asma bronquial con 20-90 mg',async()=>{
    const {container}=await open('acute-severe-asthma');
    expect(step(container,'corticosteroid').textContent).toContain('de 20 a 90 mg al día en el adulto');
    expect(asthma).toContain('**20--90 mg/day**');
    expect(asthma).toContain('**0.5--2 mg/kg/day**');
  });

  it('AE-05 · la metilprednisolona imprime 250-500 mg en status asthmaticus',async()=>{
    const {container}=await open('acute-severe-asthma');
    const text=container.querySelector('[data-ae-discrepancy="methylprednisolone-status"]')!.textContent!;
    expect(text).toContain('de 250 a 500 mg en el status asthmaticus');
    expect(text).toContain('sin elegir entre ellas');
    expect(asthma).toContain('**250--500 mg for status asthmaticus**');
    // La regla canónica sigue en su sitio.
    expect(asthma).toContain('Higher IV doses are not routinely superior');
  });

  it('AE-06 · el sulfato de magnesio no tiene indicación de asma en España',async()=>{
    const {container}=await open('acute-severe-asthma');
    const text=container.querySelector('[data-ae-gap="magnesium-offlabel"]')!.textContent!;
    expect(text).toContain('no recoge ninguna indicación de asma');
    expect(text).toContain('nada de esto retrasa el magnesio');
    expect(asthma).toContain('**no asthma indication in Spain**');
    expect(asthma).toContain('so the 2 g IV above is off-label here');
    // La dosis y la aritmética del canon no cambian.
    expect(asthma).toContain('2 g diluted to 100 mL = 20 mg/mL, run at 300 mL/h for 20 minutes');
  });

  it('AE-07 · la aminofilina intravenosa no está comercializada',async()=>{
    const asma=await open('acute-severe-asthma');
    expect(asma.container.querySelector('[data-ae-gap="aminophylline-unavailable"]')!.textContent)
      .toContain('autorizada y no comercializada');
    const epoc=await open('copd-exacerbation');
    expect(epoc.container.querySelector('[data-ae-gap="aminophylline-unavailable"]')!.textContent)
      .toContain('autorizada y no comercializada');
    expect(asthma).toContain('**authorised but not marketed**');
    expect(copd).toContain('**not marketed** in Spain');
  });

  it('AE-08 · el control de mantenimiento y a demanda tiene límites impresos',async()=>{
    const {container}=await open('acute-severe-asthma');
    const text=step(container,'discharge').textContent!;
    expect(text).toContain('no más de 6 inhalaciones de una vez');
    expect(text).toContain('hasta 12 diarias durante un tiempo limitado');
    expect(text).toContain('no a los ciclos agudos de arriba');
    expect(asthma).toContain('**no more than 6 inhalations at once**');
    expect(asthma).toContain('up to **12 a day for a limited period**');
  });

  it('AE-09 · el oxígeno medicinal imprime un suelo del 90 % sin techo',async()=>{
    for(const guide of ['acute-severe-asthma','copd-exacerbation']){
      const {container}=await open(guide);
      const text=container.querySelector('[data-ae-discrepancy="oxygen-target"]')!.textContent!;
      expect(text).toContain('al menos el 90 %');
      expect(text).toContain('0,5 a 2 litros por minuto');
    }
    expect(asthma).toContain('**PaO2 above 60 mmHg or arterial saturation of at least 90%**');
    expect(asthma).toContain('it does not replace the 88--92% range');
    expect(copd).toContain('whose ceiling exists precisely because excess oxygen worsens hypercapnia');
  });

  it('AE-10 · la metilprednisolona no imprime la agudización de EPOC',async()=>{
    const {container}=await open('copd-exacerbation');
    const text=container.querySelector('[data-ae-gap="iv-corticosteroid-copd"]')!.textContent!;
    expect(text).toContain('ninguna indicación de agudización de EPOC');
    expect(text).toContain('no autoriza otro fármaco ni otra dosis');
    expect(copd).toContain('**no COPD exacerbation**');
  });

  it('AE-11 · el asma muestra su algoritmo completo, en orden y sin plegar',async()=>{
    const {container}=await open('acute-severe-asthma');
    const flow=scope(container,'acute-severe-asthma')!;
    expect(flow).not.toBeNull();
    expect(flow.querySelectorAll('details').length).toBe(0);
    const order=[...flow.querySelectorAll('[data-ae-step]')].map(n=>n.getAttribute('data-ae-step'));
    expect(order).toEqual(['recognition','oxygen','bronchodilators','corticosteroid','magnesium','not-indicated','monitoring','discharge']);
    expect(flow.textContent).toContain('siempre visible y sin rellenar ningún formulario');
    expect(flow.textContent).toContain('un solo lector');
  });

  it('AE-12 · la EPOC muestra su algoritmo con la rama de ventilación',async()=>{
    const {container}=await open('copd-exacerbation');
    const flow=scope(container,'copd-exacerbation')!;
    expect(flow.querySelectorAll('details').length).toBe(0);
    const order=[...flow.querySelectorAll('[data-ae-step]')].map(n=>n.getAttribute('data-ae-step'));
    expect(order).toEqual(['recognition','oxygen','bronchodilators','corticosteroid','ventilation','not-indicated','monitoring']);
    expect(step(container,'ventilation').textContent).toContain('pH de 7,35 o menos');
    expect(step(container,'monitoring').textContent).toContain('días 1 a 7');
  });

  it('AE-13 · cada guía enlaza solo sus propias fichas de la AEMPS',async()=>{
    const asma=await open('acute-severe-asthma');
    const aLinks=[...scope(asma.container,'acute-severe-asthma')!.querySelectorAll('a[href*="cima.aemps.es"]')]
      .map(a=>a.getAttribute('href')!);
    expect(new Set(aLinks).size).toBe(9);
    const epoc=await open('copd-exacerbation');
    const cLinks=[...scope(epoc.container,'copd-exacerbation')!.querySelectorAll('a[href*="cima.aemps.es"]')]
      .map(a=>a.getAttribute('href')!);
    expect(new Set(cLinks).size).toBe(7);
    // El magnesio y el control inhalado pertenecen al asma, no a la EPOC.
    expect(cLinks.some(h=>h.includes('78350'))).toBe(false);
    expect(cLinks.some(h=>h.includes('63958'))).toBe(false);
    const rows=links as Record<string,string[][]>;
    expect(rows['acute-severe-asthma']!.filter(r=>r[1]!.includes('cima.aemps.es')).length).toBe(9);
    expect(rows['copd-exacerbation']!.filter(r=>r[1]!.includes('cima.aemps.es')).length).toBe(7);
  });

  it('AE-14 · el perfil aparece en portugués y no en los idiomas sin catálogo',async()=>{
    const pt=await open('acute-severe-asthma','pt');
    expect(scope(pt.container,'acute-severe-asthma')).not.toBeNull();
    expect(scope(pt.container,'acute-severe-asthma')!.textContent).toContain('sempre visível');
    const de=await open('acute-severe-asthma','de');
    expect(scope(de.container,'acute-severe-asthma')).toBeNull();
    const ptCopd=await open('copd-exacerbation','pt');
    expect(scope(ptCopd.container,'copd-exacerbation')).not.toBeNull();
  });
});
