import {fibrinolysisContraindications} from './cardiovascularContraindications';
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {getCanonicalGuide} from '../clinical-guides/canonical';
import {InlineSource} from '../clinical-guides/InlineSource';
import {languageEntry} from '../i18n';
import languageCopy from '../clinical-guides/guideLanguageCopy.json';
import {cardiovascularText,type CardiovascularKey} from './cardiovascularGuides';
import {loadContext} from '../context/reference-context';
import {acsNationalAvailability} from './acsNationalAvailability';

/** Reference-only notices: never offered as branch or option selections. */
export function CardiovascularSupplement({id}:{id:CardiovascularKey}){
  const data=cardiovascularText[id];
  const [original,showOriginal]=useState(false);
  const guide=getCanonicalGuide(id);
  const country=loadContext().value.countryCode;
  const availability=acsNationalAvailability.filter(row=>!country||row.country===country);
  return <section data-cardiovascular-notices={id} className="space-y-4">
    <p data-testid="guide-locale-treatment" data-reason="no_translation" data-coverage="partial" data-translation-status="machine_draft_unreviewed" className="border-s-4 border-warn ps-2">
      TRADUCCIÓN CLÍNICA PENDIENTE · Síntesis en español sin equivalencia clínica verificada. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
    </p>
    {data.warnings.map(row=><aside key={row.id} data-clinical-warning={row.id} className="border-s-4 border-danger ps-2">
      <h3 className="font-bold">{row.title}</h3><p>{row.text}</p>
      <p className="text-xs">Fuente canónica: cardiovascular.md · líneas {row.lines}</p>
    </aside>)}
    {id==='acute-coronary-syndrome'&&<section aria-label="Contraindicaciones de fibrinólisis · listas independientes" className="space-y-3">
      <h3 className="font-bold">Contraindicaciones de fibrinólisis · no fusionar ámbitos</h3>
      {Object.entries(fibrinolysisContraindications).map(([scope,list])=><article key={scope} data-fibrinolysis-scope={scope} className="rounded-xl border p-3">
        <h4 className="font-semibold">{list.source}</h4>
        <h5>Absolutas</h5><ul data-contraindications="absolute" className="list-disc ps-5">{list.absolute.map(text=><li key={text}>{text}</li>)}</ul>
        <h5>Relativas</h5><ul data-contraindications="relative" className="list-disc ps-5">{list.relative.map(text=><li key={text}>{text}</li>)}</ul>
        <p>{list.note}</p><p className="text-xs">cardiovascular.md · línea {scope==='europe'?'31':'32'}</p>
      </article>)}
    </section>}
    <details data-pending-decision-block={id} className="rounded-xl border p-3">
      <summary className="cursor-pointer font-semibold">Pendiente de decisión clínica o de fuente</summary>
      {data.pending.map(row=><section key={row.id} data-pending-point={row.id} className="mt-3">
        <h4 className="font-semibold">{row.title}</h4><p>{row.text}</p>
        <p className="text-xs">cardiovascular.md · líneas {row.lines}</p>
      </section>)}
    </details>
    <details key={country} data-regulatory-block={id} className="rounded-xl border p-3">
      <summary className="cursor-pointer font-semibold">Bloques regulatorios y de producto · consultar</summary>
      {data.regulatory.map(row=><section key={row.id} className="mt-3"><h4>{row.title}</h4><p>{row.text}</p></section>)}
      {id==='acute-coronary-syndrome'&&availability.length>0&&<section data-national-availability className="mt-3 space-y-2">
        <h4 className="font-semibold">Disponibilidad por país · lectura única</h4>
        {(['fibrinolysis','cangrelor'] as const).map(group=><section key={group}>
          <h5>{group==='fibrinolysis'?'Fibrinólisis':'Cangrelor'}</h5>
          <ul>{availability.filter(row=>row.group===group).map(row=><li key={row.text} data-availability-country={row.country}>{row.text}</li>)}</ul>
        </section>)}
      </section>}
    </details>
    <nav className="no-print flex flex-wrap gap-3" aria-label="Herramientas existentes · sin selección">
      <Link className="underline" to="/guides/arrhythmias-cardiac-arrest">Circuitos de reanimación existentes</Link>
      <Link className="underline" to="/acute-medications">Calculadora de medicación aguda existente</Link>
      {id==='acute-coronary-syndrome'&&<>
        <Link className="underline" to="/treatment-plans?guide=adult-cardiac-arrest">Guía de parada adulta</Link>
        <Link className="underline" to="/treatment-plans?guide=cardiogenic-shock">Guía de shock cardiogénico</Link>
      </>}
      <Link className="underline" to="/guides/obstetric-emergencies">Consulta obstétrica paralela cuando corresponda</Link>
    </nav>
    <button type="button" className="no-print underline" aria-expanded={original} onClick={()=>showOriginal(!original)}>
      {original?'Cerrar':'Consultar'} texto original en inglés · módulo canónico cardiovascular.md
    </button>
    {original&&guide&&<section lang="en" dir="ltr" data-cardiovascular-original className="space-y-3">
      <h3>Texto original en inglés · evidencia canónica</h3>
      {[guide.sharedPreamble,guide.sectionBody].map((text,i)=><div key={i} className="whitespace-pre-line"><InlineSource text={text}/></div>)}
    </section>}
  </section>;
}

/** Existing older translations do not certify the new canonical scope. */
export function CardiovascularLanguageGate({id,lang}:{id:CardiovascularKey;lang:string}){
  const [original,showOriginal]=useState(false);
  const copy=languageCopy[lang as keyof typeof languageCopy]??languageCopy.en;
  const language=languageEntry(lang)?.label??lang;
  const fill=(text:string,name=language)=>text.replaceAll('{{language}}',name);
  const guide=getCanonicalGuide(id);
  return <section key={lang} lang={lang} dir={languageEntry(lang)?.dir??'ltr'} data-testid="guide-locale-treatment" data-coverage="partial" data-reason="no_translation" data-translation-status="pending">
    <h2>{fill(copy.heading)}</h2><p role="status">{fill(copy.pendingMissing)}</p>
    <button type="button" className="no-print underline" data-testid="guide-locale-show-source" aria-expanded={original} onClick={()=>showOriginal(!original)}>
      {original?copy.hideSource:fill(copy.showSource,languageEntry('en')?.label??'English')}
    </button>
    {original&&guide&&<section lang="en" dir="ltr" data-testid="guide-locale-source">
      <h3>{fill(copy.sourceHeading,languageEntry('en')?.label??'English')}</h3>
      {[guide.sharedPreamble,guide.sectionBody].map((text,i)=><div key={i} className="whitespace-pre-line"><InlineSource text={text}/></div>)}
    </section>}
  </section>;
}
