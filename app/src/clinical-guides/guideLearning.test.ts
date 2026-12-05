import { describe, expect, it } from 'vitest';
import guides from '../data/generatedClinicalGuides.json';
import decisions from './decisionPaths.json';
import { getGuideLearning } from './guideLearning';
import documents from './guideLearningData.json';
import referenceScopes from './guideReferenceScopes.json';
import teachingPoints from './guideTeachingPoints.json';

describe('scientific learning summaries', () => {
  it('covers each catalogue entry in all three authored languages', () => {
    const ids = guides.map(guide => guide.id).sort();
    expect(Object.keys(documents).sort()).toEqual(ids);
    for (const lang of ['es', 'pt', 'en']) {
      const purposes = new Set<string>();
      for (const id of ids) {
        const result = getGuideLearning(id, lang);
        expect(result.language).toBe(lang);
        expect(result.purpose?.trim().length).toBeGreaterThan(20);
        purposes.add(result.purpose!);
        expect(result.steps.length).toBeGreaterThanOrEqual(2);
        expect(new Set(result.steps).size).toBe(result.steps.length);
        expect(result.references?.length).toBeGreaterThan(0);
        for (const item of result.references ?? []) {
          expect(new URL(item.href).protocol).toBe('https:');
          expect(item.label.length).toBeGreaterThan(5);
        }
      }
      expect(purposes.size).toBe(ids.length);
    }
  });

  it('identifies the actual language of the summary and of each separate decision branch', () => {
    for (const requested of ['en-US', 'es-ES', 'pt-PT', 'fr', 'zh', 'ar']) {
      const base = requested.split('-')[0];
      const locale = base === 'es' || base === 'pt' ? base : 'en';
      const branch = base === 'pt' ? 'pt' : 'es';
      for (const guide of guides) {
        const result = getGuideLearning(guide.id, requested);
        expect(result.language).toBe(locale);
        const decision = decisions[guide.id as keyof typeof decisions];
        if (decision) {
          const [question, yes, no] = decision[branch];
          expect(result.decision).toEqual({language: branch, question, yes, no});
        } else {
          expect(result.decision?.language).toBe(locale);
          expect(result.decision?.question.trim()).toBeTruthy();
          expect(result.decision?.yes).not.toBe(result.decision?.no);
        }
      }
    }
  });

  it('preserves the scope of each citation and links the additional teaching points to their sources', () => {
    expect(Object.keys(referenceScopes).sort()).toEqual(Object.keys(documents).sort());
    for (const scope of Object.values(referenceScopes)) {
      expect(['view', 'locator', 'search', 'registry', 'restricted', 'internal']).toContain(scope.status);
      for (const lang of ['es', 'pt', 'en'] as const) expect(scope[lang].trim().length).toBeGreaterThan(15);
    }
    for (const [id, points] of Object.entries(teachingPoints)) {
      expect(Object.hasOwn(documents, id)).toBe(true);
      for (const point of points) {
        expect(new URL(point.href).protocol).toBe('https:');
        expect(point.label.trim().length).toBeGreaterThan(5);
        for (const lang of ['es', 'pt', 'en'] as const) expect(point[lang].trim().length).toBeGreaterThan(30);
      }
    }
  });

  it('returns no content for unknown identifiers', () => {
    for (const id of ['absent-guide', 'constructor', '__proto__']) {
      expect(getGuideLearning(id, 'pt-PT')).toEqual({language: 'pt', steps: []});
    }
  });
});
