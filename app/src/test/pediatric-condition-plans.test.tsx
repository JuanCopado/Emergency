import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PediatricOutpatient from '../pages/PediatricOutpatient';
import { doseDeviceForDisplay } from '../pediatrics/doseDeviceDisplay';
import { carePathways, pathwaySelectionError } from '../pediatrics/conditionPlans';
import { findRegimen, pediatricCatalog } from '../pediatrics/catalog';
import { factsFor, snapshotPlan, type Answers, type Line } from '../pediatrics/batchPlan';
import { renderAt } from './render';

const line = (id: string): Line => ({ regimen: findRegimen(id)!, values: {}, indicated: true });
const context = (lines: Line[]): Answers => {
  const values: Answers = { age_months:'60',actual_weight_kg:'20',allergies_status:'none',active_medications_status:'none' };
  for (const row of lines) for (const gate of factsFor(row.regimen)) values[gate.field] = (gate.required ? gate.equals : !gate.equals) ? 'yes' : 'no';
  return values;
};
afterEach(() => vi.restoreAllMocks());
describe('complete condition plan composition', () => {
  it('separates device eligibility metadata from dose quantities without changing the source', () => {
    const device = { max_age_months: 71, device: '100 microgram/puff pMDI + spacer', puffs: 6 };
    expect(doseDeviceForDisplay(device)).toEqual({ device: device.device, puffs: 6 });
    expect(device.max_age_months).toBe(71);
  });
  it('covers the catalogue through forty source-bound condition plans including common analgesia', () => {
    expect(carePathways).toHaveLength(40);
    const ids = new Set(carePathways.flatMap(plan => plan.slots.flatMap(slot => [...slot.ids])));
    ids.add('paracetamol-pain-fever-home');ids.add('ibuprofen-pain-fever-home');
    expect(ids).toEqual(new Set(pediatricCatalog.regimens.map(regimen => regimen.id)));
    for (const plan of carePathways) {
      expect(plan.care.length).toBeGreaterThanOrEqual(3);
      if (plan.key !== 'pain') expect(plan.sources.length).toBeGreaterThan(0);
    }
  });
  it('projects complementary asthma medicines reciprocally without permitting two steroid alternatives', () => {
    const rows = [line('salbutamol-asthma-discharge-rch'),line('prednisolone-asthma-2to5y')];
    const result = snapshotPlan(rows,context(rows),s=>s,'acute-asthma');
    expect(result[0]!.body.patient).toMatchObject({active_medications:['prednisolone']});
    expect(result[1]!.body.patient).toMatchObject({active_medications:['salbutamol']});
    expect(pathwaySelectionError('acute-asthma',[...rows.map(row=>row.regimen.id),'dexamethasone-asthma-1to11y'])).toMatch(/una sola alternativa/);
    expect(()=>snapshotPlan(rows,context(rows),s=>s)).toThrow(/una sola pauta principal/);
  });
  it('labels sequential ORS phases and excludes the other phase from concurrent medicines only in that pathway', () => {
    const rows = [line('ors-clinical-dehydration-50mlkg4h'),line('ors-post-stool-highrisk-5mlkg'),line('ondansetron-gastroenteritis-initial')];
    const result = snapshotPlan(rows,{...context(rows),age_months:'59'},s=>s,'gastroenteritis');
    expect(result[0]!.stage).toBe('Rehidratación inicial');
    expect(result[1]!.stage).toContain('no simultánea');
    expect(result[0]!.body.patient).toMatchObject({active_medications:['ondansetron']});
    expect(result[1]!.body.patient).toMatchObject({active_medications:['ondansetron']});
    expect((result[2]!.body.patient as {active_medications:string[]}).active_medications).toHaveLength(1);
    expect(()=>snapshotPlan(rows,context(rows),s=>s)).toThrow(/duplicados/);
    expect(pathwaySelectionError('cap',rows.map(row=>row.regimen.id))).toMatch(/no pertenece/);
  });
  it('rejects immediate antibiotic plus anaesthetic ear drops and drugs outside the chosen condition', () => {
    expect(pathwaySelectionError('middle',['amoxicillin-aom','phenazone-lidocaine-aom-pain'])).toMatch(/no se asocian/);
    expect(pathwaySelectionError('acute-asthma',['salbutamol-asthma-discharge-rch','amoxicillin-aom'])).toMatch(/no pertenece/);
  });
  it('can review a supportive-only otitis plan without manufacturing medicines or network requests', async () => {
    const fetch = vi.spyOn(globalThis,'fetch');fetch.mockImplementation(()=>{throw new Error('No drug calculation expected');});
    await renderAt('/pediatrics?plan=otitis',[{path:'/pediatrics',element:<PediatricOutpatient/>}],'es');
    fireEvent.change(screen.getByLabelText('Edad en meses'),{target:{value:'60'}});
    fireEvent.change(screen.getByLabelText('Peso real (kg)'),{target:{value:'20'}});
    fireEvent.change(screen.getByLabelText('Patología o indicación'),{target:{value:'middle'}});
    for (const id of ['paracetamol-pain-fever-home','ibuprofen-pain-fever-home']) {
      const input=document.querySelector<HTMLInputElement>(`input[aria-describedby="family-plan-${id}-description"]`)!;
      expect(input.checked).toBe(true);fireEvent.click(input);
    }
    fireEvent.click(screen.getByRole('checkbox',{name:/He valorado la idoneidad ambulatoria/}));
    fireEvent.click(screen.getByRole('button',{name:'Calcular seleccionados'}));
    await waitFor(()=>expect(screen.getByRole('button',{name:'Validar plan completo'})).toBeEnabled());
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:'Validar plan completo'}));
    expect(screen.getByText('Propuesta revisada en simulación. No constituye una orden ni autoriza el uso clínico.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Peso real (kg)'),{target:{value:'21'}});
    expect(screen.queryByRole('button',{name:'Validar plan completo'})).not.toBeInTheDocument();
  });
});
