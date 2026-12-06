import {ShockEnergy} from '../clinical-guides/ShockEnergy';
import {levelLabel} from '../clinical-guides/levelLabel';
import {Ventilation} from '../components/Ventilation';
import MiniMarkdown from '../components/MiniMarkdown';
import { hasMarkdown } from '../lib/hasMarkdown';
import CountryReferences from '../components/CountryReferences';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { canonicalProcedures, getCanonicalProcedure } from '../clinical-guides/procedures';
import { getProcedureSheet } from '../clinical-guides/procedureSheets';
import { SearchEmptyState } from '../components/SearchEmptyState';
import { useClinicalUi } from '../i18n/useClinicalUi';
import { useReferencesChrome } from './referencesChrome';

const families = [...new Set(canonicalProcedures.map(p => p.family))];
const levels = [...new Set(canonicalProcedures.map(p => p.level))];
const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const sectionId = (title: string) => `procedure-${fold(title).replace(/[^a-z0-9]+/g, '-')}`;

function readEs(text=''){
 return text.replaceAll('Adult Advanced Life Support','soporte vital avanzado del adulto')
   .replaceAll('Pediatric Advanced Life Support Guidelines','guías de soporte vital avanzado pediátrico')
   .replaceAll('Pediatric Advanced Life Support','soporte vital avanzado pediátrico')
   .replaceAll('Initial Management of Bradycardia','abordaje inicial de la bradicardia')
   .replaceAll('WHO Basic Emergency Care','OMS · atención básica de urgencias')
   .replaceAll('WHO–ICRC Basic Emergency Care','OMS y CICR · atención básica de urgencias')
   .replaceAll('device-specific instructions','instrucciones del dispositivo')
   .replaceAll('prehospital trauma handling and spinal-motion-restriction standards','normas de atención prehospitalaria al trauma y restricción del movimiento vertebral')
   .replaceAll('prehospital trauma guidance','guía prehospitalaria de traumatismos')
   .replaceAll('contemporary trauma impalement management principles','principios actuales de manejo del empalamiento')
   .replaceAll('First Aid 2025 selective spinal motion restriction principles','primeros auxilios 2025 y restricción selectiva del movimiento vertebral')
   .replaceAll('trauma handling','atención al trauma')
   .replaceAll('hand-trauma preservation principles','principios de conservación en traumatismos de la mano')
   .replaceAll('trauma principles','principios de atención al trauma')
   .replaceAll('airway principles','principios de manejo de la vía aérea')
   .replaceAll('airway adjunct guidance','guía de dispositivos auxiliares de vía aérea')
   .replaceAll('BLS/ALS','soporte vital básico y avanzado')
   .replaceAll('trauma guidance reconocida','guías reconocidas de traumatismos')
   .replaceAll('Adult ALS','soporte vital avanzado del adulto')
   .replaceAll('RSI guideline','guía de intubación de secuencia rápida')
   .replaceAll('ERC/RCUK 2025 ALS','ERC/RCUK 2025 de soporte vital avanzado')
   .replaceAll('pulsed biphasic','onda bifásica pulsada').replaceAll('FV/pVT','FV/TV sin pulso').replace(/\bROSC\b/g,'recuperación de la circulación espontánea').replaceAll('Adult ALS','soporte vital avanzado del adulto').replace(/\bALS\b/g,'soporte vital avanzado').replaceAll('YELLOW','Amarillo').replaceAll('ARDS','SDRA');
}
export default function Procedures() {
  const { i18n } = useTranslation();
  const ui = useClinicalUi();
  const chrome = useReferencesChrome().procedures;
  const searchRef = useRef<HTMLInputElement>(null);
  const { id } = useParams();
  const [query, setQuery] = useState('');
  const [family, setFamily] = useState('');
  const [level, setLevel] = useState('');
  const [showAll, setShowAll] = useState(false);
  const procedure = id ? getCanonicalProcedure(id.toUpperCase()) : undefined;
  const original=procedure && getProcedureSheet(procedure.id);
  const sheet=original&&i18n.resolvedLanguage==='es'&&import.meta.env.DEV?{...original,provenance:{...original.provenance,family_preamble:readEs(original.provenance.family_preamble),sections:Object.fromEntries(Object.entries(original.provenance.sections).map(([k,v])=>[k,readEs(v)]))}}:original;
  if (id) return <div lang="es" className="space-y-4">
    <Link className="btn-ghost" to="/procedures">← Procedimientos</Link>
    {!procedure ? <h1 className="text-2xl font-bold">Procedimiento no encontrado</h1> : <article className="clinical-guide-sheet space-y-4">
      <header className="card p-5 space-y-2">
        <p className="section-title">{procedure.id} · {levelLabel(procedure.level,i18n.resolvedLanguage)}</p>
        <h1 className="text-2xl font-extrabold">{sheet?.name || procedure.name}</h1>
        <p>{procedure.family}</p>
        <p className="inline-flex rounded-lg bg-warn-bg p-2 font-semibold text-warn">⚠ Amarillo · revisión clínica pendiente</p>
        {procedure.aliases.length > 0 && <p className="text-sm">Alias: {procedure.aliases.join(', ')}</p>}
      </header>
      <div lang={i18n.resolvedLanguage ?? i18n.language ?? 'en'}>
        <CountryReferences key={procedure.id} moduleId={procedure.id} />
      </div>
      {import.meta.env.DEV&&procedure.id==="PROC-AIR-021"&&<Ventilation/>}
      {sheet ? <>
        <ShockEnergy id={id} lang="es"/>
        <nav className="no-print flex flex-wrap gap-2" aria-label="Secciones del procedimiento">
          {['STOP', 'Confirmación', 'Técnica paso a paso', 'Complicaciones', 'Fuentes'].map(title => <a key={title} href={`#${sectionId(title)}`} className="btn-ghost">{title==="STOP"?"Detener y reevaluar":title}</a>)}
        </nav>
        <p className="text-sm text-muted">Ficha de consulta · revisión clínica pendiente · no sustituye entrenamiento ni revisión clínica.</p>
        {import.meta.env.DEV&&<section className="card space-y-3 p-4" data-testid="procedure-actions">
          <h2 className="font-bold">Secuencia de actuación</h2>
          <div className="grid gap-2 sm:grid-cols-3">{['Material','Preparación','Técnica paso a paso','Confirmación','Después','Documentación'].map((k,i)=><a key={k} className="rounded-lg border border-border p-2" href={'#'+sectionId(k)}>{i+1} · {k}</a>)}</div>
          <p className="font-semibold text-warn">Detener y reevaluar · {sheet.provenance.sections.STOP}</p>
          <div id="medicacion" className="flex flex-wrap gap-2">
          {id==='PROC-AIR-011'&&<a className="btn-ghost" href="#topica">Lidocaína tópica y sedación mínima</a>}
          {/sedaci|sedoanalges|analgesia/i.test([sheet.provenance.sections.Preparación,sheet.provenance.sections['Técnica paso a paso']].join(' '))&&<Link className="btn-ghost" to={/pediátric|lactante/i.test(sheet.name+sheet.family)?'/guides/pediatric-procedural-sedation':'/guides/sedoanalgesia'}>Consultar sedoanalgesia</Link>}
          <Link className="btn-ghost" to="/drugs">Consultar fármacos</Link>
          <Link className="btn-ghost" to="/acute-medications">Pautas de urgencias</Link>
          <Link className="btn-ghost" to="/calculator">Dosis y perfusiones</Link>
          </div>
        </section>}
        <section className="card p-4" aria-label="Preámbulo canónico">{hasMarkdown(sheet.provenance.family_preamble) ? <MiniMarkdown text={sheet.provenance.family_preamble} /> : <p className="whitespace-pre-line">{sheet.provenance.family_preamble}</p>}</section>
        {/* Every source section is rendered verbatim once. Safety boxes lead the technique. */}
        {['Objetivo', 'Indicaciones', 'Contraindicaciones/precauciones', 'STOP', 'Confirmación', ...Object.keys(sheet.provenance.sections).filter(k => !['Objetivo', 'Indicaciones', 'Contraindicaciones/precauciones', 'STOP', 'Confirmación', 'Fuentes', 'QA'].includes(k))].map(title => {
          const content = sheet.provenance.sections[title];
          if (!content) return null;
          const tone = title === 'STOP' ? 'border-danger text-danger' : title === 'Confirmación' ? 'border-ok' : title === 'Contraindicaciones/precauciones' ? 'border-warn' : '';
          return <section id={sectionId(title)} key={title} className={`card p-4 ${tone}`} aria-label={title}>
            <h2 className="text-lg font-bold">{title === 'STOP' ? '⛔ ' : title === 'Confirmación' ? '✓ ' : ''}{title==='STOP'?'Detener y reevaluar':title}</h2>
            {import.meta.env.DEV&&id==='PROC-AIR-011'&&title==='Técnica paso a paso'?<div className="space-y-3">
              <p className="font-bold">Intubación traqueal con el paciente despierto · adultos · equipo experto</p>
              <ol className="list-decimal space-y-3 ps-6">
                <li>Explicar la técnica y obtener consentimiento. Acordar quién dirige, quién vigila y qué hacer si fracasa. Comprobar aspiración, dispositivo, tubo y material de rescate.</li>
                <li>Posicionar al paciente, monitorizar ECG, presión arterial, saturación y capnografía. Administrar oxígeno durante todo el procedimiento. Mantener comunicación y ventilación espontánea.</li>
                <li id="topica"><strong>Anestesia tópica.</strong> Registrar concentración, volumen y dosis acumulada de lidocaína de todas las vías. DAS establece un límite superior de 9 mg/kg de peso magro, nunca una dosis objetivo. Respetar límites inferiores de ficha técnica o protocolo. Comprobar la eficacia antes de instrumentar.</li>
                <li><strong>Sedación opcional.</strong> Si se precisa, titulación mínima por otro profesional, manteniendo respuesta verbal. Nunca compensar con sedación una anestesia tópica insuficiente. <Link className="underline" to="/guides/sedoanalgesia">Revisar sedoanalgesia</Link>.</li>
                <li>Con fibrobroncoscopio flexible o videolaringoscopio, identificar la glotis y avanzar bajo visión. Si se pierde visión, cooperación u oxigenación, detenerse y recuperar condiciones seguras.</li>
                <li><strong>Antes de inducir anestesia, confirmar por dos métodos.</strong> Visualizar la tráquea con el fibrobroncoscopio o el paso del tubo entre las cuerdas con el videolaringoscopio y comprobar una curva capnográfica sostenida. Si hay duda, no inducir. <Link className="underline" to="/procedures/PROC-AIR-013">Capnografía</Link>.</li>
              </ol>
              <p className="rounded-lg border border-warn p-3"><strong>Si falla</strong> · Pedir ayuda, oxigenar y reevaluar tras cada intento. Máximo de tres intentos y uno adicional por un operador más experto. Si fracasa y es posible aplazar, suspender el procedimiento. Ante deterioro, activar el <Link className="underline" to="/procedures/PROC-AIR-012">algoritmo de vía aérea difícil</Link>.</p>
              <a className="underline" target="_blank" rel="noreferrer" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7078877/">DAS · Intubación traqueal despierta en adultos · recomendaciones y medicación</a>
              <details><summary>Resumen de la ficha original</summary><p>{content}</p></details>
            </div>:<div className="mt-2 leading-relaxed">{hasMarkdown(content) ? <MiniMarkdown text={content} /> : <p className="whitespace-pre-line">{content}</p>}</div>}
          </section>;
        })}
        {(sheet.rescue?.length || sheet.escalation?.length) ? <section className="card border-warn p-4" aria-label="Rescate y escalada">
          <h2 className="text-lg font-bold">⚠ Rescate / escalada</h2>
          {(['rescue', 'escalation'] as const).filter(key => sheet[key]?.length).map(key => <div key={key} className="mt-2"><h3 className="font-semibold">{key === 'rescue' ? 'Rescate' : 'Escalada'}</h3>{sheet[key]?.map((line, i) => <p key={i}>{readEs(line)}</p>)}</div>)}
        </section> : null}
        <details open id={sectionId('Fuentes')} className="card p-4">
          <summary className="min-h-[44px] cursor-pointer font-bold">Fuentes y estado de revisión</summary>
          <div className="mt-2">{hasMarkdown(sheet.provenance.sections.Fuentes ?? '') ? <MiniMarkdown text={sheet.provenance.sections.Fuentes ?? ''} /> : <p className="whitespace-pre-line">{sheet.provenance.sections.Fuentes}</p>}</div>
          <p className="mt-2">{sheet.provenance.sections.QA}</p>
          <p className="mt-2 text-sm">Fuente canónica: clinical/{sheet.provenance.source_path}</p>
          {original&&sheet!==original&&<details><summary>Consultar fuente original sin adaptar</summary>{[original.provenance.family_preamble,...Object.values(original.provenance.sections),...(original.rescue??[]),...(original.escalation??[])].map((text,i)=><div key={i}>{hasMarkdown(text)?<MiniMarkdown text={text}/>:<p>{text}</p>}</div>)}</details>}
        </details>
      </> : <p role="alert">Ficha canónica no disponible. No se puede mostrar la técnica.</p>}
    </article>}
  </div>;

  const matches = canonicalProcedures.filter(p => (!family || p.family === family) && (!level || p.level === level) && fold([p.id, p.name, getProcedureSheet(p.id)?.name || '', ...p.aliases].join(' ')).includes(fold(query.trim())));
  const narrowed = Boolean(query.trim() || family || level);
  const shownMatches = showAll || narrowed ? matches : matches.slice(0, 24);
  return <div className="space-y-5">
    <header><h1 className="catalog-title">{chrome.title}</h1><p className="mt-2">{chrome.summary}</p><p className="text-sm text-muted">{chrome.note}</p></header>
    <div className="card grid gap-3 p-4 sm:grid-cols-3">
      <label>{chrome.name}<input ref={searchRef} className="input mt-1" type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <label className="min-w-0">{chrome.family}<select className="input mt-1" value={family} onChange={e => setFamily(e.target.value)}><option value="">{chrome.allFamilies}</option>{families.map(f => <option key={f} lang="es">{f}</option>)}</select></label>
      <label>{chrome.level}<select className="input mt-1" value={level} onChange={e => setLevel(e.target.value)}><option value="">{chrome.allLevels}</option>{levels.map(l => <option key={l} value={l}>{levelLabel(l,i18n.resolvedLanguage)}</option>)}</select></label>
    </div>
    <p role="status" aria-live="polite" aria-atomic="true" className="text-sm text-muted">{matches.length} {chrome.count}</p>
    {matches.length === 0 && <SearchEmptyState
      lang={i18n.resolvedLanguage ?? i18n.language}
      heading={ui('No hay coincidencias.')}
      hint={ui('Prueba otro nombre, ID o filtro.')}
      resetLabel={ui('Restablecer búsqueda y filtros')}
      onReset={() => { setQuery(''); setFamily(''); setLevel(''); searchRef.current?.focus(); }}
    />}
    <ul lang="es" className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{shownMatches.map(p => <li key={p.id} className="min-w-0"><Link to={`/procedures/${p.id}`} className="card block h-full p-4 hover:border-primary">
      <p className="text-xs font-semibold text-muted">{p.id} · {levelLabel(p.level,i18n.resolvedLanguage)}</p><h2 className="mt-1 font-bold">{p.name}</h2><p className="mt-2 text-xs">{p.family}</p><p className="mt-2 text-sm text-warn">⚠ Amarillo · {getProcedureSheet(p.id) ? 'Ficha completa' : 'No disponible'}</p>
    </Link></li>)}</ul>
    {shownMatches.length < matches.length && <button type="button" className="btn-ghost min-h-11" onClick={() => setShowAll(true)}>{ui('Ver las {{n}} restantes', { n: matches.length - shownMatches.length })}</button>}
  </div>;
}
