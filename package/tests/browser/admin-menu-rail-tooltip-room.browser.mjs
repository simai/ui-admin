#!/usr/bin/env node
// Usage: node this-file /absolute/path/to/output
//
// sf-admin-menu: a rail tooltip takes no room (msg-3cdce3b136fe). In Safari a
// shown tooltip of the collapsed menu widened the menu by its own width and
// moved the page right (about 40 px for «Данные», 110 for «Библиотека»);
// Chrome did not. On the built bytes with the real Loader, inside
// sf-admin-shell at 1280, in Playwright's WebKit (Safari's engine) and in
// Chromium, light and dark, three loads each, the mouse resting on each rail
// root in turn:
//   - its tooltip is shown (not hidden, fixed, as wide as its text, beside the
//     rail at its end);
//   - the menu, the rail and the work area keep their boxes (±0.5 px) while
//     it stands and after it goes;
//   - no console error or warning.
import {lab, finish} from './admin-set-lab.mjs';

if (!process.argv[2]) throw new Error('Build output root is required');

const TOL = 0.5;
const ROOTS = [['data', 'Данные'], ['library', 'Библиотека'], ['people', 'Люди и доступ']];
const ANSWER = {
  answer: 'applied', revision: '1', echo: {site: 'main', profile: 'regular', sequence: null},
  site: {current: {key: 'main', label: 'Larena', caption: 'larena.test'}, count: 1},
  current: 'home',
  items: [
    {key: 'home', kind: 'page', level: 'site', label: 'Обзор сайта', icon: 'home', href: '#/home'},
    ...ROOTS.map(([key, label]) => ({key, kind: 'root', level: 'site', label, icon: 'folder', children: [
      {key: `${key}.one`, kind: 'page', level: 'site', label: 'Записи', icon: 'description', href: `#/${key}`},
    ]})),
  ],
  favourites: [],
  profiles: {current: 'regular', list: [{key: 'regular', label: 'Общий', kind: 'shared', renamable: false, removable: false}]},
  rights: {edit_personal: false, edit_shared: false, create_shared: false},
  person: {name: 'Rim', theme: 'light', language: 'ru', compact: false, languages: [{code: 'ru', native: 'Русский', english: 'Russian'}]},
};
const PAGE = `<sf-admin-shell id="s" product="Larena">
  <sf-admin-menu slot="menu" id="m" aria-label="Меню" first-level="rail"></sf-admin-menu>
  <p id="work">Страница.</p>
</sf-admin-shell>
<script>customElements.whenDefined('sf-admin-menu').then(() => document.getElementById('m').setHostPort({
  port: 'simai.admin-navigation-port', version: '1.1.0', capabilities: [],
  async raise(intent) { return intent === 'navigation.load' ? structuredClone(${JSON.stringify(ANSWER)}) : {answer: 'applied'}; },
}));</script>`;

const boxes = (page, key) => page.evaluate((name) => {
  const rect = (node) => { const r = node?.getBoundingClientRect(); return r ? {left: r.left, width: r.width} : null; };
  const control = document.querySelector(`.sf-admin-nav-first a[data-key="${name}"]`);
  const surface = control && document.getElementById(control.getAttribute('data-tooltip') ?? '');
  const tooltip = surface?.querySelector('.sf-tooltip');
  return {
    nav: rect(document.querySelector('#m > nav')),
    rail: rect(document.querySelector('.sf-admin-nav-first')),
    work: rect(document.getElementById('work')),
    tip: surface && tooltip ? {hidden: surface.hidden, position: getComputedStyle(tooltip).position, ...rect(tooltip)} : null,
  };
}, key);

const failures = [];
for (const engine of ['webkit', 'chromium']) {
  const {open, ready, close} = await lab(process.argv[2], {engine});
  try {
    for (const theme of ['light', 'dark']) {
      for (let load = 1; load <= 3; load += 1) {
        const at = `${engine}, 1280 ${theme}, load ${load}`;
        const page = await open(PAGE, {width: 1280, theme});
        await ready(page, ['sf-admin-shell', 'sf-admin-menu']);
        await page.waitForFunction(() => document.querySelector('.sf-admin-nav-first[data-compact="true"] a[data-key="data"]'), null, {timeout: 15000});
        await page.mouse.move(1000, 600);
        await page.waitForTimeout(300);
        const rest = await boxes(page, 'data');
        const same = (now, said) => {
          for (const part of ['nav', 'rail', 'work']) {
            if (Math.abs(now[part].left - rest[part].left) > TOL || Math.abs(now[part].width - rest[part].width) > TOL) failures.push(`${at}: ${said}: the ${part} moved ${JSON.stringify(rest[part])} -> ${JSON.stringify(now[part])}`);
          }
        };
        for (const [key, label] of ROOTS) {
          const control = page.locator(`.sf-admin-nav-first a[data-key="${key}"]`);
          const box = await control.boundingBox();
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
          await page.waitForFunction((name) => {
            const control = document.querySelector(`.sf-admin-nav-first a[data-key="${name}"]`);
            const surface = control && document.getElementById(control.getAttribute('data-tooltip') ?? '');
            return surface && !surface.hidden;
          }, key, {timeout: 5000}).catch(() => {});
          await page.waitForTimeout(250);
          const shown = await boxes(page, key);
          if (!shown.tip || shown.tip.hidden || shown.tip.position !== 'fixed' || !(shown.tip.width > 0)) failures.push(`${at}: the tooltip of «${label}» is not shown fixed: ${JSON.stringify(shown.tip)}`);
          else if (shown.tip.left < rest.rail.left + rest.rail.width - TOL) failures.push(`${at}: the tooltip of «${label}» is not beside the rail: ${JSON.stringify(shown.tip)}`);
          same(shown, `«${label}» shown`);
        }
        await page.mouse.move(1000, 600);
        await page.waitForTimeout(600);
        same(await boxes(page, 'data'), 'tooltips gone');
        if (page.noise.length) failures.push(`${at}: console: ${page.noise.join(' | ')}`);
        await page.closeAll();
      }
    }
  } finally {
    await close();
  }
}
finish(failures, 'sf-admin-menu rail tooltips take no room: in WebKit and Chromium at 1280, light and dark, three loads, each rail root\'s tooltip is shown fixed beside the rail while the menu, the rail and the work area keep their boxes');
