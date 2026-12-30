// Missing integration coverage only: real loopback HTTP/API, synthetic non-prescribing input.
// Modes (synthetic data only):
//  - CI/harness: preview of dist/ + real Python API with an ephemeral token held by Node (clinical-test-session.mjs).
//  - Windows real: start RUN_LOCAL_REVIEW.cmd (scripts/run_local_review.py --evidence-dir <dir>) and set
//    MINIMAL_HTTP_LAUNCH_DIR=<dir>; the script reads LAUNCH.json, probes catalogs (200), a foreign Origin (403) and the
//    direct backend (port from LAUNCH.json backend_ports, never inferred) without/with an invalid session token (401 exact),
//    then drives the launcher origin. MINIMAL_HTTP_SOURCE_SHA is mandatory in launcher and FLOW_ONLY runs and the served
//    build identity is compared in every mode. It never reads the token.
//    The 503 «session not configured» case is covered by scripts/clinical-api-boundary-direct.test.ts.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { chromiumPath } from './chromium.mjs';
import { withClinicalApp } from './functional-harness.mjs';

const output = process.env.MINIMAL_HTTP_QA_OUTPUT;
assert(output, 'MINIMAL_HTTP_QA_OUTPUT must name an evidence directory');
const destination = resolve(output);
mkdirSync(destination, { recursive: true });
const intro = JSON.parse(readFileSync(new URL('../src/pages/clinical-minimal-copy.json', import.meta.url), 'utf8'));
const therapy = JSON.parse(readFileSync(new URL('../src/clinical-note/therapyCopy.locales.json', import.meta.url), 'utf8'));
const report = {
  scope: 'Previously unverified Clinical Minimal integration; no clinical validity or native printing certification',
  selectedCoverage: process.env.MINIMAL_HTTP_FLOW_ONLY === '1' ? 'FOCAL_CLINICAL_FLOWS_ONLY' : 'COMPLEMENTARY_VISUAL_NAVIGATION_AND_CLINICAL_FLOWS',
  platform: process.platform, architecture: process.arch,
  transport: process.env.MINIMAL_HTTP_LAUNCH_DIR ? 'INTEGRATED_LAUNCHER_RUN_LOCAL_REVIEW' : 'REAL_LOOPBACK_HTTP_WITH_AUTHENTICATED_PYTHON_API',
  browserControl: 'playwright-core/preinstalled browser',
  responseInterception: false, sourceRevision: process.env.MINIMAL_HTTP_SOURCE_SHA || null,
  harnessSha256: createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex'),
  status: 'RUNNING', complementaryHeroStates: [], navigation: [], clinicalFlows: [], apiResponses: [], launcherChecks: [], buildIdentityChecks: [], errors: [],
  limits: ['No screen reader or native Word/PDF application/print dialog operated by this script',
    'Blood gas and T06 entry navigation does not certify their separate native services'],
};
const sourceRoot = fileURLToPath(new URL('../', import.meta.url));


async function noOverflow(page) {
  assert(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth + 1), 'Horizontal overflow');
}

async function apiAction(page, endpoint, action) {
  const incoming = page.waitForResponse(r => r.url().endsWith(endpoint) && r.request().method() === 'POST');
  await action();
  const response = await incoming;
  assert.equal(response.status(), 200, `${endpoint}: HTTP ${response.status()}`);
  const data = await response.json();
  if (endpoint.endsWith('/export')) {
    assert.equal(typeof data.content_base64, 'string', 'Missing export content');
    assert.equal(typeof data.filename, 'string', 'Missing export filename');
  } else assert.equal(data.blocked, false, `${endpoint}: operation blocked`);
  return { data, response };
}

async function enterFromHome(page, base, path) {
  await page.goto(`${base}/?design=clinical-minimal`);
  await page.locator('.clinical-minimal-scene img').waitFor();
  const buildRevision = await page.getByTestId('build-identity').locator('code').first().getAttribute('title');
  if (report.sourceRevision) assert.equal(buildRevision, report.sourceRevision, 'Served build revision differs from requested source');
  report.servedBuildRevision = buildRevision;
  const anchor = page.locator(`a[href="${path}"]:visible`).first();
  await anchor.click();
  await page.waitForURL(`${base}${path}`);
  await page.locator('.clinical-minimal-preview').waitFor({ state: 'detached' });
  await page.locator('main h1').waitFor();
  assert.equal(await page.locator('main').getAttribute('id'), 'main');
  await noOverflow(page);
}

async function downloadExport(page, format, marker, reviewedDigest) {
  const pendingDownload = page.waitForEvent('download');
  const exported = await apiAction(page, '/api/clinical-note/export', () => page.getByRole('button', { name: format === 'Word' ? 'Word (.docx)' : format, exact: true }).click());
  const download = await pendingDownload;
  assert.equal(await download.failure(), null);
  const path = join(destination, `${marker}-${basename(download.suggestedFilename())}`);
  await download.saveAs(path);
  const bytes = readFileSync(path);
  if (format === 'JSON') {
    const note = JSON.parse(bytes.toString('utf8'));
    assert.equal(note.therapeutic_plan.medication_safety.actionable, false);
    assert(reviewedDigest, 'Missing reviewed API digest');
    assert.equal(note.therapeutic_review.plan_digest, reviewedDigest, 'Export digest differs from reviewed version');
    assert.equal(note.therapeutic_review.scope, 'physician_review_of_this_version');
    assert(note.therapeutic_plan.sections.medications.includes('SYNTHETIC NON-PRESCRIBING QA'));
  } else if (format === 'PDF') assert.equal(bytes.subarray(0, 5).toString('ascii'), '%PDF-');
  else assert.equal(bytes.subarray(0, 2).toString('ascii'), 'PK');
  return { format, filename: basename(path), bytes: bytes.length, httpStatus: exported.response.status() };
}

// After editing, the same control reads «validate changes»; both labels come from the localized copy.
const validateButton = (page, copy) => page.getByRole('button', { name: new RegExp(`^(?:${[copy.validate, copy.validateChanges].map(v => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`) });

async function clinicalFlow(page, base, lang) {
  const labels = JSON.parse(readFileSync(new URL(`../src/i18n/locales/${lang}.clinical.json`, import.meta.url), 'utf8'));
  const ui = key => labels[key] || key;
  const copy = therapy[lang];
  await enterFromHome(page, base, '/clinical-note');
  await page.getByTestId('clinical-note-workspace').waitFor();
  await page.getByTestId('note-tab-history').click();
  await page.getByRole('combobox', { name: copy.ageUnit, exact: true }).selectOption('years');
  await page.getByLabel(ui('Idade'), { exact: true }).fill('55');
  await page.getByLabel(ui('Motivo de consulta'), { exact: true }).fill('SYNTHETIC NON-PRESCRIBING QA; no real patient.');
  await page.getByTestId('note-tab-plan').click();
  await page.getByRole('textbox', { name: copy.diagnosis, exact: true }).fill('Synthetic QA scenario');
  const moduleSelect = page.getByRole('combobox', { name: copy.module, exact: true });
  await moduleSelect.locator('option[value="acute-severe-asthma"]').waitFor({ state: 'attached' });
  await moduleSelect.selectOption('acute-severe-asthma');
  await page.getByRole('textbox', { name: copy.weight, exact: true }).fill('70');
  await page.getByLabel(copy.allergies, { exact: true }).check();
  // Unified flow: a plan is prepared only for a diagnosis the physician explicitly establishes.
  await page.getByRole('radio', { name: copy.statusEstablished, exact: true }).check();
  await page.getByLabel(copy.privacy, { exact: true }).check();
  const generated = await apiAction(page, '/api/clinical-note/therapy/flow', () => page.getByRole('button', { name: copy.suggest, exact: true }).click());
  assert.equal(generated.data.plan.medication_safety.actionable, false);
  await page.getByTestId('note-tab-export').click();
  for (const name of ['JSON', 'PDF', 'Word']) assert(await page.getByRole('button', { name: name === 'Word' ? 'Word (.docx)' : name, exact: true }).isDisabled(), `Unreviewed ${name} export enabled`);
  await page.getByTestId('note-tab-plan').click();
  await page.getByRole('button', { name: copy.edit, exact: true }).click();
  for (const key of ['initial_actions', 'medications', 'monitoring', 'reassessment', 'disposition']) {
    await page.getByRole('textbox', { name: copy[key], exact: true }).fill(`SYNTHETIC NON-PRESCRIBING QA ${key}; no treatment or real patient.`);
  }
  assert.equal(await page.getByLabel(copy.privacy, { exact: true }).isChecked(), false);
  await page.getByLabel(copy.privacy, { exact: true }).check();
  await page.getByLabel(copy.individualized, { exact: true }).check();
  assert(await validateButton(page, copy).isDisabled(), 'Missing safety confirmation must block review');
  await page.getByLabel(copy.safety, { exact: true }).check();
  const reviewed = await apiAction(page, '/api/clinical-note/therapy/validate', () => validateButton(page, copy).click());
  assert.equal(reviewed.data.review.scope, 'physician_review_of_this_version');
  await page.getByRole('button', { name: copy.validated, exact: true }).waitFor();
  await page.getByTestId('note-tab-export').click();
  const exports = [await downloadExport(page, 'JSON', lang, reviewed.data.review.plan_digest)];
  if (lang === 'pt') exports.push(await downloadExport(page, 'PDF', lang, reviewed.data.review.plan_digest));
  if (lang === 'zh') exports.push(await downloadExport(page, 'Word', lang, reviewed.data.review.plan_digest));
  await page.getByTestId('note-tab-plan').click();
  await page.getByRole('button', { name: copy.edit, exact: true }).click();
  await page.getByRole('textbox', { name: copy.disposition, exact: true }).fill('SYNTHETIC NON-PRESCRIBING QA edited after review.');
  await page.getByTestId('note-tab-export').click();
  for (const name of ['JSON', 'PDF', 'Word']) assert(await page.getByRole('button', { name: name === 'Word' ? 'Word (.docx)' : name, exact: true }).isDisabled(), `Edited ${name} export enabled`);
  await noOverflow(page);
  return { lang, entry: 'Visible opt-in Home -> actual navigation -> clinical note', realSuggest: true, realVersionReview: true,
    unreviewedAndEditedExportsBlocked: true, missingSafetyConfirmationBlocked: true, exports };
}

// Windows real: connect to the integrated launcher (RUN_LOCAL_REVIEW.cmd → scripts/run_local_review.py --evidence-dir <dir>).
// The session token stays in the launcher's Python/Vite processes: this script never reads, copies or prints it.
async function probe(url, headers = {}, body) {
  const init = body === undefined ? { headers, redirect: 'manual' }
    : { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), redirect: 'manual' };
  const response = await fetch(url, init);
  await response.arrayBuffer().catch(() => null); // drain the body so the socket closes cleanly
  return response.status;
}
async function withLauncher(run) {
  const receipt = JSON.parse(readFileSync(join(resolve(process.env.MINIMAL_HTTP_LAUNCH_DIR), 'LAUNCH.json'), 'utf8'));
  const origin = new URL(receipt.origin);
  assert(['127.0.0.1', 'localhost'].includes(origin.hostname), 'Launcher origin must be loopback');
  assert.equal(receipt.state, 'CLINICALLY_PENDING');
  assert.equal(receipt.synthetic_only, true);
  // The clinical backend port comes from the receipt only: no fallback to 8765, so EMERGENCY_SCORE_REVIEW (8775) or an older
  // launcher without backend_ports is identified or rejected explicitly instead of probing the wrong process.
  const clinicalPort = receipt.backend_ports?.clinical;
  assert(Number.isInteger(clinicalPort) && clinicalPort >= 1024 && clinicalPort <= 65535,
    'LAUNCH.json lacks backend_ports.clinical (older launcher or unidentified mode); refusing to infer the backend port');
  assert.equal(typeof receipt.score_review, 'boolean', 'LAUNCH.json lacks score_review; refusing to infer the launcher mode');
  report.launcher = { origin: origin.origin, versions: receipt.versions ?? null, capabilities: receipt.capabilities ?? null,
    scoreReview: receipt.score_review, backendPorts: receipt.backend_ports };
  const base = origin.origin;
  const check = async (name, url, headers, expected, body) => {
    const status = await probe(url, headers, body);
    report.launcherChecks.push({ name, status });
    assert(expected(status), `${name}: HTTP ${status}`);
  };
  await check('ui', `${base}/`, {}, s => s === 200);
  // Catalog endpoints are POST {} from the same origin, exactly as the application calls them.
  const same = { Origin: base };
  await check('clinical-scores catalog via launcher', `${base}/api/clinical-scores/catalog`, same, s => s === 200, {});
  await check('acute-medications catalog via launcher', `${base}/api/acute-medications/catalog`, same, s => s === 200, {});
  await check('clinical-note therapy catalog via launcher', `${base}/api/clinical-note/therapy/catalog`, same, s => s === 200, {});
  await check('unauthorized Origin rejected', `${base}/api/clinical-scores/catalog`, { Origin: 'https://attacker.invalid' }, s => s === 403, {});
  // Contract (clinical_http_boundary.require_local_request): allowed origin without a valid session credential → 401 exactly.
  // 503 «session not configured» belongs to the UI proxy when its token is absent; the 200 catalog checks above exclude it.
  const direct = `http://127.0.0.1:${clinicalPort}/api/clinical-scores/catalog`;
  await check('direct clinical backend without session token → 401', direct, { Origin: base }, s => s === 401, {});
  await check('direct clinical backend with invalid session token → 401', direct,
    { Origin: base, 'X-Emergency-Local-Token': '0'.repeat(64) }, s => s === 401, {});
  const browser = await chromium.launch({ executablePath: chromiumPath(), headless: true });
  try { await run({ browser, base }); } finally { await browser.close(); }
}

try {
  writeFileSync(join(destination, 'CLINICAL_MINIMAL_HTTP_QA.json'), JSON.stringify(report, null, 2) + '\n');
  if (process.env.MINIMAL_HTTP_REQUIRE_WINDOWS === '1') assert.equal(process.platform, 'win32', 'Windows evidence requires a real Windows process');
  if (process.platform === 'win32' && !process.env.CHROMIUM_PATH) {
    process.env.CHROMIUM_PATH = process.env.CHROME_PATH || [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    ].find(existsSync);
  }
  const launchDir = process.env.MINIMAL_HTTP_LAUNCH_DIR;
  if (launchDir || process.env.MINIMAL_HTTP_FLOW_ONLY === '1')
    assert(/^[0-9a-f]{40}$/.test(report.sourceRevision ?? ''), 'MINIMAL_HTTP_SOURCE_SHA (40-hex commit) is required for launcher and focal runs');
  if (!launchDir) assert(existsSync(join(sourceRoot, 'dist/index.html')), 'Build the requested source before HTTP validation');
  const runner = launchDir ? withLauncher : withClinicalApp;
  await runner(async ({ browser, base }) => {
    report.browser = browser.version();
    report.origin = base;
    for (const [lang, theme] of [['es', 'dark'], ['pt', 'light'], ['en', 'dark'], ['zh', 'light']]) {
      const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
      await context.addInitScript(({ lang, theme }) => {
        globalThis.localStorage.setItem('emergency.lang', lang);
        globalThis.localStorage.setItem('emergency.theme', theme);
      }, { lang, theme });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      page.on('pageerror', error => report.errors.push(error.message));
      page.on('response', response => {
        const url = new URL(response.url());
        if (url.pathname.startsWith('/api/clinical-note')) report.apiResponses.push({ endpoint: url.pathname, status: response.status() });
      });
      // Build identity is verified in every mode, including the focal Windows run (FLOW_ONLY and launcher).
      await page.goto(`${base}/?design=clinical-minimal`);
      const servedRevision = await page.getByTestId('build-identity').locator('code').first().getAttribute('title');
      if (report.sourceRevision) assert.equal(servedRevision, report.sourceRevision, 'Served build revision differs from requested source');
      report.servedBuildRevision = servedRevision;
      report.buildIdentityChecks.push({ lang, servedRevision, expected: report.sourceRevision, match: servedRevision === report.sourceRevision });
      if (process.env.MINIMAL_HTTP_FLOW_ONLY !== '1') {
      for (const width of [360, 1366]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`${base}/?design=clinical-minimal`);
        await page.locator('.clinical-minimal-scene img').waitFor();
        const buildRevision = await page.getByTestId('build-identity').locator('code').first().getAttribute('title');
        if (report.sourceRevision) assert.equal(buildRevision, report.sourceRevision, 'Served build revision differs from requested source');
        report.servedBuildRevision = buildRevision;
        const heading = page.locator('main h1');
        assert.equal(await heading.count(), 1);
        assert.equal((await heading.innerText()).replace(/\s/g, ''), intro[lang].title.replaceAll('<br>', '').replace(/\s/g, ''));
        assert.equal(await page.locator('.clinical-minimal-scene img').getAttribute('alt'), intro[lang].doctorDesc);
        assert(await page.locator('.clinical-minimal-scene img').evaluate(image => image.complete && image.naturalWidth > 0));
        await noOverflow(page);
        await page.getByRole('searchbox').focus();
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => globalThis.getComputedStyle(globalThis.document.activeElement).outlineWidth), '3px');
        await page.screenshot({ path: join(destination, `complementary-${lang}-${theme}-${width}.png`), fullPage: true });
        report.complementaryHeroStates.push({ lang, theme, width, heading: 'PASS', illustration: 'loaded', focus: 'visible', overflow: false });
      }
      const hrefs = await page.locator('main a').evaluateAll(anchors => anchors.map(anchor => anchor.getAttribute('href')));
      // Link count follows the current Home (a route may appear twice); require the critical clinical entry instead of a fixed number.
      assert(hrefs.length > 0, 'Home exposes no navigation links');
      report.homeLinks = { total: hrefs.length, unique: new Set(hrefs).size };
      assert(hrefs.includes('/clinical-note'), 'Clinical note entry missing from Home');
      for (const [index, href] of hrefs.entries()) {
        await page.goto(`${base}/?design=clinical-minimal`);
        await page.locator('main a').nth(index).click();
        await page.waitForURL(new URL(href, base).href);
        await page.locator('.clinical-minimal-preview').waitFor({ state: 'detached' });
        await page.locator('main h1').waitFor();
        assert.equal(await page.locator('.clinical-minimal-preview').count(), 0, 'Opt-in styles leaked outside Home');
        assert.equal(await page.locator('vite-error-overlay').count(), 0);
        report.navigation.push({ lang, href, actualUrl: page.url(), heading: await page.locator('main h1').innerText() });
      }
      }
      await page.setViewportSize({ width: 360, height: 900 });
      report.clinicalFlows.push(await clinicalFlow(page, base, lang));
      await context.close();
    }
  });
  assert.equal(report.errors.length, 0, 'Application page errors');
  report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL';
  report.errors.push(error.message);
  throw error;
} finally {
  writeFileSync(join(destination, 'CLINICAL_MINIMAL_HTTP_QA.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log(JSON.stringify({ status: report.status, platform: report.platform, states: report.complementaryHeroStates.length,
  navigation: report.navigation.length, realClinicalFlows: report.clinicalFlows.length }));
