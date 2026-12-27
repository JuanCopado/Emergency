import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {renderAt} from './render';
import ClinicalGuides from '../pages/ClinicalGuides';
import links from '../clinical-guides/evidenceLinks.json';

/**
 * HPP-01 a HPP-13 · hemorragia posparto. Comprueba que la guía de consulta
 * muestra el algoritmo secuenciado completo sin rellenar ningún formulario,
 * conserva las discrepancias entre fuentes y los huecos de disponibilidad
 * nacional, y no contradice el módulo canónico.
 */
const canon=readFileSync(resolve(process.cwd(),'../clinical/modules/special-populations.md'),'utf8');
const section=canon.slice(canon.indexOf('## obstetric-emergencies'),canon.indexOf('## geriatric-emergencies'));
const open=(lang='es')=>renderAt('/guides/obstetric-emergencies',[{path:'/guides/:id',element:<ClinicalGuides/>}],lang);

describe('HPP-01 a HPP-13 · guía de consulta de hemorragia posparto',()=>{
  it('HPP-01 · imprime los dos criterios diagnósticos con su procedencia y sin fundirlos',async()=>{
    const {container}=await open();
    const step=container.querySelector('[data-pph-step="diagnosis"]')!;
    expect(step.textContent).toContain('300 mL o más junto a cualquier signo hemodinámico anormal');
    expect(step.textContent).toContain('pulso por encima de 100 lpm');
    expect(step.textContent).toContain('índice de choque por encima de 1');
    expect(step.textContent).toContain('500 mL o más');
    expect(step.textContent).toContain('2 primeras horas');
    expect(step.textContent).toContain('menor 500-1000 mL');
    expect(step.textContent).toContain('por encima de 2000 mL');
    expect(step.textContent).toContain('La estimación visual no es fiable');
    expect(section).toContain('>=300 mL together with any abnormal haemodynamic sign');
    expect(section).toContain('minor 500-1000 mL, major above 1000 mL');
  });

  it('HPP-02 · muestra los seis componentes del paquete y el objetivo de 15 minutos',async()=>{
    const {container}=await open();
    const step=container.querySelector('[data-pph-step="motive"]')!;
    for(const item of ['Masaje uterino','Uterotónico','Ácido tranexámico','Fluidos intravenosos','Examen del canal del parto','Escalada de cuidados']){
      expect(step.textContent).toContain(item);
    }
    expect(step.textContent).toContain('15 minutos siguientes al diagnóstico');
    expect(section).toContain('within 15 minutes of diagnosis');
  });

  it('HPP-03 · conserva la secuencia de la atonía en orden y con sus siete pasos',async()=>{
    const {container}=await open();
    const items=[...container.querySelectorAll('[data-pph-step="atony-sequence"] ol > li')].map(li=>li.textContent??'');
    expect(items).toHaveLength(7);
    expect(items[2]).toContain('Oxitocina 5 UI en inyección intravenosa lenta');
    expect(items[3]).toContain('Ergometrina 0,5 mg');
    expect(items[3]).toContain('Contraindicada en hipertensión');
    expect(items[4]).toContain('40 UI en 500 mL de cristaloide isotónico a 125 mL/h');
    expect(items[5]).toContain('Carboprost 0,25 mg intramuscular');
    expect(items[5]).toContain('máximo de ocho dosis');
    expect(items[6]).toContain('Misoprostol 800 microgramos sublinguales');
  });

  it('HPP-03 · mantiene visibles el límite del bolo de oxitocina y la latencia del misoprostol',async()=>{
    const {container}=await open();
    const step=container.querySelector('[data-pph-step="atony-sequence"]')!;
    expect(step.querySelector('[data-pph-warning="oxytocin-bolus"]')?.textContent).toContain('no superar 5 UI');
    expect(step.textContent).toContain('1 a 2,5 h en aumentar el tono uterino');
    expect(section).toContain('must not exceed 5 iu');
    expect(section).toContain('1 to 2.5 h');
  });

  it('HPP-04 y HPP-05 · muestra la pauta española y las dos discrepancias sin promediarlas',async()=>{
    const {container}=await open();
    const step=container.querySelector('[data-pph-step="spanish-products"]')!;
    expect(step.textContent).toContain('5 UI en perfusión intravenosa');
    expect(step.textContent).toContain('5-20 UI en 500 mL');
    expect(step.querySelector('[data-pph-discrepancy="oxytocin-maintenance"]')?.textContent).toContain('no se promedian');
    expect(step.textContent).toContain('0,2 mg por vía intramuscular');
    expect(step.textContent).toContain('cinco dosis en 24 h');
    expect(step.querySelector('[data-pph-discrepancy="ergometrine-dose"]')?.textContent).toContain('menor que los 0,5 mg');
    expect(section).toContain('5-20 IU in 500 mL');
    expect(section).toContain('maximum of five doses in 24 h');
  });

  it('HPP-06, HPP-07 y carbetocina · declara los huecos del perfil español',async()=>{
    const {container}=await open();
    const step=container.querySelector('[data-pph-step="spanish-products"]')!;
    const gap=step.querySelector('[data-pph-gap="injectable-prostaglandin"]')!;
    expect(gap.textContent).toContain('Carboprost y sulprostona no figuran en el registro español');
    expect(gap.textContent).toContain('no es ejecutable en España');
    expect(gap.textContent).toContain('no sustituir otro producto por analogía');
    expect(step.querySelector('[data-pph-gap="misoprostol-offlabel"]')?.textContent).toContain('fuera de ficha en España');
    expect(step.querySelector('[data-pph-gap="carbetocin-prevention-only"]')?.textContent).toContain('solo para la prevención');
    expect(section).toContain('carboprost and sulprostone return no result on the Spanish register');
    expect(section).toContain('off-label use in Spain');
  });

  it('HPP-08 · imprime la pauta de ácido tranexámico y la diferencia con la ficha española',async()=>{
    const {container}=await open();
    const step=container.querySelector('[data-pph-step="tranexamic"]')!;
    expect(step.textContent).toContain('1 g (100 mg/mL) por vía intravenosa a 1 mL por minuto');
    expect(step.textContent).toContain('10 a 20 minutos');
    expect(step.textContent).toContain('dentro de las 3 h del parto');
    expect(step.textContent).toContain('más allá de las 3 h no aporta beneficio');
    expect(step.textContent).toContain('Segunda dosis de 1 g');
    expect(step.textContent).toContain('después de 30 minutos');
    expect(step.textContent).toContain('Para la prevención no está recomendado');
    expect(step.querySelector('[data-pph-discrepancy="txa-label"]')?.textContent).toContain('cada 6 a 8 h');
    expect(step.querySelector('[data-pph-discrepancy="txa-label"]')?.textContent).toContain('ninguna se reescribe como la otra');
    expect(section).toContain('1 g (100 mg/mL) IV at 1 mL per minute');
    expect(section).toContain('every 6 to 8 h');
  });

  it('HPP-09 y HPP-10 · muestra las medidas puente, las cinco condiciones del balón y la prohibición de la gasa',async()=>{
    const {container}=await open();
    const step=container.querySelector('[data-pph-step="mechanical"]')!;
    expect(step.textContent).toContain('compresión aórtica externa');
    expect(step.textContent).toContain('traje antichoque no neumático');
    expect(step.textContent).toContain('cinco condiciones expresas');
    expect(step.querySelector('[data-pph-warning="no-gauze-packing"]')?.textContent).toContain('No se recomienda el taponamiento uterino con gasa');
    const surgery=container.querySelector('[data-pph-step="surgery"]')!;
    expect(surgery.textContent).toContain('Embolización de arteria uterina');
    expect(surgery.textContent).toContain('histerectomía antes que después');
    expect(section).toContain('is NOT recommended');
  });

  it('HPP-11 · conserva los umbrales de hemoderivados y la discrepancia de recuperación celular',async()=>{
    const {container}=await open();
    const step=container.querySelector('[data-pph-step="resuscitation"]')!;
    expect(step.textContent).toContain('hasta 3,5 L de fluidos templados');
    expect(step.textContent).toContain('2 L iniciales de cristaloide isotónico');
    expect(step.textContent).toContain('No usar almidón hidroxietílico');
    expect(step.textContent).toContain('RhD negativo y K negativo');
    expect(step.textContent).toContain('12-15 mL/kg tras 4 unidades');
    expect(step.textContent).toContain('por encima de 2 g/L');
    expect(step.textContent).toContain('75 × 10⁹/L');
    expect(step.querySelector('[data-pph-discrepancy="cell-salvage"]')?.textContent).toContain('No se elige entre ellas');
    expect(section).toContain('fresh frozen plasma 12-15 mL/kg after 4 units of red cells');
    expect(section).toContain('above 2 g/L');
  });

  it('HPP-12 y HPP-13 · separa monitorización por gravedad, destino y hemorragia secundaria',async()=>{
    const {container}=await open();
    const step=container.querySelector('[data-pph-step="monitoring"]')!;
    expect(step.textContent).toContain('una cánula intravenosa de 14 G');
    expect(step.textContent).toContain('cada 15 minutos');
    expect(step.textContent).toContain('dos cánulas periféricas de 14 G');
    expect(step.textContent).toContain('traslado a cuidados intensivos');
    const secondary=container.querySelector('[data-pph-step="secondary"]')!;
    expect(secondary.textContent).toContain('endometritis');
    expect(secondary.textContent).toContain('poco fiable');
    expect(secondary.textContent).toContain('profilaxis antibiótica sistemática en la extracción manual');
  });

  it('no abre formulario ni propuesta individual y declara su ámbito y sus límites',async()=>{
    const {container}=await open();
    const guide=container.querySelector('[data-testid="postpartum-haemorrhage"]')!;
    expect(guide.querySelectorAll('input,select,textarea')).toHaveLength(0);
    const scope=guide.querySelector('[data-pph-scope]')!;
    expect(scope.textContent).toContain('gestantes y puérperas adultas');
    expect(scope.textContent).toContain('sin propuesta individual');
    expect(scope.textContent).toContain('CLINICALLY_PENDING');
    expect(scope.textContent).toContain('runtime_allowed=false');
    const limits=guide.querySelector('[data-pph-limits]')!;
    expect(limits.textContent).toContain('Un solo lector');
    expect(limits.textContent).toContain('perfil portugués');
    expect(limits.textContent).toContain('no se ha leído en primaria');
  });

  it('enlaza cada fuente nueva con su URL registrada y en portugués mantiene el algoritmo',async()=>{
    const ids=['42d024993fc821','dbf8bd0ebb1c4e','9f53b09b28620a','dd9177eb9cd883','a67e4cad1d2f5c','2edd29f0592b94','f434d17300c71d','356af7f8b95707','bdd18ef73a6ab5'];
    const rows=links['obstetric-emergencies'];
    for(const id of ids){
      const row=rows.find(item=>item[0]===id);
      expect(row,'falta la fuente '+id).toBeTruthy();
      expect(row![1]).toMatch(/^https:\/\//);
    }
    const {container}=await open();
    const hrefs=[...container.querySelectorAll('[data-testid="postpartum-haemorrhage"] a')].map(a=>a.getAttribute('href'));
    for(const id of ids){
      expect(hrefs,'enlace ausente para '+id).toContain(rows.find(item=>item[0]===id)![1]);
    }
    const pt=await open('pt');
    const ptGuide=pt.container.querySelector('[data-testid="postpartum-haemorrhage"]')!;
    expect(ptGuide.textContent).toContain('300 mL ou mais');
    expect(ptGuide.textContent).toContain('15 minutos seguintes ao diagnóstico');
    expect(ptGuide.textContent).toContain('Carboprost e sulprostona não constam do registo espanhol');
    expect(ptGuide.querySelectorAll('[data-pph-step]')).toHaveLength(10);
  });

  it('no se muestra en idiomas sin revisión del algoritmo',async()=>{
    const {container}=await open('fr');
    expect(container.querySelector('[data-testid="postpartum-haemorrhage"]')).toBeNull();
  });
});
