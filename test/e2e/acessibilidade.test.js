// Acessibilidade das páginas (axe-core, regras WCAG 2.1 A e AA), no telemóvel. Lista vazia ou o teste falha.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createApp } from '../../lib/app.js';
import { openPages, PHONE } from './apoio-pages.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { AxeBuilder } = require('@axe-core/playwright');

async function check(page, urls) {
  const found = [];
  for (const url of urls) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    found.push(...violations.map((v) => `${new URL(url).pathname} ${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
  }
  assert.deepEqual(found, []);
}

test('acessibilidade do site das sessões', { timeout: 120000 }, async (t) => {
  const app = createApp({ ACCESS_CODE: 'raizes', SESSION_SECRET: 'teste' });
  const site = `http://localhost:${await app.listen(0)}`;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  t.after(async () => { await browser.close(); await app.close(); });
  const page = await (await browser.newContext({ ...PHONE, deviceScaleFactor: 1, reducedMotion: 'reduce' })).newPage();
  await check(page, ['/', '/entrar', '/painel', '/praticar', '/casos', '/frases', '/guia', '/privacidade', '/marcar'].map((p) => site + p));
});

test('acessibilidade da versão de prática', { timeout: 120000 }, async (t) => {
  const { site, page } = await openPages(t, { ...PHONE, reducedMotion: 'reduce' });
  await check(page, ['', 'curso.html', 'curso.html#m1', 'casos.html', 'frases.html', 'guia.html'].map((p) => site + p));
});
