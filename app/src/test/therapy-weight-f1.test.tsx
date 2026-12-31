import {cleanup,fireEvent,screen,within} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import ClinicalNote from '../pages/ClinicalNote';
import {ClinicalNoteDraftProvider,useClinicalNoteDraft} from '../clinical-note/draft';
import * as api from '../clinical-note/api';
import {THERAPY_COPY} from '../clinical-note/therapyCopy';
import {LANGUAGES} from '../i18n';
import numericCopy from '../i18n/numericInput.json';
import {renderAt} from './render';

// Synthetic age/privacy setup only. Weight is entered through the real note
// control and its connected generation guard, not through a test setter.
function SyntheticEpisode(){
 const {draft,setDraft}=useClinicalNoteDraft();
 return <><button onClick={()=>setDraft(s=>({...s,age:'40',chief:'SYNTHETIC F1',privacyAck:true,therapyAllergiesReviewed:true}))}>SYNTHETIC F1 SETUP</button>
 <output data-testid="f1-intent">{JSON.stringify(draft.noteNumericEntries?.therapyWeight??null)}</output>
 <output data-testid="f1-context">{JSON.stringify({age:draft.age,privacyAck:draft.privacyAck,weight:draft.therapyWeight})}</output></>;
}
beforeEach(()=>{localStorage.clear();sessionStorage.clear();vi.spyOn(api,'getTherapyCatalog').mockResolvedValue({modules:[]});vi.spyOn(api,'generateTherapeuticFlow').mockRejectedValue(new Error('Unexpected request in pending-weight control'));});
afterEach(()=>{cleanup();vi.restoreAllMocks();});

it.each(LANGUAGES)('F1 $code: note weight states show the reason without clipping or selecting',async({code})=>{
 await renderAt('/clinical-note',[{path:'/clinical-note',element:<ClinicalNoteDraftProvider><ClinicalNote/><SyntheticEpisode/></ClinicalNoteDraftProvider>}],code);
 fireEvent.click(screen.getByRole('button',{name:'SYNTHETIC F1 SETUP'}));
 fireEvent.click(screen.getByTestId('note-tab-plan'));
 const c=THERAPY_COPY[code as keyof typeof THERAPY_COPY]??THERAPY_COPY.en;
 const text=numericCopy[code as keyof typeof numericCopy];
 const input=screen.getByRole('textbox',{name:c.weight});
 const panel=within(screen.getByTestId('therapeutic-plan-panel'));
 fireEvent.change(panel.getByRole('textbox',{name:c.diagnosis}),{target:{value:'SYNTHETIC F1'}});
 for(const raw of ['0.999','1','180','180.001','','1.250']){
  fireEvent.change(input,{target:{value:raw}});
  expect(input).toHaveValue(raw);
  const privacy=panel.getByRole('checkbox',{name:c.privacy});
  expect(privacy).not.toBeChecked();
  expect(panel.getByRole('button',{name:c.suggest})).toBeDisabled();
  fireEvent.click(privacy);
  expect(privacy).toBeChecked();
  const invalid=['0.999','180.001','1.250'].includes(raw);
  const warning=screen.queryByTestId('therapy-weight-domain');
  if(invalid){
   expect(warning).toBeVisible();
   expect(warning).toHaveTextContent('1–180 kg');
   expect(warning).toHaveTextContent(text[6]??'MISSING_F1_TRANSLATION');
   expect(panel.getByRole('button',{name:c.suggest})).toBeDisabled();
   expect(api.generateTherapeuticFlow).not.toHaveBeenCalled();
  }else{
   expect(warning).not.toBeInTheDocument();
   if(raw)expect(panel.getByRole('button',{name:c.suggest}),screen.getByTestId('f1-context').textContent??'').toBeEnabled();
  }
 }
 fireEvent.keyDown(input,{key:'Enter'});fireEvent.blur(input);
 expect(panel.getByRole('button',{name:c.suggest})).toBeDisabled();
 expect(screen.getByRole('button',{name:'1250 kg'})).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'1.25 kg'}));
 expect(panel.getByRole('checkbox',{name:c.privacy})).not.toBeChecked();
 expect(panel.getByRole('button',{name:c.suggest})).toBeDisabled();
 fireEvent.click(panel.getByRole('checkbox',{name:c.privacy}));
 expect(panel.getByRole('button',{name:c.suggest})).toBeEnabled();
 expect(JSON.parse(screen.getByTestId('f1-intent').textContent!)).toMatchObject({whole:'1',fraction:'25',unit:'kg',origin:{raw:'1.250',interpretation:'decimal'}});
 expect(screen.queryByTestId('therapy-weight-domain')).not.toBeInTheDocument();
 expect(panel.getAllByText(text[4]!).length).toBeGreaterThan(0);
});
