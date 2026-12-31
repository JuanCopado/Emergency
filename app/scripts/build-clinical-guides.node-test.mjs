import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, copyFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

test('module table and every frontend status match authoritative evidence', async () => {
  const evidence = JSON.parse(await readFile(resolve(repo, 'clinical/references/evidence-registry.json'), 'utf8')).modules;
  const table = await readFile(resolve(repo, 'clinical/MODULES.md'), 'utf8');
  const statuses = new Map([...table.matchAll(/^\| `([^`]+)` \|[^|]+\| (green|yellow|red) \|/gm)].map((m) => [m[1], m[2]]));
  const guides = JSON.parse(await readFile(resolve(repo, 'app/src/data/generatedClinicalGuides.json'), 'utf8'));
  assert.equal(statuses.size, Object.keys(evidence).length);
  assert.equal(guides.length, Object.keys(evidence).length);
  for (const guide of guides) {
    assert.equal(statuses.get(guide.id), evidence[guide.id].status, `MODULES: ${guide.id}`);
    assert.equal(guide.lastChecked, evidence[guide.id].last_checked);
    assert.equal(guide.status, evidence[guide.id].status, `frontend: ${guide.id}`);
  }
  const groups = JSON.parse(await readFile(resolve(repo, 'app/src/data/generatedGuideGroups.json'), 'utf8'));
  assert.equal(groups.reduce((total, group) => total + group.count, 0), guides.length);
  assert.equal(groups.length, new Set(guides.map(guide => guide.bundle)).size);
  for (const group of groups) {
    assert.equal(group.count, guides.filter(guide => guide.bundle === group.bundle).length, group.bundle);
  }
});

async function runFixture(t, index, bundles, metadata = {}) {
  const root = await mkdtemp(resolve(tmpdir(), 'emergency-guides-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const dir of ['app/scripts', 'app/src/data', 'clinical/references', 'clinical/modules']) {
    await mkdir(resolve(root, dir), { recursive: true });
  }
  await copyFile(resolve(repo, 'app/scripts/build-clinical-guides.mjs'), resolve(root, 'app/scripts/build-clinical-guides.mjs'));
  await writeFile(resolve(root, 'clinical/references/module-index.md'), index);
  await writeFile(resolve(root, 'clinical/MODULES.md'), metadata.table ?? await readFile(resolve(repo, 'clinical/MODULES.md')));
  await writeFile(resolve(root, 'clinical/references/evidence-registry.json'), metadata.registry === undefined
    ? await readFile(resolve(repo, 'clinical/references/evidence-registry.json'))
    : JSON.stringify({ modules: metadata.registry }));
  for (const [path, text] of Object.entries(bundles)) await writeFile(resolve(root, 'clinical', path), text);
  const result = spawnSync(process.execPath, [resolve(root, 'app/scripts/build-clinical-guides.mjs')], { encoding: 'utf8' });
  return { root, result };
}

async function buildFixture(t, index, bundles, metadata) {
  const { root, result } = await runFixture(t, index, bundles, metadata);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(await readFile(resolve(root, 'app/src/data/generatedClinicalGuides.json'), 'utf8'));
}

test('shared safety preamble and exact section body survive once, including CRLF', async (t) => {
  const preamble = '# Shared bundle\n\nSafety: verify allergies; SpO₂ ≤ 92% → reassess.';
  const section = '### Scope\n\nSpecific body ≥ threshold.';
  const guides = await buildFixture(t, '| example | `modules/example.md` |\n', {
    'modules/example.md': `${preamble}\n\n## example-long\nWrong section.\n\n## example\n\n${section}\n\n## next\nOther.`.replaceAll('\n', '\r\n'),
  }, { registry: { example: { status: 'yellow', last_checked: '2024-02-29' } }, table: '| `example` | Example | yellow |\n' });
  assert.equal(guides[0].lastChecked, '2024-02-29');
  assert.equal(guides[0].sharedPreamble, preamble);
  assert.equal(guides[0].sectionBody, section);
  const text = [guides[0].sharedPreamble, guides[0].sectionBody].filter(Boolean).join('\n\n');
  assert.equal(text, `${preamble}\n\n${section}`);
  assert.equal(text.split('Safety:').length - 1, 1);
  assert.ok(!text.includes('Wrong section'));
});

test('a section without shared preamble still retains its full body', async (t) => {
  const guides = await buildFixture(t, '| alone | `modules/alone.md` |\n', {
    'modules/alone.md': '## alone\n\nBody without preamble.\n',
  }, { registry: { alone: { status: 'yellow', last_checked: '2024-02-29' } }, table: '| `alone` | Alone | yellow |\n' });
  assert.equal(guides[0].sharedPreamble, '');
  assert.equal(guides[0].sectionBody, 'Body without preamble.');
});

test('projection refuses missing, invalid, conflicting or duplicate clinical status metadata', async (t) => {
  const index = '| example | `modules/example.md` |\n';
  const bundles = { 'modules/example.md': '## example\n\nSynthetic body.\n' };
  const validTable = '| `example` | Example | yellow |\n';
  for (const metadata of [
    { registry: {}, table: validTable },
    { registry: { example: { status: 'unknown' } }, table: validTable },
    { registry: { example: { status: 'green' } }, table: validTable },
    { registry: { example: { status: 'yellow' } }, table: '' },
    { registry: { example: { status: 'yellow' } }, table: validTable + validTable },
    { registry: { example: { status: 'yellow' } }, table: '| `example` | Example | unknown |\n' },
  ]) {
    const { result } = await runFixture(t, index, bundles, metadata);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /status/);
  }
});

test('projection refuses duplicate index IDs and unequal module inventories before writing', async (t) => {
  const index = '| example | `modules/example.md` |\n';
  const table = '| `example` | Example | yellow |\n';
  const registry = { example: { status: 'yellow' } };
  const bundles = { 'modules/example.md': '## example\n\nSynthetic body.\n' };
  const cases = [
    { name: 'duplicate index ID', index: index + index, table, registry, error: /Duplicate module index ID: example/ },
    { name: 'duplicate index ID with another bundle', index: index + '| example | `modules/other.md` |\n', table, registry, error: /Duplicate module index ID: example/ },
    { name: 'module omitted from index', index, table: table + '| `other` | Other | green |\n', registry: { ...registry, other: { status: 'green' } }, error: /Evidence module absent from index: other/ },
    { name: 'evidence-only module', index, table, registry: { ...registry, other: { status: 'yellow' } }, error: /Evidence module absent from index: other/ },
    { name: 'table-only module', index, table: table + '| `other` | Other | yellow |\n', registry, error: /Module table entry absent from index: other/ },
  ];
  for (const entry of cases) await t.test(entry.name, async subtest => {
    const { root, result } = await runFixture(subtest, entry.index, bundles, { table: entry.table, registry: entry.registry });
    assert.notEqual(result.status, 0, 'invalid inventories must fail');
    assert.match(result.stderr, entry.error);
    await assert.rejects(readFile(resolve(root, 'app/src/data/generatedClinicalGuides.json')), { code: 'ENOENT' });
  });
});

test('all committed guides match canonical preamble and section, without stale artifacts', async (t) => {
  const index = await readFile(resolve(repo, 'clinical/references/module-index.md'), 'utf8');
  const rows = [...index.matchAll(/^\| ([a-z0-9-]+) \| `([^`]+)` \|$/gm)];
  const bundles = {};
  for (const [, , path] of rows) bundles[path] = (await readFile(resolve(repo, 'clinical', path), 'utf8')).replaceAll('\r\n', '\n');
  const generated = await buildFixture(t, index, bundles);
  assert.equal(generated.length, rows.length);
  for (const guide of generated) {
    const source = bundles[guide.bundle];
    const preamble = source.split(/^## /m)[0].trim();
    const section = source.split(`\n## ${guide.id}\n`)[1]?.split(/\n## /)[0].trim();
    assert.ok(section, guide.id);
    assert.equal(guide.sharedPreamble, preamble, guide.id);
    assert.equal(guide.sectionBody, section, guide.id);
  }
  const committed = JSON.parse(await readFile(resolve(repo, 'app/src/data/generatedClinicalGuides.json'), 'utf8'));
  assert.deepEqual(committed, generated, 'Run guides:build after any canonical source change');
});


test('ECG-PT-20261120 v1 remains consistent in canonical and generated guide', async () => {
  const canonical = await readFile(resolve(repo, 'clinical/modules/image-modalities.md'), 'utf8');
  const guides = JSON.parse(await readFile(resolve(repo, 'app/src/data/generatedClinicalGuides.json'), 'utf8'));
  const ecg = guides.find((guide) => guide.id === 'ecg-image');
  const expected = 'Peñaloza–Tranchesi sign (historical, indirect finding):** low-amplitude QRS in V1 with a marked amplitude increase in V2';
  assert.ok(canonical.includes(expected));
  assert.ok(ecg?.sectionBody.includes(expected));
  // ECG-REF-20261120 v1 was explicitly accepted after the scoped ECG-PT correction.
  assert.equal(ecg?.status, 'green');
  assert.ok(!canonical.includes('Peñaloza–Tranchesi sign (historical eponym)'));
  assert.ok(!ecg?.sectionBody.includes('Peñaloza–Tranchesi sign (historical eponym)'));
});

test('projection refuses missing, malformed and impossible evidence dates', async (t) => {
  for (const last_checked of [undefined, null, '', '01/02/2026', '2026-02-29', '2026-13-01']) {
    const { result } = await runFixture(t, '| example | `modules/example.md` |\n', {
      'modules/example.md': '## example\n\nSynthetic body.\n',
    }, { registry: { example: { status: 'yellow', last_checked } }, table: '| `example` | Example | yellow |\n' });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Missing or invalid evidence date: example/);
  }
});
