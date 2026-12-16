import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../i18n';
import { GbsBands } from './GbsBands';

describe('GBS derived equivalents', () => {
  it.each(LANGUAGES)('keeps both units and all bands in $code', ({ code }) => {
    const html = renderToStaticMarkup(<GbsBands lang={code} bands={[
      '<6.5 ↔ <18.2 → 0', '≥6.5–<8.0 ↔ 18.2–22.3 → 2', '≥8.0–<10.0 ↔ 22.4–27.9 → 3',
      '≥10.0–<25.0 ↔ 28.0–69.9 → 4', '≥25.0 ↔ ≥70.0 → 6',
    ]} />);
    expect(html).toContain('lang="' + code + '"');
    expect(html).toMatch(/Urea mmol[/]L × 2[.,٫]8 = BUN mg[/]dL/);
    expect(html.match(/→ [02346]/g)).toEqual(['→ 0', '→ 2', '→ 3', '→ 4', '→ 6']);
    expect(html).toMatch(/≥25[.,٫]0 ↔ ≥70[.,٫]0 → 6/);
  });
});
