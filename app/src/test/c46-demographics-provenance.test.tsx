import {it,expect,afterEach} from 'vitest';
import {cleanup,fireEvent,screen} from '@testing-library/react';
import {render} from '@testing-library/react';
import {ClinicalNoteDraftProvider,useClinicalNoteDraft} from '../clinical-note/draft';
afterEach(cleanup);
function CaseEditor(){const {draft,setDraft}=useClinicalNoteDraft();return <>
<button onClick={()=>setDraft(d=>({...d,age:'52',ageFromText:'text',sex:'male',demographicsProvenance:{age:{value:52,quote:'52 años',source:'Synthetic'},sex:null}}))}>Apply</button>
<button onClick={()=>setDraft(d=>({...d,workspaceText:'Mujer de 60 años.'}))}>Edit case</button>
<output data-testid="provenance">{JSON.stringify(draft.demographicsProvenance)}</output><output data-testid="age">{draft.age}</output><output data-testid="sex">{draft.sex}</output></>;}
it('revokes the old source citation after a case edit and withdraws the age taken from that text',()=>{
 render(<ClinicalNoteDraftProvider><CaseEditor/></ClinicalNoteDraftProvider>);
 fireEvent.click(screen.getByText('Apply'));
 expect(screen.getByTestId('provenance').textContent).toContain('52 años');
 fireEvent.click(screen.getByText('Edit case'));
 expect(screen.getByTestId('provenance').textContent).toBe('null');
 expect(screen.getByTestId('age').textContent).toBe('');
 expect(screen.getByTestId('sex').textContent).toBe('male');
});

