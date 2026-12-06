// Real-browser check of the 14 interface languages: document lang/dir, no horizontal overflow, named controls, tap targets,
// draft notice only for unreviewed languages, Latin digits in clinical output, no console errors. Synthetic data only.
/* global document */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { chromiumPath } from './chromium.mjs';

const manifest = JSON.parse(readFileSync(new URL('../src/i18n/locales/languages.json', import.meta.url), 'utf8'));
const routes = ['/', '/settings', '/drugs', '/calculator?drug=norepinephrine&weight=70&dose=0.05', '/clinical-note'];
const viewports = [[375, 812], [1280, 800]];
const NATIVE_DIGITS = /[٠-٩۰-۹०-९]/;
const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
const base = server.resolvedUrls.local[0];
let browser; let checks = 0;
const problems = [];
const expect = (ok, message) => { checks++; if (!ok) problems.push(message); };
try {
  browser = await chromium.launch({ executablePath: chromiumPath(), headless: true, args: ['--no-sandbox'] });
  const visibilityPage = await browser.newPage();
  await visibilityPage.setContent('<details><summary>Open</summary><button></button></details><button aria-label="Visible"></button>');
  const unnamedVisible = () => [...document.querySelectorAll('button')]
    .filter(el => el.checkVisibility({ checkVisibilityCSS: true }))
    .filter(el => !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby') && !el.labels?.length && !(el.innerText || '').trim() && !el.getAttribute('title')).length;
  expect(await visibilityPage.evaluate(unnamedVisible) === 0, 'closed details control is not exposed');
  await visibilityPage.locator('summary').click();
  expect(await visibilityPage.evaluate(unnamedVisible) === 1, 'opened details control is exposed');
  await visibilityPage.setContent('<button></button>');
  expect(await visibilityPage.evaluate(unnamedVisible) === 1, 'visible unnamed control is still rejected');
  await visibilityPage.close();
  for (const lang of manifest) {
    for (const [width, height] of viewports) {
      const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
      await context.addInitScript(code => { localStorage.setItem('emergency.lang', code); localStorage.setItem('emergency.theme', 'light'); }, lang.code);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      for (const route of routes) {
        errors.length = 0;
        await page.goto(base + route.replace(/^\//, ''), { waitUntil: 'networkidle' });
        await page.locator('main h1, main h2').first().waitFor();
        const tag = `${lang.code} ${width}px ${route}`;
        const data = await page.evaluate(() => {
          // Layout boxes alone include controls inside a closed <details>; they are not exposed to the user.
          const visible = el => el.checkVisibility({ checkVisibilityCSS: true });
          const controls = [...document.querySelectorAll('input, select, textarea, button')].filter(visible);
          const unnamed = controls.filter(el => !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby') && !el.labels?.length && !(el.innerText || '').trim() && !el.getAttribute('title')).length;
          // WCAG 2.5.8: the skip link is visually hidden until focused, and a link inside a sentence is exempt (inline).
          const small = [...document.querySelectorAll('button,a[href],select')].filter(visible).filter(el => !el.classList.contains('sr-only') && !(el.tagName === 'A' && el.closest('p'))).filter(el => {
            const b = el.getBoundingClientRect(); return b.width < 24 || b.height < 24;
          }).length;
          return { lang: document.documentElement.lang, dir: document.documentElement.dir, over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            unnamed, small, notice: !!document.querySelector('[data-testid="language-status-notice"]'), text: document.body.innerText };
        });
        expect(data.lang === lang.htmlLang, `${tag}: html lang ${data.lang} != ${lang.htmlLang}`);
        expect(data.dir === lang.dir, `${tag}: html dir ${data.dir} != ${lang.dir}`);
        expect(data.over <= 1, `${tag}: horizontal overflow ${data.over}px`);
        expect(data.unnamed === 0, `${tag}: ${data.unnamed} unnamed controls`);
        expect(data.small === 0, `${tag}: ${data.small} targets below 24px`);
        expect(data.notice === (lang.review === 'machine_draft_unreviewed'), `${tag}: draft notice ${data.notice}`);
        if (route.startsWith('/calculator')) expect(!NATIVE_DIGITS.test(data.text), `${tag}: native digits in clinical output`);
        expect(errors.length === 0, `${tag}: console errors ${errors.slice(0, 2).join(' | ')}`);
      }
      // The language choice persists across a reload and the selector offers all languages.
      await page.reload({ waitUntil: 'networkidle' });
      expect(await page.evaluate(() => localStorage.getItem('emergency.lang')) === lang.code, `${lang.code}: language not persisted`);
      expect(await page.locator('[data-testid="language-switcher"] option').count() === manifest.length, `${lang.code}: selector options`);
      await context.close();
    }
  }
} finally { await browser?.close(); await server.close(); }
if (problems.length) { console.error(problems.slice(0, 40).join('\n')); console.error(`${problems.length} problems in ${checks} checks`); process.exit(1); }
console.log(`languages check OK: ${manifest.length} languages, ${checks} checks`);
