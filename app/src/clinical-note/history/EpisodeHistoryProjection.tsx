import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { emptyHcLibreSlot, useOptionalNoteDraftField, type HcReportAddendum } from '../draft';
import { replacedValues, type ReconField, type ReconStatus } from '../factReconciliation';
import { buildClinicalHistory, type ClinicalHistory, type HcSectionId } from './clinicalHistory';
import { renderHistory, type HcLanguage } from './historyDocument';
import { addendumLabel, type AddendumConflict } from './addendumReview';
import { episodeRef, planInputGate, reviewHash, toPlanInput } from './contract';

/**
 * UX-PR220-01: the episode has ONE free-text source (the HC-LIBRE slot of the note draft). Every other view (history fields,
 * exam, tests, assessment, timeline, export and plans) shows a read-only projection of that same source, rendered by the same
 * renderer as the history document: nothing is copied, rewritten or confirmed here, and no value reaches a calculation
 * (the HC→PLAN contract 0.2.0-draft stays closed: `planInputGate` always answers calculationsAllowed: false).
 */
export type HistoryReviewState = 'reviewed' | 'pending' | 'invalidated';
type Copy = {
  title: string; intro: string; open: string; review: Record<HistoryReviewState, string>; recon: (n: number) => string;
  planTitle: string; planIntro: string; critical: string; state: Record<Exclude<ReconStatus, 'absent'>, string>; superseded: (values: string) => string;
  gate: string; reasons: Record<string, string>; field: Record<ReconField, string>; notExported: string;
  staleReport: string; staleReportAppended: string; staleReportEdited: string;
  addendumPending: (from: string) => string; addendumText: string; addendumChanges: string; addendumAck: string;
  conflictTitle: string; conflict: (line: string, field: string, stale: string, current: string) => string;
  conflictLabel: (field: ReconField, stale: string, current: string) => string; conflictLabelButton: string; conflictAckBlocked: string;
};
const COPY: Record<HcLanguage, Copy> = {
  es: {
    title: 'Historia del episodio · vista de solo lectura', open: 'Ir a la historia del episodio',
    intro: 'Origen único: se muestra lo escrito en la historia clínica del episodio, sin copiarlo ni reescribirlo. Para añadir o corregir, use la historia.',
    review: { reviewed: 'Revisada por el médico en esta versión.', pending: 'Pendiente de revisión médica.', invalidated: 'Revisión invalidada: la historia cambió después de revisarla.' },
    recon: n => `${n} dato(s) crítico(s) por conciliar en la historia.`,
    planTitle: 'Hechos de la historia del episodio · referencia de solo lectura',
    planIntro: 'Referencia informativa: no rellena los campos del plan ni calcula dosis. El contrato emergency.hc-libre.plan-input 0.2.0-draft sigue cerrado.',
    critical: 'Datos críticos', superseded: v => `sustituido: ${v}`, gate: 'Cálculo desde la historia bloqueado',
    state: { single: 'documentado, sin confirmar', correction_pending_review: 'corrección pendiente de confirmar', conflicted: 'discordante sin conciliar', reconciled: 'vigente confirmado' },
    reasons: {
      contract_not_agreed: 'contrato en borrador, sin acuerdo técnico', unknown_contract: 'contrato desconocido', facts_without_provenance: 'hechos sin procedencia',
      content_changed_after_review: 'contenido cambiado tras la revisión', no_valid_human_receipt: 'sin revisión médica vigente de esta versión',
      critical_values_unreconciled: 'datos críticos sin conciliar', material_conflicts_open: 'discrepancias materiales abiertas',
    },
    field: { weight: 'Peso', age: 'Edad', bp: 'Presión arterial', glucose: 'Glucemia', crcl: 'Aclaramiento de creatinina', creatinine: 'Creatinina', onsetMinutes: 'Hora de inicio', allergy: 'Alergias', anticoagulation: 'Anticoagulación' },
    notExported: 'Esta historia no está en el PDF ni en el Word: el documento solo lleva los campos de la nota. Para incluirla, revísela y pulse «Usar como informe» en la historia.',
    staleReport: 'El informe de alta se creó con una versión anterior de la historia y la historia ha cambiado. Exportación bloqueada: revise la historia y pulse «Usar como informe» para actualizarlo.',
    staleReportAppended: 'El informe de alta procede de una versión anterior de la historia, la historia ha cambiado y usted añadió texto al final. Exportación bloqueada: revise la historia y pulse «Usar como informe»; se actualizará la parte de la historia y su texto añadido se conservará íntegro al final.',
    staleReportEdited: 'El informe de alta procede de una versión anterior de la historia, la historia ha cambiado y usted lo modificó dentro del texto de la historia. Exportación bloqueada: su texto no se sobrescribe ni se confirma en bloque; para exportar, vacíe el informe, vuelva a usar la historia revisada y rehaga sus cambios.',
    addendumPending: from => `Texto añadido por usted pendiente de revisión: lo escribió con la versión ${from} de la historia y la historia ha cambiado; puede contradecir los hechos vigentes. No se ha modificado ni borrado. Exportación bloqueada hasta que lo revise frente a los cambios; si contradice la historia vigente, corríjalo o elimínelo en el informe de alta.`,
    addendumText: 'Su texto añadido (sin modificar):', addendumChanges: 'Cambios en la historia desde que escribió su texto:',
    addendumAck: 'He revisado mi texto añadido frente a estos cambios',
    conflictTitle: 'Texto añadido con un valor crítico no vigente. Exportación bloqueada: corrija la frase en el informe de alta o márquela como dato no vigente. No se corrige nada automáticamente.',
    conflict: (line, field, stale, current) => `«${line}» · ${field}: ${stale} no está vigente (valor vigente confirmado: ${current}).`,
    conflictLabel: (field, stale, current) => addendumLabel('es', field, stale, current),
    conflictLabelButton: 'Marcar esta frase como dato no vigente',
    conflictAckBlocked: 'Resuelva antes los valores críticos no vigentes.',
  },
  pt: {
    title: 'História do episódio · vista só de leitura', open: 'Ir para a história do episódio',
    intro: 'Origem única: mostra-se o que foi escrito na história clínica do episódio, sem o copiar nem reescrever. Para acrescentar ou corrigir, use a história.',
    review: { reviewed: 'Revista pelo médico nesta versão.', pending: 'Pendente de revisão médica.', invalidated: 'Revisão invalidada: a história mudou depois de revista.' },
    recon: n => `${n} dado(s) crítico(s) por conciliar na história.`,
    planTitle: 'Factos da história do episódio · referência só de leitura',
    planIntro: 'Referência informativa: não preenche os campos do plano nem calcula doses. O contrato emergency.hc-libre.plan-input 0.2.0-draft continua fechado.',
    critical: 'Dados críticos', superseded: v => `substituído: ${v}`, gate: 'Cálculo a partir da história bloqueado',
    state: { single: 'documentado, não confirmado', correction_pending_review: 'correção por confirmar', conflicted: 'discordante não conciliado', reconciled: 'vigente confirmado' },
    reasons: {
      contract_not_agreed: 'contrato em rascunho, sem acordo técnico', unknown_contract: 'contrato desconhecido', facts_without_provenance: 'factos sem proveniência',
      content_changed_after_review: 'conteúdo alterado após a revisão', no_valid_human_receipt: 'sem revisão médica vigente desta versão',
      critical_values_unreconciled: 'dados críticos por conciliar', material_conflicts_open: 'discrepâncias materiais em aberto',
    },
    field: { weight: 'Peso', age: 'Idade', bp: 'Pressão arterial', glucose: 'Glicemia', crcl: 'Depuração de creatinina', creatinine: 'Creatinina', onsetMinutes: 'Hora de início', allergy: 'Alergias', anticoagulation: 'Anticoagulação' },
    notExported: 'Esta história não está no PDF nem no Word: o documento só leva os campos da nota. Para a incluir, reveja-a e prima «Usar como relatório» na história.',
    staleReport: 'O relatório de alta foi criado com uma versão anterior da história e a história mudou. Exportação bloqueada: reveja a história e prima «Usar como relatório» para o atualizar.',
    staleReportAppended: 'O relatório de alta provém de uma versão anterior da história, a história mudou e acrescentou texto no fim. Exportação bloqueada: reveja a história e prima «Usar como relatório»; a parte da história será atualizada e o texto acrescentado será conservado íntegro no fim.',
    staleReportEdited: 'O relatório de alta provém de uma versão anterior da história, a história mudou e alterou-o dentro do texto da história. Exportação bloqueada: o seu texto não é substituído nem confirmado em bloco; para exportar, esvazie o relatório, volte a usar a história revista e refaça as suas alterações.',
    addendumPending: from => `Texto acrescentado por si pendente de revisão: escreveu-o com a versão ${from} da história e a história mudou; pode contradizer os factos vigentes. Não foi alterado nem apagado. Exportação bloqueada até o rever face às alterações; se contradisser a história vigente, corrija-o ou elimine-o no relatório de alta.`,
    addendumText: 'O seu texto acrescentado (sem alterações):', addendumChanges: 'Alterações na história desde que escreveu o seu texto:',
    addendumAck: 'Revi o meu texto acrescentado face a estas alterações',
    conflictTitle: 'Texto acrescentado com um valor crítico não vigente. Exportação bloqueada: corrija a frase no relatório de alta ou marque-a como dado não vigente. Nada é corrigido automaticamente.',
    conflict: (line, field, stale, current) => `«${line}» · ${field}: ${stale} não está vigente (valor vigente confirmado: ${current}).`,
    conflictLabel: (field, stale, current) => addendumLabel('pt', field, stale, current),
    conflictLabelButton: 'Marcar esta frase como dado não vigente',
    conflictAckBlocked: 'Resolva antes os valores críticos não vigentes.',
  },
  en: {
    title: 'Episode history · read-only view', open: 'Go to the episode history',
    intro: 'Single source: this shows what was written in the episode clinical history, without copying or rewriting it. To add or correct, use the history.',
    review: { reviewed: 'Reviewed by the clinician in this version.', pending: 'Clinician review pending.', invalidated: 'Review invalidated: the history changed after it was reviewed.' },
    recon: n => `${n} critical item(s) to reconcile in the history.`,
    planTitle: 'Episode history facts · read-only reference',
    planIntro: 'Information only: it does not fill the plan fields or calculate doses. The emergency.hc-libre.plan-input 0.2.0-draft contract remains closed.',
    critical: 'Critical data', superseded: v => `replaced: ${v}`, gate: 'Calculation from the history blocked',
    state: { single: 'documented, not confirmed', correction_pending_review: 'correction pending confirmation', conflicted: 'discordant, not reconciled', reconciled: 'current, confirmed' },
    reasons: {
      contract_not_agreed: 'draft contract, no technical agreement', unknown_contract: 'unknown contract', facts_without_provenance: 'facts without provenance',
      content_changed_after_review: 'content changed after review', no_valid_human_receipt: 'no current clinician review of this version',
      critical_values_unreconciled: 'critical data not reconciled', material_conflicts_open: 'material discrepancies open',
    },
    field: { weight: 'Weight', age: 'Age', bp: 'Blood pressure', glucose: 'Glucose', crcl: 'Creatinine clearance', creatinine: 'Creatinine', onsetMinutes: 'Onset time', allergy: 'Allergies', anticoagulation: 'Anticoagulation' },
    notExported: 'This history is not in the PDF or Word file: the document only carries the note fields. To include it, review it and press «Use as report» in the history.',
    staleReport: 'The discharge report was created from an earlier version of the history and the history has changed. Export blocked: review the history and press «Use as report» to update it.',
    staleReportAppended: 'The discharge report comes from an earlier version of the history, the history has changed and you appended text at the end. Export blocked: review the history and press «Use as report»; the history part will be updated and your appended text kept verbatim at the end.',
    staleReportEdited: 'The discharge report comes from an earlier version of the history, the history has changed and you edited it inside the history text. Export blocked: your text is neither overwritten nor confirmed in bulk; to export, empty the report, use the reviewed history again and redo your changes.',
    addendumPending: from => `Text you appended awaits review: you wrote it with version ${from} of the history and the history has changed; it may contradict the current facts. It was neither altered nor deleted. Export blocked until you review it against the changes; if it contradicts the current history, correct or remove it in the discharge report.`,
    addendumText: 'Your appended text (unchanged):', addendumChanges: 'Changes in the history since you wrote it:',
    addendumAck: 'I have reviewed my appended text against these changes',
    conflictTitle: 'Appended text states a critical value that is no longer current. Export blocked: correct the sentence in the discharge report or label it as not current. Nothing is corrected automatically.',
    conflict: (line, field, stale, current) => `«${line}» · ${field}: ${stale} is not current (confirmed current value: ${current}).`,
    conflictLabel: (field, stale, current) => addendumLabel('en', field, stale, current),
    conflictLabelButton: 'Label this sentence as not current',
    conflictAckBlocked: 'Resolve the non-current critical values first.',
  },
};
const languageOf = (code: string | undefined): HcLanguage => (code?.startsWith('pt') ? 'pt' : code?.startsWith('en') ? 'en' : 'es');

/** The single episode history, or null when nothing was entered. Read-only: it never writes to the draft. */
// eslint-disable-next-line react-refresh/only-export-components
export function useEpisodeHistory(): { history: ClinicalHistory; language: HcLanguage; uiLanguage: HcLanguage; review: HistoryReviewState; episode: string } | null {
  const { i18n } = useTranslation();
  const [slot] = useOptionalNoteDraftField('hcLibre', emptyHcLibreSlot);
  const [encounter] = useOptionalNoteDraftField('encounter', () => 'episode-local');
  const { state, receipts, review, language } = slot;
  const numericLanguage=i18n.resolvedLanguage??'es';
  const history = useMemo(() => buildClinicalHistory(state, receipts,numericLanguage), [state, receipts,numericLanguage]);
  if (!state.docs.length) return null;
  // An unreconciled critical value keeps the history unreviewed for every consumer (Antigravity 07/12, P1).
  const reconOpen = Object.values(history.reconciliation).some(field => field.needsReview);
  const current = !reconOpen && !review?.stale && review?.version === history.version && review.hash === reviewHash(history);
  const uiLanguage = languageOf(i18n.resolvedLanguage);
  return { history, language: language ?? uiLanguage, uiLanguage, review: !review ? 'pending' : current ? 'reviewed' : 'invalidated', episode: episodeRef(encounter) };
}

type Props = {
  sections: readonly HcSectionId[]; onOpenHistory?: () => void; testId?: string; notInExport?: boolean; staleReport?: 'inserted' | 'appended' | 'edited' | null;
  pendingAddendum?: HcReportAddendum | null; onAckAddendum?: () => void;
  addendumConflicts?: readonly AddendumConflict[]; onLabelConflict?: (line: string, at: number, label: string, row?: number) => void;
};

export default function EpisodeHistoryProjection({ sections, onOpenHistory, testId = 'hc-projection', notInExport = false, staleReport = null, pendingAddendum = null, onAckAddendum, addendumConflicts = [], onLabelConflict }: Props) {
  const episode = useEpisodeHistory();
  if (!episode) return null;
  const { history, language, uiLanguage, review } = episode;
  const copy = COPY[uiLanguage];
  const open = Object.values(history.reconciliation).filter(field => field.needsReview).length;
  return <aside className="space-y-2 rounded-xl border border-border bg-surface-2 p-3 text-sm" data-testid={testId} data-review={review} aria-label={copy.title}>
    <h3 className="font-semibold">{copy.title}</h3>
    <p className="text-xs text-muted">{copy.intro}</p>
    <p role="status" className={review === 'reviewed' ? 'text-ok' : 'font-semibold text-danger'} data-testid={`${testId}-review`}>{copy.review[review]}</p>
    {open > 0 && <p role="alert" className="font-semibold text-danger" data-testid={`${testId}-recon`}>{copy.recon(open)}</p>}
    {notInExport && <p role="alert" className="font-semibold text-danger" data-testid={`${testId}-not-exported`}>{copy.notExported}</p>}
    {staleReport && <p role="alert" className="font-semibold text-danger" data-testid="hc-report-stale">{staleReport === 'edited' ? copy.staleReportEdited : staleReport === 'appended' ? copy.staleReportAppended : copy.staleReport}</p>}
    {pendingAddendum && <div role="alert" className="space-y-1 rounded-lg border border-danger p-2" data-testid="hc-report-addendum-pending">
      <p className="font-semibold text-danger">{copy.addendumPending(pendingAddendum.fromVersion)}</p>
      <p className="text-xs font-semibold">{copy.addendumText}</p>
      <blockquote className="whitespace-pre-wrap break-words border-l-4 border-border pl-2" data-testid="hc-report-addendum-text">{pendingAddendum.text}</blockquote>
      {pendingAddendum.changes.length > 0 && <><p className="text-xs font-semibold">{copy.addendumChanges}</p>
        <ul className="list-disc pl-5" data-testid="hc-report-addendum-changes">{pendingAddendum.changes.map(line => <li key={line}>{line}</li>)}</ul></>}
      {onAckAddendum && <button type="button" className="btn-ghost min-h-11" data-testid="hc-report-addendum-ack" disabled={addendumConflicts.length > 0} aria-describedby={addendumConflicts.length > 0 ? 'hc-report-addendum-ack-blocked' : undefined} onClick={onAckAddendum}>{copy.addendumAck}</button>}
      {onAckAddendum && addendumConflicts.length > 0 && <p id="hc-report-addendum-ack-blocked" className="text-xs">{copy.conflictAckBlocked}</p>}
    </div>}
    {addendumConflicts.length > 0 && <div role="alert" className="space-y-1 rounded-lg border border-danger p-2" data-testid="hc-report-addendum-conflicts">
      <p className="font-semibold text-danger">{copy.conflictTitle}</p>
      <ul className="space-y-1">{addendumConflicts.map(conflict => <li key={`${conflict.field}-${conflict.row ?? -1}-${conflict.at}-${conflict.line}`} data-testid={`hc-report-addendum-conflict-${conflict.field}`}>
        <span>{copy.conflict(conflict.line, copy.field[conflict.field], conflict.stale, conflict.current)}</span>
        {onLabelConflict && <button type="button" className="btn-ghost min-h-11" data-testid={`hc-report-addendum-label-${conflict.field}`} onClick={() => onLabelConflict(conflict.line, conflict.at, copy.conflictLabel(conflict.field, conflict.stale, conflict.current), conflict.row)}>{copy.conflictLabelButton}</button>}
      </li>)}</ul>
    </div>}
    <pre className="whitespace-pre-wrap break-words font-sans text-sm" data-testid={`${testId}-text`}>{renderHistory(history, { language, sections })}</pre>
    {onOpenHistory && <button type="button" className="btn-ghost min-h-11" onClick={onOpenHistory}>{copy.open}</button>}
  </aside>;
}

/** Plans: read-only summary of the history facts with their state. It never fills a plan field nor unlocks a dose. */
export function EpisodeHistoryPlanFacts() {
  const episode = useEpisodeHistory();
  if (!episode) return null;
  const { history, language, uiLanguage, review, episode: ref } = episode;
  const copy = COPY[uiLanguage];
  // Only a review bound to this exact episode, version and hash is offered as receipt; the gate stays closed anyway.
  const input = toPlanInput(history, review === 'reviewed' ? { episode: ref, version: history.version, hash: reviewHash(history) } : null, ref);
  const gate = planInputGate(input);
  // Distinct replaced values (as the history panel shows them), not the number of fragments that mention them.
  const replaced = (key: ReconField) => { const entry = history.reconciliation[key]; return entry ? replacedValues(entry) : []; };
  return <section className="space-y-2 rounded-xl border border-border p-3 text-sm" data-testid="hc-plan-facts" aria-label={copy.planTitle}>
    <h2 className="font-semibold">{copy.planTitle}</h2>
    <p>{copy.planIntro}</p>
    <p role="status" className={review === 'reviewed' ? 'text-ok' : 'font-semibold text-danger'}>{copy.review[review]}</p>
    {!!input.critical.length && <div><h3 className="font-semibold">{copy.critical}</h3><ul className="list-disc ps-5" data-testid="hc-plan-critical">
      {input.critical.map(field => <li key={field.field} data-state={field.state}>
        {copy.field[field.field]}: {field.value ?? field.candidate ?? field.options.join(' / ')} · {copy.state[field.state as Exclude<ReconStatus, 'absent'>] ?? field.state}
        {replaced(field.field).length ? ` · ${copy.superseded(replaced(field.field).join(', '))}` : ''}
      </li>)}
    </ul></div>}
    <pre className="whitespace-pre-wrap break-words font-sans" data-testid="hc-plan-facts-text">{renderHistory(history, { language, sections: ['identification', 'allergies_meds', 'tests'] })}</pre>
    <div role="note" className="rounded border border-danger p-2" data-testid="hc-plan-gate" data-calculations-allowed={String(gate.calculationsAllowed)}>
      <p className="font-semibold text-danger">{copy.gate}</p>
      <ul className="list-disc ps-5">{gate.reasons.map(reason => <li key={reason}>{copy.reasons[reason.split(':')[0] ?? reason] ?? reason}</li>)}</ul>
    </div>
  </section>;
}
