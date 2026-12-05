import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import Procedures from '../pages/Procedures';
import DrugDetail from '../pages/DrugDetail';
import publications from '../clinical-guides/procedurePublications.json';
import { procedureSheets } from '../clinical-guides/procedureSheets';
import { canonicalProcedures } from '../clinical-guides/procedures';
import { renderAt } from './render';
// The sheet is rendered from its Markdown source: markers (#, **, list bullets) are not shown, every word is.
const plain = (source: string) => source.split(/\r?\n/).map(line => (/^\s{0,3}#{1,6}\s/.test(line)
  ? line.replace(/^\s{0,3}#{1,6}\s+/, '')
  : line.replace(/^\s*(?:[-*]|\d+[.)])\s+/, ''))).join(' ').replace(/\*\*/g, '').replace(/\s+/g, ' ');

afterEach(cleanup);
const mount = (path: string) => renderAt(path, [{ path: '/procedures', element: <Procedures /> }, { path: '/procedures/:id', element: <Procedures /> }], 'es');

it.each(procedureSheets)('preserves all canonical sections and preamble for $procedure_id', async pilot => {
  await renderAt(`/procedures/${pilot.procedure_id}`, [{ path: '/procedures/:id', element: <Procedures /> }], 'en');
  const article = screen.getByRole('article');
  expect(article).toHaveTextContent(plain(pilot.provenance.family_preamble));
  for (const [title, section] of Object.entries(pilot.provenance.sections)) {
    const panel = title === 'Fuentes' || title === 'QA' ? article.querySelector('#procedure-fuentes')! : within(article).getByRole('region', { name: title });
    if (title === 'Técnica paso a paso' && /^1\) /.test(section) && section.includes('; 2) ')) {
      const steps = section.split(/;\s+(?=\d+\)\s)/).map(step => step.replace(/^\d+\) /, ''));
      expect(Array.from(panel.querySelectorAll('ol:first-of-type li'), item => item.textContent)).toEqual(steps);
    } else {
      expect(panel).toHaveTextContent(plain(section));
    }
  }
  for (const link of within(article).getAllByRole('link')) {
    const href = link.getAttribute('href') ?? '';
    if (href.startsWith('#')) expect(document.getElementById(href.slice(1))).toBeInTheDocument();
  }
  expect(article.querySelector('details details')).toBeNull();
  for (const publication of publications.filter(item => item.procedures.includes(pilot.procedure_id))) {
    expect(within(article).getByRole('link', {name: publication.title})).toHaveAttribute('href', publication.url);
  }
  expect(within(article).getByRole('region', { name: 'STOP' })).toBeVisible();
  expect(within(article).getByRole('region', { name: 'Confirmación' })).toBeVisible();
  expect(article).toHaveTextContent('YELLOW');
  expect(article.querySelectorAll('figure')).toHaveLength(0);
  expect(article.querySelectorAll('img')).toHaveLength(0);
  expect(within(article).queryAllByRole('region', {name:'Rescate y escalada'})).toHaveLength(pilot.rescue?.length || pilot.escalation?.length ? 1 : 0);
  for (const line of [...(pilot.rescue || []), ...(pilot.escalation || [])]) expect(article).toHaveTextContent(line.replace(/\s+/g,' '));
});

it('resolves at least one scoped publication for every procedure and rejects orphaned references', () => {
  const procedureIds = new Set(canonicalProcedures.map(procedure => procedure.id));
  expect(new Set(publications.flatMap(publication => publication.procedures))).toEqual(procedureIds);
  expect(new Set(publications.map(publication => publication.url)).size).toBe(publications.length);
  for (const publication of publications) {
    expect(['recorded', 'additional']).toContain(publication.kind);
    expect(new URL(publication.url).protocol).toBe('https:');
  }
});

it('links adult RSI to its clinical explanation and keeps decision criteria visible in Spanish', async () => {
  await mount('/procedures/PROC-AIR-010');
  expect(screen.getByRole('link', {name: 'Intubación de secuencia rápida del adulto · algoritmo y fármacos'})).toHaveAttribute('href', '/guides/airway-rsi');
  expect(screen.getByRole('region', { name: 'STOP' })).toHaveTextContent('no paralizar sin estrategia de rescate');
  expect(screen.getByRole('region', { name: 'Confirmación' })).toHaveTextContent('capnografía de onda sostenida');
  expect(screen.queryByText('Consultar fuente original sin adaptar')).not.toBeInTheDocument();
});

it('searches 196 canonical rows by alias without duplicating the result', async () => {
  await mount('/procedures');
  expect(screen.getByRole('status')).toHaveTextContent('196 procedimientos');
  const procedure = canonicalProcedures.find(p => p.aliases.length)!;
  fireEvent.change(screen.getByLabelText('Nombre o PROC-ID'), { target: { value: procedure.aliases[0] } });
  expect(screen.getByRole('status')).toHaveTextContent('1 procedimientos');
  expect(screen.getByRole('heading', { name: procedure.name })).toBeVisible();
  fireEvent.change(screen.getByLabelText('Nombre o PROC-ID'), { target: { value: 'no-such-id' } });
  expect(screen.getByRole('heading', { name: 'No hay coincidencias.' })).toBeVisible();
});

it('renders the canonical SP-002 technique outside the former pilot', async () => {
  await mount('/procedures/PROC-SP-002');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Medición de presión compartimental');
  expect(screen.getByRole('region', { name: 'STOP' })).toBeVisible();
  expect(screen.getByRole('region', { name: 'Confirmación' })).toBeVisible();
});

it('combines family and ID filters and links to the canonical detail', async () => {
  await mount('/procedures');
  const chosen = canonicalProcedures.find(p => p.id === 'PROC-VASC-007')!;
  fireEvent.change(screen.getByLabelText('Familia'), { target: { value: chosen.family } });
  expect(screen.getByRole('status')).toHaveTextContent(`${canonicalProcedures.filter(p => p.family === chosen.family).length} procedimientos`);
  fireEvent.change(screen.getByLabelText('Nombre o PROC-ID'), { target: { value: chosen.id } });
  expect(screen.getByRole('status')).toHaveTextContent('1 procedimientos');
  expect(screen.getByRole('link', { name: new RegExp(chosen.id) })).toHaveAttribute('href', `/procedures/${chosen.id}`);
  fireEvent.change(screen.getByLabelText('Familia'), { target: { value: canonicalProcedures.find(p => p.family !== chosen.family)!.family } });
  expect(screen.getByRole('heading', { name: 'No hay coincidencias.' })).toBeVisible();
});

it('places drug precautions and expanded module rules before opening the calculator', async () => {
  await renderAt('/drugs/norepinephrine', [{ path: '/drugs/:id', element: <DrugDetail /> }]);
  const link = screen.getByTestId('open-calculator');
  const cautions = document.getElementById('sec-cautions')!;
  expect(cautions.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  const details = document.querySelector('details')!;
  expect(details.open).toBe(true);
  expect(details.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
