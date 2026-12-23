import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Calculator from '../pages/Calculator';
import DrugDetail from '../pages/DrugDetail';
import raw from '../data/drugs.json';
import references from '../i18n/infusionReferences.json';
import { defaultPreparation, getDrug } from '../data';
import { LANGUAGES } from '../i18n';
import { infusionText, loadInfusionDraft } from '../i18n/infusionTexts';
import { doseToRate } from '../lib/infusion';
import { renderAt } from './render';

// Owner decisions of 22/12/2026 (issue #209, comments 7970351916 and 7970624607).
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
const calculator = [{ path: '/calculator', element: <Calculator /> }];
const detail = [{ path: '/drugs/:id', element: <DrugDetail /> }];
const refs = references as Record<string, string[]>;
const starts = (id: string, prefix: string) => {
  const found = getDrug(id)!.cautions.filter((c) => c.startsWith(prefix));
  expect(found, `${id}: ${prefix}`).toHaveLength(1);
  return found[0]!;
};

const NOTICES = [
  { id: 'epinephrine', text: starts('epinephrine', 'Check that the ampoule is 1 mg/mL') },
  { id: 'epinephrine', text: starts('epinephrine', 'Use immediately after dilution') },
  { id: 'epinephrine', text: starts('epinephrine', 'Epinephrine and norepinephrine have the same') },
  { id: 'norepinephrine', text: starts('norepinephrine', 'Epinephrine and norepinephrine have the same') },
  { id: 'levosimendan', text: starts('levosimendan', 'Loading dose: the 2026 ESC') },
  { id: 'milrinone', text: starts('milrinone', 'Cardiogenic shock: the ACC 2025') },
];

describe('adrenalina 40 microgramos/mL · receta y fuentes', () => {
  const epi = getDrug('epinephrine')!;

  it('conserva la opción predeterminada, las cantidades, los volúmenes y la concentración', () => {
    expect(defaultPreparation(epi).id).toBe('epi-4mg-100ml');
    expect(epi.preparations.map((p) => [p.id, p.amount, p.finalVolumeMl, p.concentration, p.isDefault])).toEqual([
      ['epi-4mg-100ml', { value: 4, unit: 'mg' }, 100, { value: 40, unit: 'mcg/mL' }, true],
      ['epi-8mg-200ml', { value: 8, unit: 'mg' }, 200, { value: 40, unit: 'mcg/mL' }, false],
    ]);
    expect(epi.dosing.range).toMatchObject({ min: 0.05, max: 2 });
    expect(epi.dosing.titration).toMatchObject({ stepMin: 0.05, stepMax: 0.2 });
    expect(epi.reviewStatus).toBe('draft-pending-clinical-review');
  });

  it('70 kg: 0.05, 0.1, 0.2, 0.5 y 2 microgramos/kg/min dan 5.25, 10.5, 21, 52.5 y 210 mL/h', () => {
    for (const p of epi.preparations) {
      for (const [dose, mlPerHour] of [[0.05, 5.25], [0.1, 10.5], [0.2, 21], [0.5, 52.5], [2, 210]] as const) {
        const result = doseToRate({ dose, doseUnit: 'mcg/kg/min', concentration: p.concentration, weightKg: 70 });
        expect(result.status).toBe('ok');
        if (result.status === 'ok') expect(result.mlPerHour).toBeCloseTo(mlPerHour, 9);
      }
    }
  });

  it('cada receta declara ampollas de 1 mg/1 mL, su volumen final, el diluyente y la base', () => {
    const [bag100, bag200] = epi.preparations;
    expect(bag100!.note).toMatch(/^4 ampoules of 1 mg\/1 mL \(4 mg\) to a final volume of 100 mL = 40 micrograms\/mL of epinephrine base \(NSW Health CEC, 2026; consulted 22\/12\/2026, public access withdrawn afterwards\)/);
    expect(bag200!.note).toMatch(/^8 ampoules of 1 mg\/1 mL \(8 mg\) to a final volume of 200 mL = 40 micrograms\/mL of epinephrine base/);
    expect(bag200!.note).toContain('Not printed in the NSW Health table (consulted 22/12/2026, public access withdrawn afterwards).');
    for (const p of epi.preparations) expect(p.diluent).toMatch(/^Glucose 5% or sodium chloride 0\.9%.*does not recommend saline alone\.$/);
  });

  it('no queda la retirada antigua ni la condición de Farmacia en ningún texto ni traducción', () => {
    const all = JSON.stringify(epi) + JSON.stringify(refs);
    expect(all).not.toMatch(/every 30 minutes over|12[-–]24 h|cada 30 min|a cada 30 min/);
    expect(JSON.stringify(epi)).not.toMatch(/pharmacy/i);
  });
});

// Independent audit of PR #323, 23/12/2026.
describe('correcciones de la auditoría', () => {
  it('NSW Health consta con la fecha de consulta y la retirada del acceso, también traducido', () => {
    const notes = getDrug('epinephrine')!.preparations.map((p) => p.note!);
    expect(notes).toHaveLength(2);
    for (const note of notes) {
      expect(note).toContain('consulted 22/12/2026, public access withdrawn afterwards');
      expect(refs[note]![0]).toContain('consultada el 22/12/2026, acceso público retirado después');
      expect(refs[note]![1]).toContain('consultada em 22/12/2026, acesso público retirado depois');
    }
  });

  it.each(LANGUAGES.map((l) => l.code).filter((c) => c !== 'en'))('%s: los tres textos corregidos tienen traducción utilizable, con la fecha de consulta', async (lang) => {
    await loadInfusionDraft(lang);
    const notes = getDrug('epinephrine')!.preparations.map((p) => p.note!);
    for (const text of [...notes, starts('epinephrine', 'Use immediately after dilution')]) {
      const draft = infusionText(text, lang);
      if (draft.state !== 'draft') throw new Error(`${lang}: ${draft.state}: ${text}`);
      if (notes.includes(text)) expect(draft.text).toContain('22/12/2026');
    }
  });

  it('la protección de la luz se refiere a las ampollas, no a la mezcla', () => {
    const text = starts('epinephrine', 'Use immediately after dilution');
    expect(text).toContain('Keep the ampoules in their original packaging to protect them from light.');
    expect(text).not.toContain('and protect from light');
    // Owner decision of 23/12/2026: the solution itself is also light sensitive, attributed to the premixed bag label.
    expect(text).toContain('Epinephrine in solution deteriorates rapidly on contact with air or light (US premixed bag label, DailyMed 61b0e2a2).');
    expect(refs[text]![0]).toContain('La adrenalina en solución se deteriora con rapidez en contacto con el aire o la luz');
    expect(refs[text]![1]).toContain('A adrenalina em solução deteriora-se rapidamente em contacto com o ar ou a luz');
    expect(refs[text]![0]).toContain('Conservar las ampollas en su embalaje original para protegerlas de la luz.');
    expect(refs[text]![1]).toContain('Conservar as ampolas na embalagem de origem para as proteger da luz.');
  });
});

describe('avisos nuevos visibles', () => {
  for (const { id, text } of NOTICES) {
    for (const [index, lang] of (['es', 'pt'] as const).entries()) {
      it(`${id} en ${lang}: calculadora y ficha muestran «${text.slice(0, 34)}…» traducido`, async () => {
        const translated = refs[text]![index]!;
        await renderAt(`/calculator?drug=${id}`, calculator, lang);
        expect(screen.getByTestId('calc-cautions').textContent).toContain(translated);
        cleanup();
        const { container } = await renderAt(`/drugs/${id}`, detail, lang);
        expect(container.textContent).toContain(translated);
      });
    }
  }

  // Decisión del propietario del 22/12/2026: borrador rotulado en todos los idiomas activos, también en producción.
  it.each(LANGUAGES.map((l) => l.code).filter((c) => c !== 'en'))('en producción, %s muestra cada aviso en su idioma y no en inglés', async (lang) => {
    vi.stubEnv('DEV', false);
    await loadInfusionDraft(lang);
    for (const { id, text } of NOTICES) {
      const draft = infusionText(text, lang);
      if (draft.state !== 'draft') throw new Error(`${lang}: ${text}`);
      await renderAt(`/calculator?drug=${id}`, calculator, lang);
      expect(screen.getByTestId('calc-cautions').textContent).toContain(draft.text);
      expect(screen.getByTestId('calc-cautions').textContent).not.toContain(text);
      cleanup();
    }
  });

  it('la receta y el diluyente de adrenalina se ven en la calculadora, y la retirada en la ficha', async () => {
    const epi = getDrug('epinephrine')!;
    const prep = defaultPreparation(epi);
    const { container } = await renderAt('/calculator?drug=epinephrine', calculator, 'es');
    expect(container.textContent).toContain(refs[prep.note!]![0]);
    expect(container.textContent).toContain(refs[prep.diluent!]![0]);
    cleanup();
    const page = await renderAt('/drugs/epinephrine', detail, 'es');
    expect(page.container.textContent).toContain(refs[epi.dosing.weaning!]![0]);
  });
});

describe('coherencia de los avisos con los datos', () => {
  it('adrenalina y noradrenalina comparten de verdad la concentración predeterminada', () => {
    for (const id of ['epinephrine', 'norepinephrine']) {
      expect(defaultPreparation(getDrug(id)!).concentration).toEqual({ value: 40, unit: 'mcg/mL' });
    }
  });

  it('milrinona conserva el intervalo de la ficha y avisa por debajo de él', async () => {
    expect(getDrug('milrinone')!.dosing.range).toMatchObject({ min: 0.375, max: 0.75 });
    await renderAt('/calculator?drug=milrinone', calculator, 'en');
    fireEvent.change(screen.getByTestId('calc-weight'), { target: { value: '70' } });
    fireEvent.change(screen.getByTestId('calc-dose'), { target: { value: '0.2' } });
    expect(document.body.textContent).toMatch(/below.{0,60}0\.375/i);
  });

  it('levosimendán conserva la carga de la ficha como opcional', () => {
    expect(getDrug('levosimendan')!.dosing.loading).toMatchObject({ doseMin: 6, doseMax: 12, durationMin: 10, optional: true });
  });

  it('las cifras de cada traducción nueva son las del original', () => {
    const epi = raw.drugs.find((d) => d.id === 'epinephrine')!;
    const texts = [...NOTICES.map((n) => n.text), epi.dosing.weaning!, ...epi.preparations.flatMap((p) => [p.note!, p.diluent!])];
    const numbers = (s: string) => (s.replace(/(\d),(\d)/g, '$1.$2').match(/\d+(?:\.\d+)?/g) ?? []).sort();
    for (const text of new Set(texts)) for (const t of refs[text]!) expect(numbers(t), t).toEqual(numbers(text));
  });
});
