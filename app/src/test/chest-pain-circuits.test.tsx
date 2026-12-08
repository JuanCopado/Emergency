import titles from '../clinical-guides/titles.json';
import { fireEvent, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import ClinicalGuides from '../pages/ClinicalGuides';
import ClinicalLibrary from '../pages/ClinicalLibrary';
import { getCanonicalGuide } from '../clinical-guides/canonical';
import { renderAt } from './render';

const ids = [
  'acute-coronary-syndrome', 'acute-aortic-syndrome', 'pulmonary-embolism',
  'tension-pneumothorax', 'cardiac-tamponade-pericardial-emergency',
] as const;
const labels = [
  ['es', 'Circuitos por causa de dolor torácico'],
  ['pt', 'Circuitos por causa de dor torácica'],
  ['en', 'Chest pain cause pathways'],
  ['zh', '胸痛病因路径'],
] as const;

for (const base of ['/clinical', '/guides'] as const) {
  const routes = [{ path: `${base}/:id`, element: base === '/clinical' ? <ClinicalLibrary /> : <ClinicalGuides /> }];
  it(`${base} offers observation separately without declaring a cause or clearing discharge`, async () => {
    await renderAt(`${base}/non-coronary-chest-pain`, routes, 'en');
    const panel = screen.getByRole('navigation', { name: 'Reassessment and disposition' });
    expect(panel).toHaveTextContent('does not authorize discharge');
    const guide = getCanonicalGuide('observation-discharge')!;
    const link = within(panel).getByRole('link');
    expect(link).toHaveAttribute('href', `${base}/observation-discharge`);
    expect(link).toHaveTextContent(guide.status);
    expect(screen.getByRole('heading', { level: 1, name: getCanonicalGuide('non-coronary-chest-pain')!.title })).toBeInTheDocument();
    fireEvent.click(link);
    expect(await screen.findByRole('heading', { level: 1, name: guide.title })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Reassessment and disposition' })).not.toBeInTheDocument();
  });
  it.each(labels)(`${base} keeps manual canonical links and warning in %s`, async (lang, label) => {
    const { container } = await renderAt(`${base}/non-coronary-chest-pain`, routes, lang);
    const panel = screen.getByRole('navigation', { name: label });
    expect(within(panel).getAllByRole('link')).toHaveLength(5);
    expect(panel).toHaveTextContent('CLINICALLY_PENDING');
    for (const id of ids) {
      const target = getCanonicalGuide(id)!;
      expect(target).toBeDefined();
      const link = within(panel).getByRole('link', { name: new RegExp((lang === 'es' || lang === 'pt') ? titles[id][lang === 'es' ? 0 : 1]! : target.title) });
      expect(link).toHaveAttribute('href', `${base}/${id}`);
      expect(link).toHaveTextContent(lang==='es'?{green:'Verde',yellow:'Amarillo',red:'Rojo'}[target.status]:lang==='pt'?{green:'Verde',yellow:'Amarelo',red:'Vermelho'}[target.status]:target.status);
    }
    // Rendering the panel cannot navigate or alter the canonical clinical text.
    expect(screen.getByRole('heading', { level: 1, name: (lang === 'es' || lang === 'pt') ? titles['non-coronary-chest-pain'][lang === 'es' ? 0 : 1]! : getCanonicalGuide('non-coronary-chest-pain')!.title })).toBeInTheDocument();
    // Issue #209 (owner, 07/12): without a verified treatment in the active language the English canonical body is not shown
    // silently; it appears only after the user chooses it, and the canonical text itself is unchanged.
    if (lang === 'zh') {
      expect(container.querySelector('.canonical-body')).toBeNull();
      fireEvent.click(screen.getByTestId('guide-locale-show-source'));
    }
    expect(container.querySelector('.canonical-body')?.textContent).toContain('Antithrombotic treatment must follow the actual diagnosis');
  });
  it.each(ids)(`${base} manually opens existing destination %s`, async (id) => {
    await renderAt(`${base}/non-coronary-chest-pain`, routes, 'es');
    const panel = screen.getByRole('navigation', { name: labels[0][1] });
    expect(getCanonicalGuide(id)).toBeDefined();
    fireEvent.click(within(panel).getByRole('link', { name: new RegExp(titles[id][0]!) }));
    expect(await screen.findByRole('heading', { level: 1, name: titles[id][0]! })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: labels[0][1] })).not.toBeInTheDocument();
  });
  it(`${base} does not offer chest-pain pathways in an unrelated module`, async () => {
    await renderAt(`${base}/critical-valvular-disease`, routes, 'en');
    expect(screen.queryByRole('navigation', { name: labels[2][1] })).not.toBeInTheDocument();
  });
}
