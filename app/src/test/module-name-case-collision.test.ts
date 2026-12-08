import { describe, expect, it } from 'vitest';

/**
 * #209 CI (windows-2025): `PotassiumCheck.tsx` and `potassiumCheck.ts` in one folder made `./PotassiumCheck` resolve to the
 * logic module on a case-insensitive file system, so GuideReader rendered `undefined`. Module names in one folder must
 * stay distinct when letter case and extension are ignored.
 */
const modules = Object.keys(import.meta.glob('/src/**/*.{ts,tsx,js,jsx,mjs,mts}'));

const collisions = (paths: string[]): string[] => {
  const seen = new Map<string, string>();
  const found: string[] = [];
  for (const path of paths) {
    const stem = path.replace(/\.m?[jt]sx?$/, '');
    const other = seen.get(stem.toLowerCase());
    if (other !== undefined && other !== stem) found.push(`${other}.* <> ${path}`);
    seen.set(stem.toLowerCase(), stem);
  }
  return found;
};

describe('module names are unique on case-insensitive file systems', () => {
  it('scans the source tree', () => {
    expect(modules).toContain('/src/clinical-guides/potassiumCheck.ts');
    expect(modules).toContain('/src/clinical-guides/PotassiumCheckPanel.tsx');
  });

  it('no two source modules in one folder differ only by letter case', () => {
    expect(collisions(modules)).toEqual([]);
  });

  it('the detector flags the original collision', () => {
    expect(collisions(['/src/clinical-guides/potassiumCheck.ts', '/src/clinical-guides/PotassiumCheck.tsx'])).toHaveLength(1);
    expect(collisions(['/src/a/foo.ts', '/src/a/foo.test.ts', '/src/b/Foo.ts'])).toEqual([]);
  });
});
