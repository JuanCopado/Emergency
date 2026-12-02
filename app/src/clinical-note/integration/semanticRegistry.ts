/**
 * Interchangeable local semantic providers. The clinical engines never import a model: they only see `Proposal[]` that
 * `verifyProposals` has already checked against the original text. Swapping Qwen2.5-1.5B for a stronger local model
 * changes ONE registration, not the engines. Nothing is downloaded or executed here; no provider is registered by default.
 *
 * Line-selection mode: the provider receives the document as numbered lines and answers with line numbers and a section.
 * It never writes text, so it cannot introduce a value that is not in the source; the quote is the original line, verbatim.
 */
import type { Proposal, SourceDoc } from './engine';
import type { Section } from './terms';
import { proposeAndVerify, type SemanticOutcome, type SemanticProposer } from './semantic';

export type LineChoice = { docId: string; line: number; section: Section };
export type LineSelector = {
  id: string; version: string; local: true;
  /** Lines are 1-based. The provider returns only choices, never text. */
  select(lines: readonly { docId: string; line: number; text: string }[], signal?: AbortSignal): Promise<LineChoice[]>;
};

/** Wraps a line selector as a SemanticProposer whose quotes are original lines. */
export function fromLineSelector(selector: LineSelector): SemanticProposer {
  return {
    id: selector.id, version: selector.version, local: true,
    async propose(docs: readonly SourceDoc[], signal?: AbortSignal): Promise<Proposal[]> {
      const lines = docs.flatMap(doc => doc.text.split(/\r?\n/).map((text, index) => ({ docId: doc.id, line: index + 1, text })));
      const choices = await selector.select(lines, signal);
      const byKey = new Map(lines.map(line => [`${line.docId}#${line.line}`, line.text]));
      return choices.flatMap(choice => {
        const text = byKey.get(`${choice.docId}#${choice.line}`);
        return text && text.trim() ? [{ docId: choice.docId, section: choice.section, quote: text.trim() }] : [];
      });
    },
  };
}

export type ProviderEntry = { proposer: SemanticProposer; /** Evaluation status: a provider is never 'adopted' by registering it. */ status: 'candidate' | 'rejected'; note: string };
const registry = new Map<string, ProviderEntry>();
export const registerProvider = (proposer: SemanticProposer, note: string): void => { registry.set(proposer.id, { proposer, status: 'candidate', note }); };
export const rejectProvider = (id: string, note: string): void => { const entry = registry.get(id); if (entry) registry.set(id, { ...entry, status: 'rejected', note }); };
export const listProviders = (): { id: string; version: string; status: ProviderEntry['status']; note: string }[] => [...registry.values()].map(entry => ({ id: entry.proposer.id, version: entry.proposer.version, status: entry.status, note: entry.note }));
export const clearProviders = (): void => registry.clear();

/** Suggestions for the physician: always verified against the source, always flagged as a suggestion that needs human review. */
export type SemanticSuggestion = SemanticOutcome & { requiresHumanReview: true; autonomous: false };
export async function suggest(docs: SourceDoc[], providerId: string, signal?: AbortSignal): Promise<SemanticSuggestion> {
  const entry = registry.get(providerId);
  if (!entry) throw new Error(`unknown semantic provider: ${providerId}`);
  if (entry.status === 'rejected') throw new Error(`semantic provider rejected for autonomous or assisted use: ${providerId}`);
  return { ...(await proposeAndVerify(docs, entry.proposer, signal)), requiresHumanReview: true, autonomous: false };
}
