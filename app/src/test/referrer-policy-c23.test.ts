import html from '../../index.html?raw';
import { describe, expect, it } from 'vitest';

/** PR227 · C23: no page URL (including an incoming legacy ?q= link) is sent as Referer, even before the app strips it. */
describe('referrer policy (C23)', () => {
  it('declares no-referrer before any resource is requested', () => {
    const meta = html.indexOf('<meta name="referrer" content="no-referrer" />');
    expect(meta).toBeGreaterThan(-1);
    const firstResource = Math.min(...['<link', '<script'].map(tag => html.indexOf(tag)).filter(index => index > -1));
    expect(meta).toBeLessThan(firstResource);
  });
});
