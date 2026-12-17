/* eslint-disable react-refresh/only-export-components -- development entry point, not a module of the application */
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../index.css';
import '../index.css';
import { doseToRate } from '../../lib/infusion';
import { THEMES, type ThemeId } from '../themes';
import { Alert, DataTable, PlanBlock, ResultPanel, StateTag, Steps, Tabs } from '../ui';

/**
 * Executable preview of the design system (development only: `npm run dev` → /ds-preview.html; not part of the build).
 * Two columns render the SAME component instances with the SAME data under two themes. The figure in «Resultado» is
 * computed once by the infusion engine (src/lib/infusion.ts) and passed to both columns. All data are synthetic.
 */
const rate = doseToRate({ dose: 0.05, doseUnit: 'mcg/kg/min', concentration: { value: 80, unit: 'mcg/mL' }, weightKg: 70 });
const rateText = rate.status === 'ok' ? String(rate.mlPerHourDisplay) : '—';

type TabId = 'datos' | 'plan' | 'algoritmo' | 'guia';

function Specimen() {
  const [tab, setTab] = useState<TabId>('datos');
  return (
    <div className="space-y-4 p-4">
      <Tabs label="Secciones de la muestra" active={tab} onSelect={setTab} tabs={[{ id: 'datos', label: 'Datos y avisos' }, { id: 'plan', label: 'Plan' }, { id: 'algoritmo', label: 'Algoritmo' }, { id: 'guia', label: 'Guía' }]} />
      {tab === 'datos' && (
        <>
          <div className="space-y-2">
            <Alert level="danger" levelLabel="Peligro">Aviso de ejemplo de máxima prioridad.</Alert>
            <Alert level="warn" levelLabel="Precaución">Aviso de ejemplo que requiere revisión.</Alert>
            <Alert level="ok" levelLabel="Correcto">Comprobación de ejemplo superada.</Alert>
            <Alert level="info" levelLabel="Información">Nota de ejemplo sin urgencia.</Alert>
          </div>
          <ResultPanel label="Resultado (motor de perfusión, caso sintético)" value={rateText} unit="mL/h" detail="0.05 mcg/kg/min · 70 kg · 80 mcg/mL — calculado por doseToRate()" />
          <div className="card" data-ds-c="card">
            <p className="section-title">Estados de un dato</p>
            <StateTag state="current">Valor actual, en uso</StateTag>
            <StateTag state="baseline">Valor basal, de referencia</StateTag>
            <StateTag state="contradictory">Fuentes contradictorias</StateTag>
            <p className="mt-2 flex flex-wrap gap-2">
              <StateTag state="pending">Pendiente de revisión</StateTag>
              <StateTag state="stale">Desactualizado</StateTag>
            </p>
            <StateTag state="unclassified">Texto sin clasificar</StateTag>
          </div>
          <DataTable caption="Tabla de ejemplo con datos sintéticos" columns={['Parámetro', 'Actual', 'Basal', 'Unidad']} rows={[['Parámetro A', '12', '10', 'u'], ['Parámetro B', '3.4', '3.1', 'u/L'], ['Parámetro C', '98', '96', '%']]} />
          <form className="card grid gap-3 sm:grid-cols-2" data-ds-c="card" onSubmit={(event) => event.preventDefault()}>
            <div><label className="label" htmlFor="ds-a">Campo de ejemplo</label><input id="ds-a" className="input" placeholder="p. ej. 70" inputMode="decimal" /></div>
            <div><label className="label" htmlFor="ds-b">Selección</label><select id="ds-b" className="input"><option>Opción 1</option><option>Opción 2</option></select></div>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button type="submit" className="btn-primary">Acción principal</button>
              <button type="button" className="btn-ghost">Secundaria</button>
              <button type="button" className="btn-ghost" disabled>Inactiva</button>
              <span className="chip">Etiqueta</span>
            </div>
          </form>
        </>
      )}
      {tab === 'plan' && (
        <PlanBlock title="Plan de ejemplo (sin contenido clínico)" orders={[{ text: 'Orden A · valor actual', state: 'current' }, { text: 'Orden B · valor basal, no se usa', state: 'baseline' }, { text: 'Orden C · pendiente de revisión', state: 'pending' }, { text: 'Orden D · sin estado' }]} />
      )}
      {tab === 'algoritmo' && (
        <Steps label="Algoritmo de ejemplo" steps={[{ title: 'Paso 1', detail: 'Acción de ejemplo.' }, { title: '¿Condición de ejemplo?', detail: 'Punto de decisión.', kind: 'decision' }, { title: 'Paso 3', detail: 'Acción de ejemplo.' }, { title: 'Paso 4', detail: 'Reevaluación de ejemplo.' }]} />
      )}
      {tab === 'guia' && <GuideSpecimen />}
    </div>
  );
}

/** Same data-* hooks as the guides of src/treatment-plans (consultation without data and episode form); synthetic text only. */
function GuideSpecimen() {
  return (
    <div className="space-y-3">
      <nav className="flex flex-wrap gap-2" aria-label="Consultar sin seleccionar" data-guide-index>
        <button type="button" className="btn-ghost">Consultar · rama A</button>
        <button type="button" className="btn-ghost">Ficha · procedimiento de ejemplo</button>
      </nav>
      <article tabIndex={-1} data-alternative="rama-a" className="space-y-2 rounded-xl border p-4">
        <h4 className="font-bold">Rama A de ejemplo</h4>
        <p className="font-semibold">Criterios por confirmar · ninguno validado en esta consulta</p>
        <section data-profile-ref="perfil-a" className="space-y-1 border-s-2 ps-3">
          <h5 className="font-semibold">Producto de ejemplo · consulta sin selección</h5>
          <p>Producto X · cantidad de ejemplo · vía de ejemplo · frecuencia de ejemplo</p>
          <p>Criterio por confirmar · «texto sintético»</p>
        </section>
        <section data-option-ref="opcion-b" className="space-y-1 border-s-2 ps-3">
          <h5 className="font-semibold">Opción B de ejemplo · referencia sin seleccionar</h5>
          <p>Detalle sintético de la opción.</p>
        </section>
        <p className="border-s-4 border-warn ps-2"><strong>Precauciones</strong> · aviso sintético.</p>
      </article>
      <section data-international className="space-y-2">
        <h3 className="font-bold">Núcleo internacional de ejemplo · sin selección</h3>
        <p>Texto sintético de referencia internacional.</p>
      </section>
      <div className="space-y-4" data-testid="guide-case-form">
        <fieldset className="space-y-2 rounded-xl border p-3" data-guide-options="ejemplo">
          <legend>Alternativa · selección manual</legend>
          <label className="flex gap-2"><input type="radio" name="ds-guide-option" defaultChecked /> Alternativa 1</label>
          <label className="flex gap-2"><input type="radio" name="ds-guide-option" /> Alternativa 2</label>
        </fieldset>
        <fieldset className="space-y-2 rounded-xl border p-3" data-regimen>
          <legend>Pauta · simulación sin prescripción</legend>
          <p>Producto X · cantidad de ejemplo · vía de ejemplo</p>
        </fieldset>
        <details className="rounded-xl border p-3" data-considered>
          <summary>Otras alternativas valoradas · 0 documentadas</summary>
          <p>Motivo sintético.</p>
        </details>
      </div>
    </div>
  );
}

function Column({ initial }: { initial: ThemeId }) {
  const [theme, setTheme] = useState<ThemeId>(initial);
  return (
    <section className="min-w-0 border border-border" data-ds={theme} data-testid={`preview-${theme}`} style={{ ['--ds-header-h' as string]: '0px' }}>
      <label className="flex items-center gap-2 whitespace-nowrap border-b border-border p-3 text-sm font-semibold">
        Diseño
        <select className="input" value={theme} onChange={(event) => setTheme(event.target.value as ThemeId)}>
          {THEMES.map((item) => <option key={item.id} value={item.id}>{item.id}</option>)}
        </select>
      </label>
      <Specimen />
    </section>
  );
}

function Preview() {
  const [dark, setDark] = useState(false);
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); }, [dark]);
  return (
    <main id="main" className="mx-auto max-w-7xl space-y-4 p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">EMERGENCY · sistema de diseño · vista previa</h1>
          <p className="text-sm text-muted">Mismos componentes, mismos datos y mismo motor bajo dos diseños. Datos sintéticos; sin contenido clínico.</p>
        </div>
        <button type="button" className="btn-ghost" aria-pressed={dark} onClick={() => setDark((value) => !value)}>Modo oscuro</button>
      </header>
      <div className="grid gap-4 lg:grid-cols-2">
        <Column initial="minimal" />
        <Column initial="dense" />
      </div>
    </main>
  );
}

createRoot(document.getElementById('root') as HTMLElement).render(<StrictMode><Preview /></StrictMode>);
