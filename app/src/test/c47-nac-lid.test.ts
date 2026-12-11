// C47 · residual «NAC LID.»: una frase diagnóstica de neumonía tras «Alergias: …» no hereda la sección de alergias ni
// se registra como alergia positiva. Solo sale con evidencia positiva; un alérgeno sin indicio sigue siendo alergia.
// Casos SINTÉTICOS. Sin cambios de dosis, productos ni guardas. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
import {describe,it,expect} from 'vitest';
import {emptyState,integrate,makeDoc,upsertDoc} from '../clinical-note/integration/engine';
import {episodePlanFacts} from '../treatment-plans/episodePlanFacts';

const items=(text:string)=>integrate(upsertDoc(emptyState(),makeDoc({id:'p',name:'x',kind:'paste',text,scope:'current'})),{quickPasteId:'p'}).items;
const allergyTexts=(text:string)=>items(text).filter(i=>i.section==='allergies').map(i=>i.text);
const allergens=(text:string)=>items(text).flatMap(i=>i.allergy?.polarity==='allergic'?[i.allergy.name]:[]);
const factAllergies=(text:string)=>episodePlanFacts({episodeId:'synthetic-C47-nac',sourceRevision:1,workspaceText:text,
  integration:emptyState(),age:'',ageUnit:'years',therapyWeight:'',allergies:'',meds:''}).allergies;

describe('C47 · «NAC LID.» tras una cabecera de alergias', () => {
  it.each([
    ['Alergias: sin alergias conocidas salvo penicilina. NAC LID.','NAC LID.'],
    ['Varón 52 a. Alergias: sin alergias conocidas salvo penicilina. NAC LID.','NAC LID.'],
    ['Alergias: penicilina. NAC LID.','NAC LID.'],
    ['Alergias: penicilina.\nNAC LID.','NAC LID.'],
    ['Alergias: NKDA. Neumonía LID.','Neumonía LID.'],
    ['Alergias: penicilina. Neumonía adquirida en la comunidad.','Neumonía adquirida en la comunidad.'],
    ['Alergias: penicilina. NAV en lóbulo inferior izquierdo.','NAV en lóbulo inferior izquierdo.'],
    ['Alergias: penicilina. Pneumonia LSD.','Pneumonia LSD.'],
  ])('%s → la frase diagnóstica sale de alergias', (text,diagnosis) => {
    expect(allergyTexts(text)).not.toContain(diagnosis);
    expect(allergens(text).some(name=>/\b(?:nac|nav|neumonia|pneumonia)\b/.test(name))).toBe(false);
    expect(items(text).some(i=>i.text===diagnosis)).toBe(true); // el literal se conserva en otra sección
  });
  it('la penicilina real no desaparece', () => {
    expect(allergens('Alergias: sin alergias conocidas salvo penicilina. NAC LID.')).toContain('penicilina');
    expect(factAllergies('Varón 52 a. Alergias: sin alergias conocidas salvo penicilina. NAC LID.')).toBe('sin alergias conocidas salvo penicilina.');
  });
  it('la negación general no se pierde detrás de la frase diagnóstica', () => {
    expect(factAllergies('Alergias: NKDA. Neumonía LID.')).not.toContain('Neumonía');
  });
});

describe('C47 · controles: sin evidencia positiva, la frase sigue siendo alergia', () => {
  it.each([
    ['Alergias: penicilina. Látex.','latex'],
    ['Alergias: penicilina. NAC.','nac'],          // puede ser N-acetilcisteína: no se descarta
    ['Alergias: penicilina. Contraste yodado.','contraste yodado'],
  ])('%s → «%s» sigue como alergia', (text,name) => {
    expect(allergens(text).some(a=>a.includes(name))).toBe(true);
    expect(allergens(text)).toContain('penicilina');
  });
});
