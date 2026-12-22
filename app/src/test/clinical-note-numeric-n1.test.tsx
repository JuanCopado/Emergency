import {cleanup,fireEvent,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import ClinicalNote from '../pages/ClinicalNote';
import {ClinicalNoteDraftProvider,useClinicalNoteDraft} from '../clinical-note/draft';
import * as api from '../clinical-note/api';
import {renderAt} from './render';
function Probe(){const {draft}=useClinicalNoteDraft();return <output data-testid="numeric-note-state">{JSON.stringify({rows:draft.vitalSets,entries:draft.noteNumericEntries})}</output>;}
afterEach(()=>{cleanup();vi.restoreAllMocks();});
async function open(){vi.spyOn(api,'getTherapyCatalog').mockResolvedValue({modules:[]});await renderAt('/clinical-note',[{path:'/clinical-note',element:<ClinicalNoteDraftProvider><ClinicalNote/><Probe/></ClinicalNoteDraftProvider>}],'pt');fireEvent.click(screen.getByTestId('note-tab-exam'));}
it.each(['12.500','12,5','1e1','0.5','99','  '])('N1: pending GCS %s is never recorded or transmitted',async raw=>{
 await open();fireEvent.change(screen.getByLabelText('GCS'),{target:{value:raw}});fireEvent.click(screen.getByRole('button',{name:'Adicionar constantes'}));
 expect(JSON.parse(screen.getByTestId('numeric-note-state').textContent!).rows).toHaveLength(0);
 expect(screen.getByLabelText('GCS')).toHaveValue(raw);
});
it.each(['12.0','12.00','012'])('C2: GCS %s keeps the source token but sends the resolved canonical integer',async raw=>{
 await open();fireEvent.change(screen.getByLabelText('GCS'),{target:{value:raw}});fireEvent.click(screen.getByRole('button',{name:'Adicionar constantes'}));
 const row=JSON.parse(screen.getByTestId('numeric-note-state').textContent!).rows[0];
 expect(row.gcs).toBe('12');expect(row.numeric_provenance.gcs.origin.raw).toBe(raw);
});
it('N2: recording a set ends its numeric intent before entering a new set',async()=>{
 await open();fireEvent.change(screen.getByLabelText('FC'),{target:{value:'80.500'}});fireEvent.click(screen.getByRole('button',{name:'80.5 bpm'}));fireEvent.click(screen.getByRole('button',{name:'Adicionar constantes'}));
 let state=JSON.parse(screen.getByTestId('numeric-note-state').textContent!);expect(state.entries?.['vital.hr']).toBeUndefined();expect(state.rows[0].numeric_provenance.hr.origin.raw).toBe('80.500');
 fireEvent.change(screen.getByLabelText('FC'),{target:{value:'80.5'}});fireEvent.click(screen.getByRole('button',{name:'Adicionar constantes'}));state=JSON.parse(screen.getByTestId('numeric-note-state').textContent!);expect(state.rows[1].numeric_provenance.hr.origin.raw).toBe('80.5');
});
