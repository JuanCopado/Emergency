/**
 * Catalogue of the clinical tools reachable from the interface, used by the global search and the "More" menu.
 * It only lists existing routes (nothing is created here). Labels come from existing translations; `aliases` are
 * extra words in es/en/pt used for matching only and are never displayed.
 */
import { FAVORITE_ROUTES } from './favorites';
import type { IconName } from '../components/Icon';

/** Case- and accent-insensitive comparison key. Used for matching only. */
const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Tools that already have their own slot in the primary navigation are not repeated in "More". */
export const PRIMARY_ROUTES = ['/calculator', '/clinical-note', '/drugs'] as const;

export type ToolGroup = 'care' | 'reference' | 'app';
export type Tool = { to: string; icon: IconName; group: ToolGroup; aliases: string; labelKey?: string; label?: string };

export const TOOLS: readonly Tool[] = [
  { to: '/calculator', icon: 'drip', group: 'care', aliases: 'perfusion perfusiones infusion infusiones perfusao ml/h bomba dilucion diluyente concentracion peso dosis drip' },
  { to: '/clinical-note', icon: 'note', group: 'care', aliases: 'nota clinica historia clinica note urgencias informe alta evolucion traslado texto libre pdf documento' },
  { to: '/drugs', icon: 'pill', group: 'care', aliases: 'farmaco farmacos medicamento medicamentos farmacologia drug drugs ficha dosis' },
  { to: '/procedures', icon: 'syringe', group: 'care', aliases: 'procedimiento procedimientos tecnica via aerea intubacion drenaje toracocentesis procedure' },
  { to: '/pediatrics', icon: 'baby', group: 'care', aliases: 'pediatria pediatrico pediatrica nino ninos infantil pediatric paediatric kids' },
  { to: '/scores', icon: 'chart', group: 'care', aliases: 'escala escalas score scores cockcroft imc bmi glasgow wells curb calculo clinico' },
  { to: '/guides', icon: 'book', group: 'reference', aliases: 'guia guias pdf protocolo protocolos guide guidelines' },
  { to: '/clinical', icon: 'heart', group: 'reference', aliases: 'referencias patologias patologia condiciones enfermedades conditions references modulos', labelKey: 'home.conditions' },
  { to: '/fast', icon: 'search', group: 'care', aliases: 'consulta rapida fast pregunta interpretar peticion' },
  { to: '/acute-medications', icon: 'flask', group: 'care', aliases: 'medicacion aguda urgencias agudos acute medication emergencia' },
  { to: '/blood-gas', icon: 'flask', group: 'care', aliases: 'gasometria gasometry blood gas ph pco2 po2 bicarbonato' },
  { to: '/corticosteroids', icon: 'pill', group: 'care', aliases: 'corticoides corticosteroides esteroides prednisona dexametasona hidrocortisona' },
  { to: '/insulin-uci', icon: 'drip', group: 'care', aliases: 'insulina uci glucemia hiperglucemia insulin' },
  // The plan viewer exists only in local development builds (Spanish-only simulation content); production keeps the
  // simulation-only notice, which the route contract requires to be reachable from navigation.
  { to: '/treatment-plans', icon: 'note', group: 'care', label: 'Planes del adulto · simulación',
    aliases: 'plan planes tratamiento tratamientos patologia adulto simulacion treatment plans' },
  // #209 direct access: searches existing plans, guides and procedures; navigation only.
  { to: '/direct-access', icon: 'search', group: 'care', label: 'Acceso directo por cuadro clínico',
    aliases: 'acceso directo cuadro cuadros patologia patologias sindrome sintoma sintomas buscador plan guia diagnostico urgencias acesso direto quadro clinico sintomas direct access condition symptom' },
  { to: '/settings', icon: 'settings', group: 'app', aliases: 'ajustes configuracion idioma tema settings preferencias', labelKey: 'nav.settings' },
  { to: '/about', icon: 'info', group: 'app', aliases: 'acerca aviso legal about legal', labelKey: 'nav.about' },
];

/** Routes that already have a translated label in the favourites copy; the others use their own key. */
export const labelOf = (tool: Tool, routes: Record<string, string>, t: (key: string) => string): string =>
  tool.label ?? (tool.labelKey ? t(tool.labelKey) : routes[tool.to] ?? tool.to);

export type ToolMatch = { tool: Tool; label: string; score: number };

/** Ranks tools for a query: label prefix, then label contains, then alias contains. All words must match. */
export function searchTools(query: string, labels: (tool: Tool) => string): ToolMatch[] {
  const words = fold(query).split(' ').filter(Boolean);
  if (words.length === 0) return [];
  const matches: ToolMatch[] = [];
  for (const tool of TOOLS) {
    const label = labels(tool);
    const name = fold(label);
    const haystack = `${name} ${tool.aliases}`;
    if (!words.every(word => haystack.includes(word))) continue;
    const score = words.every(word => name.startsWith(word) || name.includes(` ${word}`)) ? 3 : words.every(word => name.includes(word)) ? 2 : 1;
    matches.push({ tool, label, score });
  }
  return matches.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));
}

export const isKnownRoute = (to: string) => TOOLS.some(tool => tool.to === to) || (FAVORITE_ROUTES as readonly string[]).includes(to);
