import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {renderAt} from './render';
import ClinicalGuides from '../pages/ClinicalGuides';
import links from '../clinical-guides/evidenceLinks.json';

/**
 * ALI-01 a ALI-14 · Isquemia aguda de extremidad del adulto. El cuadro no tenía
 * sección canónica ni guía en la app y su guía europea no es legible desde este
 * entorno. Lo que se comprueba aquí es que la sección nueva existe con su
 * algoritmo siempre visible, que la procedencia queda declarada tal cual (solo la
 * sección 11 de la guía multisociedad de 2024, su corrección sin leer y la guía
 * europea sin leer), que entran los cuatro hallazgos del perfil español y que no
 * se inventa ninguna cifra donde la fuente no la imprime.
 */
const GUIDE='acute-limb-ischemia';
const mod=readFileSync(resolve(process.cwd(),'../clinical/modules/cardiovascular.md'),'utf8');
const sec=mod.slice(mod.indexOf(`## ${GUIDE}`));
const open=(lang='es')=>renderAt(`/guides/${GUIDE}`,[{path:'/guides/:id',element:<ClinicalGuides/>}],lang);
const step=(container:Element,id:string)=>container.querySelector(`[data-ali-step="${id}"]`)!;

describe('ALI-01 a ALI-14 · isquemia aguda de extremidad',()=>{
  it('ALI-01 · la sección canónica existe, está indexada y declara su estado',()=>{
    expect(sec).toContain(`## ${GUIDE}`);
    expect(readFileSync(resolve(process.cwd(),'../clinical/references/module-index.md'),'utf8')).toContain(`| ${GUIDE} | \`modules/cardiovascular.md\` |`);
    expect(readFileSync(resolve(process.cwd(),'../clinical/MODULES.md'),'utf8')).toContain(`| \`${GUIDE}\` | \`modules/cardiovascular.md\` | yellow |`);
    expect(readFileSync(resolve(process.cwd(),'../clinical/references/router.md'),'utf8')).toContain(GUIDE);
  });

  it('ALI-02 · el canon declara qué se leyó y qué no, sin atribuir nada a la guía europea',()=>{
    const b=sec.slice(sec.indexOf('4C-ALI00'),sec.indexOf('4C-ALI01'));
    expect(b).toContain('Section 11 read in full text through PubMed Central');
    expect(b).toContain('European society guideline on acute limb ischaemia remains unread');
    expect(b).toContain('10.1161/CIR.0000000000001329');
    expect(b).toMatch(/correction[\s\S]*no full text available here/);
    expect(b).toContain('was not used as evidence');
    expect(b).toContain('is not universalised');
  });

  it('ALI-03 · las clases y niveles se reproducen tal como los imprime la guía',()=>{
    expect(sec).toContain('COR 1 / LOE A');
    expect(sec).toContain('COR 3: Harm / LOE C-EO');
    expect(sec).toContain('COR 2a / LOE B-NR');
    expect(sec).toContain('COR 1 / LOE C-LD');
    expect(sec).toContain('COR 2b / LOE C-EO');
  });

  it('ALI-04 · la guía no imprime dosis de heparina y el canon lo dice en vez de rellenarla',()=>{
    const b=sec.slice(sec.indexOf('4C-ALI06'),sec.indexOf('4C-ALI07'));
    expect(b).toContain('prints no heparin dose');
    expect(b).toContain('come from the Spanish product information, not from the guideline');
  });

  it('ALI-05 · el mantenimiento de la ficha española se conserva sin unidad de tiempo',()=>{
    const b=sec.slice(sec.indexOf('4C-ALI08'),sec.indexOf('4C-ALI09'));
    expect(b).toContain('no unit of time');
    expect(b).toContain('does not convert, complete or assume the missing denominator');
    expect(b).toContain('no mL/h is derived');
    expect(sec).toContain('18 UI/kg');
    expect(sec).not.toMatch(/18\s?UI\/kg\/h/);
  });

  it('ALI-06 · la contraindicación de endocarditis choca con la causa que la guía manda buscar',()=>{
    const b=sec.slice(sec.indexOf('4C-ALI09'),sec.indexOf('4C-ALI10'));
    expect(b).toContain('acute bacterial endocarditis');
    expect(b).toContain('one of the embolic causes G1 asks to look for');
    expect(b).toContain('The discrepancy is preserved, not resolved');
  });

  it('ALI-07 · la trombólisis no tiene cobertura de ficha española y se dice por qué',()=>{
    const b=sec.slice(sec.indexOf('4C-ALI11'),sec.indexOf('4C-ALI12'));
    expect(b).toContain('Peripheral arterial occlusion is not among them');
    expect(b).toContain('no authorised medicine at all');
    expect(b).toContain('not a reason to withhold revascularisation');
  });

  it('ALI-08 · la rama de trombocitopenia distingue argatrobán de bivalirudina',()=>{
    const b=sec.slice(sec.indexOf('4C-ALI12'),sec.indexOf('4C-ALI13'));
    expect(b).toContain('2 micrograms/kg/min');
    // 29/12/2026, segunda lectura: la ficha imprime además una velocidad inicial reducida para el
    // crítico, la cirugía cardíaca y la hepatopatía moderada, y un máximo y una duración máxima.
    expect(b).toContain('reduced initial rate of 0.5 micrograms/kg/min');
    expect(b).toContain('critically ill patients');
    expect(b).toContain('maximum recommended rate is 10 micrograms/kg/min');
    expect(b).toContain('14 days');
    expect(b).toContain('does not cover this branch');
    expect(b).toContain('not interchangeable');
  });

  it('ALI-09 · no se inventa ningún umbral que la fuente no imprime',()=>{
    expect(sec).toContain('No compartment-pressure threshold in mmHg is printed in these passages and none is invented');
    const b=sec.slice(sec.indexOf('4C-ALI04'),sec.indexOf('4C-ALI05'));
    expect(b).toContain('No lytic agent, dose, concentration or infusion rate is printed in this passage');
  });

  it('ALI-10 · las cifras de la serie se presentan como de la serie, no como probabilidad',()=>{
    const b=sec.slice(sec.indexOf('4C-ALI13'),sec.indexOf('4C-ALI14'));
    expect(b).toContain("that series' figures, not a pretest probability");
  });

  it('ALI-11 · la guía de la app muestra los trece pasos sin formulario ni plegados',async()=>{
    const {container}=await open();
    const scope=container.querySelector('[data-ali-scope="adult-acute-limb-ischemia"]')!;
    expect(scope).toBeTruthy();
    expect(scope.querySelectorAll('[data-ali-step]').length).toBe(13);
    expect(scope.querySelectorAll('details').length).toBe(0);
    expect(scope.querySelectorAll('input,select,button').length).toBe(0);
    for(const id of ['recognition','viability','no-imaging','anticoagulation','heparin-product','heparin-warnings','revascularisation','thrombolysis-window','non-salvageable','fasciotomy','hit-branch','cause','disposition'])
      expect(step(scope,id)).toBeTruthy();
  });

  it('ALI-12 · la app marca las tres discrepancias, el aviso y los huecos',async()=>{
    const {container}=await open();
    const scope=container.querySelector('[data-ali-scope]')!;
    for(const m of ['maintenance-unit-missing','no-spanish-label-cover','bivalirudin-not-indicated','regional-anaesthesia'])
      expect(scope.querySelector(`[data-ali-discrepancy="${m}"]`)).toBeTruthy();
    expect(scope.querySelector('[data-ali-warning="endocarditis-contraindication"]')).toBeTruthy();
    expect(scope.querySelectorAll('[data-ali-gap]').length).toBe(3);
    expect(scope.querySelectorAll('[data-ali-limits]').length).toBe(2);
  });

  it('ALI-13 · la app declara el límite de la fuente y no promete lo que no leyó',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-ali-scope]')!.textContent!;
    expect(text).toContain('su corrección publicada de 2025 no tiene resumen ni texto accesible desde aquí');
    expect(text).toContain('la guía europea de isquemia aguda de extremidad sigue sin leerse');
    expect(text).toContain('no se atribuye aquí ningún grado, figura ni umbral europeo');
    expect(text).toContain('La guía no imprime ninguna dosis, bolo, velocidad ni rango objetivo de heparina en esta sección');
  });

  it('ALI-14 · los enlaces de evidencia existen y apuntan a las fuentes leídas',async()=>{
    const rows=(links as Record<string,string[][]>)[GUIDE]!;
    expect(rows.length).toBe(8);
    expect(rows.filter(row=>row[1]!.includes('cima.aemps.es')).length).toBe(4);
    expect(rows.some(row=>row[1]!.includes('pubmed.ncbi.nlm.nih.gov/38743805'))).toBe(true);
    expect(rows.some(row=>row[1]!.includes('PMC12782132'))).toBe(true);
    expect(rows.some(row=>row[1]!.includes('10.1161/CIR.0000000000001329'))).toBe(true);
    const {container}=await open('pt');
    const scope=container.querySelector('[data-ali-scope]')!;
    expect(scope.querySelectorAll('a[href*="cima.aemps.es"]').length).toBeGreaterThan(0);
    expect(scope.textContent).toContain('Isquemia aguda do membro');
  });
});
