/* global document, window, getComputedStyle -- evaluated inside the browser page */
import assert from 'node:assert/strict';
import { withClinicalApp } from './functional-harness.mjs';

// Narrow-screen (360 px), keyboard and four-language pass over the main screens, real backend, synthetic data only.
// Findings are reproducible defects: horizontal overflow, controls without an accessible name, targets below the
// WCAG 2.2 minimum, wrong document language, unreachable controls by keyboard, page errors.
const LANGUAGES = ['es', 'en', 'pt', 'zh'];
const ROUTES = ['/', '/fast', '/calculator?drug=norepinephrine&weight=70', '/clinical-note?tab=plan', '/clinical-note?tab=mcdt', '/clinical-note?tab=discharge', '/pediatrics', '/scores', '/acute-medications'];
const report = { viewport: '360x740', screens: [], defects: [], errors: [] };

const audit = () => {
  const visible = element => {
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    return style.visibility !== 'hidden' && style.display !== 'none' && box.width > 0 && box.height > 0;
  };
  const nameOf = element => {
    const labelled = (element.getAttribute('aria-labelledby') || '').split(/\s+/).map(id => document.getElementById(id)?.textContent ?? '').join(' ').trim();
    const labels = element.labels ? [...element.labels].map(label => label.textContent).join(' ').trim() : '';
    return (element.getAttribute('aria-label') || labelled || labels || element.getAttribute('title') || element.textContent || element.getAttribute('placeholder') || '').trim();
  };
  const controls = [...document.querySelectorAll('button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="tab"]')].filter(visible);
  return {
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    lang: document.documentElement.lang,
    unnamed: controls.filter(element => !nameOf(element)).map(element => element.outerHTML.slice(0, 120)),
    small: controls.filter(element => {
      if (element.tagName === 'A' && getComputedStyle(element).display === 'inline') return false;
      if (element.matches('a[href^="#"]') && element.className.includes('sr-only')) return false; // skip link, shown on focus
      if (element.type === 'checkbox' || element.type === 'radio') { const box = (element.closest('label') ?? element).getBoundingClientRect(); return box.height < 24 || box.width < 24; }
      const box = element.getBoundingClientRect(); return box.height < 24 || box.width < 24;
    }).map(element => `${element.tagName.toLowerCase()}:${nameOf(element).slice(0, 40)}`),
    images: [...document.images].filter(visible).filter(image => !image.hasAttribute('alt')).length,
    controls: controls.length,
  };
};

await withClinicalApp(async ({ base, browser }) => {
  report.browser = browser.version();
  for (const language of LANGUAGES) {
    const context = await browser.newContext({ viewport: { width: 360, height: 740 }, serviceWorkers: 'block' });
    await context.addInitScript(code => localStorage.setItem('emergency.lang', code), language);
    const page = await context.newPage();
    page.on('pageerror', error => report.errors.push(`${language} ${error.message}`));
    for (const route of ROUTES) {
      await page.goto(`${base}${route}`);
      await page.waitForLoadState('networkidle');
      const result = await page.evaluate(audit);
      const focus = new Set();
      for (let index = 0; index < 30; index += 1) {
        await page.keyboard.press('Tab');
        focus.add(await page.evaluate(() => { const active = document.activeElement; return active && active !== document.body ? `${active.tagName}:${active.getAttribute('aria-label') ?? active.textContent?.slice(0, 20) ?? ''}` : ''; }));
      }
      focus.delete('');
      const screen = { language, route, overflow_px: result.overflow, lang_attr: result.lang, unnamed: result.unnamed.length, below_24px: result.small.length, images_without_alt: result.images, focus_stops: focus.size };
      report.screens.push(screen);
      if (result.overflow > 1) report.defects.push({ ...screen, type: 'horizontal_overflow' });
      if (!result.lang.toLowerCase().startsWith(language)) report.defects.push({ ...screen, type: 'document_language', found: result.lang });
      if (result.unnamed.length) report.defects.push({ ...screen, type: 'unnamed_controls', sample: result.unnamed.slice(0, 3) });
      if (result.small.length) report.defects.push({ ...screen, type: 'target_below_24px', sample: result.small.slice(0, 5) });
      if (result.images) report.defects.push({ ...screen, type: 'image_without_alt' });
      if (result.controls > 0 && focus.size < Math.min(3, result.controls)) report.defects.push({ ...screen, type: 'keyboard_unreachable' });
    }
    await context.close();
  }
});

console.log(JSON.stringify({ ...report, screens: report.screens.length }, null, 2));
assert.deepEqual(report.errors, []);
assert.deepEqual(report.defects, []);
