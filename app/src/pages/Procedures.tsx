import publications from '../clinical-guides/procedurePublications.json';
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

function ProcedureText({ text, technique = false }: { text: string; technique?: boolean }) {
  // Only the author's explicit numbering defines ordered steps. Preserve conditions and alternatives together.
  if (technique && text.startsWith('1) ')) {
    const steps = text.split(/;\s+(?=\d+\)\s)/);
    if (steps.length > 1 && steps.every((step, index) => step.startsWith(`${index + 1}) `))) {
      return <ol className="list-decimal space-y-2 ps-6">{steps.map((step, index) =>
        <li key={index}>{step.slice(step.indexOf(') ') + 2)}</li>)}</ol>;
    }
  }
  return hasMarkdown(text) ? <MiniMarkdown text={text} /> : <p className="whitespace-pre-line">{text}</p>;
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
  const sheet = procedure && getProcedureSheet(procedure.id);
  const displayText = i18n.resolvedLanguage === 'es' && import.meta.env.DEV ? readEs : (text: string) => text;
  const references = procedure ? publications.filter(entry => entry.procedures.includes(procedure.id)) : [];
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
        <ShockEnergy id={procedure.id} lang="es"/>
        <section className="card space-y-3 p-4" data-testid="procedure-actions" aria-labelledby="procedure-sequence">
          <h2 id="procedure-sequence" className="text-lg font-bold">Secuencia de actuación</h2>
          <nav aria-label="Recorrido del procedimiento">
            <ol className="grid gap-2 sm:grid-cols-3">
              <li className="rounded-lg border border-border p-3"><a className="font-semibold underline" href={'#'+sectionId('Indicaciones')}>1. Valorar la indicación</a>
                <a className="block underline" href={'#'+sectionId('Contraindicaciones/precauciones')}>Revisar las precauciones</a></li>
              <li className="rounded-lg border border-border p-3"><a className="font-semibold underline" href={'#'+sectionId('Preparación')}>2. Preparar y realizar</a>
                <a className="block underline" href={'#'+sectionId('Técnica paso a paso')}>Técnica paso a paso</a></li>
              <li className="rounded-lg border border-border p-3"><a className="font-semibold underline" href={'#'+sectionId('Confirmación')}>3. Comprobar el resultado</a>
                <a className="block underline" href={'#'+sectionId('Después')}>Cuidados posteriores</a></li>
            </ol>
            <div className="mt-2 flex flex-wrap gap-3"><a className="font-semibold text-danger underline" href={'#'+sectionId('STOP')}>Cuándo detenerse y reevaluar</a>
              <a className="underline" href={'#'+sectionId('Complicaciones')}>Complicaciones</a>
              <a className="underline" href={'#'+sectionId('Fuentes')}>Referencias de esta técnica</a></div>
          </nav>
          {procedure.id === 'PROC-AIR-010' && <Link className="btn-primary" to="/guides/airway-rsi">Intubación de secuencia rápida del adulto · algoritmo y fármacos</Link>}
          {import.meta.env.DEV && <div id="medicacion" className="flex flex-wrap gap-2">
          {procedure.id==='PROC-AIR-011'&&<a className="btn-ghost" href="#topica">Lidocaína tópica y sedación mínima</a>}
          {/sedaci|sedoanalges|analgesia/i.test([sheet.provenance.sections.Preparación,sheet.provenance.sections['Técnica paso a paso']].join(' '))&&<Link className="btn-ghost" to={/pediátric|lactante/i.test(sheet.name+sheet.family)?'/guides/pediatric-procedural-sedation':'/guides/sedoanalgesia'}>Consultar sedoanalgesia</Link>}
          <Link className="btn-ghost" to="/drugs">Consultar fármacos</Link>
          <Link className="btn-ghost" to="/acute-medications">Pautas de urgencias</Link>
          <Link className="btn-ghost" to="/calculator">Dosis y perfusiones</Link>
          </div>}
        </section>
        <section className="card p-4" aria-label="Preámbulo canónico">
          <ProcedureText text={displayText(sheet.provenance.family_preamble)} />
        </section>
        {['Objetivo', 'Indicaciones', 'Contraindicaciones/precauciones', 'decision', 'Material', 'Anatomía', 'Preparación', 'Técnica paso a paso',
          ...Object.keys(sheet.provenance.sections).filter(title => !['Objetivo', 'Indicaciones', 'Contraindicaciones/precauciones', 'Material', 'Anatomía', 'Preparación', 'Técnica paso a paso', 'STOP', 'Confirmación', 'Fuentes', 'QA'].includes(title))].map(title => {
          if (title === 'decision') return <section key={title} aria-labelledby="procedure-decisions" className="card space-y-3 p-4">
            <h2 id="procedure-decisions" className="text-lg font-bold">Puntos de decisión durante la técnica</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <section id={sectionId('STOP')} aria-label="STOP" className="rounded-lg border-s-4 border-danger p-3">
                <h3 className="font-bold text-danger">Detener y reevaluar</h3>
                <ProcedureText text={displayText(sheet.provenance.sections.STOP ?? '')} />
                <a className="underline" href={sheet.rescue?.length || sheet.escalation?.length ? '#procedure-rescue' : '#'+sectionId('Complicaciones')}>
                  {sheet.rescue?.length || sheet.escalation?.length ? 'Ver rescate y escalada' : 'Revisar complicaciones'}
                </a>
              </section>
              <section id={sectionId('Confirmación')} aria-label="Confirmación" className="rounded-lg border-s-4 border-ok p-3">
                <h3 className="font-bold">Confirmar el resultado</h3>
                <ProcedureText text={displayText(sheet.provenance.sections.Confirmación ?? '')} />
                <a className="underline" href={'#'+sectionId('Después')}>Cuidados tras la confirmación</a>
              </section>
            </div>
          </section>;
          const source = sheet.provenance.sections[title];
          if (!source) return null;
          const content = displayText(source);
          const tone = title === 'Contraindicaciones/precauciones' ? 'border-warn' : '';
          return <section id={sectionId(title)} key={title} className={`card p-4 ${tone}`} aria-label={title}>
            <h2 className="text-lg font-bold">{title}</h2>
            {import.meta.env.DEV&&procedure.id==='PROC-AIR-011'&&title==='Técnica paso a paso'?<div className="space-y-3">
              <ProcedureText text={content} />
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
            </div>:<div className="mt-2 leading-relaxed"><ProcedureText text={content} technique={title === 'Técnica paso a paso'} /></div>}
          </section>;
        })}
        {(sheet.rescue?.length || sheet.escalation?.length) ? <section id="procedure-rescue" className="card border-warn p-4" aria-label="Rescate y escalada">
          <h2 className="text-lg font-bold">⚠ Rescate / escalada</h2>
          {(['rescue', 'escalation'] as const).map(key => {
            const lines = sheet[key]?.filter(line => key === 'rescue' || !sheet.rescue?.includes(line));
            return lines?.length ? <div key={key} className="mt-2">
              <h3 className="font-semibold">{key === 'rescue' ? 'Rescate' : 'Escalada'}</h3>
              {lines.map((line, i) => <p key={i}>{displayText(line)}</p>)}
            </div> : null;
          })}
        </section> : null}
        <section id={sectionId('Fuentes')} className="card space-y-2 p-4" aria-labelledby="procedure-bibliography">
          <h2 id="procedure-bibliography" className="text-lg font-bold">Referencias y revisión de la técnica</h2>
          <ProcedureText text={sheet.provenance.sections.Fuentes ?? ''} />
          {(['recorded', 'additional'] as const).map(kind => {
            const entries = references.filter(reference => reference.kind === kind);
            if (!entries.length) return null;
            return <div key={kind}>
              <h3 className="font-semibold">{kind === 'recorded' ? 'Referencias de la ficha' : 'Lecturas complementarias de alcance específico'}</h3>
              <ul className="mt-1 list-disc space-y-1 ps-5">
                {entries.map(reference => <li key={reference.url}>
                  <a className="underline" href={reference.url} target="_blank" rel="noreferrer">{reference.title}</a>
                  <span className="hidden break-all text-xs print:inline"> · {reference.url}</span>
                </li>)}
              </ul>
            </div>;
          })}
          <p>{sheet.provenance.sections.QA}</p>
          <p className="text-sm">Ficha de Emergency · {procedure.id} · {procedure.family}</p>
        </section>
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
