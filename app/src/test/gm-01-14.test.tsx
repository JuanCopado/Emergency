import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {renderAt} from './render';
import ClinicalGuides from '../pages/ClinicalGuides';
import links from '../clinical-guides/evidenceLinks.json';

/**
 * GM-01 a GM-14 · Guillain-Barré y crisis miasténica del adulto. Este cuadro no
 * tenía sección canónica ni guía en la app: lo que se comprueba aquí es que la
 * sección nueva existe con su algoritmo secuenciado siempre visible, que la
 * procedencia desigual de las fuentes queda declarada (la guía EAN/PNS 2023 solo
 * se leyó en su resumen), que entran las dos discrepancias materiales del perfil
 * español y que ninguna cifra se inventa donde la fuente no la imprime.
 */
const GUIDE='guillain-barre-and-myasthenic-crisis';
const mod=readFileSync(resolve(process.cwd(),'../clinical/modules/neurologic.md'),'utf8');
const sec=mod.slice(mod.indexOf(`## ${GUIDE}`));
const open=(lang='es')=>renderAt(`/guides/${GUIDE}`,[{path:'/guides/:id',element:<ClinicalGuides/>}],lang);
const step=(container:Element,id:string)=>container.querySelector(`[data-gm-step="${id}"]`)!;

describe('GM-01 a GM-14 · Guillain-Barré y crisis miasténica',()=>{
  it('GM-01 · la sección canónica existe, está indexada y declara su estado',()=>{
    expect(sec).toContain(`## ${GUIDE}`);
    expect(readFileSync(resolve(process.cwd(),'../clinical/references/module-index.md'),'utf8')).toContain(`| ${GUIDE} | \`modules/neurologic.md\` |`);
    expect(readFileSync(resolve(process.cwd(),'../clinical/MODULES.md'),'utf8')).toContain(`| \`${GUIDE}\` | \`modules/neurologic.md\` | yellow |`);
    expect(readFileSync(resolve(process.cwd(),'../clinical/references/router.md'),'utf8')).toContain(GUIDE);
  });

  it('GM-02 · el canon declara que la guía de Guillain-Barré se leyó solo en resumen',()=>{
    const boundary=sec.slice(sec.indexOf('4B-GM00'),sec.indexOf('4B-GM01'));
    expect(boundary).toContain('read only as its structured abstract');
    expect(boundary).toContain('full text is not reachable from this environment');
    expect(boundary).toContain('were read in full text through PubMed Central');
    expect(boundary).toContain('CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false');
    expect(boundary).toContain('candidate profile prepared by another agent for this topic was not used as evidence');
  });

  it('GM-03 · la pauta de inmunoglobulina conserva dosis, días y criterio de marcha',()=>{
    const gm01=sec.slice(sec.indexOf('4B-GM01'),sec.indexOf('4B-GM02'));
    expect(gm01).toContain('0.4 g/kg for 5 days');
    expect(gm01).toContain('within 2 weeks after onset of weakness if unable to walk unaided');
    expect(gm01).toContain('2 to 4 weeks');
  });

  it('GM-04 · el recambio plasmático conserva volumen, sesiones y su ventana distinta',()=>{
    const gm02=sec.slice(sec.indexOf('4B-GM02'),sec.indexOf('4B-GM03'));
    expect(gm02).toContain('12 to 15 L in four to five exchanges over 1 to 2 weeks');
    expect(gm02).toContain('within 4 weeks after onset of weakness');
    expect(gm02).toContain('preserved and not harmonised');
  });

  it('GM-05 · lo recomendado en contra conserva la diferencia de fuerza',()=>{
    const gm03=sec.slice(sec.indexOf('4B-GM03'),sec.indexOf('4B-GM04'));
    expect(gm03).toContain('recommends against a second immunoglobulin course');
    expect(gm03).toContain('recommends against oral corticosteroids and weakly recommends against intravenous corticosteroids');
    expect(gm03).toContain('plasma exchange followed immediately by immunoglobulin');
    expect(gm03).toContain('that difference is preserved');
  });

  it('GM-06 · no se inventan umbrales de las escalas pronósticas ni dosis de analgésicos',()=>{
    const gm04=sec.slice(sec.indexOf('4B-GM04'),sec.indexOf('4B-GM05'));
    const gm05=sec.slice(sec.indexOf('4B-GM05'),sec.indexOf('4B-GM06'));
    expect(gm04).toContain('No dose, route or maximum for these analgesics is printed in the abstract, so none is stated here');
    expect(gm05).toContain("neither score's variables or cut-offs are printed in the abstract");
    expect(gm05).toContain('may be used to withhold ventilatory monitoring');
  });

  it('GM-07 · las definiciones de crisis conservan la clase V y la sonda sin intubación',()=>{
    const gm06=sec.slice(sec.indexOf('4B-GM06'),sec.indexOf('4B-GM07'));
    expect(gm06).toContain('could lead to crisis in the short term (days to weeks)');
    expect(gm06).toContain('MGFA Class V');
    expect(gm06).toContain('requiring intubation or non-invasive ventilation to avoid intubation');
    expect(gm06).toContain('MGFA Class IVB');
  });

  it('GM-08 · el destino y la secuencia del corticoide quedan con su matiz',()=>{
    const gm07=sec.slice(sec.indexOf('4B-GM07'),sec.indexOf('4B-GM08'));
    const gm08=sec.slice(sec.indexOf('4B-GM08'),sec.indexOf('4B-GM09'));
    expect(gm07).toContain('intensive care or step-down unit');
    expect(gm07).toContain('does not print a ventilatory measurement or threshold');
    expect(gm08).toContain('wait several days for plasma exchange or immunoglobulin to have a beneficial effect before starting corticosteroids');
    expect(gm08).toContain('timing option, not a prohibition');
  });

  it('GM-09 · la elección entre recambio e inmunoglobulina conserva comorbilidad y acceso',()=>{
    const gm09=sec.slice(sec.indexOf('4B-GM09'),sec.indexOf('4B-GM10'));
    expect(gm09).toContain('plasma exchange unusable in sepsis');
    expect(gm09).toContain('hypercoagulable states, renal failure or hypersensitivity to immunoglobulin');
    expect(gm09).toContain('peripheral rather than central venous access');
    expect(gm09).toContain('MuSK antibody-positive disease');
  });

  it('GM-10 · el magnesio y el embarazo quedan con su aviso y sin dosis inventada',()=>{
    const gm11=sec.slice(sec.indexOf('4B-GM11'),sec.indexOf('4B-GM12'));
    expect(gm11).toContain('magnesium sulfate is not recommended for management of eclampsia in myasthenia gravis');
    expect(gm11).toContain('intravenous cholinesterase inhibitors may produce uterine contractions');
    expect(gm11).toContain('prints no dose for those alternatives, so none is stated here');
    expect(gm11).toContain('does not change the obstetric management of eclampsia in a patient without myasthenia gravis');
  });

  it('GM-11 · las dos fichas de inmunoglobulina entran con su choque de unidades',()=>{
    const gm13=sec.slice(sec.indexOf('4B-GM13'),sec.indexOf('4B-GM14'));
    expect(gm13).toContain('0.4 g/kg/day for 5 days');
    expect(gm13).toContain('0.3 ml/kg per hour');
    expect(gm13).toContain('ml/kg per MINUTE');
    expect(gm13).toContain('0.01 ml/kg/min is 0.6 ml/kg/h');
    expect(gm13).toContain('factor of 60');
    expect(gm13).toContain('hyperprolinaemia type I or II');
    // 29/12/2026, segunda lectura: la ficha de Flebogamma imprime además un máximo, que faltaba
    // mientras el de Privigen sí estaba, y que no se completa a ojo desde la escala del otro producto.
    expect(gm13).toContain('printed maximum of 0.08 ml/kg/min');
    expect(gm13).toContain('limited to 0.04 ml/kg/min in patients who have had adverse reactions');
  });

  it('GM-12b · la pauta de piridostigmina citada se declara como la del adulto',()=>{
    // 29/12/2026, segunda lectura: la ficha imprime una pauta pediátrica distinta y muy inferior,
    // de modo que la sección de adultos no puede dejar la cifra colgando de «adults and children».
    const gm14=sec.slice(sec.indexOf('4B-GM14'));
    expect(gm14).toContain('The regimen quoted here is the adult one');
    expect(gm14).toContain('different paediatric regimen');
    expect(gm14).toContain('no adult dose is carried across to a child');
  });

  it('GM-12 · falta piridostigmina parenteral y la ficha choca con el consenso',()=>{
    const gm14=sec.slice(sec.indexOf('4B-GM14'));
    expect(gm14).toContain('only marketed pyridostigmine presentation in the Spanish register');
    expect(gm14).toContain('no parenteral pyridostigmine is marketed in the Spanish register');
    expect(gm14).toContain('intramuscular or subcutaneous, not intravenous');
    expect(gm14).toContain('not a reason to escalate inhibitor dose in a patient whose ventilation is failing');
  });

  it('GM-13 · la app muestra los once pasos sin formulario ni desplegables',async()=>{
    for(const lang of ['es','pt']){
      const {container}=await open(lang);
      expect(container.querySelector('[data-gm-scope="adult-neuromuscular-respiratory"]')).not.toBeNull();
      for(const id of ['recognition','surveillance','gbs-treatment','gbs-product','gbs-not-indicated','crisis-definition','crisis-treatment','anticholinesterase','aggravating','checkpoint','disposition'])
        expect(step(container,id),`${lang}/${id}`).not.toBeNull();
      const flow=container.querySelector('[data-gm-scope="adult-neuromuscular-respiratory"]')!;
      expect(flow.querySelectorAll('[data-gm-step]').length).toBe(11);
      expect(flow.querySelector('details')).toBeNull();
      expect(flow.querySelector('input,select,textarea')).toBeNull();
    }
  });

  it('GM-14 · la app marca las discrepancias, el hueco y el límite de lectura',async()=>{
    const {container}=await open();
    expect(container.querySelector('[data-gm-discrepancy="infusion-rate-units"]')!.textContent).toContain('sesenta veces');
    expect(container.querySelector('[data-gm-discrepancy="window-mismatch"]')!.textContent).toContain('no se armoniza');
    expect(container.querySelector('[data-gm-discrepancy="label-vs-consensus"]')!.textContent).toContain('no es motivo para subir la dosis');
    expect(container.querySelector('[data-gm-gap="no-parenteral-pyridostigmine"]')!.textContent).toContain('no hay piridostigmina parenteral');
    expect(container.querySelector('[data-gm-warning="privigen-contraindications"]')!.textContent).toContain('hiperprolinemia');
    const limits=[...container.querySelectorAll('[data-gm-limits]')].map(node=>node.textContent!).join(' ');
    expect(limits).toContain('únicamente en su resumen estructurado');
    expect(limits).toContain('mEGRIS');
    expect(limits).toContain('sin activar ningún perfil');
    const rows=(links as Record<string,string[][]>)[GUIDE]!;
    expect(rows.length).toBe(10);
    expect(rows.filter(row=>row[1]!.includes('cima.aemps.es')).length).toBe(4);
    const html=container.innerHTML;
    for(const row of rows.filter(r=>r[1]!.includes('cima.aemps.es'))) expect(html).toContain(row[1]!);
  });
});
