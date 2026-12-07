#!/usr/bin/env node
// Usage: node this-file /absolute/path/to/output
//
// sf-admin-menu: a page with nothing under it keeps the column the person
// keeps open (Larena 1.7.58, msg-2d1dd4619d0e). On the built bytes with the
// real Loader, inside sf-admin-shell, at 1440 and 768, light and dark, the
// rail (overlay) and the expanded first level, three loads each:
//   - the menu is opened on a section page; a real press on a first-level
//     page row («Изменения к публикации») and on a root with no rows
//     («История») opens that page: data-column stays "open", the work area
//     does not move (±0.5 px), the column's head names the page and its one
//     row is the current page; a second press on «История» does not hide the
//     column (it is a page, not a column toggle);
//   - a cold load on either page draws the same open column, as wide;
//   - the column's «hide» is the person's: data-column "hidden", the work
//     area takes the column's room, and it stays hidden on a section page;
//   - no console error or warning.
import {lab, finish} from './admin-set-lab.mjs';

if (!process.argv[2]) throw new Error('Build output root is required');

const TOL = 0.5;
const ITEMS = [
  {key: 'home', kind: 'page', level: 'site', label: 'Обзор сайта', icon: 'home', href: '#/home'},
  {key: 'data', kind: 'root', level: 'site', label: 'Данные', icon: 'database', children: [
    {key: 'data.pages', kind: 'page', level: 'site', label: 'Страницы', icon: 'description', href: '#/pages'},
    {key: 'data.news', kind: 'page', level: 'site', label: 'Новости', icon: 'newspaper', href: '#/news'},
  ]},
  {key: 'changes', kind: 'page', level: 'site', label: 'Изменения к публикации', icon: 'publish', href: '#/changes'},
  {key: 'history', kind: 'root', level: 'site', label: 'История', icon: 'history', href: '#/history', children: []},
];
const answerOf = (current) => ({
  answer: 'applied', revision: '1', echo: {site: 'main', profile: 'regular', sequence: null},
  site: {current: {key: 'main', label: 'Larena', caption: 'larena.test'}, count: 1},
  current, items: ITEMS, favourites: [],
  profiles: {current: 'regular', list: [{key: 'regular', label: 'Общий', kind: 'shared', renamable: false, removable: false}]},
  rights: {edit_personal: false, edit_shared: false, create_shared: false},
  person: {name: 'Rim', theme: 'light', language: 'ru', compact: false, languages: [{code: 'ru', native: 'Русский', english: 'Russian'}]},
});
const pageOf = (current, menu) => `<sf-admin-shell id="s" product="Larena">
  <sf-admin-menu slot="menu" id="m" aria-label="Меню"${menu}></sf-admin-menu>
  <p id="work">Страница.</p>
</sf-admin-shell>
<script>customElements.whenDefined('sf-admin-menu').then(() => document.getElementById('m').setHostPort({
  port: 'simai.admin-navigation-port', version: '1.1.0', capabilities: [],
  async raise(intent) { return intent === 'navigation.load' ? structuredClone(${JSON.stringify(answerOf(current))}) : {answer: 'applied'}; },
}));</script>`;

const state = (page) => page.evaluate(() => {
  const menu = document.getElementById('m');
  const column = menu.querySelector('.sf-admin-nav-second');
  return {
    column: menu.getAttribute('data-column'),
    work: document.getElementById('work').getBoundingClientRect().left,
    head: column?.querySelector('.sf-admin-nav-second-label')?.textContent.trim() ?? null,
    current: column?.querySelector('a.sf-admin-nav-row[aria-current="page"] .sf-admin-nav-row-label')?.textContent.trim() ?? null,
    rows: column ? column.querySelectorAll('.sf-admin-nav-scroll a.sf-admin-nav-row').length : 0,
  };
});
const settle = (page) => page.waitForTimeout(400);
const press = async (page, key) => {
  // The overlay view draws the names over the rail on rest; the rail's own
  // square is pressed, as a person does with the overlay closed.
  await page.locator(`.sf-admin-nav-first a.sf-admin-nav-row--first[data-key="${key}"]`).first().click();
  await page.mouse.move(1000, 600);
  await settle(page);
};

const failures = [];
const {open, ready, close} = await lab(process.argv[2]);
try {
  for (const [label, menu] of [['rail', ''], ['expanded', ' first-level="expanded"']]) {
    for (const width of [1440, 768]) {
      for (const theme of ['light', 'dark']) {
        for (let load = 1; load <= 3; load += 1) {
          const at = `${label}, ${width} ${theme}, load ${load}`;
          const page = await open(pageOf('data.pages', menu), {width, theme});
          await ready(page, ['sf-admin-shell', 'sf-admin-menu']);
          await page.waitForFunction(() => document.getElementById('m').getAttribute('data-column') === 'open', null, {timeout: 15000});
          await settle(page);
          const section = await state(page);
          for (const [key, name] of [['changes', 'Изменения к публикации'], ['history', 'История'], ['history', 'История']]) {
            await press(page, key);
            const now = await state(page);
            if (now.column !== 'open') failures.push(`${at}: after a press on «${name}» data-column is ${now.column}, not open`);
            if (Math.abs(now.work - section.work) > TOL) failures.push(`${at}: after a press on «${name}» the work area moved ${section.work} -> ${now.work}`);
            if (now.head !== name || now.current !== name || now.rows !== 1) failures.push(`${at}: the column on «${name}» is not its own level: ${JSON.stringify(now)}`);
          }
          const hide = page.locator('.sf-admin-nav-second-head button.sf-admin-nav-hide');
          if (!(await hide.count())) failures.push(`${at}: the column on «История» has no «hide» button`);
          else {
            await hide.click();
            await settle(page);
            const hidden = await state(page);
            if (hidden.column !== 'hidden' || hidden.work >= section.work - TOL) failures.push(`${at}: «hide» on «История» did not hide the column: ${JSON.stringify(hidden)}`);
            // A section page (the rail's «Данные» shows its column; a press on
            // its row opens the page; a press on «Данные» again hides it).
            await press(page, 'data');
            await page.locator('.sf-admin-nav-second a.sf-admin-nav-row').first().click();
            await settle(page);
            await press(page, 'data');
            const back = await state(page);
            if (back.column !== 'hidden') failures.push(`${at}: the column is not hidden again on a section page: ${back.column}`);
          }
          if (page.noise.length) failures.push(`${at}: console: ${page.noise.join(' | ')}`);
          await page.closeAll();
          for (const [key, name] of [['changes', 'Изменения к публикации'], ['history', 'История']]) {
            const cold = await open(pageOf(key, menu), {width, theme});
            await ready(cold, ['sf-admin-shell', 'sf-admin-menu']);
            await cold.waitForFunction(() => document.getElementById('m').hasAttribute('data-column'), null, {timeout: 15000});
            await settle(cold);
            const drawn = await state(cold);
            if (drawn.column !== 'open' || Math.abs(drawn.work - section.work) > TOL || drawn.head !== name) failures.push(`${at}: a cold load on «${name}» is not the open column of the section page (${section.work}): ${JSON.stringify(drawn)}`);
            if (cold.noise.length) failures.push(`${at}, cold «${name}»: console: ${cold.noise.join(' | ')}`);
            await cold.closeAll();
          }
        }
      }
    }
  }
} finally {
  await close();
}
finish(failures, 'sf-admin-menu own level: a first-level page and a root with no rows keep the open column (data-column open, the work area unmoved, the column naming the page with its one current row), a second press does not hide it, a cold load draws it as wide, and «hide» stays the person\'s; 1440 and 768, light and dark, rail and expanded, three loads');
