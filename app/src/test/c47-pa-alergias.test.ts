// C47 «PA tras Alergias»: en texto rápido por líneas, una línea que abre con una constante medida («PA 124/76 mmHg.»)
// tras «Alergias: …» quedaba dentro de alergias como alérgeno «pa 124/76 mmhg». La constante se separa por evidencia
// positiva (etiqueta + valor al inicio); la alergia verdadera y los literales se conservan. Casos SINTÉTICOS.
// Sin cambios de dosis, productos ni guardas. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
import {describe,expect,it} from 'vitest';
import {emptyState,integrate,makeDoc,upsertDoc} from '../clinical-note/integration/engine';
import {episodePlanFacts} from '../treatment-plans/episodePlanFacts';

const note=(text:string)=>integrate(upsertDoc(emptyState(),makeDoc({id:'p',name:'x',kind:'paste',text,scope:'current'})),{quickPasteId:'p'});
const allergyTexts=(text:string)=>note(text).items.filter(i=>i.section==='allergies').map(i=>i.text);
const allergens=(text:string)=>note(text).items.flatMap(i=>i.allergy&&i.allergy.polarity==='allergic'?[i.allergy.name]:[]);
const itemOf=(text:string,literal:string)=>note(text).items.find(i=>i.text===literal);

describe('C47 · constante en línea propia tras «Alergias:»',()=>{
  const cases:[string,string,string,string][]=[
    ['Alergias: alergia a penicilina con exantema.','alergia a penicilina con exantema.','PA 124/76 mmHg.','bp'],
    ['Alergias: penicilina.','penicilina.','TA 124/76 mmHg.','bp'],
    ['Alergias: penicilina.','penicilina.','FC 88 lpm.','hr'],
    ['Alergias: penicilina.','penicilina.','SatO2 96 %.','spo2'],
    ['Alergias: penicilina.','penicilina.','FR 18 rpm.','rr'],
    ['Alergias: penicilina.','penicilina.','Peso 78 kg.','weight'],
  ];
  for(const [head,allergyLiteral,vital,key] of cases)
    it(`${head} / ${vital} → la alergia se conserva y la constante sale de alergias con su hecho`,()=>{
      const text=`Varón de 52 años.\n${head}\n${vital}`;
      expect(allergyTexts(text)).toEqual([allergyLiteral]);
      expect(allergens(text).some(a=>/\d/.test(a))).toBe(false);
      const item=itemOf(text,vital);
      expect(item?.section).not.toBe('allergies');
      expect(item?.allergy).toBeNull();
      expect(item?.facts.some(f=>f.kind==='vital'&&f.key===key)).toBe(true);
    });

  it('«Temperatura 38,2 ºC.» no se parte ni queda como alérgeno; literal íntegro',()=>{
    const text='Varón de 52 años.\nAlergias: penicilina.\nTemperatura 38,2 ºC.';
    expect(allergyTexts(text)).toEqual(['penicilina.']);
    const item=itemOf(text,'Temperatura 38,2 ºC.');
    expect(item?.section).not.toBe('allergies');
    expect(item?.allergy).toBeNull();
  });

  it('cabecera sola «Alergias:» con la alergia en la línea siguiente',()=>{
    const text='Varón de 52 años.\nAlergias:\nPenicilina.\nPA 124/76 mmHg.';
    expect(allergyTexts(text)).toEqual(['Penicilina.']);
    expect(itemOf(text,'PA 124/76 mmHg.')?.section).toBe('vitals');
  });

  it('medicación habitual seguida de PA: el fármaco se conserva y la PA no es un fármaco',()=>{
    const text='Varón de 52 años.\nMedicación habitual: enalapril 10 mg cada 24 h.\nPA 124/76 mmHg.';
    const n=note(text);
    expect(n.items.filter(i=>i.section==='meds').map(i=>i.text)).toEqual(['enalapril 10 mg cada 24 h.']);
    expect(n.items.find(i=>i.text==='PA 124/76 mmHg.')?.section).toBe('vitals');
  });

  it('la PA ya no llega al plan como alergia del episodio',()=>{
    const f=episodePlanFacts({episodeId:'synthetic-C47-pa',sourceRevision:1,
      workspaceText:'Varón de 52 años, 78 kg.\nAlergias: alergia a penicilina con exantema.\nPA 124/76 mmHg.',
      integration:emptyState(),age:'',ageUnit:'years',therapyWeight:'',allergies:'',meds:''});
    expect(f.allergies).toBe('alergia a penicilina con exantema.');
    expect(f.values.sbp).toBe('124');expect(f.values.dbp).toBe('76');
  });
});

describe('C47 · controles: posibles alergias que deben seguir en alergias',()=>{
  for(const [line,name] of [['Látex.','latex'],['Contraste yodado.','contraste yodado'],['NAC.','nac'],['Amoxicilina.','amoxicilina'],['Paracetamol.','paracetamol']] as const)
    it(`«${line}» tras «Alergias: penicilina.» sigue siendo alergia`,()=>{
      const text=`Varón de 52 años.\nAlergias: penicilina.\n${line}`;
      expect(allergyTexts(text)).toContain(line);
      expect(allergens(text)).toContain(name);
    });
  it('alergias y constante en la misma frase (sin salto de línea) siguen separadas',()=>{
    const text='Varón de 52 años. Alergias: penicilina. PA 124/76 mmHg.';
    expect(allergyTexts(text)).toEqual(['penicilina.']);
    expect(itemOf(text,'PA 124/76 mmHg.')?.section).toBe('vitals');
  });
});
