// F2 (decisión del propietario 10/12/2026). Datos ficticios.
import { describe, expect, it } from 'vitest';
import { actionEvidenceRefs, evidenceMarker, evidenceRef } from './evidenceRefs';
import { reviewedActionsText, type ReviewAction } from './actionReview';
import {guideKeys} from '../clinical-guides/guidePlanKeys';
import {guideReference} from './guideReference';
import frequent from './frequentEvidence.json';
import { fourSources } from './verifiedFourPlan';

describe('F2 · identificadores canónicos en lugar de título · URL', () => {
  it('admite solo los catorce módulos IMP-12 y sus enlaces con identificadores válidos', () => {
    expect(guideKeys).toHaveLength(14);
    for (const key of guideKeys) {
      const ids = guideReference(key).sources.map(s=>s.id);
      expect(ids).toContain(key);
      for (const id of ids) {
        const wireId = id === key ? key : 'link-' + id;
        expect(wireId).toMatch(/^[A-Za-z][A-Za-z0-9_-]{0,79}$/);
        expect(evidenceRef(id,['guide'])).toEqual({catalog:'guide',id:wireId});
        expect(evidenceMarker(id,['guide'])).toContain('guide/' + wireId);
      }
    }
    expect(evidenceRef('sepsis-shock',['guide'])).toBeNull();
    expect(evidenceRef('https://evil.example/',['guide'])).toBeNull();
    expect(evidenceRef('00000000000000',['guide'])).toBeNull();
  });
  it('resuelve en el catálogo existente y nunca adivina', () => {
    expect(evidenceRef('paracetamol', ['frequent'])).toEqual({ catalog: 'frequent', id: 'paracetamol' });
    expect(evidenceRef('paracetamol', ['acute'])).toBeNull();
    expect(evidenceRef('inexistente', ['frequent', 'acute', 'fourPlan'])).toBeNull();
  });
  it('orden de búsqueda del plan de cuatro patologías: su catálogo antes que el agudo compartido', () => {
    const shared = Object.keys(fourSources).find(id => evidenceRef(id, ['fourPlan']) === null)!;
    expect(evidenceRef(shared, ['fourPlan', 'acute'])?.catalog).toBe('acute');
  });
  it('lista única y ordenada; sin fuente verificable no se crea referencia', () => {
    expect(actionEvidenceRefs([{ sources: ['paracetamol', 'inexistente'] }, { sources: ['paracetamol'] }], ['frequent']))
      .toEqual([{ catalog: 'frequent', id: 'paracetamol' }]);
    expect(evidenceMarker('inexistente', ['frequent'])).toBe('Fuente sin referencia canónica verificable: inexistente');
  });
  it('el texto revisado ya no lleva título ni URL de la fuente (motivo del falso positivo F2)', () => {
    const action = { id: 'initial:x', title: 'Analgesia', status: 'APLICABLE', detail: 'Detalle ficticio', sources: ['paracetamol'], reasons: [] } as unknown as ReviewAction;
    const text = reviewedActionsText([action], frequent.sources, ['frequent']);
    expect(text).toContain('Fuente canónica: frequent/paracetamol');
    expect(text).not.toMatch(/NHS|nhs\.uk|https?:/u);
    // Sin catálogos (llamadas existentes) el comportamiento anterior no cambia.
    expect(reviewedActionsText([action], frequent.sources)).toContain('NHS · paracetamol adulto · https://www.nhs.uk/');
  });
});
