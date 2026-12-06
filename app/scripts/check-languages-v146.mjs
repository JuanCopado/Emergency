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
// Ask Chromium for computed names. An empty label or a dangling aria-labelledby does not count.
async function unnamedVisible(page) {
  const session=await page.context().newCDPSession(page);
  try {
    const selector='input,select,textarea,button';
    const visible=await page.locator(selector).evaluateAll(nodes=>nodes.map(node=>node.checkVisibility({visibilityProperty:true})));
    const {root}=await session.send('DOM.getDocument');
    const {nodeIds}=await session.send('DOM.querySelectorAll',{nodeId:root.nodeId,selector});
    const {nodes}=await session.send('Accessibility.getFullAXTree');
    const names=new Map(nodes.filter(n=>!n.ignored).map(n=>[n.backendDOMNodeId,n.name?.value?.trim()]));
    const controls=await Promise.all(nodeIds.filter((_,i)=>visible[i]).map(nodeId=>session.send('DOM.describeNode',{nodeId})));
    return controls.filter(({node})=>!names.get(node.backendNodeId)).map(({node})=>[node.localName,...node.attributes].join(' '));
  } finally {await session.detach();}
}
try {
  browser = await chromium.launch({ executablePath: chromiumPath(), headless: true, args: ['--no-sandbox'] });
  const visibilityPage = await browser.newPage();
  await visibilityPage.setContent('<details><summary>Open</summary><button></button></details><button aria-label="Visible"></button>');
  expect((await unnamedVisible(visibilityPage)).length===0,'closed details control is not exposed');
  await visibilityPage.locator('summary').click();
  expect((await unnamedVisible(visibilityPage)).length===1,'opened details control is exposed');
  await visibilityPage.setContent('<label for="orphan"></label><input id="orphan"><button aria-labelledby="missing"></button>');
  expect((await unnamedVisible(visibilityPage)).length===2,'empty or missing accessible names are rejected');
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
          // WCAG 2.5.8: the skip link is visually hidden until focused, and a link inside a sentence is exempt (inline).
          const small = [...document.querySelectorAll('button,a[href],select')].filter(visible).filter(el => !el.classList.contains('sr-only') && !(el.tagName === 'A' && el.closest('p'))).filter(el => {
            const b = el.getBoundingClientRect(); return b.width < 24 || b.height < 24;
          }).length;
          return { lang: document.documentElement.lang, dir: document.documentElement.dir, over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            small, notice: !!document.querySelector('[data-testid="language-status-notice"]'), text: document.body.innerText };
        });
        expect(data.lang === lang.htmlLang, `${tag}: html lang ${data.lang} != ${lang.htmlLang}`);
        expect(data.dir === lang.dir, `${tag}: html dir ${data.dir} != ${lang.dir}`);
        expect(data.over <= 1, `${tag}: horizontal overflow ${data.over}px`);
        const unnamed=await unnamedVisible(page);
        expect(unnamed.length===0, tag+' unnamed controls: '+unnamed.join(' | '));
        expect(data.small === 0, `${tag}: ${data.small} targets below 24px`);
        expect(data.notice === (lang.review === 'machine_draft_unreviewed'), `${tag}: draft notice ${data.notice}`);
        if (route.startsWith('/calculator')) expect(!NATIVE_DIGITS.test(data.text), `${tag}: native digits in clinical output`);
        expect(errors.length === 0, `${tag}: console errors ${errors.slice(0, 2).join(' | ')}`);
      }
      const header=page.getByTestId('language-switcher');
      expect(await header.and(page.getByRole('combobox',{name:/\S/})).count()===1,lang.code+' named language selector');
      for(const panel of await page.locator('details').all()){
        const summary=panel.locator(':scope > summary');
        if(await summary.isVisible() && !await panel.evaluate(el=>el.open)){await summary.focus();await summary.press('Enter');}
      }
      const opened=await unnamedVisible(page);
      expect(opened.length===0,lang.code+' '+width+' expanded panels: '+opened.join(' | '));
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
