import NumericReconciliationChoices from '../NumericReconciliationChoices';
import { useId, useMemo, useState, type SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import { makeDoc, removeDoc, setOverride, upsertDoc, type IntegrationState, type SourceDoc } from '../integration/engine';
import { emptyHcLibreSlot, useOptionalNoteDraftField, type HcLibreSlot } from '../draft';
import { originalPhrases, replacedValues, type ReconFieldState } from '../factReconciliation';
import { newDocId } from '../integration/ingest';
import { buildClinicalHistory, changedSections, HC_SECTIONS, type Entry, type HcSectionId } from './clinicalHistory';
import { hcLabels, reconMarks, renderHistory, type HcLanguage } from './historyDocument';
import { episodeRef, reviewHash, toPlanInput } from './contract';
import { addToOrder, restoreInOrder } from './withdrawal';

type Props = {
  /** Sends the reviewed history to the professional report (existing DOCX/PDF export circuit). */
  onUseAsReport?: (text: string, source?: { version: string; hash: string }) => 'added' | 'updated' | 'updatedKept' | 'exists';
  hasIdentifier?: (text: string) => boolean;
};

type Copy = {
  title: string; intro: string; placeholder: string; add: string; batches: string; original: string; withdraw: string; restore: string; withdrawn: string;
  outputLanguage: string; structured: string; source: string; correct: string; save: string; cancel: string; finalDoc: string; regenerate: string;
  staleFinal: (sections: string) => string; reviewed: string; reviewReconBlocked: (n: number) => string; reviewInvalid: (sections: string) => string; exportTxt: string; exportJson: string;
  useAsReport: string; added: string; updated: string; updatedKept: string; exists: string; identifier: string; local: string; empty: string; inferred: string; chars: string;
  recon: string; reconIntro: string; reconResolved: string; reconResolvedIntro: string; reconJump: (n: number) => string;
  allergyActive: string; allergyDenied: string; confirm: (value: string) => string; use: (value: string) => string; superseded: string; confirmed: string; pending: string; conflicted: string;
  field: Record<string, string>;
};
const COPY: Record<HcLanguage, Copy> = {
  es: {
    title: 'Historia clínica desde texto libre', intro: 'Escriba, pegue o dicte la información en cualquier orden y en varias tandas. El original se conserva íntegro; la historia se estructura automáticamente y cada dato enlaza con su fragmento de origen.',
    placeholder: 'Pegue o escriba aquí cualquier información clínica (relato, antecedentes, analíticas, informes de ECG/RX/TC, evolución…)', add: 'Añadir al episodio',
    batches: 'Aportaciones (originales inmutables)', original: 'Ver original', withdraw: 'Retirar', restore: 'Recuperar', withdrawn: 'Retiradas (recuperables)',
    outputLanguage: 'Idioma del documento', structured: 'Historia estructurada', source: 'Fuente', correct: 'Corregir', save: 'Guardar', cancel: 'Cancelar',
    finalDoc: 'Documento final (editable)', regenerate: 'Regenerar desde la estructura', staleFinal: s => `La estructura cambió (${s}). Su texto final no se ha sobrescrito: regenere o revise.`,
    reviewed: 'He revisado esta versión de la historia', reviewReconBlocked: n => `No se puede marcar como revisada, usar como informe ni exportar: ${n} dato(s) crítico(s) sin conciliar. Confirme el valor vigente de cada uno.`, reviewInvalid: s => `Revisión invalidada: cambiaron ${s}.`, exportTxt: 'Descargar TXT', exportJson: 'Descargar JSON (contrato)',
    useAsReport: 'Usar como informe (exportación DOCX/PDF existente)', added: 'Añadido al informe profesional.', updated: 'Informe actualizado con la historia revisada vigente.', updatedKept: 'Historia del informe actualizada; su texto añadido se conserva íntegro al final y debe revisarlo frente a la historia vigente antes de exportar (pestaña Exportar).', exists: 'El informe profesional ya tiene texto; no se ha sobrescrito.',
    identifier: 'El texto contiene una etiqueta de identificador directo: esas líneas no se incorporan a la historia.', local: 'Procesamiento local en este dispositivo · sin modelos externos · sin almacenamiento.',
    empty: 'Aún no hay información.', inferred: 'inferida', chars: 'caracteres',
    recon: 'Datos críticos por conciliar', reconIntro: 'Ningún cálculo dependiente usa estos datos hasta su confirmación. Se conservan todas las versiones; un cambio posterior invalida la confirmación.',
    reconResolved: 'Datos críticos confirmados', reconResolvedIntro: 'Valores vigentes confirmados por el médico para esta versión. Se conservan todas las versiones; un cambio posterior invalida la confirmación.',
    reconJump: n => `${n} dato(s) crítico(s) por conciliar: ver`, allergyActive: 'alergia', allergyDenied: 'negada',
    confirm: v => `Confirmar ${v}`, use: v => `Usar ${v} como vigente`, superseded: 'sustituido', confirmed: 'vigente confirmado', pending: 'corrección pendiente de confirmar', conflicted: 'discordante sin conciliar',
    field: { weight: 'Peso', age: 'Edad', bp: 'Presión arterial', glucose: 'Glucemia', crcl: 'Aclaramiento de creatinina', creatinine: 'Creatinina', onsetMinutes: 'Hora de inicio', allergy: 'Alergias', anticoagulation: 'Anticoagulación' },
  },
  pt: {
    title: 'História clínica a partir de texto livre', intro: 'Escreva, cole ou dite a informação em qualquer ordem e em várias entradas. O original conserva-se na íntegra; a história estrutura-se automaticamente e cada dado liga ao seu fragmento de origem.',
    placeholder: 'Cole ou escreva aqui qualquer informação clínica (história, antecedentes, análises, relatórios de ECG/RX/TC, evolução…)', add: 'Adicionar ao episódio',
    batches: 'Entradas (originais imutáveis)', original: 'Ver original', withdraw: 'Retirar', restore: 'Recuperar', withdrawn: 'Retiradas (recuperáveis)',
    outputLanguage: 'Idioma do documento', structured: 'História estruturada', source: 'Fonte', correct: 'Corrigir', save: 'Guardar', cancel: 'Cancelar',
    finalDoc: 'Documento final (editável)', regenerate: 'Regenerar a partir da estrutura', staleFinal: s => `A estrutura mudou (${s}). O texto final não foi substituído: regenere ou reveja.`,
    reviewed: 'Revi esta versão da história', reviewReconBlocked: n => `Não é possível marcar como revista, usar como relatório nem exportar: ${n} dado(s) crítico(s) por conciliar. Confirme o valor vigente de cada um.`, reviewInvalid: s => `Revisão invalidada: mudaram ${s}.`, exportTxt: 'Descarregar TXT', exportJson: 'Descarregar JSON (contrato)',
    useAsReport: 'Usar como relatório (exportação DOCX/PDF existente)', added: 'Adicionado ao relatório profissional.', updated: 'Relatório atualizado com a história revista vigente.', updatedKept: 'História do relatório atualizada; o texto acrescentado é conservado íntegro no fim e deve revê-lo face à história vigente antes de exportar (separador Exportar).', exists: 'O relatório profissional já tem texto; não foi substituído.',
    identifier: 'O texto contém uma etiqueta de identificador direto: essas linhas não entram na história.', local: 'Processamento local neste dispositivo · sem modelos externos · sem armazenamento.',
    empty: 'Ainda não há informação.', inferred: 'inferida', chars: 'caracteres',
    recon: 'Dados críticos por conciliar', reconIntro: 'Nenhum cálculo dependente usa estes dados até à sua confirmação. Conservam-se todas as versões; uma alteração posterior invalida a confirmação.',
    reconResolved: 'Dados críticos confirmados', reconResolvedIntro: 'Valores vigentes confirmados pelo médico para esta versão. Conservam-se todas as versões; uma alteração posterior invalida a confirmação.',
    reconJump: n => `${n} dado(s) crítico(s) por conciliar: ver`, allergyActive: 'alergia', allergyDenied: 'negada',
    confirm: v => `Confirmar ${v}`, use: v => `Usar ${v} como vigente`, superseded: 'substituído', confirmed: 'vigente confirmado', pending: 'correção por confirmar', conflicted: 'discordante não conciliado',
    field: { weight: 'Peso', age: 'Idade', bp: 'Pressão arterial', glucose: 'Glicemia', crcl: 'Depuração de creatinina', creatinine: 'Creatinina', onsetMinutes: 'Hora de início', allergy: 'Alergias', anticoagulation: 'Anticoagulação' },
  },
  en: {
    title: 'Clinical history from free text', intro: 'Type, paste or dictate information in any order and in several batches. The original is kept intact; the history is structured automatically and every item links to its source fragment.',
    placeholder: 'Paste or type any clinical information here (story, history, labs, ECG/X-ray/CT reports, course…)', add: 'Add to episode',
    batches: 'Batches (immutable originals)', original: 'Show original', withdraw: 'Withdraw', restore: 'Restore', withdrawn: 'Withdrawn (recoverable)',
    outputLanguage: 'Document language', structured: 'Structured history', source: 'Source', correct: 'Correct', save: 'Save', cancel: 'Cancel',
    finalDoc: 'Final document (editable)', regenerate: 'Regenerate from structure', staleFinal: s => `The structure changed (${s}). Your final text was not overwritten: regenerate or review.`,
    reviewed: 'I have reviewed this version of the history', reviewReconBlocked: n => `Cannot mark as reviewed, use as report or export: ${n} critical item(s) not reconciled. Confirm the current value of each.`, reviewInvalid: s => `Review invalidated: ${s} changed.`, exportTxt: 'Download TXT', exportJson: 'Download JSON (contract)',
    useAsReport: 'Use as report (existing DOCX/PDF export)', added: 'Added to the professional report.', updated: 'Report updated with the current reviewed history.', updatedKept: 'Report history updated; your appended text is kept verbatim at the end and must be reviewed against the current history before export (Export tab).', exists: 'The professional report already has text; it was not overwritten.',
    identifier: 'The text contains a direct identifier label: those lines are not included in the history.', local: 'Local processing on this device · no external models · no storage.',
    empty: 'No information yet.', inferred: 'inferred', chars: 'characters',
    recon: 'Critical data to reconcile', reconIntro: 'No dependent calculation uses these data until confirmed. All versions are kept; a later change invalidates the confirmation.',
    reconResolved: 'Critical data confirmed', reconResolvedIntro: 'Current values confirmed by the clinician for this version. All versions are kept; a later change invalidates the confirmation.',
    reconJump: n => `${n} critical item(s) to reconcile: view`, allergyActive: 'allergy', allergyDenied: 'denied',
    confirm: v => `Confirm ${v}`, use: v => `Use ${v} as current`, superseded: 'replaced', confirmed: 'current, confirmed', pending: 'correction pending confirmation', conflicted: 'discordant, not reconciled',
    field: { weight: 'Weight', age: 'Age', bp: 'Blood pressure', glucose: 'Glucose', crcl: 'Creatinine clearance', creatinine: 'Creatinine', onsetMinutes: 'Onset time', allergy: 'Allergies', anticoagulation: 'Anticoagulation' },
  },
};

const card = 'rounded-2xl border border-border bg-surface p-4 shadow-card';
const languageOf = (code: string | undefined): HcLanguage => (code?.startsWith('pt') ? 'pt' : code?.startsWith('en') ? 'en' : 'es');

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url; link.download = name; link.click();
  URL.revokeObjectURL(url);
}

/**
 * HC-LIBRE (issue #208): one central free-text box -> structured clinical history -> review -> export.
 * Independent of disease selection and plans. In memory only; nothing leaves the device unless the clinician exports.
 */
export default function ClinicalHistoryWorkspace({ onUseAsReport, hasIdentifier }: Props) {
  const { i18n } = useTranslation();
  // HC-LIBRE-01: everything the clinician entered lives in the episode draft (in memory), so a tab change never loses it.
  const [slot, setSlot] = useOptionalNoteDraftField('hcLibre', emptyHcLibreSlot);
  const [encounter] = useOptionalNoteDraftField('encounter', () => 'episode-local');
  const episode = useMemo(() => episodeRef(encounter), [encounter]);
  const field = <K extends keyof HcLibreSlot>(key: K) => (action: SetStateAction<HcLibreSlot[K]>) =>
    setSlot(current => ({ ...current, [key]: typeof action === 'function' ? (action as (previous: HcLibreSlot[K]) => HcLibreSlot[K])(current[key]) : action }));
  const { draft, state, withdrawn, finalText, finalSeed, review, receipts } = slot;
  const setDraft = field('draft');
  const setState = (update:(current:IntegrationState)=>IntegrationState) => setSlot(current=>({
    ...current,state:update(current.state),receipts:[],review:current.review?{...current.review,stale:true}:null,
  })); const setWithdrawn = field('withdrawn');
  const setFinalText = field('finalText'); const setFinalSeed = field('finalSeed'); const setReview = field('review'); const setReceipts = field('receipts');
  const language: HcLanguage = slot.language ?? languageOf(i18n.resolvedLanguage);
  const setLanguage = (value: HcLanguage) => field('language')(value);
  const copy = COPY[languageOf(i18n.resolvedLanguage)];
  const labels = hcLabels(language);
  const inputId = useId();
  const reviewBlockedId = useId();
  const [openSource, setOpenSource] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ key: string; text: string } | null>(null);
  const [message, setMessage] = useState('');

  const numericLanguage=i18n.resolvedLanguage??'es';
  const history = useMemo(() => buildClinicalHistory(state, receipts,numericLanguage), [state, receipts,numericLanguage]);
  const generated = useMemo(() => renderHistory(history, { language }), [history, language]);
  const currentHash = useMemo(() => reviewHash(history), [history]);
  const reconFields = Object.values(history.reconciliation).filter((entry: ReconFieldState) => entry.needsReview || entry.status === 'reconciled');
  const reconOpen = reconFields.filter(entry => entry.needsReview).length;
  // An unreconciled critical value blocks review, the report and every export of this history (Antigravity 07/12, P1).
  const reviewedCurrent = reconOpen === 0 && !review?.stale && review?.version === history.version && review.hash === currentHash;
  const staleFinal = finalSeed && finalSeed.version !== history.version ? changedSections(finalSeed.hashes, history.sectionHashes) : [];
  const invalidated = review && !reviewedCurrent ? changedSections(review.hashes, history.sectionHashes) : [];
  const unitOf = (entry: ReconFieldState) => entry.observations.find(observation => observation.unit)?.unit;
  const show = (entry: ReconFieldState, value: string) => { const written = entry.written[value] ?? value; const resolved=entry.observations.some(o=>o.value===value&&o.numericResolution);return resolved?`${value} ${unitOf(entry)} ← ${written}`:unitOf(entry) && !/\p{L}/u.test(written) ? `${written} ${unitOf(entry)}` : written; };
  const names = (ids: HcSectionId[]) => ids.map(id => labels.sections[id]).join(', ');
  const docText = finalSeed ? finalText : generated;

  const add = () => {
    const text = draft.replace(/\r\n?/g, '\n');
    if (!text.trim()) return;
    const id = newDocId();
    setState((current: IntegrationState) => upsertDoc(current, makeDoc({ id, name: `${current.docs.length + 1}`, kind: 'paste', text })));
    field('order')(order => addToOrder(order, id));
    setDraft(''); setMessage('');
  };
  const withdraw = (doc: SourceDoc) => { setWithdrawn((list: SourceDoc[]) => [...list, doc]); setState((current: IntegrationState) => removeDoc(current, doc.id)); };
  // HC-WITHDRAW-01: the restored batch returns to its original position (same batch number, value, provenance and time);
  // like any change of the batches, it invalidates the review and the confirmed reconciliation receipts.
  const restore = (doc: SourceDoc) => { setWithdrawn((list: SourceDoc[]) => list.filter(entry => entry.id !== doc.id)); setState((current: IntegrationState) => restoreInOrder(current, slot.order ?? [], doc)); };
    const confirmValue = (entry: ReconFieldState, value: string) => setReceipts(list => [...list, { field: entry.field, value, fingerprint: entry.fingerprint,numericChoices:entry.numericChoices,numericSourceFingerprint:entry.numericSourceFingerprint,numericLanguage }]);
  const regenerate = () => { setFinalText(generated); setFinalSeed({ version: history.version, hashes: history.sectionHashes }); };

  // The panel shows the same status marks as the document: stopped medication, unconfirmed, ruled out, unknown.
  const statusMarks = (entry: Entry): string[] => [
    // In the flat background list, family history, surgery and habits are labelled so they never read as the patient's own disease.
    entry.section === 'pmh_family' || entry.section === 'pmh_surgical' || entry.section === 'habits' || entry.section === 'baseline' ? labels.sub[entry.section] : null,
    entry.unknown ? labels.allergiesUnknown : null,
    entry.certainty === 'ruled_out' ? labels.ruledOut : entry.certainty === 'suspected' && !entry.unknown ? labels.uncertain : null,
    // Reconciliation role (superseded figure, correction pending or confirmed), as in the document, so a replaced value never reads as current.
    ...reconMarks(entry, labels),
    entry.medStatus === 'past' ? labels.pastMeds.replace(/\s*\(([^)]*)\)$/, ', $1') : entry.temporality === 'past' && !['pmh', 'pmh_surgical', 'pmh_family', 'habits', 'baseline'].includes(entry.section) ? labels.past : null,
  ].filter((mark): mark is string => Boolean(mark));
  const entryView = (entry: Entry) => (
    <li key={entry.key} className="text-sm" data-testid="hc-entry">
      {editing?.key === entry.key ? (
        <span className="flex flex-wrap gap-2">
          <input className="input min-w-[16rem] flex-1" aria-label={copy.correct} value={editing.text} onChange={event => setEditing({ key: entry.key, text: event.target.value })} />
          <button className="btn-primary" onClick={() => { setState((current: IntegrationState) => setOverride(current, entry.key, { text: editing.text })); setEditing(null); }}>{copy.save}</button>
          <button className="btn-ghost" onClick={() => setEditing(null)}>{copy.cancel}</button>
        </span>
      ) : (
        <>
          <span>{entry.text}</span>
          {statusMarks(entry).map(mark => <span key={mark} className="ml-1 text-xs font-semibold" data-testid="hc-mark">({mark})</span>)}
          {entry.allergyPolarity === 'denied' && <span className="ml-1 rounded border border-border px-1 text-xs" data-testid="hc-allergy-denied">{copy.allergyDenied}</span>}
          {entry.allergyPolarity === 'allergic' && <span className="ml-1 rounded border border-danger px-1 text-xs font-semibold text-danger" data-testid="hc-allergy-active">{copy.allergyActive}</span>}
          {entry.inferred && <span className="ml-1 text-xs text-muted">({copy.inferred})</span>}
          <button className="ml-1 inline-flex min-h-[44px] min-w-[44px] items-center px-2 text-xs underline" aria-expanded={openSource === entry.key} onClick={() => setOpenSource(openSource === entry.key ? null : entry.key)}>{copy.source}</button>
          <button className="ml-1 inline-flex min-h-[44px] min-w-[44px] items-center px-2 text-xs underline" onClick={() => setEditing({ key: entry.key, text: entry.text })}>{copy.correct}</button>
          {openSource === entry.key && (
            <span className="mt-1 block rounded border border-border bg-surface-2 p-2 text-xs" data-testid="hc-source">
              {entry.provenance.map(source => <span key={`${source.docId}:${source.start}`} className="block">{labels.source(source.batch)} [{source.start}–{source.end}]: «{source.quote}»</span>)}
            </span>
          )}
        </>
      )}
    </li>
  );
  const sectionEntries = (id: HcSectionId): Entry[] => id === 'identification' || id === 'tests' ? [] : id === 'exam' ? [...history.vitals, ...history.sections.exam] : history.sections[id];

  return (
    <section className={card} data-testid="hc-workspace" aria-labelledby={`${inputId}-title`}>
      <h2 id={`${inputId}-title`} className="text-lg font-bold">{copy.title}</h2>
      <p className="mt-1 text-sm text-muted">{copy.intro}</p>
      <p className="mt-1 text-xs text-muted">{copy.local} {history.release.clinical} · {history.release.release}</p>
      <label htmlFor={inputId} className="sr-only">{copy.placeholder}</label>
      <textarea id={inputId} data-testid="hc-input" className="input mt-3 min-h-[12rem] w-full font-mono text-sm" placeholder={copy.placeholder} value={draft} onChange={event => setDraft(event.target.value)} />
      {hasIdentifier?.(draft) && <p className="mt-1 text-sm text-warn" role="status">{copy.identifier}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button className="btn-primary" data-testid="hc-add" disabled={!draft.trim()} onClick={add}>{copy.add}</button>
        {reconOpen > 0 && <a href="#hc-recon" className="text-sm font-semibold text-danger underline" data-testid="hc-recon-jump">{copy.reconJump(reconOpen)}</a>}
        <label className="text-sm">{copy.outputLanguage}{' '}
          <select className="input" data-testid="hc-language" value={language} onChange={event => setLanguage(event.target.value as HcLanguage)}>
            <option value="es">Español</option><option value="pt">Português</option><option value="en">English</option>
          </select>
        </label>
      </div>

      {/* HC-WITHDRAW-01: shown while any batch is withdrawn, even when none is left, so a withdrawn batch can always be recovered. */}
      {(state.docs.length > 0 || withdrawn.length > 0) && (
        <div className="mt-4">
          <h3 className="font-semibold">{copy.batches}</h3>
          <ol className="mt-1 space-y-1">
            {history.batches.map(batch => {
              const doc = state.docs.find(entry => entry.id === batch.docId)!;
              return (
                <li key={batch.docId} className="text-sm" data-testid="hc-batch">
                  <details><summary className="min-h-[44px] cursor-pointer py-3">{labels.source(batch.batch)} · {batch.characters} {copy.chars} · #{batch.hash}</summary>
                    <pre className="mt-1 whitespace-pre-wrap rounded border border-border bg-surface-2 p-2 text-xs" data-testid="hc-original">{doc.text}</pre>
                  </details>
                  <button className="inline-flex min-h-[44px] min-w-[44px] items-center px-2 text-xs underline" data-testid="hc-withdraw" onClick={() => withdraw(doc)}>{copy.withdraw}</button>
                </li>
              );
            })}
          </ol>
          {withdrawn.length > 0 && (
            <div className="mt-2 text-sm" data-testid="hc-withdrawn"><span className="font-semibold">{copy.withdrawn}: </span>
              {withdrawn.map(doc => <button key={doc.id} className="mr-2 inline-flex min-h-[44px] min-w-[44px] items-center px-2 text-xs underline" data-testid="hc-restore" aria-label={`${copy.restore}: ${doc.text}`} onClick={() => restore(doc)}>{copy.restore} ({doc.text.slice(0, 30)}…)</button>)}
            </div>
          )}
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div>
          <h3 className="font-semibold">{copy.structured} · {history.version}</h3>
          {/* UX-PR220-01/02: critical data first, above the ten sections, so they are visible without scrolling. */}
          {reconFields.length > 0 && (
            <div id="hc-recon" className={`mt-3 rounded border p-2 ${reconOpen ? 'border-danger' : 'border-ok'}`} role={reconOpen ? 'alert' : 'status'} data-testid="hc-recon" data-open={reconOpen}>
              <h4 className="text-sm font-semibold">{reconOpen ? copy.recon : copy.reconResolved}</h4>
              <p className="text-xs text-muted">{reconOpen ? copy.reconIntro : copy.reconResolvedIntro}</p>
              <ul className="mt-1 space-y-2 text-sm">
                {reconFields.map(entry => (
                  <li key={entry.field} data-testid={`hc-recon-${entry.field}`} className="break-words">
                    <span className="font-semibold">{copy.field[entry.field] ?? entry.field}: </span>
                    {replacedValues(entry).map(value => <span key={value} className="mr-2 line-through" data-testid="hc-recon-superseded">{show(entry, value)} ({copy.superseded})</span>)}
                    {entry.status === 'reconciled' && entry.value
                      ? <span data-testid="hc-recon-confirmed">{show(entry, entry.value)} ({copy.confirmed})</span>
                      : <span>({entry.status === 'conflicted' ? copy.conflicted : copy.pending}) </span>}
                    <NumericReconciliationChoices state={entry} onChange={(numericChoices,numericLanguage)=>setSlot(current=>({...current,review:current.review?{...current.review,stale:true}:null,receipts:[...current.receipts.filter(receipt=>receipt.field!==entry.field),{field:entry.field,value:'',fingerprint:entry.fingerprint,numericSourceFingerprint:entry.numericSourceFingerprint,numericChoices,numericLanguage}]}))}/>
                    {entry.needsReview && (entry.status === 'conflicted' ? entry.options : entry.candidate ? [entry.candidate] : []).map(value => (
                      <button key={value} type="button" className="btn-ghost ml-1 min-h-[44px]" data-testid={`hc-recon-confirm-${entry.field}`}
                        onClick={() => confirmValue(entry, value)}>{entry.status === 'conflicted' ? copy.use(show(entry, value)) : copy.confirm(entry.field === 'allergy' || entry.field === 'anticoagulation' ? '' : show(entry, value)).trim()}</button>
                    ))}
                    {entry.needsReview && (entry.field === 'age' || entry.field === 'weight') && <span className="block text-xs text-muted" data-testid={`hc-recon-quote-${entry.field}`}>{originalPhrases(state.docs, history.note.items, entry.observations).map(phrase => <span key={phrase} className="block">«{phrase}»</span>)}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!state.docs.length ? <p className="text-sm text-muted">{copy.empty}</p> : (
            <ol className="mt-2 space-y-3" data-testid="hc-structured">
              {HC_SECTIONS.map((id, index) => (
                <li key={id} data-testid={`hc-section-${id}`}>
                  <h4 className="text-sm font-semibold">{index + 1}. {labels.sections[id]}</h4>
                  {id === 'identification' && [...history.demographics.age.map(entry => `${labels.age}: ${entry.value} ${labels.years}`), ...history.demographics.sex.map(entry => `${labels.sex}: ${labels.sexValue[entry.value as 'M' | 'F']}`)].map(text => <p key={text} className="text-sm">{text}</p>)}
                  {id === 'tests' && <pre className="whitespace-pre-wrap text-xs">{generated.split(/\n(?=\d+\. )/).find(part => part.startsWith(`7. `))?.split('\n').slice(1).join('\n')}</pre>}
                  <ul className="ml-4 list-disc">{sectionEntries(id).map(entryView)}</ul>
                  {id === 'chief' && !history.sections.chief.length && (history.chiefFromHpi ?? []).map(entry => <p key={`same-${entry.key}`} className="text-sm" data-testid="hc-chief-from-hpi">{entry.text} <span className="text-xs text-muted">({labels.sameAsHpi})</span></p>)}
                  {id === 'hpi' && !history.sections.hpi.length && (history.hpiFromChief ?? []).map(entry => <p key={`same-${entry.key}`} className="text-sm" data-testid="hc-hpi-from-chief">{entry.text} <span className="text-xs text-muted">({labels.sameAsChief})</span></p>)}
                  {history.sectionStatus[id] !== 'documented' && <p className="text-xs text-muted">{history.sectionStatus[id] === 'not_classified' ? labels.notClassified : labels.notDocumented}</p>}
                </li>
              ))}
            </ol>
          )}
          {history.conflicts.length > 0 && (
            <div className="mt-3 rounded border border-warn p-2" role="alert" data-testid="hc-conflicts">
              <h4 className="text-sm font-semibold">{labels.conflicts}</h4>
              <ul className="ml-4 list-disc text-sm">{history.conflicts.map((conflict, index) => <li key={index}>{labels.conflict(conflict)}</li>)}</ul>
            </div>
          )}
          {history.unclassified.length > 0 && (
            <div className="mt-3" data-testid="hc-unclassified"><h4 className="text-sm font-semibold">{labels.unclassified}</h4><ul className="ml-4 list-disc">{history.unclassified.map(entryView)}</ul></div>
          )}
        </div>
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">{copy.finalDoc}</h3>
            <button className="btn-ghost" data-testid="hc-regenerate" disabled={!state.docs.length} onClick={regenerate}>{copy.regenerate}</button>
          </div>
          {staleFinal.length > 0 && <p className="mt-1 text-sm text-warn" role="status" data-testid="hc-stale">{copy.staleFinal(names(staleFinal))}</p>}
          <textarea data-testid="hc-final" aria-label={copy.finalDoc} className="input mt-2 min-h-[28rem] w-full font-mono text-xs" value={docText}
            onChange={event => { if (!finalSeed) setFinalSeed({ version: history.version, hashes: history.sectionHashes }); setFinalText(event.target.value); }} />
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" data-testid="hc-reviewed" disabled={!state.docs.length || reconOpen > 0} checked={reviewedCurrent}
              aria-describedby={reconOpen > 0 ? reviewBlockedId : undefined}
              onChange={event => { if (reconOpen > 0) return; setReview(event.target.checked ? { version: history.version, hash: currentHash, hashes: history.sectionHashes } : null); }} />
            {copy.reviewed}
          </label>
          {reconOpen > 0 && <p id={reviewBlockedId} className="text-sm font-semibold text-danger" role="alert" data-testid="hc-review-recon-blocked">{copy.reviewReconBlocked(reconOpen)} <a href="#hc-recon" className="underline">{copy.reconJump(reconOpen)}</a></p>}
          {invalidated.length > 0 && <p className="text-sm text-warn" role="status" data-testid="hc-review-invalid">{copy.reviewInvalid(names(invalidated))}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="btn-ghost" data-testid="hc-export-txt" disabled={!reviewedCurrent} onClick={() => reviewedCurrent && download(`historia-clinica-${history.version}.txt`, docText, 'text/plain;charset=utf-8')}>{copy.exportTxt}</button>
            <button className="btn-ghost" data-testid="hc-export-json" disabled={!reviewedCurrent} onClick={() => reviewedCurrent && download(`historia-clinica-${history.version}.json`, JSON.stringify(toPlanInput(history, reviewedCurrent && review ? { episode, version: review.version, hash: review.hash } : null, episode), null, 2), 'application/json')}>{copy.exportJson}</button>
            {onUseAsReport && <button className="btn-primary" data-testid="hc-use-report" disabled={!reviewedCurrent} onClick={() => reviewedCurrent && setMessage(copy[onUseAsReport(docText, { version: history.version, hash: currentHash })])}>{copy.useAsReport}</button>}
          </div>
          {message && <p className="mt-1 text-sm" role="status">{message}</p>}
        </div>
      </div>
    </section>
  );
}
