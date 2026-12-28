import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {renderAt} from './render';
import ClinicalGuides from '../pages/ClinicalGuides';
import links from '../clinical-guides/evidenceLinks.json';
import {guideLanguageState,canonicalBlocks} from '../clinical-guides/guideLanguage';
import guides from '../data/generatedClinicalGuides.json';

/**
 * AN-01 a AN-14 · anafilaxia refractaria y pediátrica. La sección ya tenía la
 * forma refractaria y las bandas pediátricas, y el flujo ya era secuenciado y
 * visible: lo que se comprueba aquí es que el perfil español de producto está
 * en el canon y en el flujo con sus discrepancias y huecos, que la rama
 * refractaria y la de observación dejan de estar plegadas, y que los dos
 * huecos de traducción se declaran en lugar de ocultarse.
 */
const mod=readFileSync(resolve(process.cwd(),'../clinical/modules/infection-respiratory.md'),'utf8');
const section=mod.slice(mod.indexOf('## anaphylaxis'),mod.indexOf('## acute-respiratory-failure'));
const open=(lang='es')=>renderAt('/guides/anaphylaxis',[{path:'/guides/:id',element:<ClinicalGuides/>}],lang);
const step=(container:Element,id:string)=>container.querySelector(`[data-an-step="${id}"]`)!;

describe('AN-01 a AN-14 · anafilaxia, perfil español y algoritmo sin plegar',()=>{
  it('AN-01 · la ampolla española sí tiene indicación de shock anafiláctico',async()=>{
    const {container}=await open();
    const text=step(container,'ampoule').textContent!;
    expect(text).toContain('sí recoge el tratamiento de emergencia del shock anafiláctico, en adultos y en niños');
    expect(section).toContain('the 1 mg/mL Spanish ampoule does carry the indication');
    expect(section).toContain('"tratamiento de emergencia del shock anafilactico", in adults and children');
    // La pauta canónica no se toca.
    expect(section).toContain('RCUK/ERC 2025 adult dose: **500 micrograms IM (0.5 mL)**');
  });

  it('AN-02 · la dosis adulta impresa es 0,3-0,5 mg y admite la vía subcutánea',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-an-discrepancy="adult-dose"]')!.textContent!;
    expect(text).toContain('de 0,3 a 0,5 mg (0,3 a 0,5 ml) por vía IM o subcutánea, y hasta 1 mg en casos graves');
    expect(text).toContain('la ficha admite empezar por 300 y ofrece además la vía subcutánea');
    expect(text).toContain('sin elegir entre ellas');
    expect(section).toContain('**0.3--0.5 mg (0.3--0.5 mL) IM or subcutaneously**');
    expect(section).toContain('rising to 1 mg in severe cases');
  });

  it('AN-03 · la ficha repite a los 15-20 min y el canon a los 5, que prevalece',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-an-discrepancy="repeat-interval"]')!.textContent!;
    expect(text).toContain('repite a los 15 a 20 minutos y después cada 4 horas');
    expect(text).toContain('Prevalece la reevaluación a 5 minutos de la guía');
    expect(text).toContain('nada de aquí autoriza esperar más en la cabecera');
    expect(section).toContain('repetition **after 15--20 minutes and then every 4 hours**');
    expect(section).toContain('Repeat after **5 min** if airway/breathing/circulation problems persist');
  });

  it('AN-04 · la pediatría de la ampolla va por peso y las dos lecturas constan',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-an-discrepancy="paediatric-banding"]')!.textContent!;
    expect(text).toContain('0,01 mg/kg IM o subcutánea, con un máximo de 0,5 mg');
    expect(text).toContain('un niño de 8 años y 25 kg sale a 300 microgramos por banda de edad y a 250 microgramos');
    expect(section).toContain('**0.01 mg/kg IM or subcutaneously to a maximum of 0.5 mg**');
    expect(section).toContain('by weight and not by age band');
    // Las bandas por edad del canon siguen impresas.
    expect(section).toContain('6--12 y **300 micrograms**');
  });

  it('AN-05 · los autoinyectores se dosifican por peso, con su suelo impreso',async()=>{
    const {container}=await open();
    const text=step(container,'autoinjectors').textContent!;
    expect(text).toContain('300 microgramos por encima de 30 kg, 150 microgramos entre 15 y 30 kg');
    expect(text).toContain('sin recomendación por debajo de 7,5 kg salvo amenaza vital y bajo supervisión médica');
    expect(text).toContain('Jext hace la misma excepción por debajo de 15 kg');
    expect(section).toContain('**300 micrograms above 30 kg, 150 micrograms between 15 and 30 kg**');
    expect(section).toContain('**no recommendation below 7.5 kg unless the situation is life-threatening and under medical supervision**');
  });

  it('AN-06 · ninguna pluma baja de 150 microgramos y el lactante va por ampolla',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-an-gap="infant-device"]')!.textContent!;
    expect(text).toContain('no se puede administrar una dosis menor de 150 microgramos');
    expect(text).toContain('remite a otras formas inyectables de adrenalina en niños pequeños');
    expect(text).toContain('Ningún dispositivo cubre al menor de 6 meses');
    expect(section).toContain('**a dose below 150 micrograms cannot be given with the auto-injector**');
    // La vía IM del lactante del canon permanece intacta.
    expect(section).toContain('0.01 mg/kg = 10 micrograms/kg = 0.01 mL/kg of UNDILUTED 1 mg/mL adrenaline');
  });

  it('AN-07 · el autoinyector de 500 microgramos no está comercializado en España',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-an-discrepancy="adult-strength"]')!.textContent!;
    expect(text).toContain('La dosis adulta del autoinyector es de 300 microgramos, no de 500');
    expect(text).toContain('autorizado pero no comercializado en España');
    expect(text).toContain('Es un dato de suministro, no una razón contra los 500 microgramos IM de la guía');
    expect(section).toContain('authorised but **not marketed in Spain**');
    expect(section).toContain('the strongest auto-injector a Spanish patient can actually be given is 300 micrograms');
  });

  it('AN-08 · segunda inyección a los 5-15 min y dos dispositivos siempre encima',async()=>{
    const {container}=await open();
    const text=step(container,'autoinjectors').textContent!;
    expect(text).toContain('una segunda inyección entre 5 y 15 minutos después de la primera');
    expect(text).toContain('dos dispositivos y llevarlos siempre encima');
    expect(section).toContain('**5--15 minutes** after the first');
    expect(section).toContain('**two devices, carried at all times**');
  });

  it('AN-09 · el antihistamínico se indica junto a la adrenalina y después de lo agudo',async()=>{
    const {container}=await open();
    const text=step(container,'adjuncts').textContent!;
    expect(text).toContain('junto con la adrenalina y después de controlar las manifestaciones agudas');
    expect(text).toContain('5 mg por vía IV o IM profunda, con un máximo de 20 mg al día');
    expect(text).toContain('puede causar excitación en niños');
    expect(section).toContain('"conjuntamente con adrenalina y otras medidas necesarias despues de controlar las manifestaciones agudas"');
    expect(section).toContain('**5 mg (one ampoule) IV or by deep IM injection, maximum 20 mg/day**');
  });

  it('AN-10 · la hidrocortisona española sí imprime anafilaxia, con efecto en 2-4 h',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-an-discrepancy="corticosteroid-indication"]')!.textContent!;
    expect(text).toContain('sí imprime el shock anafiláctico y las reacciones de hipersensibilidad con peligro vital');
    expect(text).toContain('el efecto clínico aparece a las 2 a 4 horas');
    expect(text).toContain('ninguna retrasa la adrenalina, la perfusión ni los fluidos');
    expect(section).toContain('**does print anaphylactic shock and immediate life-threatening hypersensitivity, naming angioedema and laryngeal oedema**');
    expect(section).toContain('**not to fall below 25 mg daily**');
    // La regla del canon permanece.
    expect(section).toContain('**Corticosteroids, including hydrocortisone, are not recommended routinely for anaphylaxis in adults or children**');
  });

  it('AN-11 · el glucagón no tiene indicación de anafilaxia y no se añade pauta',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-an-gap="glucagon-unlicensed"]')!.textContent!;
    expect(text).toContain('no imprime ninguna indicación de anafilaxia');
    expect(text).toContain('aquí no se añade ninguna pauta');
    expect(section).toContain('prints **no anaphylaxis indication at all**');
    expect(section).toContain('no regimen is added here');
    // Ninguna dosis de glucagón entra en la sección.
    expect(section).not.toMatch(/glucagon \d/i);
  });

  it('AN-12 · la ficha de la adrenalina avisa de su efecto hipopotasémico',async()=>{
    const {container}=await open();
    const text=container.querySelector('[data-an-warning="hypokalaemia-interaction"]')!.textContent!;
    expect(text).toContain('efecto hipopotasémico potenciado por corticoides, diuréticos, aminofilina y teofilina');
    expect(text).toContain('arritmias por digoxina');
    expect(section).toContain('**hypokalaemic effect potentiated by corticosteroids, diuretics, aminophylline and theophylline**');
  });

  it('AN-13 · la refractaria y la observación ya no están plegadas',async()=>{
    const {container}=await open();
    const flow=container.querySelector('.clinical-flow')!;
    expect(flow.querySelectorAll('details')).toHaveLength(0);
    const refractory=step(container,'refractory');
    expect(refractory.textContent).toContain('Adrenalina 1 mg hasta volumen final de 100 ml con NaCl 0,9 % (10 microgramos/ml)');
    expect(refractory.textContent).toContain('0,5 ml/kg/h');
    expect(step(container,'observation').textContent).toContain('Mínimo 12 h si precisó más de dos dosis');
    // El algoritmo entero se lee sin pulsar nada y sin formulario.
    expect(flow.querySelectorAll('input,select,textarea,button')).toHaveLength(0);
  });

  it('AN-14 · el flujo muestra el perfil español en es y pt con sus fuentes',async()=>{
    const {container}=await open();
    const steps=[...container.querySelectorAll('[data-an-step]')].map(s=>s.getAttribute('data-an-step'));
    expect(steps).toEqual(['refractory','observation','spanish-products','ampoule','autoinjectors','adjuncts']);
    expect(container.querySelector('[data-an-limits]')!.textContent).toContain('un solo lector');
    const urls=new Set((links as Record<string,string[][]>)['anaphylaxis']!.map(row=>row[1]));
    const profile=[...container.querySelectorAll('[data-an-step="ampoule"] a,[data-an-step="autoinjectors"] a,[data-an-step="adjuncts"] a')];
    const cima=profile.map(a=>a.getAttribute('href')!).filter(h=>h.includes('cima.aemps.es'));
    expect(cima).toHaveLength(9);
    expect(new Set(cima).size).toBe(9);
    for(const href of cima) expect(urls).toContain(href);
    const pt=await open('pt');
    expect(pt.container.querySelectorAll('[data-an-step]')).toHaveLength(6);
    expect(pt.container.textContent).toContain('Perfil espanhol de produto');
    const de=await open('de');
    expect(de.container.querySelectorAll('[data-an-step]')).toHaveLength(0);
  });

  it('AN-14 · los dos huecos de traducción se declaran en los idiomas con borrador',async()=>{
    const canonical=(guides as {id:string;sectionBody:string}[]).find(g=>g.id==='anaphylaxis')!;
    const total=canonicalBlocks(canonical.sectionBody).length;
    // El catálogo de esta guía solo tiene español y portugués; los demás idiomas siguen sin borrador.
    expect(guideLanguageState(canonical as never,'de').coverage).toBe('pending');
    for(const lang of ['es','pt']){
      const state=guideLanguageState(canonical as never,lang);
      expect(state.coverage,lang).toBe('partial');
      expect(state.reason).toBe('draft_partial');
      expect(state.partial).toHaveLength(total);
      const gaps=state.partial!.filter(b=>b.text===null);
      expect(gaps).toHaveLength(2);
      for(const gap of gaps) expect(gap.source).toContain('Spanish product information');
    }
    expect(guideLanguageState(canonical as never,'en').coverage).toBe('complete');
  });
});
