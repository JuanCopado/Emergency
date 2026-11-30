// Verifies an ALREADY SERVED static installation (tools/local-installation `serve`) in Chromium: the service worker controls the page,
// the chosen language (and RTL direction) persists across reloads, and routes keep rendering offline, including the infusion calculator.
// Usage: node scripts/check-installed-static-offline.mjs http://127.0.0.1:<port>/   Synthetic data only.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { chromiumPath } from './chromium.mjs';
/* global navigator, document, localStorage */
const url = process.argv[2];
assert.ok(url && /^http:\/\/127\.0\.0\.1:\d+\/$/.test(url), 'Pass the 127.0.0.1 URL printed by serve, with a trailing slash');
const browser = await chromium.launch({ executablePath: chromiumPath(), headless: true, args: ['--no-sandbox'] });
try {
  const context = await browser.newContext({ viewport: { width: 400, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => navigator.serviceWorker?.ready);
  await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => !!navigator.serviceWorker?.controller), true, 'service worker does not control the page');
  await page.selectOption('[data-testid="language-switcher"]', 'ar');
  await page.reload({ waitUntil: 'networkidle' });
  assert.deepEqual(await page.evaluate(() => [document.documentElement.lang, document.documentElement.dir]), ['ar', 'rtl'], 'language/direction not persisted');
  await context.setOffline(true);
  await page.goto(`${url}settings`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  assert.ok(await page.evaluate(() => document.querySelector('h1')?.textContent), 'settings did not render offline');
  assert.equal(await page.evaluate(() => localStorage.getItem('emergency.lang')), 'ar');
  await page.goto(`${url}calculator?drug=norepinephrine&weight=70&dose=0.05`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  assert.ok(await page.evaluate(() => /mL\/h/.test(document.body.innerText)), 'calculator did not render the pump rate offline');
  assert.deepEqual(errors, []);
  console.log('installed static candidate OK: service worker, persistence, RTL and offline routes');
} finally { await browser.close(); }
