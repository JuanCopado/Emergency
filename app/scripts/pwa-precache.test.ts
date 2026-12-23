// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { VitePWAOptions } from 'vite-plugin-pwa';
import { afterAll, describe, expect, it, vi } from 'vitest';

const captured = vi.hoisted(() => ({ options: undefined as Partial<VitePWAOptions> | undefined }));
vi.mock('vite-plugin-pwa', () => ({
  VitePWA: (options: Partial<VitePWAOptions>) => { captured.options = options; return []; },
}));

const MIB = 1024 * 1024;

describe('offline precache of the canonical clinical text', () => {
  afterAll(() => { vi.doUnmock('vite-plugin-pwa'); });

  it('keeps the canonical bundle within the per-file limit and stops the build above it', async () => {
    const { default: config } = await import('../vite.config');
    if (typeof config !== 'function') throw new Error('vite.config.ts must export a config function');
    await config({ command: 'build', mode: 'production', isPreview: false, isSsrBuild: false });

    const workbox = captured.options?.workbox;
    expect(workbox?.maximumFileSizeToCacheInBytes).toBe(6 * MIB);
    expect(workbox?.globPatterns?.join()).toContain('js');
    // With this flag on, the plugin only warns and a clinical file above the limit would silently be missing offline.
    expect(captured.options?.showMaximumFileSizeToCacheInBytesWarning ?? false).toBe(false);

    const guides = await readFile(fileURLToPath(new URL('../src/data/generatedClinicalGuides.json', import.meta.url)));
    expect(guides.byteLength).toBeLessThan(6 * MIB);
  });
});
