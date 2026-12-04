#!/usr/bin/env node
// Usage: node this-file /absolute/path/to/output
//
// sf-admin-shell: the top row is one line (owner, 2026-12-04). On the built
// bytes with the real Loader, over the set's sf-admin-menu, a page whose head
// has crumbs; at 1440 and 768, light and dark, three loads each, the menu
// with its section column (rail and column) and with an expanded first level:
//   - the rail's mark cell, the section column's head and the head's crumbs
//     row are equally tall (±0.5 px) and start on one y;
//   - the mark, the column's title, its hide button and the crumbs share one
//     centre line (±0.5 px);
//   - the rail's line under the mark is on the cells' common bottom;
//   - no console error or warning.
// At 390 (no rail) the phone top line's product and menu button share one
// centre and the crumbs row is not stretched to the desktop row.
import {lab, finish} from './admin-set-lab.mjs';

if (!process.argv[2]) throw new Error('Build output root is required');

const TOL = 0.5;
const ANSWER = {
  answer: 'applied', revision: '1', echo: {site: 'main', profile: 'regular', sequence: null},
  site: {current: {key: 'main', label: 'Larena', caption: 'larena.test'}, count: 1},
  current: 'settings.overview',
  items: [
    {key: 'home', kind: 'page', level: 'site', label: 'Главная', icon: 'home', href: '#/home'},
    {key: 'settings', kind: 'root', level: 'site', label: 'Настройки', icon: 'tune', children: [
      {key: 'settings.overview', kind: 'page', level: 'site', label: 'Обзор', icon: 'tune', href: '#/settings'},
      {key: 'settings.sites', kind: 'page', level: 'site', label: 'Сайты', icon: 'web', href: '#/settings/sites'},
    ]},
  ],
  favourites: [],
  profiles: {current: 'regular', list: [{key: 'regular', label: 'Общий', kind: 'shared', renamable: false, removable: false}]},
  rights: {edit_personal: false, edit_shared: false, create_shared: false},
  person: {name: 'Rim', theme: 'light', language: 'ru', compact: false, languages: [{code: 'ru', native: 'Русский', english: 'Russian'}]},
};
const pageOf = (menu) => `<sf-admin-shell id="s" product="Larena">
  <sf-admin-menu slot="menu" id="m" aria-label="Меню" expected-columns="2"${menu}></sf-admin-menu>
  <sf-header-page slot="head" heading="Настройки" star="false">
    <sf-breadcrumbs slot="path" current="none" items='[{"label":"Larena","href":"#/"},{"label":"Настройки","href":"#/settings"}]'></sf-breadcrumbs>
  </sf-header-page>
  <p>Карта настроек.</p>
</sf-admin-shell>
<script>customElements.whenDefined('sf-admin-menu').then(() => document.getElementById('m').setHostPort({
  port: 'simai.admin-navigation-port', version: '1.1.0', capabilities: [],
  async raise(intent) { return intent === 'navigation.load' ? structuredClone(${JSON.stringify(ANSWER)}) : {answer: 'applied'}; },
}));</script>`;

const measure = (page) => page.evaluate(() => {
  const box = (selector) => {
    const node = document.querySelector(selector);
    const rect = node?.getBoundingClientRect();
    return rect && rect.height ? rect : null;
  };
  const centre = (rect) => (rect ? rect.top + rect.height / 2 : null);
  const rail = box('.sf-admin-nav-first .sf-admin-nav-site');
  const head = box('.sf-admin-nav-second-head');
  const path = box('.sf-admin-shell__head .sf-page-header-path');
  const site = document.querySelector('.sf-admin-nav-first .sf-admin-nav-site');
  const style = site ? getComputedStyle(site) : null;
  const railLine = !style ? null
    : parseFloat(style.borderBlockEndWidth) > 0 || /gradient/u.test(style.backgroundImage) ? rail.bottom : null;
  return {
    cells: [rail, head, path].map((rect) => rect && {top: rect.top, height: rect.height, bottom: rect.bottom}),
    centres: {
      mark: centre(box('.sf-admin-nav-first .sf-admin-nav-mark')),
      title: centre(box('.sf-admin-nav-second-label')),
      button: centre(box('.sf-admin-nav-second-head .sf-admin-nav-hide') ?? box('.sf-admin-nav-second-head button')),
      crumbs: centre(box('.sf-admin-shell__head .sf-breadcrumbs')),
    },
    railLine,
  };
});

const failures = [];
const {open, ready, close} = await lab(process.argv[2]);
try {
  for (const [label, menu] of [['rail and column', ''], ['expanded first level', ' first-level="expanded"']]) {
    for (const width of [1440, 768]) {
      for (const theme of ['light', 'dark']) {
        for (let load = 1; load <= 3; load += 1) {
          const at = `${label}, ${width} ${theme}, load ${load}`;
          const page = await open(pageOf(menu), {width, theme});
          await ready(page, ['sf-admin-shell', 'sf-admin-menu', 'sf-header-page', 'sf-breadcrumbs']);
          await page.waitForFunction(() => document.querySelector('.sf-admin-nav-second-head .sf-admin-nav-second-label'), null, {timeout: 15000});
          await page.waitForTimeout(300);
          const m = await measure(page);
          if (m.cells.some((cell) => !cell)) failures.push(`${at}: a top cell is missing: ${JSON.stringify(m.cells)}`);
          else {
            const [rail, head, path] = m.cells;
            if (Math.max(...m.cells.map((c) => c.height)) - Math.min(...m.cells.map((c) => c.height)) > TOL) failures.push(`${at}: the top cells differ in height: rail ${rail.height}, column head ${head.height}, crumbs row ${path.height}`);
            if (Math.max(...m.cells.map((c) => c.top)) - Math.min(...m.cells.map((c) => c.top)) > TOL) failures.push(`${at}: the top cells start on different y: ${rail.top}, ${head.top}, ${path.top}`);
            if (m.railLine !== null && Math.abs(m.railLine - head.bottom) > TOL) failures.push(`${at}: the rail's line (${m.railLine}) is off the cells' bottom (${head.bottom})`);
          }
          const centres = Object.entries(m.centres);
          if (centres.some(([, value]) => value === null)) failures.push(`${at}: a part of the top row is missing: ${JSON.stringify(m.centres)}`);
          else {
            const values = centres.map(([, value]) => value);
            if (Math.max(...values) - Math.min(...values) > TOL) failures.push(`${at}: the top row's parts are off one centre line: ${JSON.stringify(m.centres)}`);
          }
          if (page.noise.length) failures.push(`${at}: console: ${page.noise.join(' | ')}`);
          await page.closeAll();
        }
      }
    }
  }
  for (const theme of ['light', 'dark']) {
    const page = await open(pageOf(''), {width: 390, theme});
    await ready(page, ['sf-admin-shell', 'sf-header-page', 'sf-breadcrumbs']);
    await page.waitForTimeout(300);
    const phone = await page.evaluate(() => {
      const centre = (node) => { const r = node?.getBoundingClientRect(); return r && r.height ? r.top + r.height / 2 : null; };
      return {
        product: centre(document.querySelector('.sf-admin-shell__product')),
        button: centre(document.querySelector('.sf-admin-shell__top button')),
        path: document.querySelector('.sf-admin-shell__head .sf-page-header-path')?.getBoundingClientRect().height ?? null,
        d4: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sf-d4')) * parseFloat(getComputedStyle(document.documentElement).fontSize),
      };
    });
    if (phone.product === null || phone.button === null || Math.abs(phone.product - phone.button) > TOL) failures.push(`390 ${theme}: the top line's product and menu button are off one centre: ${JSON.stringify(phone)}`);
    if (phone.path !== null && phone.path >= phone.d4) failures.push(`390 ${theme}: the crumbs row takes the desktop top row on a phone: ${JSON.stringify(phone)}`);
    if (page.noise.length) failures.push(`390 ${theme}: console: ${page.noise.join(' | ')}`);
    await page.closeAll();
  }
} finally {
  await close();
}
finish(failures, 'sf-admin-shell top row: the rail mark cell, the column head and the crumbs row are one d4 line with one centre and one bottom at 1440 and 768, light and dark, rail+column and expanded, three loads; the phone top line is centred');
