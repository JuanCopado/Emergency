import type { ThemeDef } from '../themes';
import { PulsoScene } from './PulsoScene';

/**
 * Composition slot of Home: an optional cover that a theme may add. Presentation only — the screen keeps its sections,
 * links and texts under every theme. Themes without a cover render nothing.
 */
export function HomeCover({ theme, labels, motto }: { theme: ThemeDef; labels: readonly string[]; motto: string }) {
  if (theme.homeCover !== 'pulso') return null;
  return (
    <>
      <PulsoScene labels={labels} />
      <p className="pul-lema" data-ds-slot="home-cover" data-testid="pulso-motto">{motto}</p>
    </>
  );
}
