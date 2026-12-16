import {sncBAllergyMissing,sncBAllergyNote,sncBAminoglycosideWarning,sncBOffLabel,sncBProducts,type SncBSelection} from './sncB';

type Props = {
  selection:SncBSelection;
  baseReviewed:boolean;
  documentedSevereAllergy:boolean;
  hasSevereAllergyHistory:boolean;
  aminoglycosideSignal:boolean;
  edit:(field:keyof SncBSelection,value:string|boolean)=>void;
};

export function SncBControls({selection:s,baseReviewed,documentedSevereAllergy,hasSevereAllergyHistory,aminoglycosideSignal,edit}:Props){
  const severe=hasSevereAllergyHistory||s.vanSevereAllergy==='yes';
  return <fieldset className="mt-3 space-y-3 rounded-xl border p-3" data-testid="snc-b">
    <legend>Vancomicina · primera dosis manual · España · simulación</legend>
    <p>{sncBOffLabel}</p>
    <label className="block">Alergia grave a vancomicina
      <select className="input" disabled={hasSevereAllergyHistory} value={severe?'yes':s.vanSevereAllergy??''} onChange={e=>edit('vanSevereAllergy',e.target.value)}>
        <option value="">Sin conciliar</option>
        <option value="yes">Alergia grave confirmada</option>
        <option value="no">Alergia grave descartada</option>
      </select>
    </label>
    {severe&&<p role="alert">{documentedSevereAllergy?sncBAllergyNote:sncBAllergyMissing}</p>}
    <label className="block"><input type="checkbox" disabled={!baseReviewed||severe}
      checked={s.vanRequest===true} onChange={e=>edit('vanRequest',e.target.checked)}/> Proponer primera dosis en simulación</label>
    {s.vanRequest&&<div className="space-y-2">
      <label className="block">Producto de vancomicina
        <select className="input" value={s.vanProduct??''} onChange={e=>edit('vanProduct',e.target.value)}>
          <option value="">Seleccionar producto</option>
          {Object.entries(sncBProducts).map(([id,product])=><option key={id} value={id}>{product.name} · AEMPS {id}</option>)}
        </select>
      </label>
      {aminoglycosideSignal&&(s.vanProduct==='85651'||s.vanProduct==='67282')&&<>
        <p role="alert">{sncBAminoglycosideWarning}</p>
        <label className="block"><input type="checkbox" checked={s.vanAminoglycosideReviewed===true}
          onChange={e=>edit('vanAminoglycosideReviewed',e.target.checked)}/> Concilié el aminoglucósido con el equipo tratante y confirmé vigilancia renal y de niveles.</label>
      </>}
      <label className="block">Modalidad de primera dosis
        <select className="input" value={s.vanPhase??''} onChange={e=>edit('vanPhase',e.target.value)}>
          <option value="">Seleccionar modalidad</option>
          <option value="ordinary">Inicial ordinaria · 15–20 mg/kg</option>
          <option value="loading">Carga en paciente gravemente enfermo · 25–30 mg/kg</option>
        </select>
      </label>
      <label className="block">Dosis elegida de vancomicina (mg/kg)
        <input className="input" inputMode="decimal" value={s.vanMgKg??''} onChange={e=>edit('vanMgKg',e.target.value)}/>
      </label>
      <label className="block">Diluyente de vancomicina
        <select className="input" value={s.vanDiluent??''} onChange={e=>edit('vanDiluent',e.target.value)}>
          <option value="">Seleccionar diluyente</option><option value="saline">SF 0,9%</option><option value="glucose">SG 5%</option>
        </select>
      </label>
      {([['vanPregnancyExcluded','Embarazo descartado o no aplicable.'],
        ['vanRenalStable','Función renal conciliada. Anuria, IRA inestable y terapia renal sustitutiva descartadas.'],
        ...(s.vanProduct==='78672'?[['vanNoAminoglycoside','Sin aminoglucósido concomitante para MIP.'] as const]:[]),
        ['vanConfirmed','He revisado preparación, vigilancia y lavado de la vía IV con SF 0,9% antes y después frente a betalactámicos.']] as const)
        .map(([field,label])=><label className="block" key={field}>
          <input type="checkbox" checked={s[field]===true} onChange={e=>edit(field,e.target.checked)}/> {label}
        </label>)}
    </div>}
  </fieldset>;
}
