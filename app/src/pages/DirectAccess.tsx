import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { searchDirect, type DirectEntry, type GuideKind, type PopulationFilter } from '../direct-access/catalog';

const KIND_LABEL: Record<GuideKind, string> = {
  cuadro: 'Guía de cuadro clínico', soporte: 'Guía de soporte o terapia transversal', imagen: 'Guía de imagen',
  procedimiento: 'Guía de procedimiento', puerta: 'Puerta de revisión',
};
const REVIEW_LABEL = { green: 'revisión verde', yellow: 'revisión amarilla', red: 'revisión roja' } as const;
const POPULATION_LABEL = { adulto: 'Adulto', pediatrico: 'Pediatría', general: 'General' } as const;
const MAX_RESULTS = 30;

/**
 * Direct access by condition, syndrome or symptom (#209, first increment). It only navigates to plans, guides and
 * procedure sheets that already exist. The free clinical history stays an independent alternative entry.
 */
export default function DirectAccess({ plansAvailable = import.meta.env.DEV }: { plansAvailable?: boolean }) {
  const uid = useId();
  const [query, setQuery] = useState('');
  const [population, setPopulation] = useState<PopulationFilter>('todos');
  const results = useMemo(() => searchDirect(query, population), [query, population]);
  const shown = results.slice(0, MAX_RESULTS);
  return <div className="mx-auto max-w-5xl space-y-5 pb-8" data-testid="direct-access">
    <header className="space-y-2">
      <h1 className="text-2xl font-bold">Acceso directo por cuadro clínico</h1>
      <p>Busque una patología, síndrome o síntoma y abra directamente el plan o la guía existente, sin escribir antes una historia clínica.</p>
      <p className="rounded-xl border border-warn p-3 font-semibold" data-testid="direct-access-governance">
        CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false. El buscador solo navega: no diagnostica, no calcula y no
        ordena un diagnóstico diferencial. Los términos de síntomas son orientativos y no exhaustivos.</p>
      <p><Link to="/clinical-note" className="underline" data-testid="direct-access-free-history">Prefiero escribir la historia clínica libre</Link>
        {' '}(vía independiente; no es necesaria para abrir un plan o una guía).</p>
    </header>
    <section className="card space-y-3 p-4" role="search" aria-label="Buscar cuadro clínico">
      <label htmlFor={`${uid}-q`} className="block font-semibold">Patología, síndrome o síntoma</label>
      <input id={`${uid}-q`} type="search" className="input" value={query} autoComplete="off" enterKeyHint="search"
        placeholder="p. ej. disnea, sepsis, cefalea, cólico renal" onChange={event => setQuery(event.target.value)} data-testid="direct-access-input" />
      <fieldset className="flex flex-wrap gap-3"><legend className="sr-only">Población</legend>
        {(['todos', 'adulto', 'pediatrico'] as const).map(value => <label key={value} className="flex min-h-11 items-center gap-2">
          <input type="radio" name={`${uid}-pop`} value={value} checked={population === value} onChange={() => setPopulation(value)} />
          {value === 'todos' ? 'Todas las poblaciones' : value === 'adulto' ? 'Adulto' : 'Pediatría'}</label>)}
      </fieldset>
      <p role="status" aria-live="polite" className="text-sm text-muted" data-testid="direct-access-status">
        {query.trim().length < 2 ? 'Escriba al menos dos letras.' : results.length
          ? `${results.length} resultado${results.length === 1 ? '' : 's'}${results.length > MAX_RESULTS ? ` (se muestran ${MAX_RESULTS}; afine la búsqueda)` : ''}.`
          : 'Sin resultados en planes, guías ni procedimientos existentes.'}</p>
    </section>
    {query.trim().length >= 2 && results.length === 0 && <section className="card space-y-2 p-4" data-testid="direct-access-empty">
      <p>No hay un plan ni una guía con ese término. No se ha creado ni inferido ningún contenido.</p>
      <p><Link to="/guides" className="underline">Ver el catálogo completo de guías</Link> · <Link to="/clinical-note" className="underline">Escribir la historia clínica libre</Link></p>
    </section>}
    <ul className="space-y-3" aria-label="Resultados" data-testid="direct-access-results">
      {shown.map(entry => <li key={`${entry.type}-${entry.id}`} className="card space-y-1 p-4" data-type={entry.type} data-id={entry.id}>
        <ResultBody entry={entry} plansAvailable={plansAvailable} />
      </li>)}
    </ul>
  </div>;
}

function ResultBody({ entry, plansAvailable }: { entry: DirectEntry; plansAvailable: boolean }) {
  if (entry.type === 'plan') return <>
    <p className="text-xs font-semibold uppercase tracking-wide text-muted">Plan preestructurado · {POPULATION_LABEL[entry.population]}</p>
    {plansAvailable
      ? <Link to={`/treatment-plans?plan=${encodeURIComponent(entry.id)}`} className="text-lg font-bold underline" data-testid={`direct-plan-${entry.id}`}>{entry.title}</Link>
      : <p className="text-lg font-bold" data-testid={`direct-plan-${entry.id}`}>{entry.title}</p>}
    <p className="text-sm" data-testid={`direct-plan-status-${entry.id}`}>Plan preparado para evaluación sintética local, no validado clínicamente · {entry.clinicalStatus} · runtime_allowed=false.</p>
    {!plansAvailable && <p className="text-sm font-semibold" role="note" data-testid={`direct-plan-unavailable-${entry.id}`}>Visor de planes no disponible en esta compilación (solo evaluación local).</p>}
    {entry.moduleId
      ? <p className="text-sm"><Link to={`/guides/${entry.moduleId}`} className="underline">Guía canónica relacionada</Link></p>
      : <p className="text-sm text-muted">Perfil sin módulo canónico declarado.</p>}
  </>;
  if (entry.type === 'guide') return <>
    <p className="text-xs font-semibold uppercase tracking-wide text-muted">{KIND_LABEL[entry.kind]} · {POPULATION_LABEL[entry.population]} · {REVIEW_LABEL[entry.reviewStatus]}</p>
    <Link to={`/guides/${entry.id}`} className="text-lg font-bold underline" data-testid={`direct-guide-${entry.id}`}>{entry.title}</Link>
    <p className="text-sm">{entry.planKeys.length ? `Tiene ${entry.planKeys.length} plan${entry.planKeys.length === 1 ? '' : 'es'} preestructurado${entry.planKeys.length === 1 ? '' : 's'} del adulto.` : 'Guía de lectura; sin plan preestructurado.'}</p>
  </>;
  return <>
    <p className="text-xs font-semibold uppercase tracking-wide text-muted">Ficha de procedimiento · {entry.family}</p>
    <Link to={`/procedures/${entry.id}`} className="text-lg font-bold underline" data-testid={`direct-procedure-${entry.id}`}>{entry.title}</Link>
  </>;
}
