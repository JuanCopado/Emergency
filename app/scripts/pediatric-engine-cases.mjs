import {readFileSync} from 'node:fs';

export const cases = [];
const add = (engine, operation, inputs, expected) => cases.push({engine,operation,inputs,expected});
const registry = name => JSON.parse(readFileSync(new URL('../../clinical/qa/'+name+'.json',import.meta.url)));
const weights = [9,10,11,19,20,21];
for (const engine of ['fluid','emergency']) {
  weights.forEach((weight_kg,i)=>{
    const day=[900,1000,1050,1450,1500,1520][i];
    add(engine,'maintenance_ml_day',{weight_kg},day);
    add(engine,'maintenance_ml_h',{weight_kg},day/24);
  });
}
const w={weight_kg:20};
for(const [engine,operation,inputs,expected] of [
  ['fluid','maintenance_ml_h',{...w,fraction:0.5},31.25],
  ['fluid','shock_bolus',{...w,minutes:5},{volume_ml:200,equivalent_ml_h:2400}],
  ['fluid','ors_rehydration',w,{volume_ml:1000,average_ml_h:250}],
  ['fluid','hypernatremia_deficit_rate',{...w,percent_dehydration:6},{deficit_ml:1200,deficit_ml_h:25}],
  ['emergency','volume_for_dose',{total_dose:9,concentration_per_ml:3},3],
  ['emergency','infusion_per_kg_min_ml_h',{...w,dose_per_kg_min:0.1,concentration_per_ml:10},12],
  ['emergency','infusion_per_kg_hour_ml_h',{...w,dose_per_kg_hour:0.1,concentration_per_ml:10},0.2],
  ['emergency','fluid_bolus_ml',w,200],
  ['blood','trauma_rbc_ml',w,200],['blood','stable_rbc_rate_ml_h',w,100],
  ['blood','stable_rbc_ml',{weight_kg:19.9,desired_hb_rise_g_l:20},199],
  ['blood','stable_rbc_ml',{...w,desired_hb_rise_g_l:20},/<20 kg/],
  ['blood','stable_rbc_ml',{weight_kg:19,desired_hb_rise_g_l:20.1},/rise exceeds/],
  ['blood','platelets_ml',{weight_kg:14.9},149],['blood','platelets_ml',{weight_kg:15},/<15 kg/],
  ['blood','ffp_range_ml',w,[200,400]],['blood','cryoprecipitate_range_ml',w,[100,200]],
  ['blood','noncritical_component_rate_range_ml_h',w,[200,400]],
  ['dka','corrected_sodium',{measured_na:135,glucose_mmol_l:15.5},139],
  ['dka','insulin_ml_h',{...w,units_per_kg_h:0.1,concentration_units_ml:1},2],
  ['dka','cerebral_injury_rescue',w,{mannitol_20_percent_ml:50,hypertonic_3_percent_ml:60}],
  ['hypertension','labetalol_ml_h',{...w,dose_mg_kg_h:1,concentration_mg_ml:2},10],
  ['hypertension','hydralazine_ml_h',{...w,dose_mcg_kg_min:2},6],
  ['hypertension','hydralazine_ml_h',{...w,dose_mcg_kg_min:2,concentration_mcg_ml:200},12],
]) add(engine,operation,inputs,expected);
for(const flag of [true,false]){
  add('fluid','gastroenteritis_iv_deficit',{...w,shocked:flag},flag?2000:1000);
  add('emergency','gastroenteritis_deficit_ml',{...w,had_shock:flag},flag?2000:1000);
}
for(const pct of [4,5,6,20,20.1]){
  const inputs={...w,percent_dehydration:pct};
  add('fluid','dehydration_deficit_ml',inputs,pct>20?/implausibly high/:200*pct);
  add('fluid','generic_deficit_48h_plan',inputs,pct>20?/implausibly high/:{first_24h_deficit_ml:Math.min(1000,200*pct),second_24h_deficit_ml:Math.max(0,200*pct-1000)});
}
for(const weight_kg of [49,50,51]) add('fluid','symptomatic_hyponatremia_bolus',{weight_kg},{volume_ml:Math.min(100,2*weight_kg)});
for(const weight_kg of [9,10,11]) add('emergency','weight_based_total',{weight_kg,dose_per_kg:2,max_dose:20},{total_dose:Math.min(20,weight_kg*2),capped:weight_kg>10});
for(const hours_since_burn of [0,7,8,9]) add('burn','burn_plan',{...w,tbsa_percent:100,hours_since_burn},{resuscitation_24h_ml:6000,first_phase_rate_ml_h:[375,3000,0,0][[0,7,8,9].indexOf(hours_since_burn)]});
add('burn','burn_plan',{...w,tbsa_percent:100.1},/<=100/);
for(const [age_years,rate] of [[0,25],[0.99,25],[1,20],[8,20],[8.01,15],[12,15],[12.01,10]]) add('respiratory','ventilation_rate_reference',{age_years},rate);
for(const [weight_kg,flow] of [[11,22],[12,24],[13,24.5],[63,49.5],[64,50],[65,50]]) add('respiratory','hfno_flow_l_min',{weight_kg},flow);

for(const [engine,file] of [['antibiotic','pediatric-antibiotics'],['bolus','pediatric-bolus-medications']]){
  for(const item of registry(file).entries){
    const rates=[item.dose_per_kg,item.dose_per_kg_min,item.dose_per_kg_max].filter(x=>x>0);
    const testWeights=new Set([20]);
    if(item.max_dose) for(const rate of rates) for(const factor of [0.99,1,1.01]) testWeights.add(item.max_dose/rate*factor);
    for(const weight_kg of testWeights){
      const inputs={weight_kg,entry_id:item.id};
      if(item.id==='meningitis-vancomycin-pneumococcal-risk') inputs.postnatal_days=365;
      if(item.id==='sepsis-newborn-community-ceftriaxone'){
        Object.assign(inputs,{postnatal_days:12,corrected_weeks:41,corrected_extra_days:0,receiving_iv_calcium:false});
      }
      if(item.id==='pyelonephritis-ceftriaxone'){
        inputs.age_months=60;
        if(weight_kg>50){
          add(engine,'calculate',inputs,/Peso superior a 50 kg/);
          continue;
        }
      }
      if(item.status==='age_band_only'){
        const rejection=engine==='antibiotic'?/no arithmetic dose stored/:/unsupported registry shape/;
        add(engine,'calculate',inputs,rejection);
        if(engine==='bolus' && (item.dose_unit==='mL/kg' || item.fixed_dose_unit==='inhalations')){
        cases.push({engine,operation:'calculate_with_selected_concentration',inputs:{...inputs,concentration_per_ml:2},unavailableEntry:true,expected:/opción no válida/i});
      } else if(engine==='bolus') add(engine,'calculate_with_selected_concentration',{...inputs,concentration_per_ml:2},rejection);
        continue;
      }
      if(item.dose_automation===false || ['agent_verified_dose_external','source_verified_selection_dose_external'].includes(item.status)){
        add(engine,'calculate',inputs,/external dose source/);continue;
      }
      const doseAt=rate=>Math.min(rate*weight_kg,item.max_dose??Infinity);
      const dose=item.fixed_dose??(item.dose_per_kg!=null?doseAt(item.dose_per_kg):null);
      const expected={id:item.id,dose_unit:item.fixed_dose_unit??item.dose_unit};
      if(engine==='bolus' && !item.fixed_dose_unit) expected.dose_unit=item.dose_unit.replace('/kg','');
      if(dose!==null) expected.dose=dose;
      else expected.dose_range=[doseAt(item.dose_per_kg_min),doseAt(item.dose_per_kg_max)];
      if(dose!==null && item.source_concentration_per_ml) expected.volume_ml=dose/item.source_concentration_per_ml;
      if(item.dose_unit==='mL/kg') expected.volume_ml=dose;
      if(engine==='antibiotic'){
        expected.frequency=item.frequency??null;
        expected.dose_unit=item.id==='febrile-neutropenia-piptazo' ? 'mg de piperacilina por toma' : 'mg por toma';
      }
      add(engine,'calculate',inputs,expected);
      if(engine==='bolus' && (item.dose_unit==='mL/kg' || item.fixed_dose_unit==='inhalations')){
        cases.push({engine,operation:'calculate_with_selected_concentration',inputs:{...inputs,concentration_per_ml:2},unavailableEntry:true,expected:/opción no válida/i});
      } else if(engine==='bolus') add(engine,'calculate_with_selected_concentration',{...inputs,concentration_per_ml:2},dose===null?/single numeric dose/:{...expected,volume_ml:dose/2});
    }
  }
}
for(const item of registry('pediatric-infusion-localization').drugs){
  const testWeights=new Set([20]);
  if(item.max_weight_kg) for(const offset of [-0.1,0,0.1]) testWeights.add(item.max_weight_kg+offset);
  for(const band of item.concentration_bands??[]) if(band.max_weight_kg) for(const offset of [-0.01,0,0.00005,0.0001,0.01]) testWeights.add(band.max_weight_kg+offset);
  for(const weight_kg of testWeights){
    const inputs={drug:item.drug,weight_kg};
    let expected;
    if(!['source_verified','source_verified_with_restriction'].includes(item.status)) expected=/verification is insufficient/;
    else if(weight_kg>item.max_weight_kg && item.max_weight_kg!=null) expected=/exceeds source-verified/;
    else{
      const band=item.concentration_bands?.find(b=>weight_kg>=b.min_weight_kg && (b.max_weight_kg==null || weight_kg<=b.max_weight_kg));
      const concentration=band?.concentration_per_ml??item.final_concentration_per_ml??(item.drug_amount_per_kg*1000*weight_kg/item.final_volume_ml);
      expected=Number.isFinite(concentration)&&concentration>0?{drug:item.drug,concentration_per_ml:concentration,rows:item.dose_ladder.map(dose=>({dose,dose_unit:item.dose_unit,ml_h:dose*weight_kg*(item.dose_unit.endsWith('/min')?60:1)/concentration}))}:/no source-verified concentration band/;
    }
    add('pump','pump_table',inputs,expected);
  }
}

for (const [engine,operation,inputs] of [
  ['emergency','weight_based_total',{weight_kg:20,dose_per_kg:1e308,max_dose:1000}],
  ['fluid','shock_bolus',{weight_kg:1e308}],
  ['blood','ffp_range_ml',{weight_kg:1e308}],
  ['burn','burn_plan',{weight_kg:1e308,tbsa_percent:10}],
  ['dka','cerebral_injury_rescue',{weight_kg:1e308}],
  ['hypertension','hydralazine_ml_h',{weight_kg:1e308,dose_mcg_kg_min:10}],
]) add(engine,operation,inputs,/finite/);

const pyeloBoundaries = [
  [2, 5, /Edad fuera/], [3, 5, [250,400]], [107, 50, [2500,4000]],
  [107, 50.01, /Peso superior/], [108, 49, [2450,3920]], [108, 50, /coinciden dos bandas/],
  [108, 50.01, [1000,2000]], [143, 55, [1000,2000]], [144, 20, [1000,2000]],
  [191, 55, [1000,2000]], [192, 55, /Edad fuera/],
];
for(const [age_months,weight_kg,range] of pyeloBoundaries){
  const inputs={entry_id:'pyelonephritis-ceftriaxone',age_months,weight_kg};
  const expected=Array.isArray(range)?{dose_range:range,dose_unit:'mg por toma'}:range;
  add('antibiotic','calculate',inputs,expected);
}

const neonatalInputs = {entry_id:'sepsis-newborn-community-ceftriaxone',weight_kg:3,
  postnatal_days:27,corrected_weeks:40,corrected_extra_days:1,receiving_iv_calcium:false};
for(const [change, rejection] of [
  [{}, null], [{postnatal_days:0}, null], [{corrected_weeks:41,corrected_extra_days:0}, null],
  [{postnatal_days:28}, /inferior a 28/], [{postnatal_days:-1}, /entero no negativo/],
  [{corrected_weeks:39,corrected_extra_days:6}, /superar 40/], [{corrected_extra_days:0}, /superar 40/],
  [{corrected_extra_days:7}, /0 a 6/], [{receiving_iv_calcium:true}, /perfusión IV de calcio/],
]){
  add('antibiotic','calculate',{...neonatalInputs,...change},rejection ?? {dose:150,dose_unit:'mg por toma'});
}

for(const missingField of ['postnatal_days','corrected_weeks','corrected_extra_days','receiving_iv_calcium']){
  const inputs={...neonatalInputs};
  delete inputs[missingField];
  cases.push({engine:'antibiotic',operation:'calculate',inputs,missingField,expected:'required'});
}

const meningitisVancomycin = {entry_id:'meningitis-vancomycin-pneumococcal-risk',weight_kg:5};
for(const postnatal_days of [0,89,90,91]){
  const expected = postnatal_days===91 ? {dose:75,dose_unit:'mg por toma'} : /pauta individualizada/;
  add('antibiotic','calculate',{...meningitisVancomycin,postnatal_days},expected);
}
cases.push({engine:'antibiotic',operation:'calculate',inputs:meningitisVancomycin,
  missingField:'postnatal_days',expected:'required'});
