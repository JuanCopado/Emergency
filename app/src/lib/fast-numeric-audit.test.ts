import {afterEach,expect,it} from 'vitest';
import {extractByRules,FORMULA_RULES} from './fastFieldRules';
import {resolveFast} from './fastResolver';
import {clinicalNumber,numericTransport} from './clinicalNumber';
import {clearCaseHandoff,peekCaseHandoff,setCaseHandoff} from './caseMemory';
import i18n from '../i18n';
afterEach(clearCaseHandoff);
it('H5: FAST preserves the unambiguous original before structured transport, including concordant repetitions',()=>{
 const extraction=extractByRules(FORMULA_RULES['cockcroft-gault']!,'Peso 70.1250 kg');
 expect(extraction.values.weight_kg).toBe('70.1250');
 const entry=numericTransport(extraction.values.weight_kg!,{unit:'kg'});
 expect(entry?.origin).toEqual({kind:'validated_text',raw:'70.1250'});
 expect(clinicalNumber(entry!,{unit:'kg'})).toBe(70.125);
 const repeated=extractByRules(FORMULA_RULES['cockcroft-gault']!,'Peso 70.1250 kg. Peso 70.12500 kg.');
 expect(repeated.ambiguities.some(a=>a.field==='weight_kg')).toBe(false);
});
it('H3: a single ambiguous FAST token is pending and exposes both readings; a contradictory observation is not autofilled',()=>{
 const extraction=extractByRules(FORMULA_RULES['cockcroft-gault']!,'Peso 70.125 kg');
 expect(extraction.values.weight_kg).toBe('70.125');
 expect(numericTransport(extraction.values.weight_kg!,{unit:'kg'})).toBeNull();
 const conflicting=extractByRules(FORMULA_RULES['cockcroft-gault']!,'Peso 70.125 kg. Peso 80 kg.');
 expect(conflicting.values.weight_kg).toBeUndefined();
 expect(conflicting.ambiguities.some(a=>a.field==='weight_kg')).toBe(true);
});
it('H5: handoff keeps representation and unit; H1 language change invalidates quantities permanently while retaining the destination',async()=>{
 await i18n.changeLanguage('es');
 const destination=resolveFast('perfusión de noradrenalina. Peso 70.1250 kg',resolveFast('perfusión de noradrenalina. Peso 70.1250 kg').weightOptions[0]).destinations.find(d=>d.handoff?.target==='calculator');
 expect(destination?.handoff?.target).toBe('calculator');
 if(destination?.handoff?.target!=='calculator')throw new Error('Missing handoff');
 expect(destination.handoff.numericEntries?.weight?.origin).toEqual({kind:'validated_text',raw:'70.1250'});
 setCaseHandoff(destination.handoff);expect(peekCaseHandoff('calculator')).not.toBeNull();
 await i18n.changeLanguage('en');expect(peekCaseHandoff('calculator')).toEqual({target:'calculator',drug:'norepinephrine'});
 await i18n.changeLanguage('es');expect(peekCaseHandoff('calculator')).toEqual({target:'calculator',drug:'norepinephrine'});
});
