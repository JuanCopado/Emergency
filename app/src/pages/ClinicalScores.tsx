import {NumericProvenance} from '../components/NumericProvenance';
import { clinicalNumber, numericTransport, decimalBoundary, numericText, type NumericEntry,type ClinicalDecimal } from '../lib/clinicalNumber';
import { useNumericEntries } from '../lib/useNumericEntries';
import { ClinicalNumericInput } from '../components/ClinicalNumericInput';
import { applicable } from './scoreReviewRules';
import { scoreLabel, wording } from './scoreLanguage';
import { ReviewResult, ReviewNotice } from './ScoreReview';
import ScoreIndex from './ScoreIndex';
import { GbsBands } from './GbsBands';
import scoreText from '../i18n/scoreText.json';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useScopedSearchParams } from '../lib/useScopedSearchParams';
import ClinicalValue from '../components/ClinicalValue';
import { useClinicalUi } from '../i18n/useClinicalUi';
import News2Result from '../components/News2Result';
import { localRevisionHeaders } from '../lib/individualTransport';

import ScoreDocumentInput from '../components/ScoreDocumentInput';
import { NihssAssessmentField, NihssAssessmentIntro } from './NihssAssessment';
import { nihssHelpFor } from './nihss-assessment';
import { news2SpO2ScaleLabel, visibleScoreOptions, withPresentedOptionLabels } from './score-choice-presentation';
import type { Field } from '../lib/score-document';

type Score = {id:string;name:string;use:string;measures:string;version?:string;formula?:string;execution_note?:string;source_url:string;bands?:string[];fields:Field[]};
type Catalog = {revision:string;scores:Score[];total_scales:number;total_formulas:number;evidence:{status:string}};
type Response = {numeric_provenance?:Record<string,ClinicalDecimal>;score_id:string;revision:string;inputs?:Record<string,unknown>;result:Record<string,unknown>;clinical_status:string};
class ScoreServiceError extends Error {}
const base = (import.meta.env.VITE_CLINICAL_NOTE_API_BASE ?? '').replace(/\/$/,'');
async function post<T>(path:string, body:unknown, signal?:AbortSignal):Promise<T> {
  try {
    const response = await fetch(`${base}/api/clinical-scores/${path}`, {method:'POST',headers:{'Content-Type':'application/json',...localRevisionHeaders()},body:JSON.stringify(body),signal,cache:'no-store'});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
    return data;
  } catch (error) { throw new ScoreServiceError(error instanceof Error ? error.message : String(error)); }
}

export default function ClinicalScores({ scoreId, embedded = false }: { scoreId?: string; embedded?: boolean } = {}) {
  const hintPrefix = useId();
  const { t, i18n } = useTranslation();
  const lang=i18n.resolvedLanguage??'es';
  const local=(value:string)=>import.meta.env.DEV?scoreLabel(value,lang):value;
  const textLang=(v:string)=>import.meta.env.DEV&&scoreLabel(v,lang)!==v?lang:import.meta.env.DEV&&lang==='pt'&&Object.hasOwn(scoreText,v)?'pt':'es';
  const [params,setParams] = useScopedSearchParams(embedded, scoreId ? { score: scoreId } : {});
  const [catalog,setCatalog] = useState<Catalog>();
  const [values,setValues] = useState<Record<string,string>>({});
  const [result,setResult] = useState<Response>();
  const [error,setError] = useState('');
  const [sourceError,setSourceError] = useState(false);
  const [busy,setBusy] = useState(false);
  const [mode,setMode] = useState<'manual'|'document'>(() => params.get('mode') === 'document' ? 'document' : 'manual');
  const [resetId,setResetId] = useState(0);
  const serial = useRef(0);
  const resultRef = useRef<HTMLElement>(null);
  const id = params.get('score') || 'news2';
  const numeric = useNumericEntries(`scores:${id}:${mode}`);
  const ui = useClinicalUi();
  const heartNotice = id === 'heart' && <p role="note" data-translation-status="pending">
    <bdi>HEART · EN ({new Intl.DisplayNames([lang], { type: 'language' }).of('en')})</bdi>
    {' · '}{ui('Contenido clínico en el idioma de la fuente; traducción clínica pendiente de revisión.')}
  </p>;
  const extended=import.meta.env.DEV&&catalog?.scores.length===180;
  const tr=wording(lang);
  const score = catalog?.scores.find(s=>s.id===id);
  const clear = () => { setResetId(n=>n+1); serial.current++; setValues({}); setResult(undefined); setError(''); setBusy(false); };
  useEffect(()=>{
    const generation = serial;
    const controller = new AbortController();
    post<Catalog>('catalog',{},controller.signal).then(setCatalog).catch(e=>{if(!controller.signal.aborted){setSourceError(true);setError(String(e.message));}});
    return ()=>{controller.abort();generation.current++;};
  },[]);
  useEffect(()=>{serial.current++;setValues({});setResult(undefined);setError('');setBusy(false);},[id]);
  useEffect(()=>{if(result)resultRef.current?.focus();},[result]);
  function edit(key:string,entry:NumericEntry) {
    numeric.remember(key,entry);
    const value=numericText(entry);
    serial.current++;
    setValues(v=>({...v,[key]:value}));
    setResult(undefined);setError('');setBusy(false);
  }
  async function calculate(event:FormEvent) {
    event.preventDefault();
    if (!catalog || !score) return;
    const version = ++serial.current;
    setResult(undefined);setError('');
    try {
      const inputs:Record<string,unknown> = {};
      for (const f of score.fields) {
        if(extended&&!applicable(score.id,f.key,values))continue;
        const entry = values[f.key] || '';
        const raw = entry;
        if (!raw) { if(f.optional)continue;throw new Error(`${local(f.label)}: ${t('scores.fieldRequired')}`); }
        if (f.type==='choice') {
          const option=f.options?.find(o=>JSON.stringify(o.value)===raw);
          if(!option)throw new Error(`${local(f.label)}: ${t('scores.invalidOption')}`);
          inputs[f.key]=option.value;
        } else {
          const n=clinicalNumber(numeric.entry(f.key,raw,f.unit??''),{unit:f.unit??'',integer:f.integer,...(f.minimum!=null?{minimum:decimalBoundary(f.minimum)}:{}),...(f.maximum!=null?{maximum:decimalBoundary(f.maximum)}:{})});
          if(n===null)throw new Error(`${local(f.label)}: ${t('scores.invalidNumber')}`);
          if(!Number.isFinite(n)||(f.integer&&!Number.isInteger(n))||(f.minimum!=null&&n<f.minimum)||(f.maximum!=null&&n>f.maximum))throw new Error(`${local(f.label)}: ${t('scores.outOfRange')}`);
          const selected=numeric.entry(f.key,raw,f.unit??'');
          inputs[f.key]=numericTransport(selected,{unit:f.unit??'',integer:f.integer,...(f.minimum!=null?{minimum:decimalBoundary(f.minimum)}:{}),...(f.maximum!=null?{maximum:decimalBoundary(f.maximum)}:{})});
        }
      }
      setBusy(true);
      const response=await post<Response>('calculate',{score_id:score.id,revision:catalog.revision,values:inputs});
      if(version!==serial.current)return;
      if(response.score_id!==score.id || response.revision!==catalog.revision)throw new Error(t('scores.wrongResult'));
      setResult(response);
    } catch(e) {if(version===serial.current){setSourceError(e instanceof ScoreServiceError);setError(e instanceof Error?e.message:String(e));}}
    finally {if(version===serial.current)setBusy(false);}
  }
  return <div className="space-y-5">
    {!embedded&&<h1 className="text-2xl font-bold">{t('scores.title')}</h1>}
    {!extended&&<p>{t('scores.scope')}</p>}
    {heartNotice || (!extended&&<p className="text-sm text-muted">{import.meta.env.DEV && (lang==='es'||lang==='pt')?(lang==='pt'?'Formulários traduzidos para revisão. O resultado clínico original pode incluir texto em espanhol.':'Formularios para revisión. Verificar las unidades y la versión antes de interpretar el resultado.'):t('scores.sourceNotice')}</p>)}
    <Link className="inline-flex min-h-11 items-center underline" to="/clinical/clinical-scores-calculators">{t('scores.reference')}</Link>
    {error&&<div role="alert" className="card border-danger p-4 text-danger">{sourceError ? <><p>{t('scores.serviceError')}</p><details><summary>{t('scores.serviceDetails')}</summary><p lang="en">{error}</p></details></> : error}</div>}
    {!catalog&&!error&&<p role="status">{t('scores.loading')}</p>}
    {catalog&&<>
      {extended?<p>{tr("135 escalas y 45 fórmulas · simulación técnica. Traducciones y criterios pendientes de revisión médica.","135 escalas e 45 fórmulas · simulação técnica. Traduções e critérios aguardam revisão médica.","135 scales and 45 formulas · simulation only. Translations and criteria await medical review.","135 个量表及 45 个公式，仅供模拟。翻译和标准待医学审核。")}</p>:<p>{t('scores.summary',{forms:catalog.scores.length,scales:catalog.total_scales,formulas:catalog.total_formulas,status:catalog.evidence.status.toUpperCase()})}</p>}
      {!embedded && import.meta.env.DEV && (lang==='es'||lang==='pt') && <ScoreIndex pt={lang==='pt'} ids={catalog.scores.map(s=>s.id)} local={local} open={score=>{clear();setParams({score});requestAnimationFrame(()=>document.getElementById('score-picker')?.scrollIntoView())}}/>}
      {!embedded&&<label id="score-picker" className="block">{t('scores.score')}<select className="input mt-1" value={id} onChange={e=>{clear();setParams({score:e.target.value});}}>{catalog.scores.map(s=><option key={s.id} value={s.id} lang={textLang(s.name)}>{local(s.name)}</option>)}</select></label>}
      {!score?<p role="alert">{t('scores.unavailable')}</p>:<>
        <section className="card p-4 space-y-2" lang={textLang(score.use)}><h2 className="text-xl font-bold">{local(score.name)}</h2><p>{local(score.measures)}</p><p>{local(score.use)}</p><p>{score.version?local(score.version):score.formula}</p>{score.execution_note&&<p className="text-warn">{local(score.execution_note)}</p>}<a className="inline-flex min-h-11 items-center underline" href={score.source_url} target="_blank" rel="noreferrer" lang={i18n.language}>{t('scores.source')}</a></section>
        {extended&&<ReviewNotice id={id} lang={lang}/>}
        <fieldset className="card p-4"><legend>{t('scores.entry')}</legend>
          {(['manual','document'] as const).map(m=><label key={m} className="me-4 inline-flex min-h-[44px] items-center gap-2"><input type="radio" name="entry" checked={mode===m} onChange={()=>{clear();setMode(m);}}/> {t(m==='manual'?'scores.manual':'scores.document')}</label>)}
        </fieldset>
        {mode==='document'&&<ScoreDocumentInput key={id+resetId} fields={withPresentedOptionLabels(score.id,score.fields)} onPick={edit} onValues={(v,entries)=>{numeric.clear();for(const [key,entry]of Object.entries(entries??{}))numeric.remember(key,entry);serial.current++;setValues(v);setResult(undefined);setError('');setBusy(false);}}/>}
        {extended&&id==='cssrs'?<a className="btn-primary" href={score.source_url} target="_blank" rel="noreferrer">{tr("Abrir C-SSRS oficial","Abrir C-SSRS oficial","Open official C-SSRS","打开官方 C-SSRS")}</a>:<form noValidate onSubmit={e=>void calculate(e)} className="card p-4 space-y-4">
          <p>{t('scores.instructions')}</p>
          {score.id === 'glasgow-blatchford' && score.bands && <GbsBands lang={lang} bands={score.bands} />}
          {score.id === 'nihss' && <NihssAssessmentIntro />}
          <div className="grid gap-4 md:grid-cols-2">{score.fields.filter(f=>!extended||applicable(score.id,f.key,values)).map(f=>{
            const hintId = hintPrefix + '-' + encodeURIComponent(f.key);
            const help = f.type === 'choice' ? nihssHelpFor(score.id, f.key) : undefined;
            if (help) return <NihssAssessmentField key={f.key} field={f} help={help} label={local(f.label) + (f.unit ? ' (' + f.unit + ')' : '')}
              labelLanguage={textLang(f.label)} unrecorded={t('scores.unrecorded')} value={values[f.key] || ''}
              onChange={value=>edit(f.key,value)} requirement={t(f.optional?'scores.optional':'scores.required')}/>;
            return <label key={f.key} className="min-w-0"><span className="label" lang={textLang(f.label)}>{local(f.label)}{f.unit?` (${f.unit})`:''}</span>
            {f.type==='choice'?<select aria-describedby={hintId} data-field={f.key} className="input" value={values[f.key]||''} onChange={e=>edit(f.key,e.target.value)}><option value="">{t('scores.unrecorded')}</option>{visibleScoreOptions(f.options).map(o=>{
              const explanation = news2SpO2ScaleLabel(score.id, f.key, o.value);
              return <option key={JSON.stringify(o.value)} value={JSON.stringify(o.value)} lang={explanation ? 'es' : textLang(o.label)}>{explanation ?? local(o.label)}</option>;
            })}</select>:<ClinicalNumericInput aria-describedby={hintId} aria-label={local(f.label)+(f.unit?` (${f.unit})`:'')} data-field={f.key} className="input" contract={{unit:f.unit??'',integer:f.integer,...(f.minimum!=null?{minimum:decimalBoundary(f.minimum)}:{}),...(f.maximum!=null?{maximum:decimalBoundary(f.maximum)}:{})}} scope={`scores:${id}:${mode}:${f.key}`} value={numeric.entry(f.key,values[f.key]??'',f.unit??'')} onChange={value=>edit(f.key,value)}/>}
            <span id={hintId} className="text-xs text-muted">{t(f.optional?'scores.optional':'scores.required')}{f.type==='number'?` · ${t(f.integer?'scores.integer':'scores.finite')}${f.minimum!=null?` ≥ ${f.minimum}`:''}${f.maximum!=null?` ≤ ${f.maximum}`:''}`:''}</span>
          </label>})}</div>
          <div className="flex gap-2"><button className="btn-primary" disabled={busy} type="submit">{t(busy?'scores.calculating':id==='grace-2'?'scores.validateGrace':'scores.calculate')}</button><button className="btn-ghost" type="button" onClick={clear}>{t('scores.reset')}</button></div>
        </form>}
        {!embedded && id === 'heart' && result?.score_id === id && result.revision === catalog.revision &&
          result.inputs && result.result.status === 'complete' && createPortal(
            <article className="heart-print-sheet">
              <h1>HEART · {t('scores.result')}</h1>
              <strong>{result.clinical_status}</strong>
              {heartNotice}
              <div lang="en" dir="ltr">
                <ClinicalValue value={result.inputs} sourceLanguage="en" />
                <ClinicalValue value={result.result} sourceLanguage="en" />
                <NumericProvenance entries={result.numeric_provenance}/><small>{result.revision}</small>
              </div>
            </article>, document.body)}
        {result&&<section ref={resultRef} tabIndex={-1} aria-label={t('scores.result')} aria-live="polite" className="card p-4 space-y-3">
          <h2 className="text-xl font-bold">{t('scores.result')}</h2>
          <NumericProvenance entries={result.numeric_provenance}/>
          {extended&&id!=='news2'?<ReviewResult data={result.result} lang={lang} use={local(score.use)}/>:<>
          {result.result.total!=null&&<p className="text-3xl font-bold">{t('scores.points',{value:String(result.result.total)})}</p>}
          {typeof result.result.official_calculator==='string'&&<a className="btn-primary" href={result.result.official_calculator} target="_blank" rel="noreferrer">{t('scores.officialGrace')}</a>}
          {result.result.id==='news2'?<News2Result result={result.result}/>:<ClinicalValue value={result.result} sourceLanguage={id==='heart'?'en':'es'}/>}
          <p>{result.clinical_status}</p></>}
        </section>}
      </>}
    </>}
  </div>;
}
