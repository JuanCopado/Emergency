import {ClinicalNumericInput} from '../components/ClinicalNumericInput';
import type {NumericEntry} from '../lib/clinicalNumber';
import {sncBAllergyNote,sncBOffLabel,sncBProducts,sncBInteractionNote,type SncBSelection} from './sncB';

type Props = {
  selection:SncBSelection;
  baseReviewed:boolean;
  allergyHistoryKey:string;
  editNumber:(value:NumericEntry)=>void;
  edit:(field:keyof SncBSelection,value:string|boolean)=>void;
};

export function SncBControls({selection:s,baseReviewed,allergyHistoryKey,edit,editNumber}:Props){
  return <fieldset className="mt-3 space-y-3 rounded-xl border p-3" data-testid="snc-b">
    <legend>Vancomicina · primera dosis manual · España · simulación</legend>
    <p>{sncBOffLabel}</p>
    <p>Solo con ceftriaxona de base revisada. Su mínimo de 50 kg sigue vigente. Sin mantenimiento programado.</p>
    <label className="block">Alergia grave a vancomicina
      <select className="input" value={s.vanSevereAllergy??''} onChange={e=>edit('vanSevereAllergy',e.target.value)}>
        <option value="">Sin conciliar</option>
        <option value="yes">Alergia grave confirmada</option>
        <option value="no">Alergia grave descartada</option>
      </select>
    </label>
    {s.vanSevereAllergy==='yes'&&<>
      <p role="alert">Alergia grave a vancomicina declarada en la propuesta. Conciliar el antecedente y la reacción en la historia antes de cerrar o exportar. El selector no modifica la historia. {sncBAllergyNote}</p>
      {!allergyHistoryKey&&<p>El literal actual no acredita un antecedente positivo específico conciliado. Una mención negada, incierta o no interpretable no valida este recibo.</p>}
      <label className="block"><input type="checkbox" disabled={!allergyHistoryKey}
        checked={!!allergyHistoryKey&&s.vanAllergyHistory===allergyHistoryKey}
        onChange={e=>edit('vanAllergyHistory',e.target.checked?allergyHistoryKey:'')}/>
        He conciliado la alergia grave a vancomicina, su reacción y gravedad con el literal de la historia actual.</label>
    </>}
    <label className="block"><input type="checkbox" disabled={!baseReviewed||s.vanSevereAllergy!=='no'}
      checked={s.vanRequest===true} onChange={e=>edit('vanRequest',e.target.checked)}/> Proponer primera dosis en simulación</label>
    {s.vanRequest&&<div className="space-y-2">
      <p>{sncBInteractionNote}</p>
      <label className="block">Producto de vancomicina
        <select className="input" value={s.vanProduct??''} onChange={e=>edit('vanProduct',e.target.value)}>
          <option value="">Seleccionar producto</option>
          {Object.entries(sncBProducts).map(([id,product])=><option key={id} value={id}>{product.name} · AEMPS {id}</option>)}
        </select>
      </label>
      <label className="block">Modalidad de primera dosis
        <select className="input" value={s.vanPhase??''} onChange={e=>edit('vanPhase',e.target.value)}>
          <option value="">Seleccionar modalidad</option>
          <option value="ordinary">Inicial ordinaria · 15–20 mg/kg</option>
          <option value="loading">Carga en paciente gravemente enfermo · 25–30 mg/kg</option>
        </select>
      </label>
      <label className="block">Dosis elegida de vancomicina (mg/kg)
        <ClinicalNumericInput className="input" aria-label="Dosis elegida de vancomicina (mg/kg)" scope="snc:vancomycin:mgkg" contract={{unit:'mg/kg',minimum:'0',exclusiveMinimum:true}} value={s.numericEntries?.vanMgKg??s.vanMgKg??''} onChange={editNumber}/>
      </label>
      <label className="block">Diluyente de vancomicina
        <select className="input" value={s.vanDiluent??''} onChange={e=>edit('vanDiluent',e.target.value)}>
          <option value="">Seleccionar diluyente</option><option value="saline">SF 0,9%</option><option value="glucose">SG 5%</option>
        </select>
      </label>
      {([['vanPregnancyExcluded','Embarazo descartado o no aplicable.'],
        ['vanRenalStable','Función renal conciliada. Anuria, IRA inestable y terapia renal sustitutiva descartadas.'],
        ...(s.vanProduct==='78672'?[['vanNoAminoglycoside','Sin aminoglucósido concomitante para MIP.'] as const]:[]),
        ['vanConfirmed','Confirmo el peso corporal total actual, la indicación, los mg/kg y el límite de 2.000 mg. He revisado preparación, vigilancia y lavado de la vía IV con SF 0,9% antes y después frente a betalactámicos. He revisado aminoglucósidos y otros nefrotóxicos/ototóxicos, función renal seriada, niveles y vigilancia auditiva.']] as const)
        .map(([field,label])=><label className="block" key={field}>
          <input type="checkbox" checked={s[field]===true} onChange={e=>edit(field,e.target.checked)}/> {label}
        </label>)}
    </div>}
  </fieldset>;
}
