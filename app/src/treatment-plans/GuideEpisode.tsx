import {ClinicalNumericInput} from '../components/ClinicalNumericInput';
import {numericText,numericTransport,type NumericEntry,type ClinicalDecimal} from '../lib/clinicalNumber';
import {parseDecimal} from '../lib/format';
import {isCardiovascularGuide} from './cardiovascularGuides';
import {sncBAllergyHistoryKey} from './sncB';
import {vancomycinReviewIssue,trandateChecks,trandateIssue,noridem,additionalCoverage,isModerate,moderateCheck,adjunctFor,regimens,prophylaxis} from './guideRegimens';
import {SncBControls} from './SncBControls';
import {RegimenDetails} from './RegimenDetails';
import {guideLabels} from './guideLabels';
import {peripheralFields,kclNumericUnits,braunContraindications,checkKclReview,kclProducts} from './kclReview';
import {guideChoices,isVaricealFocus} from './guideInterventions';
import {compareSample,sampleOrigins} from './guidePotassium';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {hasUnlinkedProposal} from './episodePlanDocuments';
import {useClinicalNoteDraft} from '../clinical-note/draft';
import {guideReference,type GuideKey} from './guideReference';
import {pleuralKey,pleuralOptions,pleuralIssue,buildGuideCase,contraindicated,guideBranches,otherAlternatives,pendingScope,reviewReasons} from './guideCase';
import {episodeActionBlocks,type EpisodePlanFacts} from './episodePlanFacts';
import {reviewProjection} from './actionReview';
import {usePlanContext,usePlanReview} from './usePlanReview';
import {GuideIndex,GuidePreview} from './GuideSupplement';
import {guideExtensionNotice,useGuideExpiry} from './guideValidity';
import {EvidenceExtensionNotice} from './EvidenceExtensionNotice';
import EpisodeFactsPanel from './EpisodeFactsPanel';
import PlanActions from './PlanActions';
import {PlanContinuationActions,PlanReviewClosure,PlanTreatments} from './PlanReviewSections';

type Props={id:GuideKey;episode:EpisodePlanFacts;onExit:()=>void};
type Answers=Record<string,'yes'|'no'|undefined>;
type Fields=Record<string,string|boolean|Record<string,ClinicalDecimal>>;

export default function GuideEpisode({id,episode,onExit}:Props){
  const {i18n}=useTranslation();
  const lang=(i18n.resolvedLanguage??'es').split('-')[0]||'es';
  useGuideExpiry(id);
  const doc=guideReference(id);
  const spanish=lang.startsWith('es');
  const labels=guideLabels(lang);
  const unlinked=hasUnlinkedProposal(useClinicalNoteDraft().draft);
  const content=<div lang="es" dir="ltr" className="space-y-4">
    <h1 className="text-2xl font-bold">{doc.title}</h1>
    <p className="rounded-xl border border-warn p-3 font-semibold">Simulación con datos ficticios. Propuesta parcial para revisión médica. No acredita prescripción ni tratamiento realizado. No usar en pacientes.</p>
    <a href="#guide-decision-form" className="underline" onClick={e=>{
      const panel=e.currentTarget.closest('[data-testid="guide-episode"]');
      const form=panel?.querySelector<HTMLElement>('#guide-decision-form');
      if(!form)return;
      e.preventDefault();
      const translation=form.closest('details');
      if(translation&&!translation.open)translation.querySelector('summary')?.focus();
      else {form.focus({preventScroll:true});form.scrollIntoView?.({block:'start'});}
    }}>Ir a la propuesta del episodio</a>
    <GuidePreview key={id} id={id}/>
    <EpisodeFactsPanel episode={episode}/>
    <Link className="btn-ghost inline-block min-h-11" to="/clinical-note">Revisar la historia del episodio</Link>
    <GuideForm id={id} episode={episode} unlinked={unlinked}/>
  </div>;
  return <div className="mx-auto max-w-5xl space-y-4 pb-8" data-testid="guide-episode">
    <button type="button" className="btn-ghost min-h-11" onClick={onExit}>
      {labels.back}
    </button>
    <EvidenceExtensionNotice id={id}/>
    {spanish?content:<section key={lang} lang={lang} dir={lang==='ar'?'rtl':'ltr'} data-translation-status="pending">
      <p role="note" className="rounded-xl border border-warn p-3 font-semibold">
        {labels.original} · {labels.simulation}
      </p>
      {unlinked&&<p role="alert" className="rounded-xl border border-warn p-3 font-semibold">{labels.unlinked}</p>}
      <details>
        <summary>{labels.openEs}</summary>
        {content}
      </details>
    </section>}
  </div>;
}

const clearFirstDose={vanRequest:false,vanConfirmed:false,vanNoAminoglycoside:false,vanPhase:'',vanMgKg:'',
  vanProduct:'',vanDiluent:'',vanPregnancyExcluded:false,vanRenalStable:false};
const neutralScopeReview='He revisado el alcance del cuadro, alergias, medicación, interacciones, función renal, contraindicaciones y datos actuales del caso simulado.';
const genericScopeReview='He revisado el alcance de adulto no gestante, alergias, medicación, interacciones, función renal, contraindicaciones y datos actuales del caso simulado.';

function GuideForm({id,episode,unlinked}:Omit<Props,'onExit'>&{unlinked:boolean}){
  const {draft}=useClinicalNoteDraft();
  const doc=guideReference(id);
  const sources=Object.fromEntries(doc.sources.map(s=>[s.id,s]));
  const [saved,write]=usePlanContext<Fields>(id,{});
  const revision=String(draft.adultPlanRevision);
  const fields:Fields=saved.revision===revision?saved:{};
  const entries=fields.numericEntries&&typeof fields.numericEntries==='object'?fields.numericEntries:{};
  const readNumeric=(field:string,unit:string):NumericEntry=>entries[field]?.unit===unit&&numericText(entries[field]!)===fields[field]?entries[field]!:String(fields[field]??'');
  const writeNumeric=(field:string,value:NumericEntry,unit:string,resets:Fields={})=>{
    const next={...entries},entry=numericTransport(value,{unit});
    if(entry)next[field]=entry;else delete next[field];
    write({...fields,...resets,[field]:numericText(value),numericEntries:next,safety:false,revision});
  };
  const branches=guideBranches(id);
  const selected=branches.find(b=>b.id===fields.branch);
  const checks=selected?.checks??[];
  const neutralScopeGuide=id==='adult-arrhythmias'||id==='adrenal-crisis'||isCardiovascularGuide(id);
  const answers:Answers={};
  checks.forEach((check,i)=>{
    const answer=fields['check'+i];
    if(answer==='yes'||answer==='no')answers[check]=answer;
  });
  const sample={numericEntries:entries,value:String(fields.value??''),unit:String(fields.unit??''),
    lower:String(fields.lower??''),upper:String(fields.upper??''),origin:String(fields.origin??''),
    date:String(fields.date??''),time:String(fields.time??'')};
  const history=episode.reviewLiterals?.length?episode.reviewLiterals:[{text:episode.caseText,document:'Historia'}];
  const observations=id==='potassium-emergencies'?compareSample(history,sample):[];
  // Retain exclusions only within this episode revision. An edit never restores a confirmation.
  const reasons=Object.entries(fields).filter(([field,value])=>field.startsWith('reason:')&&value!=='');
  const exclusions=Object.fromEntries(reasons.filter(([,value])=>value===contraindicated));
  const editSample=(field:string,value:string)=>{
    const next={...entries},raw:Record<string,string>={};
    if(field==='unit')for(const key of ['value','lower','upper']){
      const saved=next[key];if(saved)raw[key]=saved.origin.kind==='decimal_control'?numericText(saved):saved.origin.raw;
      delete next[key];
    }
    write({...sample,...raw,numericEntries:next,...exclusions,[field]:value,branch:selected?.id??'',revision});
  };
  const choices=guideChoices(selected?.id??'');
  const option=choices.find(c=>c.id===fields.option);
  const focus=choices.find(c=>isVaricealFocus(c.id)&&c.id===fields.focus);
  const alternatives=selected?otherAlternatives(id,selected.id,option?.id,focus?.id):[];
  const considered=Object.fromEntries(reasons
    .filter(([field,value])=>value!==contraindicated||choices.some(c=>'reason:'+c.id===field))
    .map(([field,value])=>[field.slice(7),String(value)]));
  const reasonCount=Object.keys(considered).length;
  const severeAssertion:Fields=fields.vanSevereAllergy==='yes'?{vanSevereAllergy:'yes',vanAllergyHistory:String(fields.vanAllergyHistory??'')}:{};
  const selection={numericEntries:entries,
    trandateAirway:String(fields.trandateAirway??''),trandateCardiac:String(fields.trandateCardiac??''),
    ampBase:String(fields.ampBase??''),ampCount:String(fields.ampCount??''),ampDaily:String(fields.ampDaily??''),
    moderate:fields.moderate===true,listeria:fields.listeria===true,resistance:fields.resistance===true,
    vanRequest:fields.vanRequest===true,vanProduct:String(fields.vanProduct??''),vanPhase:String(fields.vanPhase??''),
    vanMgKg:String(fields.vanMgKg??''),vanDiluent:String(fields.vanDiluent??''),vanPregnancyExcluded:fields.vanPregnancyExcluded===true,
    vanRenalStable:fields.vanRenalStable===true,vanNoAminoglycoside:fields.vanNoAminoglycoside===true,
    vanAllergyHistory:String(fields.vanAllergyHistory??''),vanSevereAllergy:String(fields.vanSevereAllergy??''),vanConfirmed:fields.vanConfirmed===true,
    kDiluent:String(fields.kDiluent??''),kVolume:String(fields.kVolume??''),kAmount:String(fields.kAmount??''),kConcentration:String(fields.kConcentration??''),
    kRate:String(fields.kRate??''),kDaily:String(fields.kDaily??''),adjunct:String(fields.adjunct??''),regimen:String(fields.regimen??''),reviewedRegimen:String(fields.reviewedRegimen??''),prophylaxis:fields.prophylaxis===true,
    braunReview:String(fields.braunReview??''),kclReviewedProduct:String(fields.kclReviewedProduct??''),kclDiuresis:String(fields.kclDiuresis??''),
    kclProduct:String(fields.kclProduct??''),kclRenal:String(fields.kclRenal??''),considered,focus:String(fields.focus??''),focusConfirmed:fields.focusReviewed===true,
    option:String(fields.option??''),confirmed:fields.optionReviewed===true,
    pleuralConfirmation:String(fields.pleuralConfirmation??''),side:String(fields.side??''),site:String(fields.site??''),device:String(fields.device??'')};
  const vancomycinIssue=vancomycinReviewIssue(episode.allergies);
  const ampIssue=selection.regimen==='normon-meningitis'?noridem(episode,selection).issue:'';
  const adjunct=selected?.id==='hyper-ecg'&&isModerate(sample)?undefined:adjunctFor(selected?.id??'',selection);
  const profiles=regimens(selected?.id??'',selection);
  const profile=profiles.find(p=>p.id===selection.regimen);
  const renal=checkKclReview(selection);
  const reviseSelection=(field:string,value:string)=>write({...sample,...severeAssertion,branch:selected?.id??'',revision,
    // Keep other documented alternatives, never the old confirmations or a self-exclusion.
    ...Object.fromEntries(reasons.filter(([name,reason])=>
      reason===contraindicated||!['option','focus'].includes(field)||name!=='reason:'+value)),
    ...(field==='kclRenal'?{kclProduct:selection.kclProduct}:{}),
    ...(field==='kclDiuresis'?{kclProduct:selection.kclProduct,kclRenal:selection.kclRenal,kclReviewedProduct:selection.kclProduct}:{}),
    ...(field==='braunReview'?{kclProduct:selection.kclProduct,kclRenal:selection.kclRenal,
      kclDiuresis:selection.kclDiuresis,kclReviewedProduct:selection.kclReviewedProduct}:{}),
    option:selection.option,focus:selection.focus,side:selection.side,
    ...(field==='side'?{}:{site:selection.site,device:selection.device}),[field]:value});
  const technicalKey=pleuralKey(selected?.id??'',selection);
  const plan=buildGuideCase(id,selected?.id??'',answers,episode,sample,selection);
  const blocks=episodeActionBlocks(episode,[...plan.lines]);
  const items=reviewProjection({...plan,primarySource:plan.sourceIds[0]??id},blocks);
  const missing=[...new Set([
    ...plan.missing,...blocks.map(b=>b.reason),
    ...(unlinked?[guideLabels('es').unlinked]:[]),
    ...(!episode.caseText.trim()?['Registrar una historia ficticia antes de vincular actuaciones.']:[]),
    ...(episode.needsReview.length?['Aclarar los datos pendientes en la historia.']:[]),
    ...(draft.therapeuticPlan||draft.adultPlanDocuments?.conflicts.length?['Resolver el plan previo o los cambios en los documentos del episodio.']:[]),
    ...(!selected||checks.some(c=>answers[c]!=='yes')?['Seleccionar una rama y confirmar todos sus criterios.']:[]),
    ...(fields.safety!==true?['Revisar seguridad y alcance de la propuesta.']:[]),
    ...doc.pending.filter(reason=>reason.includes('vencida')),
  ])];
  // The exported text must say that the evidence was not reviewed again.
  const extension=guideExtensionNotice(id,'es');
  const review=usePlanReview(items,missing,episode,{
    condition:id,title:doc.title+' · '+(selected?.label??'Sin rama'),
    revision:'IMP-12 · '+doc.revision+' · '+doc.title+' · '+(selected?.label??'Sin rama')+' · propuesta parcial de simulación, sin prescripción ni administración. No acredita un procedimiento realizado · runtime_allowed=false'+(extension?' · '+extension.text:''),catalogs:['guide'],
  },sources);
  return <div className="space-y-4" data-testid="guide-case-form">
    <section className="card space-y-3 p-4">
      <h2 id="guide-decision-form" tabIndex={-1} className="scroll-mt-32 text-lg font-bold">Propuesta para el episodio</h2>
      <p>La revisión es parcial. Solo se documentan actuaciones y alternativas elegidas. Los tratamientos no seleccionados permanecen en la guía.</p>
      <details>
        <summary>Consultar otras ramas y fichas sin cambiar la propuesta</summary>
        <GuideIndex id={id} episode/>
      </details>
      <p>La rama se elige manualmente. Al cambiarla se invalidan las comprobaciones anteriores.</p>
      {id==='cns-infection'&&selection.vanSevereAllergy==='yes'&&<div role="alert">
        <p>Declaración de alergia grave a vancomicina conservada al cambiar de rama. Conciliarla con la historia actual antes de cerrar. No se ha reescrito la historia.</p>
        <button type="button" className="btn-ghost" onClick={()=>write({...fields,...clearFirstDose,vanSevereAllergy:'',vanAllergyHistory:'',safety:false})}>
          Retirar la declaración de esta propuesta si fue un error. No modifica la historia.</button>
      </div>}
      <label className="block">Rama clínica
        <select className="input" value={selected?.id??''} onChange={e=>write({...sample,...exclusions,...severeAssertion,branch:e.target.value,revision})}>
          <option value="">Sin seleccionar</option>
          {branches.map(b=><option key={b.id} value={b.id}>{b.label}</option>)}
        </select>
      </label>
      {id==='potassium-emergencies'&&<fieldset className="space-y-2 rounded-xl border p-3">
        <legend>Cotejo adicional del potasio actual</legend>
        <p>Transcripción opcional para la simulación. Si se introduce, debe concordar con la rama.
          Verificar siempre la muestra, el contexto y el ECG. No se obtiene el valor del texto libre.</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {(['value','lower','upper'] as const).map((field,i)=><label key={field}>
            {['Potasio medido','Límite inferior del laboratorio','Límite superior del laboratorio'][i]}
            <ClinicalNumericInput retainSourceTextOnUnitChange className="input" aria-label={['Potasio medido','Límite inferior del laboratorio','Límite superior del laboratorio'][i]} scope={`guide:${id}:sample:${field}`} contract={{unit:sample.unit,minimum:'0',exclusiveMinimum:true}} value={readNumeric(field,sample.unit)} onChange={value=>writeNumeric(field,value,sample.unit,{reviewedSample:'',optionReviewed:false,reviewedRegimen:''})}/>
          </label>)}
        </div>
        {['mmol/L','mEq/L'].map(unit=><label key={unit} className="me-4">
          <input type="radio" name="sample-unit" checked={sample.unit===unit} onChange={()=>editSample('unit',unit)}/> {unit}
        </label>)}
        <button type="button" className="btn-ghost" onClick={()=>write({...exclusions,branch:selected?.id??'',revision})}>
          Borrar transcripción y reiniciar revisión
        </button>
        <p>Origen de la muestra</p>
        {sampleOrigins.map(([value,label])=>
          <label key={value} className="me-4"><input type="radio" name="origin" checked={sample.origin===value}
            onChange={()=>editSample('origin',value)}/> {label}</label>)}
        <label className="block">Fecha de muestra<input type="date" className="input" value={sample.date} onChange={e=>editSample('date',e.target.value)}/></label>
        <label className="block">Hora de muestra<input type="time" className="input" value={sample.time} onChange={e=>editSample('time',e.target.value)}/></label>
        <p>Los campos vacíos quedan sin documentar. No se asigna la hora del episodio.</p>
        {observations.map((o,i)=><p key={i} role={o.discrepancy?'alert':'status'}>
          {o.document} · «{o.literal}» · {o.discrepancy?'Conciliar con la transcripción antes de vincular':'Cotejo literal. Comprobar temporalidad y muestra.'}
        </p>)}
      </fieldset>}
      {(['option','focus'] as const).map(field=>{
        const group=choices.filter(c=>isVaricealFocus(c.id)===(field==='focus'));
        if(!group.length)return null;
        const picked=field==='focus'?focus:option;
        const reviewField=field+'Reviewed';
        return <fieldset key={field} className="space-y-2 rounded-xl border p-3" data-guide-options={field}>
        <legend>{selected?.id==='variceal'?(field==='focus'?'Control del foco · localización confirmada':'Vasoactivo · selección manual'):'Alternativa adicional · selección médica opcional'}</legend>
        <p>Selección opcional. Cada cambio retira la revisión. Una contraindicación presente bloquea esa alternativa hasta revisar el motivo.</p>
        {group.map(c=><label key={c.id} className="block">
          <input type="radio" name={'guide-'+field} value={c.id} checked={picked?.id===c.id}
            disabled={considered[c.id]===contraindicated}
            onChange={()=>reviseSelection(field,c.id)}/> {c.label}
          {considered[c.id]===contraindicated&&' · Contraindicación presente'}</label>)}
        {picked&&<>
          <button type="button" className="btn-ghost" onClick={()=>reviseSelection(field,'')}>Retirar alternativa</button>
          {picked.id==='pump'&&<>
            <label className="block">Producto y jurisdicción de KCl IV
              <select className="input" value={selection.kclProduct} onChange={e=>reviseSelection('kclProduct',e.target.value)}>
                <option value="">Sin identificar</option>
                {kclProducts.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            {selection.kclProduct&&<p role="note">{renal.product?.warning}</p>}
            <label className="block">Revisión renal del producto
              <select className="input" disabled={!renal.product?.source} value={selection.kclRenal} onChange={e=>reviseSelection('kclRenal',e.target.value)}>
                <option value="">Pendiente</option>
                <option value="impaired">Función renal disminuida</option>
                <option value="hold">Función incierta o ajuste necesario</option>
                <option value="clear">Función renal conservada sin necesidad de ajuste</option>
              </select>
            </label>
            <label className="block">Diuresis para esta presentación
              <select className="input" disabled={!renal.product?.source||!selection.kclRenal} value={selection.kclDiuresis} onChange={e=>reviseSelection('kclDiuresis',e.target.value)}>
                <option value="">Pendiente</option>
                <option value="postoperative-oliguria">Oliguria postoperatoria</option>
                <option value="low">Diuresis insuficiente, incierta o sin monitorizar</option>
                <option value="verified">Diuresis garantizada y monitorizada, sin oliguria postoperatoria</option>
              </select>
            </label>
            {selection.kclProduct==='es-60354'&&<label className="block">Otras contraindicaciones de Braun
              <select className="input" value={selection.braunReview} disabled={selection.kclDiuresis!=='verified'||selection.kclRenal!=='clear'}
                onChange={e=>reviseSelection('braunReview',e.target.value)}>
                <option value="">Revisión pendiente o información insuficiente</option>
                {braunContraindications.map(([key,label])=><option key={key} value={key}>{label}</option>)}
                <option value="excluded">He descartado todas las demás contraindicaciones de la ficha 60354</option>
              </select>
            </label>}
          </>}
          <label className="block"><input type="checkbox" disabled={picked.id==='pump'&&!!renal.issue} data-confirm-option checked={fields[reviewField]===true}
            onChange={e=>write({...fields,[reviewField]:e.target.checked,adjunct:'',reviewedRegimen:'',safety:false})}/> {picked.confirm}</label>
        </>}
      </fieldset>;
      })}
      {selected&&id==='tension-pneumothorax'&&<fieldset className="space-y-2 rounded-xl border p-3">
        <legend>Técnica prevista · solo simulación</legend>
        <p>Sin estos datos se documentan únicamente la preparación y el rescate. No introducir identificadores.</p>
        {['derecho','izquierdo'].map(side=><label key={side} className="me-4">
          <input type="radio" name="pleural-side" checked={selection.side===side}
            onChange={()=>reviseSelection('side',side)}/> Lado {side}</label>)}
        <label className="block">Sitio anatómico previsto
          <select className="input" value={selection.site} onChange={e=>reviseSelection('site',e.target.value)}>
            <option value="">Seleccionar sitio</option>
            {pleuralOptions(selected.id).sites.map(site=><option key={site}>{site}</option>)}
          </select>
        </label>
        <label className="block">Material o dispositivo previsto
          <select className="input" value={selection.device} onChange={e=>reviseSelection('device',e.target.value)}>
            <option value="">Seleccionar material</option>
            {pleuralOptions(selected.id).devices.map(device=><option key={device}>{device}</option>)}
          </select>
        </label>
        <label className="block"><input type="checkbox" disabled={!technicalKey}
          checked={!!technicalKey&&selection.pleuralConfirmation===technicalKey}
          onChange={e=>reviseSelection('pleuralConfirmation',e.target.checked?technicalKey:'')}/>
          Confirmo la concordancia de técnica, lado, punto anatómico y material según protocolo
          {technicalKey&&' · '+selected.label+' · lado '+selection.side+' · '+selection.site+' · '+selection.device}
        </label>
        <button type="button" className="btn-ghost" onClick={()=>write({...Object.fromEntries(reasons),branch:selected.id,revision})}>Retirar detalle técnico</button>
      </fieldset>}
      {profiles.length>0&&<fieldset className="space-y-2 rounded-xl border p-3" data-regimen>
        <legend>Modalidad prevista · simulación sin prescripción</legend>
        <label>Producto, fase o técnica
          <select className="input" value={selection.regimen}
            onChange={e=>write({...fields,...clearFirstDose,regimen:e.target.value,trandateAirway:'',trandateCardiac:'',kDiluent:'',kVolume:'',moderate:false,ampBase:'',ampDaily:'',ampCount:'',listeria:false,resistance:false,reviewedRegimen:'',adjunct:'',kAmount:'',kConcentration:'',kRate:'',kDaily:'',safety:false})}>
            <option value="">Sin modalidad adicional</option>
            {profiles.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        {profile&&<>
          <RegimenDetails profile={profile}/>
          {profile.trandate&&<fieldset className="space-y-2">
            <legend>Trandate · revisión manual de contraindicaciones · AEMPS 55318 §4.3</legend>
            {trandateChecks.map(([field,label])=><label key={field} className="block">{label}
              <select className="input" value={selection[field]}
                onChange={e=>write({...fields,[field]:e.target.value,reviewedRegimen:'',safety:false})}>
                <option value="">Pendiente o sin datos suficientes</option>
                <option value="present">Alguna presente</option>
                <option value="excluded">Todas descartadas tras revisión</option>
              </select>
            </label>)}
          </fieldset>}
          {profile.product&&peripheralFields.map(([field,label])=><label key={field} className="block">{label}
            <ClinicalNumericInput className="input" aria-label={label} scope={`guide:${id}:${field}`} contract={{unit:kclNumericUnits[field],precision:2,minimum:'0',exclusiveMinimum:true}} value={readNumeric(field,kclNumericUnits[field])}
              onChange={value=>writeNumeric(field,value,kclNumericUnits[field],{reviewedRegimen:'',optionReviewed:false})}/>
          </label>)}
          <label className="block"><input type="checkbox" checked={selection.reviewedRegimen===profile.id}
            disabled={!!profile.trandate&&!!trandateIssue(selection,episode.allergies)||id==='tension-pneumothorax'&&!!pleuralIssue(selected?.id??'',selection)||!!profile.option&&!selection.confirmed||!!profile.eligible&&!profile.eligible(episode,sample)}
            onChange={e=>write({...fields,...clearFirstDose,reviewedRegimen:e.target.checked?profile.id:'',moderate:false,ampBase:'',ampDaily:'',ampCount:'',listeria:false,resistance:false,adjunct:'',safety:false})}/> {profile.check}</label>
        </>}
      </fieldset>}
      {profile?.id.startsWith('shift-')&&isModerate(sample)&&<label className="block">
        <input type="checkbox" disabled={!selection.reviewedRegimen} checked={selection.moderate}
          onChange={e=>write({...fields,moderate:e.target.checked,safety:false})}/> {moderateCheck}
      </label>}
      {profile?.id==='normon-meningitis'&&additionalCoverage.map(p=><fieldset className="rounded-xl border p-3" key={p.id}>
        <legend>{p.label}</legend>
        <RegimenDetails profile={p}/>
        {p.id==='listeria'&&<>
          {([['ampBase','Noridem · pauta habitual antes del ajuste (g/día)'],['ampCount','Noridem · número de dosis al día'],
            ['ampDaily','Noridem · pauta ajustada confirmada (g/día)']] as const).map(([field,label])=>
            field==='ampDaily'&&(parseDecimal(episode.values.crcl??'')??NaN)>30?null:
              <label key={field} className="block">{label}<ClinicalNumericInput className="input" aria-label={label} scope={`guide:${id}:${field}`} contract={{unit:field==='ampCount'?'':'g/day',integer:field==='ampCount',precision:field==='ampCount'?0:3,minimum:'0',exclusiveMinimum:true}}
                disabled={!selection.reviewedRegimen} value={readNumeric(field,field==='ampCount'?'':'g/day')} onChange={value=>writeNumeric(field,value,field==='ampCount'?'':'g/day',{...(field==='ampBase'?{ampDaily:''}:{}),listeria:false})}/></label>)}
          <p aria-live="polite">{ampIssue}</p>
        </>}
        {p.id==='resistance'&&vancomycinIssue&&<p role="alert">{vancomycinIssue}</p>}
        <label><input type="checkbox" disabled={!selection.reviewedRegimen||(p.id==='listeria'?!!ampIssue:!!vancomycinIssue||selection.vanSevereAllergy==='yes')} checked={fields[p.id]===true}
          onChange={e=>write({...fields,[p.id]:e.target.checked,safety:false,
            ...(p.id==='resistance'?clearFirstDose:{})})}/> {p.check}</label>
        {p.id==='resistance'&&<SncBControls selection={selection} allergyHistoryKey={sncBAllergyHistoryKey(episode.allergies,vancomycinIssue)}
          baseReviewed={selection.resistance&&!!selection.reviewedRegimen&&!vancomycinIssue}
          editNumber={value=>writeNumeric('vanMgKg',value,'mg/kg',{vanConfirmed:false})}
          edit={(field,value)=>write({...fields,vanConfirmed:false,safety:false,
            ...(field==='vanPhase'?{vanMgKg:''}:{}),
            ...(field==='vanProduct'?{vanNoAminoglycoside:false}:{}),
            ...(field==='vanRequest'?clearFirstDose:{}),
            ...(field==='vanSevereAllergy'?{...clearFirstDose,vanAllergyHistory:'',...(value==='yes'?{resistance:false}:{})}:{}),
            [field]:value})}/>}
      </fieldset>)}
      {adjunct&&<fieldset className="space-y-2 rounded-xl border p-3" data-adjunct>
        <legend>{adjunct.label}</legend>
        <RegimenDetails profile={adjunct}/>
        <label><input type="checkbox" checked={selection.adjunct===adjunct.id}
          onChange={e=>write({...fields,adjunct:e.target.checked?adjunct.id:'',safety:false})}/> Añadir adyuvante. {adjunct.check}</label>
      </fieldset>}
      {selected?.id==='variceal'&&<fieldset className="space-y-2 rounded-xl border p-3" data-prophylaxis>
        <legend>{prophylaxis.label} · opcional en la propuesta</legend>
        <RegimenDetails profile={prophylaxis}/>
        <label><input type="checkbox" checked={selection.prophylaxis}
          onChange={e=>write({...fields,prophylaxis:e.target.checked,safety:false})}/> Incluir en la simulación. {prophylaxis.check}</label>
      </fieldset>}
      {selected&&<>
        <p role="note" className="border-s-4 border-warn ps-3">{pendingScope[id]}</p>
        <details className="rounded-xl border p-3" data-considered>
          <summary className="font-semibold cursor-pointer">Otras alternativas valoradas · {reasonCount} {reasonCount===1?'documentada':'documentadas'}</summary>
          <p>Solo se guardan los motivos que marques. Elegir una alternativa retira su propio motivo de descarte y conserva los demás. No se añaden pautas de las opciones descartadas. Cambiar de rama o muestra retira los motivos distintos de una contraindicación. Las contraindicaciones presentes se conservan en esta revisión hasta retirar explícitamente el motivo. Una nueva revisión invalida las confirmaciones anteriores.</p>
          {alternatives.map(a=><fieldset key={a.id} className="my-3" data-considered-id={a.id}>
            <legend className="font-semibold">No seleccionada · {a.label}</legend>
            {reviewReasons.filter(r=>r!==contraindicated||choices.some(c=>c.id===a.id)).map(reason=><label className="block" key={reason}>
              <input type="radio" name={'reason:'+a.id} checked={considered[a.id]===reason}
                disabled={considered[a.id]===contraindicated&&reason!==contraindicated}
                onChange={()=>write({...fields,['reason:'+a.id]:reason,safety:false})}/> {reason}
            </label>)}
            {considered[a.id]&&<button type="button" className="btn-ghost" onClick={()=>write({...fields,['reason:'+a.id]:'',safety:false})}>Retirar motivo</button>}
          </fieldset>)}
        </details>
      </>}
      {checks.map((check,i)=><label key={check} className="block">{check}
        <select className="input" data-guide-check={i} value={answers[check]??''}
          onChange={e=>write({...fields,['check'+i]:e.target.value,safety:false})}>
          <option value="">Sin confirmar</option><option value="yes">Sí</option><option value="no">No</option>
        </select>
      </label>)}
      {selected&&<label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" checked={fields.safety===true} onChange={e=>write({...fields,safety:e.target.checked})}/>
        {neutralScopeGuide?neutralScopeReview:genericScopeReview}
      </label>}
    </section>
    <PlanActions actions={items.filter(a=>a.id.startsWith('decision:'))} sources={sources} review={review}/>
    <PlanActions title="Actuaciones iniciales" actions={items.filter(a=>a.id.startsWith('initial:'))} sources={sources} review={review}/>
    {plan.lines.length>0&&<PlanTreatments lines={[...plan.lines]} items={items} omitted={[]} sources={sources} review={review}
      description="Alternativa seleccionada para simulación. No es una orden ni acredita administración." empty="Sin pauta individual."/>}
    <PlanContinuationActions items={items} sources={sources} review={review}/>
    <PlanReviewClosure review={review} count={items.length} missing={missing} partial
      footer="La revisión corresponde solo a las actuaciones mostradas. Editar el caso o la rama invalida la revisión."/>
  </div>;
}
