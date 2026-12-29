import { describe, expect, it, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import i18n, { LANGUAGES, LANG_STORAGE_KEY } from '../i18n';
import copyTable from './guideLanguageCopy.json';
import { getCanonicalGuide, type CanonicalGuide } from './canonical';
import { blockHash, canonicalBlocks, guideLanguageState, protectedTokens, translationCatalog, translationCatalogReady } from './guideLanguage';
import { ActiveLanguageTreatment } from './ActiveLanguageTreatment';
import { GuideReader } from './GuideReader';
import ClinicalGuides from '../pages/ClinicalGuides';
import { renderAt } from '../test/render';
import decisionPaths from './decisionPaths.json';

// Issue #209 · first P1 batch: the six existing canonical modules named by the owner.
const P1 = ['pediatric-blood-transfusion-major-hemorrhage', 'pediatric-shock', 'pediatric-dehydration-shock', 'pediatric-major-trauma', 'potassium-emergencies', 'pediatric-electrolyte-emergencies'];
// Issue #209 · batch 2 (risk order): time-critical paediatric therapeutic guides.
const BATCH2 = ['pediatric-cardiac-arrest', 'pediatric-status-epilepticus', 'pediatric-sepsis'];
// Issue #209 · batch 3 (risk order): anaphylaxis and time-critical paediatric DKA, acute asthma and procedural sedation.
const BATCH3 = ['anaphylaxis', 'pediatric-dka', 'pediatric-acute-asthma', 'pediatric-procedural-sedation'];
// Issue #209 · batch 4 (risk order): paediatric reference and time-critical therapeutic guides.
const BATCH4 = ['pediatric-emergency-medications', 'pediatric-iv-fluid-therapy', 'pediatric-arrhythmias', 'pediatric-adrenal-crisis', 'pediatric-toxicology', 'pediatric-burns'];
const IMP12_ES = ['hypertensive-emergencies','tension-pneumothorax','cardiac-tamponade-pericardial-emergency','upper-gi-bleeding'];
// IMP-12 3Q (25/12/2026, #209/8071401256): its ten new lines are drafted in every language; the earlier twenty have no draft and stay marked as gaps.
const IMP12_3Q = 'pediatric-hematology-oncology-emergencies';
const DRAFTED_GUIDES = [...P1, ...BATCH2, ...BATCH3, ...BATCH4, ...IMP12_ES, 'cns-infection', 'pancreatitis', IMP12_3Q];
const guide = (id: string) => getCanonicalGuide(id) as CanonicalGuide;
/**
 * 28/12/2026 (HK-01 a HK-13): el canon del potasio gana dos líneas de perfil español que aún no están traducidas,
 * de modo que los escenarios que necesitan un borrador alineado 1:1 con su catálogo parten del canon sin ellas.
 * No se recorta ninguna comprobación: los huecos reales se verifican en la cobertura y en `src/test/hk-01-14.test.tsx`.
 */
const translatedOnly = (id: string): CanonicalGuide => {
  const base = guide(id);
  const kept = base.sectionBody.trim().split(/\n(?=- )/).filter((line) => !line.includes('Spanish product information'));
  return { ...base, sectionBody: kept.join('\n') };
};
const DRAFTED = ['es', 'pt'];
// Owner decision DEC-209-A (07/12/2026): further languages in phases, as unreviewed drafts. Phase 1: Simplified Chinese for the P1 batch.
const PHASE1_ZH = P1;
// DEC-209-A phase 2 (08/12/2026): K 1,2 in the active language — both potassium guides drafted in the remaining manifest languages;
// then the rest of the P1 batch (paediatric haemorrhage/transfusion, shock, dehydration shock, major trauma), in risk order.
const PHASE2_K = ['potassium-emergencies', 'pediatric-electrolyte-emergencies'];
// Batch 2 (08/12/2026): paediatric cardiac arrest, status epilepticus and sepsis — remaining manifest languages plus Simplified Chinese.
const PHASE2 = [...P1, ...BATCH2];
const PHASE2_LANGS = ['fr', 'de', 'it', 'ru', 'tr', 'id', 'ja', 'ko', 'hi', 'ar'];
// PR267 v34. Keep affected locales out until their findings are resolved.
const ALL_DRAFTS = LANGUAGES.map(({code})=>code).filter(code=>code!=='en');
const IMP12_DRAFTS: Record<string, string[]> = {
  'tension-pneumothorax': ALL_DRAFTS,
  'cardiac-tamponade-pericardial-emergency': ALL_DRAFTS,
  'upper-gi-bleeding': ALL_DRAFTS,
  'hypertensive-emergencies': ALL_DRAFTS,
  'cns-infection': ALL_DRAFTS,
  pancreatitis: ALL_DRAFTS,
  'pediatric-adrenal-crisis': ALL_DRAFTS,
};
// Owner decision 23/12/2026 (#209/8018410592): a guide whose source only gained blocks shows its draft with the gaps marked.
// Exact number of untranslated blocks per guide; every later addition or translation must update it on purpose.
const PARTIAL: Record<string, number> = {
  // 28/12/2026 (PCR-01 a PCR-11): the canonical section gained three Spanish product-information lines, so three more blocks
  // are reported as gaps in every drafted language until they are translated for all of them (the catalog keeps one block set).
  'pediatric-cardiac-arrest': 40, 'pediatric-arrhythmias': 25, 'pediatric-shock': 18,
  // 28/12/2026 (PS-01 a PS-11): la sepsis pediátrica gana dos líneas de perfil español de producto, la de los
  // antimicrobianos y la del soporte hemodinámico, que se declaran como dos huecos más en todos los idiomas con
  // borrador mientras no se traduzcan en los trece a la vez.
  'pediatric-sepsis': 13,
  'pediatric-major-trauma': 28, 'pediatric-emergency-medications': 24, 'pediatric-toxicology': 18, 'pediatric-burns': 25,
  'pediatric-acute-asthma': 21,
  // 28/12/2026 (SE-01 a SE-11): la sección canónica gana tres líneas de perfil español de producto, de modo que
  // se declaran tres huecos más en todos los idiomas con borrador mientras no se traduzcan en los trece a la vez.
  'pediatric-status-epilepticus': 16, [IMP12_3Q]: 19,
  // 28/12/2026 (HK-01 a HK-13): las dos secciones del potasio ganan dos líneas de perfil español de producto cada una,
  // de modo que pasan de borrador completo a borrador con dos huecos declarados en su sitio en los trece idiomas,
  // mientras no se traduzcan para todos a la vez (el catálogo exige un único conjunto de bloques).
  'potassium-emergencies': 2, 'pediatric-electrolyte-emergencies': 2,
  // 28/12/2026 (AN-01 a AN-12): la anafilaxia gana dos líneas de perfil español, la de la adrenalina y sus dispositivos
  // y la de los adyuvantes, declaradas como huecos en los trece idiomas con borrador mientras no se traduzcan.
  anaphylaxis: 2,
};
/** Guides whose untranslated lines carry no `3X-NN` identifier to list. */
// 28/12/2026 (HK-01 a HK-13): las dos líneas nuevas del potasio son perfil español en prosa, sin identificador `3X-NN` que listar.
const GAPS_WITHOUT_ID = [IMP12_3Q, ...PHASE2_K, 'anaphylaxis'];
const draftedFor = (id: string) => id === IMP12_3Q ? ALL_DRAFTS : IMP12_DRAFTS[id] ?? (IMP12_ES.includes(id) ? ['es'] : [...DRAFTED, ...([...PHASE1_ZH, ...BATCH2].includes(id) ? ['zh'] : []), ...(PHASE2.includes(id) ? PHASE2_LANGS : [])]);

describe('issue #209 · treatment coverage in the active language', () => {
  it('drafts load as lazy chunks; a guide whose file is not loaded fails safe (pending, no text, never complete)', async () => {
    await expect(translationCatalogReady).resolves.toBeUndefined();
    const unloaded = { id: 'not-yet-loaded-guide', sectionBody: guide('pediatric-sepsis').sectionBody };
    for (const l of LANGUAGES.filter((l) => l.code !== 'en')) expect(guideLanguageState(unloaded, l.code)).toEqual({ coverage: 'pending', reason: 'no_translation', sourceLanguage: 'en' });
  });

  it('the catalog holds exactly the drafted batches; nothing is marked reviewed', () => {
    expect(Object.keys(translationCatalog).sort()).toEqual([...DRAFTED_GUIDES].sort());
    for (const file of Object.values(translationCatalog)) for (const locale of Object.values(file.locales)) expect(locale.reviewedBy).toBeNull();
  });

  it('every manifest language has the coverage copy', () => {
    expect(Object.keys(copyTable).sort()).toEqual(LANGUAGES.map((l) => l.code).sort());
  });

  it.each(DRAFTED_GUIDES)('%s · classifies all 14 languages as complete, pending or blocked', (id) => {
    const states = Object.fromEntries(LANGUAGES.map((l) => [l.code, guideLanguageState(guide(id), l.code)]));
    expect(states.en).toMatchObject({ coverage: 'complete', reason: 'source_language' });
    for (const code of draftedFor(id)) {
      expect(states[code]).toMatchObject(PARTIAL[id] ? { coverage: 'partial', reason: 'draft_partial' } : { coverage: 'pending', reason: 'draft' });
      expect(states[code]!.partial?.filter((b) => b.text === null).length ?? 0, code).toBe(PARTIAL[id] ?? 0);
    }
    for (const l of LANGUAGES.filter((l) => !['en', ...draftedFor(id)].includes(l.code))) expect(states[l.code]).toMatchObject({ coverage: 'pending', reason: 'no_translation' });
    expect(Object.keys(translationCatalog[id]!.locales).sort()).toEqual([...draftedFor(id)].sort());
  });

  it.each(DRAFTED_GUIDES)('%s · each draft is aligned 1:1 with the canonical blocks and keeps numbers and routes', (id) => {
    const canonical = canonicalBlocks(guide(id).sectionBody);
    const translated = new Set(Object.values(translationCatalog[id]!.locales)[0]!.blocks.map((b) => b.source));
    // Only a declared partial guide may hold untranslated blocks, and exactly as many as declared.
    const source = PARTIAL[id] ? canonical.filter((block) => translated.has(blockHash(block))) : canonical;
    expect(canonical.length - source.length).toBe(PARTIAL[id] ?? 0);
    for (const [code, locale] of Object.entries(translationCatalog[id]!.locales)) {
      expect(locale.review, code).toBe('machine_draft_unreviewed');
      expect(locale.blocks.map((b) => b.source)).toEqual(source.map(blockHash));
      locale.blocks.forEach((b, i) => expect(protectedTokens(b.text), `${code}#${i}`).toBe(protectedTokens(source[i]!)));
    }
  });

  it('C-1 limits the two nondiagnostic examinations to suspected small-bowel bleeding', () => {
    const id = 'upper-gi-bleeding';
    const blocks = canonicalBlocks(guide(id).sectionBody);
    const index = blocks.findIndex(text => text.includes('For lower-source evaluation'));
    expect(blocks[index]).toContain('For lower-source evaluation, and for suspected small-bowel bleeding after nondiagnostic upper and lower endoscopy, use');
    const es = translationCatalog[id]!.locales.es!.blocks[index]!;
    expect(es.source).toBe(blockHash(blocks[index]!));
    expect(es.text).toContain('Para estudiar un origen bajo, o ante sospecha de sangrado del intestino delgado tras endoscopia alta y baja no diagnósticas,');
  });

  it('blocks a draft when the canonical source changes or a number is altered', () => {
    const base = guide('potassium-emergencies');
    expect(guideLanguageState({ ...base, sectionBody: base.sectionBody.replace('30 mL IV over 10 minutes', '30 mL IV over 5 minutes') }, 'es')).toMatchObject({ coverage: 'blocked', reason: 'source_changed' });
    const entry = translationCatalog['potassium-emergencies']!.locales.es!;
    const original = entry.blocks[1]!.text;
    try {
      entry.blocks[1]!.text = original.replace('30 mL', '3 mL');
      expect(guideLanguageState(base, 'es')).toMatchObject({ coverage: 'blocked', reason: 'protected_tokens_mismatch' });
    } finally { entry.blocks[1]!.text = original; }
  });

  // Work retest 07/12 (PR223): unit, value-unit, operator and range controls; negation stays a semantic-review limit.
  it.each([
    ['unit mmol/L → mg/dL', (t: string) => t.replace('6,5 mmol/L', '6,5 mg/dL'), 'blocked'],
    ['range endpoint order 6,0–6,4 → 6,4–6,0', (t: string) => t.replace('6,0–6,4', '6,4–6,0'), 'blocked'],
    ['unit g → mg', (t: string) => t.replace('glucosa 25 g en', 'glucosa 25 mg en'), 'blocked'],
    ['negation removed (semantic limit)', (t: string) => t.replace('no generalizar', 'generalizar'), 'pending'],
  ] as const)('ES potassium draft · %s', (_name, mutate, expected) => {
    const base = translatedOnly('potassium-emergencies');
    const entry = translationCatalog['potassium-emergencies']!.locales.es!;
    const original = entry.blocks[3]!.text;
    const mutated = mutate(original);
    expect(mutated).not.toBe(original);
    try {
      entry.blocks[3]!.text = mutated;
      expect(guideLanguageState(base, 'es')).toMatchObject(expected === 'blocked' ? { coverage: 'blocked', reason: 'protected_tokens_mismatch' } : { coverage: 'pending', reason: 'draft' });
    } finally { entry.blocks[3]!.text = original; }
  });

  it('protected tokens bind values to units, operators and ranges, with ASCII and typographic forms equivalent', () => {
    expect(protectedTokens('**2.5 mg if <=25 kg**, 10--12 mmol/L')).toBe(protectedTokens('**2,5 mg si ≤25 kg**, 10–12 mmol/L'));
    expect(protectedTokens('5 mmol/kg/day')).toBe(protectedTokens('5 mmol/kg/día'));
    expect(protectedTokens('For >20 kg, one unit')).not.toBe(protectedTokens('Por encima de 20 kg, una unidad'));
    expect(protectedTokens('30 g')).not.toBe(protectedTokens('30 mg'));
    expect(protectedTokens('10 mmol/h')).not.toBe(protectedTokens('10 mmol/kg/h'));
  });

  // Work retest of da8d877c (owner, 07/12): sign and operator-value-unit tuple; synthetic mutations, not observed defects.
  it('protected tokens keep the sign and bind operator, value and unit as one tuple', () => {
    expect(protectedTokens('−2 mmol/L')).not.toBe(protectedTokens('2 mmol/L'));
    expect(protectedTokens('-2 mmol/L')).toBe(protectedTokens('−2 mmol/L'));
    expect(protectedTokens('>5 mg; <5 g')).not.toBe(protectedTokens('<5 mg; >5 g'));
    expect(protectedTokens('<-2 mmol/L')).not.toBe(protectedTokens('<2 mmol/L'));
    expect(protectedTokens('-2 mmol/L; 2 mg')).not.toBe(protectedTokens('2 mmol/L; -2 mg'));
    expect(protectedTokens('−2 mmol/L; 2 mg')).toBe(protectedTokens('-2 mmol/L; 2 mg'));
    expect(protectedTokens('beta-2 mg')).toBe(protectedTokens('beta 2 mg'));
    expect(protectedTokens('10 - 12 mmol/L')).toBe(protectedTokens('10–12 mmol/L'));
    expect(protectedTokens('COVID-19, 6,0-6,4 mmol/L')).toBe(protectedTokens('COVID-19, 6.0–6.4 mmol/L'));
    // Declared limits that stay with semantic review: translated unit words and negations.
    expect(protectedTokens('5 mg/kg/day')).toBe(protectedTokens('5 mg/kg/dose'));
    expect(protectedTokens('do not give 5 mg')).toBe(protectedTokens('give 5 mg'));
  });

  it.each(['blank block', 'changed link', 'blank reviewer'] as const)('rejects invalid draft metadata or content: %s', issue => {
    const base = guide('cns-infection');
    const locales = translationCatalog[base.id]!.locales;
    const original = locales.es!;
    const entry = structuredClone(original);
    locales.es = entry;
    try {
      if (issue === 'blank reviewer') {
        entry.review = 'clinically_reviewed';
        entry.reviewedBy = '   ';
        expect(guideLanguageState(base, 'es')).toMatchObject({ coverage: 'pending', reason: 'draft' });
        return;
      }
      if (issue === 'blank block') entry.blocks[0]!.text = '   ';
      else {
        const block = entry.blocks[1]!;
        expect(block.text).toContain('www.ncbi.nlm.nih.gov');
        block.text = block.text.replace('www.ncbi.nlm.nih.gov', 'example.invalid');
      }
      const state = guideLanguageState(base, 'es');
      expect(state.coverage).toBe('blocked');
      expect(state.blocks).toBeUndefined();
    } finally { locales.es = original; }
  });

  it('a draft is never reported complete without a recorded clinical reviewer', () => {
    const entry = translationCatalog['pediatric-dehydration-shock']!.locales.pt!;
    const saved = { review: entry.review, reviewedBy: entry.reviewedBy };
    try {
      entry.review = 'clinically_reviewed';
      expect(guideLanguageState(guide('pediatric-dehydration-shock'), 'pt').coverage).toBe('pending');
    } finally { Object.assign(entry, saved); }
  });

  // Owner decision 23/12/2026 (#209/8018410592). Synthetic source changes over a fully drafted guide.
  describe('partial drafts', () => {
    const base = translatedOnly('potassium-emergencies');
    const NEW = '- **NEW-01 | test:** synthetic block, 7 mg/kg IV.';
    const lines = base.sectionBody.trim().split(/\n(?=- )/);
    const body = (parts: string[]) => ({ ...base, sectionBody: parts.join('\n') });

    it.each([['start', 0], ['middle', 3], ['end', lines.length]] as const)('a block added at the %s is reported in place and the rest of the draft stays', (_where, at) => {
      const state = guideLanguageState(body([...lines.slice(0, at), NEW, ...lines.slice(at)]), 'es');
      expect(state).toMatchObject({ coverage: 'partial', reason: 'draft_partial' });
      expect(state.blocks).toBeUndefined();
      expect(state.partial).toHaveLength(lines.length + 1);
      expect(state.partial![at]).toEqual({ source: NEW.slice(2), text: null });
      expect(state.partial!.filter((_, i) => i !== at).map((b) => b.text)).toEqual(translationCatalog[base.id]!.locales.es!.blocks.map((b) => b.text));
    });

    it.each([
      ['changed', [...lines.slice(0, 2), lines[2]!.replace(/\d/, '9'), ...lines.slice(3), NEW]],
      ['removed', [...lines.slice(0, 2), ...lines.slice(3), NEW]],
      ['moved', [lines[1]!, lines[0]!, ...lines.slice(2), NEW]],
      ['replaced by a new one', [...lines.slice(0, 2), NEW, ...lines.slice(3)]],
      ['changed in last position', [...lines.slice(0, -1), `${lines.at(-1)} x`, NEW]],
      ['removed from last position', [...lines.slice(0, -1), NEW]],
    ] as const)('a translated block that was %s still withdraws the whole draft', (_name, parts) => {
      const state = guideLanguageState(body([...parts]), 'es');
      expect(state).toMatchObject({ coverage: 'blocked', reason: 'source_changed' });
      expect(state.partial).toBeUndefined();
      expect(state.blocks).toBeUndefined();
    });

    it('an altered number in any kept block still withdraws the whole draft', () => {
      const entry = translationCatalog[base.id]!.locales.es!;
      const original = entry.blocks[1]!.text;
      try {
        entry.blocks[1]!.text = original.replace('30 mL', '3 mL');
        expect(entry.blocks[1]!.text).not.toBe(original);
        expect(guideLanguageState(body([...lines, NEW]), 'es')).toMatchObject({ coverage: 'blocked', reason: 'protected_tokens_mismatch' });
      } finally { entry.blocks[1]!.text = original; }
    });

    it('an empty draft is withdrawn, never shown as a guide with every block missing', () => {
      const entry = translationCatalog[base.id]!.locales.es!;
      const saved = entry.blocks;
      try {
        entry.blocks = [];
        expect(guideLanguageState(base, 'es')).toMatchObject({ coverage: 'blocked', reason: 'source_changed' });
      } finally { entry.blocks = saved; }
    });

    it('a translation withdrawn by hand is recorded with its reason and its source is really gone', () => {
      const retired = Object.values(translationCatalog).flatMap((file) => (file.retired ?? []).map((row) => ({ id: file.guideId, ...row })));
      // Sorted: the drafts load as lazy chunks, so the catalog order is not fixed.
      expect(retired.map((row) => `${row.id}/${row.source}`).sort()).toEqual(['pediatric-sepsis/40c54cd4', 'pediatric-status-epilepticus/59476f5e']);
      for (const row of retired) {
        expect(row.reason).toMatch(/#209\/\d+/);
        expect(row.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(canonicalBlocks(guide(row.id).sectionBody).map(blockHash)).not.toContain(row.source);
        for (const locale of Object.values(translationCatalog[row.id]!.locales)) expect(locale.blocks.map((b) => b.source)).not.toContain(row.source);
      }
    });

    it('shows gaps and translated blocks in canonical order, with their text, also on paper', () => {
      const plain = (text: string) => text.replace(/\*\*|`/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\s+/g, ' ').trim();
      const synthetic = { ...base, sectionBody: ['- **3G-CA90 | test:** N1', lines[0]!, '- N2', '- N3', ...lines.slice(1), '- N4'].join('\n') };
      render(<MemoryRouter><I18nextProvider i18n={i18n}><ActiveLanguageTreatment guide={synthetic} lang="es" /></I18nextProvider></MemoryRouter>);
      const es = translationCatalog[base.id]!.locales.es!.blocks.map((b) => plain(b.text));
      const gap = (count: number) => copyTable.es.missingHere.replace('{{count}}', String(count));
      const rows = [...screen.getByTestId('guide-locale-blocks').children].map((li) => {
        const printed = li.cloneNode(true) as HTMLElement;
        printed.querySelectorAll('.no-print, [aria-hidden="true"]').forEach((node) => node.remove());
        return plain(printed.textContent!);
      });
      expect(rows).toEqual([`${gap(1)}3G-CA90`, es[0], gap(2), ...es.slice(1), gap(1)]);
      for (const el of [screen.getByTestId('guide-locale-notice'), ...screen.getAllByTestId('guide-locale-missing')]) expect(el.closest('.no-print')).toBeNull();
      expect(screen.getByTestId('guide-locale-draft-meta')).toBeInTheDocument();
      expect(screen.getByTestId('guide-locale-treatment').className).toContain('border-amber-600');
    });

    // Fixed per language on purpose: "incomplete", "read it before deciding" and "not validated" can only be reworded together with this table.
    it.each([
      ['es', 'TRADUCCIÓN INCOMPLETA', 'antes de decidir', 'No es una versión validada'],
      ['en', 'INCOMPLETE TRANSLATION', 'before deciding', 'Not a validated version'],
      ['pt', 'TRADUÇÃO INCOMPLETA', 'antes de decidir', 'Não é uma versão validada'],
      ['zh', '翻译不完整', '做出决定前', '并非经过验证的版本'],
      ['fr', 'TRADUCTION INCOMPLÈTE', 'avant de décider', 'Ce n’est pas une version validée'],
      ['de', 'UNVOLLSTÄNDIGE ÜBERSETZUNG', 'vor einer Entscheidung', 'Keine validierte Fassung'],
      ['it', 'TRADUZIONE INCOMPLETA', 'prima di decidere', 'Non è una versione validata'],
      ['ru', 'ПЕРЕВОД НЕПОЛНЫЙ', 'до принятия решения', 'Это не утверждённая версия'],
      ['ja', '翻訳は未完成です', '判断する前に', '検証済みの版ではありません'],
      ['ko', '번역이 완료되지 않음', '결정하기 전에', '검증된 버전이 아닙니다'],
      ['hi', 'अनुवाद अधूरा है', 'निर्णय लेने से पहले', 'यह मान्य संस्करण नहीं है'],
      ['tr', 'ÇEVİRİ EKSİK', 'karar vermeden önce', 'Doğrulanmış bir sürüm değildir'],
      ['id', 'TERJEMAHAN BELUM LENGKAP', 'sebelum mengambil keputusan', 'Bukan versi yang tervalidasi'],
      ['ar', 'الترجمة غير مكتملة', 'قبل اتخاذ القرار', 'وليس نسخة معتمدة'],
    ] as const)('%s · the partial notice says incomplete, read before deciding and not validated', (code, ...fragments) => {
      const notice = copyTable[code].partial;
      let from = 0;
      for (const fragment of fragments) { const at = notice.indexOf(fragment, from); expect(at, fragment).toBeGreaterThanOrEqual(0); from = at + fragment.length; }
    });

    it('is never reported complete or pending, not even with a recorded clinical reviewer', () => {
      const entry = translationCatalog[base.id]!.locales.es!;
      const saved = { review: entry.review, reviewedBy: entry.reviewedBy };
      try {
        Object.assign(entry, { review: 'clinically_reviewed', reviewedBy: 'Synthetic reviewer' });
        expect(guideLanguageState(base, 'es').coverage).toBe('complete');
        expect(guideLanguageState(body([...lines, NEW]), 'es').coverage).toBe('partial');
      } finally { Object.assign(entry, saved); }
    });

    it('every language has the partial copy with its placeholders', () => {
      for (const [code, copy] of Object.entries(copyTable)) {
        for (const slot of ['{{missing}}', '{{total}}', '{{language}}']) expect(copy.partial, code).toContain(slot);
        expect(copy.missingHere, code).toContain('{{count}}');
        expect(copy.showMissing, code).toContain('{{language}}');
        expect(copy.hideMissing.trim(), code).not.toBe('');
      }
    });
  });
});

describe('issue #209 · GuideReader in the browser DOM', () => {
  beforeEach(() => { localStorage.clear(); });
  const view = (id: string, lang: string) => render(<MemoryRouter><I18nextProvider i18n={i18n}><GuideReader guide={guide(id)} lang={lang} /></I18nextProvider></MemoryRouter>);

  it.each(Object.keys(IMP12_DRAFTS).flatMap(id => LANGUAGES.map(({code}) => [id, code] as const)))(
    'IMP-12 · %s in %s exposes only aligned draft content or the explicit source', (id, code) => {
      view(id, code);
      const panel = screen.getByTestId('guide-locale-treatment');
      if (code === 'en') {
        expect(panel.dataset.reason).toBe('source_language');
        return;
      }
      expect(panel.dataset.coverage).toBe('pending');
      expect(screen.getByTestId('guide-locale-switch')).toBeVisible();
      expect(screen.queryByTestId('guide-locale-source')).toBeNull();
      const blocks = screen.queryByTestId('guide-locale-blocks');
      if (!IMP12_DRAFTS[id]!.includes(code)) {
        expect(panel.dataset.reason).toBe('no_translation');
        expect(blocks).toBeNull();
        return;
      }
      expect(panel.dataset.reason).toBe('draft');
      expect(screen.getByTestId('guide-locale-notice')).toHaveTextContent(copyTable[code as keyof typeof copyTable].pendingDraft);
      expect(within(blocks!).getAllByRole('listitem')).toHaveLength(canonicalBlocks(guide(id).sectionBody).length);
      expect(blocks!.closest('.no-print')).toBeNull();
    },
  );

  it.each(LANGUAGES)('C50 · CNS reference scope and safety in $code', ({code}) => {
    const {container}=view('cns-infection', code);
    const box=screen.getByTestId('guide-locale-treatment');
    expect(box.dataset.coverage).toBe(code==='en'?'complete':'pending');
    expect(box.querySelector('input:checked')).toBeNull();
    if(code==='en'||code==='es'||code==='pt'){
      const terms=code==='en'?['life-threatening','and beta-lactams are appropriate','liver cirrhosis','cochlear-implant','very low certainty']:
        code==='es'?['evitar toda la clase','cirrosis','implante coclear','certeza muy baja','lugar y hora']:
        ['evitar toda a classe','cirrose','implante coclear','certeza muito baixa','local e hora'];
      for(const term of terms)expect(code==='en'?container:box).toHaveTextContent(term);
      expect(code==='en'?container:box).not.toHaveTextContent(/(?:ampicilina|ampicillin|ceftriaxona|ceftriaxone)\s*\d+\s*(?:g|mg)/i);
    }else{
      expect(guideLanguageState(guide('cns-infection'),code).reason).not.toBe('source_language');
      expect(box).not.toHaveTextContent('and beta-lactams are appropriate');
    }
  });

  it.each([
    ['es', 'embarazo, tratamiento inmunosupresor, trasplante de órgano', 'evitar toda la clase', '4 semanas siguientes al alta'],
    ['pt', 'gravidez, terapêutica imunossupressora, transplante de órgão', 'evitar toda a classe', '4 semanas seguintes à alta'],
  ])('R4 · %s keeps allergy, Listeria and follow-up together without selecting therapy', (lang, risk, allergy, hearing) => {
    view('cns-infection', lang);
    const box = screen.getByTestId('guide-locale-treatment');
    expect(box.dataset.coverage).toBe('pending');
    expect(box.closest('details')).toBeNull();
    for (const text of ['>60', risk, allergy, hearing, 'B.2.2', 'C.4']) expect(box).toHaveTextContent(text);
    expect(box).toHaveTextContent(lang === 'es'
      ? 'y se pueden usar betalactámicos, añadir ampicilina o amoxicilina IV a la pauta empírica inicial'
      : 'e for possível usar betalactâmicos, associar ampicilina ou amoxicilina IV ao esquema empírico inicial');
    // D1: diabetes, end-stage kidney disease, cirrhosis and alcohol are independent WHO risk factors, not forms of immunosuppression.
    expect(box.textContent).not.toMatch(/inmunodepresión, incluidos|imunodepressão, incluindo/);
    expect(box).toHaveTextContent(lang === 'es'
      ? 'diabetes mellitus, enfermedad renal terminal, cirrosis hepática o trastorno por consumo de alcohol'
      : 'diabetes mellitus, doença renal terminal, cirrose hepática ou perturbação por consumo de álcool');
    expect(box).not.toHaveTextContent('life-threatening reaction');
    expect(box.querySelector('input:checked')).toBeNull();
  });

  // PA-01 to PA-10 (22/12/2026): negations and exceptions are outside the automatic token control, so they are pinned per language.
  it.each([
    ['es', 'salino isotónico, NO con Ringer lactato', 'Ayuno durante las primeras 48 h', 'POR SÍ SOLA no justifica iniciar antibióticos', 'no es una regla de alta'],
    ['pt', 'soro salino isotónico, NÃO com lactato de Ringer', 'Jejum durante as primeiras 48 h', 'ISOLADAMENTE não justifica iniciar antibióticos', 'não é uma regra de alta'],
    ['zh', '使用等渗盐水扩容，不得使用乳酸林格液', '最初 48 h 禁食', '不得启动抗生素', '并非出院规则'],
    ['fr', 'soluté salé isotonique, PAS par Ringer lactate', 'Jeûne pendant les premières 48 h', 'À ELLE SEULE ne justifie pas de débuter des antibiotiques', "n'est pas une règle de sortie"],
    ['de', 'isotoner Kochsalzlösung auffüllen, NICHT mit Ringer-Laktat', 'Nüchtern in den ersten 48 h', 'ALLEIN sind kein Grund für den Beginn von Antibiotika', 'ist keine Entlassungsregel'],
    ['it', 'soluzione salina isotonica, NON con Ringer lattato', 'Digiuno per le prime 48 h', 'DA SOLO non giustifica di iniziare antibiotici', 'non è una regola di dimissione'],
    ['ru', 'изотоническим раствором натрия хлорида, НЕ лактатом Рингера', 'Голод в течение первых 48 h', 'САМО ПО СЕБЕ не является основанием для начала антибиотиков', 'не является правилом выписки'],
    ['ja', '等張食塩液で容量を補充する。乳酸リンゲル液は使用しない', '最初の 48 h は絶食', 'のみでは抗菌薬を開始しない', '退院基準ではない'],
    ['ko', '등장성 식염수로 용적을 보충한다. 젖산 링거액은 사용하지 않는다', '처음 48 h 동안 금식', '상승만으로는 항생제를 시작하지 않는다', '퇴원 기준이 아니다'],
    ['hi', 'आइसोटोनिक सलाइन से आयतन बढ़ाएँ, रिंगर लैक्टेट से नहीं', 'पहले 48 h उपवास रखें', 'बढ़ने पर एंटीबायोटिक शुरू न करें', 'छुट्टी का नियम नहीं है'],
    ['tr', 'izotonik salin ile genişletin, Ringer laktat ile DEĞİL', 'İlk 48 h aç bırakın', 'TEK BAŞINA antibiyotik başlama gerekçesi değildir', 'taburculuk kuralı değildir'],
    ['id', 'salin isotonik, BUKAN Ringer laktat', 'Puasakan selama 48 h pertama', 'SAJA bukan alasan untuk memulai antibiotik', 'bukan aturan pemulangan'],
    ['ar', 'بمحلول ملحي متساوي التوتر، وليس برينغر لاكتات', 'صيام خلال أول \u200e48 h', 'وحده لا يبرر بدء المضادات الحيوية', 'ليس قاعدة للخروج'],
  ])('%s · pancreatitis keeps the PA-04, PA-05, PA-06 and PA-10 safety wording in their own lines', (code, saline, fasting, markers, discharge) => {
    view('pancreatitis', code);
    const lines = within(screen.getByTestId('guide-locale-blocks')).getAllByRole('listitem').map((item) => item.textContent ?? '');
    const line = (n: string) => lines.find((text) => text.startsWith(`PA-${n} |`))!;
    expect(lines.filter((text) => /^PA-\d\d \|/.test(text)).map((text) => text.slice(3, 5))).toEqual(['01', '02', '03', '04', '05', '06', '07', '08', '09', '10']);
    expect(line('04')).toContain(saline);
    expect(line('05')).toContain(fasting);
    expect(line('06')).toContain(markers);
    expect(line('10')).toContain(discharge);
  });

  it('Arabic pancreatitis draft marks every operator and range left-to-right so 24-48 and >14 mg/dL cannot appear reversed', () => {
    const text = translationCatalog.pancreatitis!.locales.ar!.blocks.map((b) => b.text).join('\n');
    const loose = [...text.matchAll(/(?<![\u200e\d.-])(?:[<>≤≥]\d|\d+-\d+ (?:h|mmHg|ساعة))/g)].map((m) => m[0]);
    expect(loose).toEqual([]);
    expect(text).not.toMatch(/\d(?:--|–)\d/);
  });

  it('Arabic blocks that open with a Latin identifier keep the right-to-left direction of the draft', () => {
    view('pancreatitis', 'ar');
    expect(screen.getByTestId('guide-locale-treatment')).toHaveAttribute('dir', 'rtl');
    for (const item of within(screen.getByTestId('guide-locale-blocks')).getAllByRole('listitem')) expect(item.getAttribute('style')).toContain('unicode-bidi: isolate');
  });

  it.each([
    ['en', 'discuss suspected cerebral injury immediately with a senior doctor. Involve the consultant on call and discuss transfer with intensive care or the paediatric retrieval service.', 'discuss suspected injury with intensive care immediately.'],
    ['es', 'comentar de inmediato la sospecha de lesión cerebral con un médico sénior. Consultar al especialista de guardia y valorar el traslado con cuidados intensivos o con el servicio de transporte pediátrico.', 'consultar inmediatamente con cuidados intensivos.'],
    ['pt', 'discutir de imediato a suspeita de lesão cerebral com um médico sénior. Consultar o especialista de serviço e avaliar a transferência com os cuidados intensivos ou com a equipa de transporte pediátrico.', 'contactar imediatamente os cuidados intensivos.'],
  ] as const)('%s · RCH distinguishes immediate senior review from transfer coordination', (lang, advice, conflated) => {
    view('pediatric-dka', lang);
    const box = screen.getByTestId('guide-locale-treatment');
    expect(box.dataset.coverage).toBe(lang === 'en' ? 'complete' : 'pending');
    const text = lang === 'en' ? document.querySelector('.canonical-body')?.textContent : box.textContent;
    expect(text).toContain(advice);
    expect(text).not.toContain(conflated);
  });

  it('UKKA 16.3 · specifies one combined IV infusion in the original', () => {
    const text = guide('potassium-emergencies').sectionBody;
    expect(text).toContain('soluble insulin 10 units in glucose 25 g by IV infusion over 15--30 minutes');
    expect(text).not.toContain('10 units IV plus glucose');
  });

  it.each([
    ['de', '10 Einheiten lösliches Insulin in 25 g Glucose als gemeinsame IV-Infusion über 15--30 Minuten', 'Anhang 4b', 'IV plus Glucose'],
    ['it', '10 unità di insulina solubile in 25 g di glucosio in un’unica infusione EV di 15--30 minuti', 'Appendice 4b', 'EV più glucosio'],
    ['ru', '10 единиц растворимого инсулина в 25 g глюкозы в виде единой в/в инфузии за 15--30 минут', 'Приложение 4b', 'в/в плюс глюкоза'],
    ['tr', '10 ünite çözünür insülini 25 g glukoz içinde tek bir IV infüzyonla 15--30 dakikada verin', 'Ek 4b', 'IV artı glukoz'],
    ['id', '10 unit insulin larut dalam 25 g glukosa melalui satu infus IV selama 15--30 menit', 'Lampiran 4b', 'IV ditambah glukosa'],
    ['ja', '可溶性インスリン 10 単位をブドウ糖 25 g に混合し、15--30 分かけて一緒に点滴静注する', '付録 4b', '単位静注にブドウ糖'],
    ['ko', '수용성 인슐린 10 단위를 포도당 25 g에 섞어 15--30 분에 걸쳐 함께 정맥 주입한다', '부록 4b', '정맥 투여와 포도당'],
    ['hi', 'घुलनशील इंसुलिन 10 यूनिट को ग्लूकोज 25 g में मिलाकर एक ही IV इन्फ्यूजन में 15--30 मिनट में दें', 'परिशिष्ट 4b', 'IV के साथ ग्लूकोज'],
    ['ar', 'إنسولين ذوّاب 10 وحدات في 25 g من الغلوكوز ضمن تسريب وريدي واحد خلال 15--30 دقيقة', 'الملحق المنفصل 4b', 'وحدات وريديًا مع غلوكوز'],
    ['es', 'insulina soluble 10 unidades y glucosa 25 g en perfusión IV conjunta durante 15–30 minutos', 'anexo 4b', 'insulina rápida'],
    ['pt', 'insulina solúvel 10 unidades e glicose 25 g em perfusão IV conjunta durante 15–30 minutos', 'anexo 4b', 'insulina rápida'],
    ['fr', 'insuline soluble 10 unités et glucose 25 g en perfusion IV conjointe sur 15--30 minutes', 'annexe 4b', 'insuline rapide'],
    ['zh', '可溶性胰岛素 10 单位与葡萄糖 25 g 一同静脉输注，用时 15--30 分钟', '附录 4b', '胰岛素 10 单位静脉注射'],
  ])('%s · keeps soluble insulin and glucose in one infusion, distinct from appendix 4b', (code, infusion, appendix, ambiguous) => {
    view('potassium-emergencies', code);
    const box = screen.getByTestId('guide-locale-treatment');
    // 28/12/2026 (HK-01 a HK-13): el borrador pasa a parcial porque el canon gana dos líneas de perfil español sin traducir.
    expect(box.dataset.coverage).toBe('partial');
    const text = box.textContent ?? '';
    expect(text).toContain(infusion);
    expect(text).not.toContain(ambiguous);
    expect(text.indexOf(appendix)).toBeGreaterThan(text.indexOf(infusion));
  });

  it.each(LANGUAGES.map((l) => l.code))('%s · the calcium-salt warning follows the calcium dose and authorizes no larger volume (CA-01)', (code) => {
    const blocks = code === 'en' ? canonicalBlocks(guide('potassium-emergencies').sectionBody) : translationCatalog['potassium-emergencies']!.locales[code]!.blocks.map((b) => b.text);
    // 28/12/2026 (HK-01 a HK-13): diez bloques en el canon y ocho traducidos; las dos líneas nuevas de perfil español son los huecos.
    expect(blocks).toHaveLength(code === 'en' ? 10 : 8);
    expect(blocks[1]).toMatch(/10 mL/);
    const warning = blocks[2]!.replace(/(\d),(\d)/g, '$1.$2');
    for (const token of ['6.8 mmol', '4.565 mmol', '9.13 mEq', '2.25 mmol', 'CIMA 49072', 'CIMA 69465', '`calcium-magnesium-emergencies`']) expect(warning, token).toContain(token);
    // The volume that would supply 6.8 mmol with CIMA 49072 is an open owner decision: it must not appear as a figure.
    expect(warning).not.toMatch(/14\.9|15 mL/);
  });

  it('Spanish shows the complete K treatment visibly, labelled as an unreviewed draft', () => {
    view('potassium-emergencies', 'es');
    const box = screen.getByTestId('guide-locale-treatment');
    expect(box.dataset.coverage).toBe('partial');
    expect(box.textContent).toContain('gluconato cálcico al 10 % 30 mL IV en 10 minutos');
    expect(box.textContent).toContain('Nunca administrar potasio IV en bolo');
    expect(screen.getByTestId('guide-locale-notice').textContent).toMatch(/borrador automático sin revisión médica/);
    expect(box.closest('details')).toBeNull();
  });

  it.each(LANGUAGES.filter((l) => !['en', 'es', 'pt', 'fr', 'zh'].includes(l.code)).map((l) => l.code))('%s · no English treatment is shown until the user chooses it (guide without a draft in that language)', (code) => {
    view('anaphylaxis', code);
    const box = screen.getByTestId('guide-locale-treatment');
    expect(box.dataset.coverage).toBe('pending');
    expect(document.body.textContent).not.toContain('Adrenaline (epinephrine) IM is first-line');
    fireEvent.click(screen.getByTestId('guide-locale-show-source'));
    expect(screen.getByTestId('guide-locale-source').textContent).toContain('Adrenaline (epinephrine) IM is first-line');
  });

  it('Chinese shows the P1 draft labelled unreviewed and no English treatment until chosen (DEC-209-A phase 1)', () => {
    view('pediatric-electrolyte-emergencies', 'zh');
    const box = screen.getByTestId('guide-locale-treatment');
    expect(box.dataset.coverage).toBe('partial');
    expect(box.textContent).toContain('0.2 mmol/kg/h，持续 3 h，最大 10 mmol/h');
    expect(box.textContent).toContain('绝不可静脉推注钾');
    expect(document.body.textContent).not.toContain('IV potassium is high-risk');
    expect(screen.getByTestId('guide-locale-notice').textContent?.length).toBeGreaterThan(0);
  });

  it('K 1,2 (DEC-209-A phase 2): every manifest language has both potassium guides as unreviewed drafts', () => {
    for (const id of PHASE2_K) {
      expect(Object.keys(translationCatalog[id]!.locales).sort()).toEqual(LANGUAGES.map((l) => l.code).filter((c) => c !== 'en').sort());
      for (const l of LANGUAGES) expect(guideLanguageState(guide(id), l.code).coverage, `${id}/${l.code}`).toBe(l.code === 'en' ? 'complete' : 'partial');
    }
  });

  it.each([
    ['ja', 'potassium-emergencies', 'カリウムを決して静脈内ボーラス投与せず', 'Never IV-push potassium'],
    ['ar', 'potassium-emergencies', 'لا تعطِ البوتاسيوم أبدًا دفعةً وريدية', 'Never IV-push potassium'],
    ['hi', 'pediatric-electrolyte-emergencies', '0.2 mmol/kg/h, अधिकतम 10 mmol/h', 'IV potassium is high-risk'],
    ['de', 'pediatric-electrolyte-emergencies', '0.2 mmol/kg/h', 'IV potassium is high-risk'],
  ] as const)('%s · %s draft is shown labelled unreviewed and without English treatment (DEC-209-A phase 2)', (code, id, needle, english) => {
    view(id, code);
    const box = screen.getByTestId('guide-locale-treatment');
    expect(box.dataset.coverage).toBe('partial');
    expect(box.textContent).toContain(needle);
    expect(document.body.textContent).not.toContain(english);
    // 28/12/2026 (HK-01 a HK-13): el aviso es ahora el de traducción incompleta, con el recuento de huecos en el idioma activo.
    const total = canonicalBlocks(guide(id).sectionBody).length;
    expect(screen.getByTestId('guide-locale-notice').textContent).toContain(
      (copyTable as Record<string, { partial: string }>)[code]!.partial.replace('{{missing}}', String(PARTIAL[id]!)).replace('{{total}}', String(total)).replace('{{language}}', 'English'));
  });

  it.each(Object.keys(PARTIAL).flatMap((id) => draftedFor(id).map((code) => [id, code] as const)))('%s · %s partial draft counts and marks every gap, and shows English only on request', (id, code) => {
    view(id, code);
    const copy = copyTable[code as keyof typeof copyTable];
    const box = screen.getByTestId('guide-locale-treatment');
    expect(box.dataset.coverage).toBe('partial');
    expect(box.dataset.reason).toBe('draft_partial');
    const canonical = canonicalBlocks(guide(id).sectionBody);
    const drafted = new Set(translationCatalog[id]!.locales[code]!.blocks.map((b) => b.source));
    const gaps = canonical.filter((b) => !drafted.has(blockHash(b)));
    expect(gaps).toHaveLength(PARTIAL[id]!);
    const notice = screen.getByTestId('guide-locale-notice');
    expect(notice).toHaveAttribute('role', 'status');
    expect(notice).toHaveTextContent(copy.partial.replace('{{missing}}', String(gaps.length)).replace('{{total}}', String(canonical.length)).replace('{{language}}', 'English'));
    const ids = gaps.flatMap((b) => b.match(/^(?:Other guideline position \([^)]*\): )?\*\*(\d[A-Z]-[A-Z]+\d+) \|/)?.[1] ?? []);
    // Every gap lists its identifier, also behind the "Other guideline position" label; some earlier lines have none to list.
    expect(ids).toHaveLength(GAPS_WITHOUT_ID.includes(id) ? 0 : gaps.filter((b) => /^(?:Other guideline position \([^)]*\): )?\*\*\d[A-Z]-/.test(b)).length);
    if (!GAPS_WITHOUT_ID.includes(id)) expect(ids.length).toBeGreaterThan(0);
    expect(screen.queryAllByTestId('guide-locale-missing-ids').flatMap((p) => p.textContent!.split(', '))).toEqual(ids);
    const markers = screen.getAllByTestId('guide-locale-missing');
    expect(markers.reduce((sum, m) => sum + Number(m.dataset.count), 0)).toBe(gaps.length);
    const list = screen.getByTestId('guide-locale-blocks');
    expect(list.children).toHaveLength(drafted.size + markers.length);
    // No silent fallback: neither the panel nor the open page holds an untranslated block before the reader asks for it.
    const visible = document.body.cloneNode(true) as HTMLElement;
    visible.querySelectorAll('details').forEach((d) => d.remove());
    // Sin el marcado de negrita: el DOM imprime el texto, no los asteriscos (una línea puede empezar por **).
    const probe = gaps[0]!.slice(gaps[0]!.indexOf(':** ') + 4).replace(/\*\*/g, '').slice(0, 50);
    expect(visible.textContent).not.toContain(probe);
    expect(screen.queryByTestId('guide-locale-untranslated')).toBeNull();
    const toggle = screen.getByTestId('guide-locale-show-untranslated');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    const shown = screen.getAllByTestId('guide-locale-untranslated');
    expect(shown.flatMap((s) => [...s.children])).toHaveLength(gaps.length);
    for (const s of shown) { expect(s).toHaveAttribute('lang', 'en'); expect(s).toHaveAttribute('dir', 'ltr'); }
    expect(box.textContent).toContain(probe);
    fireEvent.click(toggle);
    expect(screen.queryByTestId('guide-locale-untranslated')).toBeNull();
    // The same choice is offered at the gap itself.
    fireEvent.click(screen.getAllByTestId('guide-locale-show-here')[0]!);
    expect(screen.getAllByTestId('guide-locale-untranslated')).toHaveLength(markers.length);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it.each([['pediatric-cardiac-arrest', '3G-CA36'], ['pediatric-arrhythmias', '3G-AR25'], ['pediatric-major-trauma', '3I-MT17'], ['pediatric-sepsis', '3H-SE10']] as const)('%s · the gap marker names %s, whatever label precedes it', (id, line) => {
    view(id, 'es');
    expect(screen.getAllByTestId('guide-locale-missing-ids').flatMap((p) => p.textContent!.split(', '))).toContain(line);
  });

  it('the choice to read untranslated blocks does not carry over to another language or guide', () => {
    const ui = (id: string, lang: string) => <MemoryRouter><I18nextProvider i18n={i18n}><GuideReader guide={guide(id)} lang={lang} /></I18nextProvider></MemoryRouter>;
    const { rerender } = render(ui('pediatric-shock', 'de'));
    fireEvent.click(screen.getByTestId('guide-locale-show-untranslated'));
    expect(screen.getAllByTestId('guide-locale-untranslated').length).toBeGreaterThan(0);
    rerender(ui('pediatric-shock', 'it'));
    expect(screen.queryByTestId('guide-locale-untranslated')).toBeNull();
    rerender(ui('pediatric-sepsis', 'de'));
    expect(screen.queryByTestId('guide-locale-untranslated')).toBeNull();
  });

  it('the canonical source opened in one language is closed again in another language or guide', () => {
    const ui = (id: string, lang: string) => <MemoryRouter><I18nextProvider i18n={i18n}><GuideReader guide={guide(id)} lang={lang} /></I18nextProvider></MemoryRouter>;
    const { rerender } = render(ui('anaphylaxis', 'de'));
    fireEvent.click(screen.getByTestId('guide-locale-show-source'));
    expect(screen.getByTestId('guide-locale-source')).toBeInTheDocument();
    rerender(ui('anaphylaxis', 'it'));
    expect(screen.queryByTestId('guide-locale-source')).toBeNull();
    rerender(ui('pediatric-dka', 'de'));
    expect(screen.queryByTestId('guide-locale-source')).toBeNull();
  });

  it.each(PHASE2.filter((id) => !PHASE2_K.includes(id) && !PARTIAL[id]).flatMap((id) => [...PHASE2_LANGS, ...(BATCH2.includes(id) ? ['zh'] : [])].map((code) => [id, code] as const)))('%s · %s draft shown in full, labelled unreviewed, no English blocks (DEC-209-A phase 2)', (id, code) => {
    view(id, code);
    const box = screen.getByTestId('guide-locale-treatment');
    expect(box.dataset.coverage).toBe('pending');
    expect(box.dataset.reason).toBe('draft');
    const items = within(screen.getByTestId('guide-locale-blocks')).getAllByRole('listitem');
    const source = canonicalBlocks(guide(id).sectionBody);
    expect(items).toHaveLength(source.length);
    const plain = source.find((b) => !b.includes('`'))!.replaceAll('**', '');
    // Only an explicitly opened source (closed <details>, French reader) may hold the English text.
    const visible = document.body.cloneNode(true) as HTMLElement;
    visible.querySelectorAll('details').forEach((d) => d.remove());
    expect(visible.textContent).not.toContain(plain.slice(0, 60));
    expect(box.textContent).not.toContain(plain.slice(0, 60));
    expect(screen.getByTestId('guide-locale-notice').textContent).toContain((copyTable as Record<string, { pendingDraft: string }>)[code]!.pendingDraft);
  });

  it('Chinese without a draft (guide outside the drafted phases) stays pending with no translated or English treatment shown', () => {
    view('anaphylaxis', 'zh');
    expect(screen.getByTestId('guide-locale-treatment').dataset.coverage).toBe('pending');
    expect(document.body.textContent).not.toContain('Adrenaline (epinephrine) IM is first-line');
  });

  it('the language switch is explicit and persisted', async () => {
    await act(async () => { await i18n.changeLanguage('ja'); });
    view('pediatric-dehydration-shock', 'ja');
    await act(async () => { fireEvent.click(screen.getByTestId('guide-locale-switch')); });
    expect(i18n.language).toBe('en');
    expect(localStorage.getItem(LANG_STORAGE_KEY)).toBe('en');
    await act(async () => { await i18n.changeLanguage('es'); });
  });

  it('English keeps the full canonical treatment visible', () => {
    view('pediatric-blood-transfusion-major-hemorrhage', 'en');
    expect(screen.getByTestId('guide-locale-treatment').dataset.coverage).toBe('complete');
    expect(document.body.textContent).toContain('15--20 mg/kg IV, max 1 g over 10 min');
  });
});

it.each(['pediatric-dka', 'pediatric-iv-fluid-therapy'] as const)(
  'prints the specific review date in the English header of %s without an ES/PT decision path', async id => {
    const { container } = await renderAt('/guides/' + id, [{ path: '/guides/:id', element: <ClinicalGuides /> }], 'en');
    const header = container.querySelector('.clinical-guide-sheet > header');
    expect(header).toHaveTextContent(decisionPaths[id].checked);
    if (id === 'pediatric-dka') expect(header).toHaveTextContent('ISPAD 2026 · MD');
    expect(container.querySelector('[data-testid="source-audit"]')).toBeNull();
  },
);

it.each(['pediatric-dka', 'pediatric-iv-fluid-therapy'] as const)(
  'lets the reader print the original explicitly opened in the French source panel of %s', async id => {
    const { container } = await renderAt('/guides/' + id, [{ path: '/guides/:id', element: <ClinicalGuides /> }], 'fr');
    const panel = container.querySelector<HTMLDetailsElement>('details.guide-source')!;
    expect(panel.open).toBe(false);
    fireEvent.click(within(panel).getByText(/Consulter la source originale/));
    expect(panel.open).toBe(true);
    const original = panel.querySelector('.canonical-body')!;
    expect(original).toHaveTextContent('ISPAD');
    expect(original.closest('.no-print')).toBeNull();
    expect(screen.getByTestId('guide-locale-treatment')).toHaveAttribute('data-coverage', 'pending');
  },
);

it.each([
  ['tension-pneumothorax','ee8e524e','No trasladar a TC a un paciente inestable. Si la probabilidad clínica de neumotórax a tensión es alta, no esperar la radiografía de tórax.'],
  ['cardiac-tamponade-pericardial-emergency','5b25df64','El tamaño del derrame, por sí solo, no lo determina.'],
] as const)('preserves the scope of the Spanish draft for %s', async (id,source,expected)=>{
  const {default:translation}=await import(`./clinicalTranslations/${id}.json`);
  const {review,blocks}=translation.locales.es;
  expect(review).toBe('machine_draft_unreviewed');
  expect(blocks.find((block:{source:string})=>block.source===source)?.text).toContain(expected);
});
