import type { ReactNode } from 'react';

/**
 * Design system · presentational components for clinical data. They hold no clinical logic and no state: callers pass
 * values already computed by the engine. Appearance comes from the recipes in ./components (tokens of the active theme).
 * The shared primitives of src/index.css (.btn, .btn-primary, .btn-ghost, .input, .label, .chip, .card) are used directly.
 */
export type AlertLevel = 'danger' | 'warn' | 'ok' | 'info';
export type DataState = 'current' | 'baseline' | 'contradictory' | 'pending' | 'stale' | 'unclassified' | 'inferred';

/** Safety or status message. `levelLabel` is the visible word for the level: meaning never depends on colour alone. */
export function Alert({ level, levelLabel, children }: { level: AlertLevel; levelLabel: string; children: ReactNode }) {
  const urgent = level === 'danger' || level === 'warn';
  return (
    <div data-ds-alert={level} role={urgent ? 'alert' : 'status'}>
      <span data-ds-alert-level="">{levelLabel}</span>
      {children}
    </div>
  );
}

/** Review / validation indicator of a datum. The text states the state; shape and marker reinforce it. */
export function StateTag({ state, children }: { state: DataState; children: ReactNode }) {
  return <span data-ds-state={state}>{children}</span>;
}

/** Result of a calculator or score. */
export function ResultPanel({ label, value, unit, detail, children }: { label: string; value: string; unit?: string; detail?: string; children?: ReactNode }) {
  return (
    <section data-ds-c="result" aria-label={label}>
      <p className="section-title">{label}</p>
      <p><span data-ds-part="value">{value}</span>{unit && <span data-ds-part="unit">{unit}</span>}</p>
      {detail && <p data-ds-part="detail">{detail}</p>}
      {children}
    </section>
  );
}

export interface Step { readonly title: string; readonly detail?: string; readonly kind?: 'action' | 'decision' }
/** Algorithm or procedure as an ordered list of steps. */
export function Steps({ label, steps }: { label: string; steps: readonly Step[] }) {
  return (
    <ol data-ds-c="steps" aria-label={label}>
      {steps.map((step) => (
        <li key={step.title} data-ds-step={step.kind ?? 'action'}>
          <span data-ds-part="title">{step.title}</span>
          {step.detail && <span data-ds-part="detail">{step.detail}</span>}
        </li>
      ))}
    </ol>
  );
}

/** Table of clinical data with a caption for assistive technology. */
export function DataTable({ caption, columns, rows }: { caption: string; columns: readonly string[]; rows: readonly (readonly ReactNode[])[] }) {
  return (
    <div data-ds-c="table-wrap">
      <table data-ds-c="table">
        <caption className="sr-only">{caption}</caption>
        <thead><tr>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>{row.map((cell, cellIndex) => (cellIndex === 0 ? <th key={cellIndex} scope="row">{cell}</th> : <td key={cellIndex}>{cell}</td>))}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Therapeutic plan: a titled group of orders; each order may carry a data state. */
export function PlanBlock({ title, orders }: { title: string; orders: readonly { readonly text: string; readonly state?: DataState }[] }) {
  return (
    <section data-ds-c="plan" aria-label={title}>
      <h3 data-ds-part="title">{title}</h3>
      {orders.map((order) => (order.state ? <StateTag key={order.text} state={order.state}>{order.text}</StateTag> : <p key={order.text}>{order.text}</p>))}
    </section>
  );
}

/** Tabs (single selection). */
export function Tabs<T extends string>({ label, tabs, active, onSelect }: { label: string; tabs: readonly { readonly id: T; readonly label: string }[]; active: T; onSelect: (id: T) => void }) {
  return (
    <div data-ds-c="tabs" role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button key={tab.id} type="button" role="tab" aria-selected={tab.id === active} onClick={() => onSelect(tab.id)}>{tab.label}</button>
      ))}
    </div>
  );
}
