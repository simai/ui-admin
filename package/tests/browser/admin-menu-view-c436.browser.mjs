#!/usr/bin/env node
// Usage: node this-file /absolute/path/to/output
//
// sf-admin-menu 1.18.0 and sf-admin-shell 1.1.0 (owner decision C436, the
// admin part of ui-control control/smart-architecture/standard/menu-c436.md,
// probes 15-21 of its section 12) on the built bytes with the real Loader, by
// real presses, keys and CDP touch:
//
//   15 the default overlay with two panels: a 300 ms rest opens it, a quick
//      sweep does not, it closes 150 ms after the mouse left; it covers the
//      rail and the section column whole (DEV return note 2), the column
//      stays in the flow; it
//      is topmost; keyboard focus opens it, Escape closes it; CLS 0 and the
//      work area does not move. 1440 and 1024, light and dark, three loads.
//   16 the profile's «Вид меню» switches expanded, overlay and rail, each
//      asserted on and off (data-first-level, the first column's width, the
//      option's aria-checked); the choice survives a reload (sf-admin-menu/main
//      firstLevel) and beats the attribute first-level; a printed
//      data-sf-preferences gives the right first frame (the skeleton and the
//      shell's reserve, the menu's script held back).
//   17 a rail tooltip says the count the accessible name says (DEV
//      msg-b9e6adf0): «История, 12 непрочитанных», the bell; the count is on
//      the icon. A long touch press shows the tooltip while held; after the
//      release it goes within the Framework tooltip's C59 hold (1.5 s).
//   18 side="end": the menu at the end edge of the shell's row, the overlay
//      opens away from it; RTL mirrors it; the phone's drawer slides in from
//      the side.
//   19 panels="one": one column; overlay and expanded open branches inline
//      (R8), the rail opens flyouts (role group named by the root, ArrowLeft
//      closes), drill goes inside the root with «Назад».
//   20 Cmd+B and Ctrl+B with two panels hide and show the section column and
//      fire sf-admin-menu-column-change (C321); with one panel they switch the
//      panel's form and fire sf-admin-menu-layout, the pin's aria-pressed
//      follows; ignored in a field.
//   21 phone 390: a menu outside the shell is its «Меню» button and a modal
//      drawer (focus in, Escape and the scrim close, focus back), two panels as
//      screens; the page's open opens the drawer, closing writes open false.
//   Tablet 768: expanded is drawn as overlay (R10), adapt none keeps it.
//   Touch: the overlay acts as the rail (R14), a rest opens nothing.
// No console error or warning on any page.
import {lab, finish} from './admin-set-lab.mjs';

if (!process.argv[2]) throw new Error('Build output root is required');

const ANSWER = {
  answer: 'applied', revision: '1', echo: {site: 'main', profile: 'mine', sequence: null},
  site: {current: {key: 'main', label: 'Larena Panel', caption: 'panel.test'}, count: 1},
  current: 'dns',
  items: [
    {key: 'overview', kind: 'page', level: 'site', label: 'Обзор', icon: 'dashboard', href: '#/overview'},
    {key: 'srv', kind: 'root', level: 'site', label: 'Сервер', icon: 'dns', children: [
      {key: 'dns', kind: 'page', level: 'site', label: 'DNS-зоны', icon: 'dns', href: '#/dns'},
      {key: 'mail', kind: 'page', level: 'site', label: 'Почта', icon: 'mail', href: '#/mail'},
    ]},
    {key: 'people', kind: 'root', level: 'site', label: 'Люди', icon: 'group', children: [
      {key: 'users', kind: 'page', level: 'site', label: 'Пользователи', icon: 'person', href: '#/users'},
      {key: 'roles', kind: 'page', level: 'site', label: 'Роли', icon: 'badge', href: '#/roles'},
    ]},
    {key: 'history', kind: 'page', level: 'site', label: 'История', icon: 'history', href: '#/history', badge: 12},
  ],
  favourites: [],
  notifications: {unread: 3, href: '#/notifications'},
  profiles: {current: 'mine', list: [{key: 'regular', label: 'Общий', kind: 'shared', renamable: false, removable: false}, {key: 'mine', label: 'Мой', kind: 'personal', renamable: true, removable: true}]},
  rights: {edit_personal: true, edit_shared: false, create_shared: false},
  person: {name: 'Rim', theme: 'light', language: 'ru', compact: false, languages: [{code: 'ru', native: 'Русский', english: 'Russian'}]},
};
const PORT = `<script>
window.__events = [];
for (const name of ['layout', 'toggle', 'column-change']) addEventListener('sf-admin-menu-' + name, (event) => window.__events.push([name, event.detail]), true);
window.__cls = 0;
new PerformanceObserver((list) => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__cls += entry.value; }).observe({type: 'layout-shift', buffered: true});
window.__port = {port: 'simai.admin-navigation-port', version: '1.1.0', capabilities: ['notifications', 'menu-profiles'],
  async raise(intent) {
    if (intent === 'navigation.load') return structuredClone(${JSON.stringify(ANSWER)});
    if (intent === 'notifications.load') return {answer: 'applied', groups: [], unread: 3, next_cursor: null};
    return {answer: 'applied'};
  }};
customElements.whenDefined('sf-admin-menu').then(() => { for (const menu of document.querySelectorAll('sf-admin-menu')) menu.connectPort({port: window.__port}); });
</script>`;
const shell = (attributes = '', {dir = ''} = {}) => `${dir ? `<script>document.documentElement.dir = '${dir}';</script>` : ''}
<sf-admin-shell id="s" product="Larena Panel">
  <sf-admin-menu slot="menu" id="m" aria-label="Меню" expected-columns="2" current="dns"${attributes}></sf-admin-menu>
  <sf-header-page slot="head" heading="DNS-зоны" star="false"></sf-header-page>
  <div id="content" style="block-size: 600px">Содержимое <input id="field" aria-label="Поле"></div>
</sf-admin-shell>${PORT}`;
const alone = (attributes = '') => `<div style="display: flex; min-block-size: 100vh">
  <sf-admin-menu id="m" aria-label="Меню" expected-columns="2" current="dns"${attributes}></sf-admin-menu>
  <main id="content" style="flex: 1">Страница</main></div>${PORT}`;

const failures = [];
const evidence = {};
const check = (name, ok, detail) => {
  if (!ok) failures.push(`${name}: ${JSON.stringify(detail ?? null)}`);
};
const {open, ready, close} = await lab(process.argv[2]);
const wait = (page, ms) => page.waitForTimeout(ms);

async function page(body, options = {}) {
  const one = await open(body, options);
  await ready(one, ['sf-admin-menu', ...(body.includes('<sf-admin-shell') ? ['sf-admin-shell'] : [])]);
  await one.waitForFunction(() => document.querySelector('#m .sf-admin-nav:not(.sf-admin-nav--skeleton)'), null, {timeout: 20000});
  await wait(one, 400);
  return one;
}

const view = (one) => one.evaluate(() => {
  const menu = document.getElementById('m');
  const box = (selector) => {
    const node = menu.querySelector(selector);
    if (!node || !node.getClientRects().length) return null;
    const r = node.getBoundingClientRect();
    if (!r.width) return null;
    return {x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right)};
  };
  const main = document.getElementById('content')?.getBoundingClientRect();
  return {
    firstLevel: menu.dataset.firstLevel ?? null, panels: menu.dataset.panels ?? null, side: menu.dataset.side ?? null,
    branches: menu.dataset.branches ?? null, collapsed: menu.dataset.collapsed ?? null, resolved: menu.dataset.resolved ?? '',
    first: box(':scope .sf-admin-nav > .sf-admin-nav-first'), second: box(':scope .sf-admin-nav > .sf-admin-nav-second'),
    overlay: box('[data-sf-admin-nav-overlay]'), flyout: box('[data-sf-admin-nav-flyout]'), drawer: box('[data-sf-admin-nav-drawer] .sf-admin-nav-drawer-panel'),
    content: main ? Math.round(main.x) : null, cls: Number((window.__cls ?? 0).toFixed(4)),
    focus: document.activeElement?.closest?.('#m') ? (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent.trim().replace(/\s+/gu, ' ')).slice(0, 40) : document.activeElement?.tagName?.toLowerCase(),
  };
});
const centre = (one, selector) => one.evaluate((name) => {
  const node = document.querySelector(name);
  if (!node) return null;
  const r = node.getBoundingClientRect();
  return {x: r.x + r.width / 2, y: r.y + r.height / 2};
}, selector);
const railRow = (label) => `#m .sf-admin-nav > .sf-admin-nav-first [aria-label^="${label}"]`;
const topmostIn = (one, point, selector) => one.evaluate(({point, selector}) => Boolean(document.elementFromPoint(point.x, point.y)?.closest(selector)), {point, selector});
const events = (one, name) => one.evaluate((kind) => window.__events.filter(([event]) => event === kind).map(([, detail]) => detail), name);
const clearEvents = (one) => one.evaluate(() => { window.__events.length = 0; });

// ── 15: the default overlay, two panels ──────────────────────────────────────
for (const width of [1440, 1024]) {
  for (const theme of ['light', 'dark']) {
    for (let load = 1; load <= (theme === 'light' ? 3 : 1); load += 1) {
      const where = `15 ${width} ${theme} load ${load}`;
      const one = await page(shell(), {width, theme});
      const start = await view(one);
      check(`${where}: overlay by default, two panels`, start.firstLevel === 'overlay' && start.panels === 'two' && start.first?.w === 56 && start.second?.w === 256 && !start.overlay, start);
      const row = await centre(one, railRow('Обзор'));
      // A sweep across the rail under 300 ms opens nothing.
      await one.mouse.move(row.x, row.y - 40);
      await one.mouse.move(row.x, row.y + 120, {steps: 4});
      await one.mouse.move(600, 400);
      await wait(one, 350);
      check(`${where}: a quick sweep opens nothing`, !(await view(one)).overlay, await view(one));
      // A rest of 300 ms opens it over the rail only.
      await one.mouse.move(row.x, row.y);
      await wait(one, 150);
      const early = await view(one);
      check(`${where}: nothing before 300 ms`, !early.overlay, early);
      await wait(one, 300);
      const opened = await view(one);
      // It covers the rail and the section column whole, ending on the
      // column's far edge (DEV return note 2); the column stays in the flow.
      check(`${where}: a rest opens the overlay over the rail and the column, the column stays`, opened.overlay && opened.overlay.x === start.first.x
        && opened.overlay.right === start.second.right && opened.second?.x === start.second.x && opened.content === start.content, {start, opened});
      check(`${where}: the overlay is topmost`, await topmostIn(one, {x: row.x + 100, y: row.y}, '[data-sf-admin-nav-overlay]'));
      check(`${where}: no strip of the section column is left beside the overlay`, await topmostIn(one, {x: start.second.x + start.second.w - 2, y: start.second.y + 90}, '[data-sf-admin-nav-overlay]'), start.second);
      check(`${where}: the overlay toggle event`, (await events(one, 'toggle')).some((detail) => detail.kind === 'layer' && detail.layer === 'overlay' && detail.open === true));
      // Leaving closes it after 150 ms.
      await one.mouse.move(start.second.x + start.second.w + 300, 500);
      await wait(one, 60);
      check(`${where}: still open 60 ms after leaving`, Boolean((await view(one)).overlay));
      await wait(one, 250);
      const closed = await view(one);
      check(`${where}: closed after leaving`, !closed.overlay && closed.content === start.content, closed);
      // Keyboard: focus into the rail opens it, Escape closes it.
      await one.evaluate(() => document.getElementById('field').focus());
      await one.keyboard.press('Shift+Tab');
      for (let step = 0; step < 30 && !(await one.evaluate(() => Boolean(document.activeElement?.closest('#m .sf-admin-nav-first')))); step += 1) await one.keyboard.press('Shift+Tab');
      await wait(one, 120);
      const keyed = await view(one);
      check(`${where}: keyboard focus in the rail opens the overlay`, Boolean(keyed.overlay), keyed);
      await one.keyboard.press('Escape');
      await wait(one, 120);
      const escaped = await view(one);
      check(`${where}: Escape closes it, the focus stays in the rail`, !escaped.overlay && await one.evaluate(() => Boolean(document.activeElement?.closest('#m .sf-admin-nav-first'))), escaped);
      await one.keyboard.press('Shift+Tab');
      await wait(one, 120);
      check(`${where}: no reopening until the focus leaves`, !(await view(one)).overlay, await view(one));
      const end = await view(one);
      check(`${where}: CLS 0`, end.cls === 0, end.cls);
      check(`${where}: console clean`, one.noise.length === 0, one.noise);
      evidence[where] = {start, opened, cls: end.cls};
      await one.closeAll();
    }
  }
}

// ── 16: the profile's «Вид меню» ─────────────────────────────────────────────
{
  const one = await page(shell(' first-level="rail"'), {width: 1440});
  const pick = async (label) => {
    await one.locator('#m [data-mirror="sf:person"]').first().click();
    await one.getByRole('menuitem', {name: /Вид меню/u}).first().click();
    const option = one.getByRole('menuitemradio', {name: label}).first();
    await option.waitFor({timeout: 5000});
    await option.click();
    await wait(one, 400);
    // A choice keeps the person's menu open (as «Тема» does): it is closed here.
    for (let step = 0; step < 3 && await one.getByRole('menu').count(); step += 1) {
      await one.keyboard.press('Escape');
      await wait(one, 200);
    }
  };
  const checked = async (label) => {
    await one.locator('#m [data-mirror="sf:person"]').first().click();
    await one.getByRole('menuitem', {name: /Вид меню/u}).first().click();
    const option = one.getByRole('menuitemradio', {name: label}).first();
    await option.waitFor({timeout: 5000});
    const value = await option.getAttribute('aria-checked');
    for (let step = 0; step < 3 && await one.getByRole('menu').count(); step += 1) {
      await one.keyboard.press('Escape');
      await wait(one, 200);
    }
    return value;
  };
  const start = await view(one);
  check('16: the attribute rail is drawn', start.firstLevel === 'rail' && start.first?.w === 56, start);
  check('16: «Узкая полоса» is checked', (await checked('Узкая полоса')) === 'true');
  const width = {expanded: 256, overlay: 56, rail: 56};
  for (const [label, value, back] of [['Всегда развёрнуто', 'expanded', 'Узкая полоса'], ['Раскрывать при наведении', 'overlay', 'Узкая полоса'], ['Узкая полоса', 'rail', 'Всегда развёрнуто']]) {
    await clearEvents(one);
    await pick(label);
    const on = await view(one);
    check(`16: «${label}» on`, on.firstLevel === value && on.first?.w === width[value], on);
    check(`16: «${label}» checked`, (await checked(label)) === 'true');
    if (value !== 'rail') check(`16: «${label}» fires layout with source user`, (await events(one, 'layout')).some((detail) => detail.firstLevel === value && detail.source === 'user'), await events(one, 'layout'));
    await pick(back);
    const off = await view(one);
    check(`16: «${label}» off again`, off.firstLevel !== value, off);
  }
  await pick('Всегда развёрнуто');
  const kept = await one.evaluate(() => globalThis.SF.Preferences.read('sf-admin-menu/main'));
  check('16: kept as sf-admin-menu/main firstLevel', kept?.firstLevel === 'expanded', kept);
  await one.reload();
  await ready(one, ['sf-admin-menu', 'sf-admin-shell']);
  await one.waitForFunction(() => document.querySelector('#m .sf-admin-nav:not(.sf-admin-nav--skeleton)'));
  await wait(one, 400);
  const reloaded = await view(one);
  check('16: the choice survives a reload and beats first-level="rail"', reloaded.firstLevel === 'expanded' && reloaded.first?.w === 256, reloaded);
  check('16: console clean', one.noise.length === 0, one.noise);
  await one.closeAll();
}
{
  // A printed preference: the first frame, with the menu's script held back,
  // already holds the expanded first level and the column (256 + 256).
  const printed = `<script type="application/json" data-sf-preferences>${JSON.stringify({'sf-admin-menu/main': {v: 1, firstLevel: 'expanded'}})}</script>`;
  const one = await open(printed + shell(' first-level="rail"'), {width: 1440, slow: {pattern: /admin-menu\/js\//u, ms: 2500}});
  await one.waitForFunction(() => customElements.get('sf-admin-shell') && document.querySelector('#s .sf-admin-shell__nav'), null, {timeout: 20000});
  await wait(one, 300);
  const before = await one.evaluate(() => {
    const nav = document.querySelector('#s .sf-admin-shell__nav').getBoundingClientRect();
    return {nav: Math.round(nav.width), defined: Boolean(customElements.get('sf-admin-menu')), first: document.querySelector('#s .sf-admin-shell')?.dataset.firstLevel};
  });
  check('16: the shell holds the expanded room before the menu draws', !before.defined && before.nav === 512 && before.first === 'expanded', before);
  await ready(one, ['sf-admin-menu']);
  await one.waitForFunction(() => document.querySelector('#m .sf-admin-nav'));
  const skeleton = await one.evaluate(() => {
    const nav = document.querySelector('#m .sf-admin-nav');
    const first = nav.querySelector('.sf-admin-nav-first')?.getBoundingClientRect();
    return {skeleton: nav.classList.contains('sf-admin-nav--skeleton'), first: nav.dataset.first ?? null, width: first ? Math.round(first.width) : null};
  });
  check('16: the first frame of the menu is expanded', (skeleton.skeleton ? skeleton.first === 'expanded' : true) && skeleton.width === 256, skeleton);
  await one.waitForFunction(() => document.querySelector('#m .sf-admin-nav:not(.sf-admin-nav--skeleton)'), null, {timeout: 20000});
  await wait(one, 400);
  const after = await view(one);
  check('16: the drawn menu is expanded, CLS 0', after.firstLevel === 'expanded' && after.cls === 0, after);
  check('16: printed page console clean', one.noise.length === 0, one.noise);
  evidence['16 printed'] = {before, skeleton, after};
  await one.closeAll();
}

// ── 17: rail tooltips say the count; the long press ──────────────────────────
{
  const one = await page(shell(' first-level="rail"'), {width: 1440});
  const tipOf = (selector) => one.evaluate((name) => {
    const control = document.querySelector(name);
    const surface = control && document.getElementById(control.getAttribute('data-tooltip'));
    return {name: control?.getAttribute('aria-label') ?? null, text: surface?.getAttribute('text') ?? null, shown: surface ? !surface.hasAttribute('hidden') : null,
      badge: Boolean(control?.querySelector('.sf-badge'))};
  }, selector);
  for (const [label, words] of [['История', 'История, 12 непрочитанных'], ['Уведомления', 'Уведомления, 3 непрочитанных']]) {
    const selector = railRow(label);
    const point = await centre(one, selector);
    await one.mouse.move(point.x, point.y);
    await wait(one, 900);
    const shown = await tipOf(selector);
    check(`17: «${label}» names and shows the count`, shown.name === words && shown.text === words && shown.shown === true && shown.badge, shown);
    await one.keyboard.press('Escape');
    await one.mouse.move(900, 500);
    await wait(one, 400);
  }
  check('17: console clean', one.noise.length === 0, one.noise);
  await one.closeAll();
}
{
  const one = await page(shell(' first-level="rail"'), {width: 1024, hasTouch: true});
  const cdp = await one.context().newCDPSession(one);
  const selector = railRow('История');
  const point = await centre(one, selector);
  const id = await one.locator(selector).getAttribute('data-tooltip');
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: point.x, y: point.y}]});
  await wait(one, 800);
  const held = await one.evaluate((tip) => !document.getElementById(tip)?.hasAttribute('hidden'), id);
  const released = Date.now();
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  let gone = null;
  while (Date.now() - released < 5000) {
    if (await one.evaluate((tip) => document.getElementById(tip)?.hasAttribute('hidden'), id)) {
      gone = Date.now() - released;
      break;
    }
    await wait(one, 25);
  }
  evidence['17 long press'] = {held, hiddenAfterReleaseMs: gone};
  check('17: a long press shows the tooltip while held', held, {held});
  check('17: after the release it goes within the C59 hold', gone !== null && gone <= 1800, {gone});
  await one.closeAll();
}

// ── 18: side end, RTL ────────────────────────────────────────────────────────
for (const [name, attributes, dir, expectEnd] of [['end', ' side="end"', '', true], ['rtl start', '', 'rtl', true], ['rtl end', ' side="end"', 'rtl', false]]) {
  const one = await page(shell(attributes, {dir}), {width: 1440});
  const state = await view(one);
  const rightEdge = state.first?.right === 1440 || state.first?.right === 1439;
  const leftEdge = state.first?.x === 0;
  check(`18 ${name}: the rail at the ${expectEnd ? 'right' : 'left'} edge`, expectEnd ? rightEdge : leftEdge, state);
  check(`18 ${name}: the column on the inner side of the rail`, expectEnd ? state.second.right <= state.first.x : state.second.x >= state.first.right, state);
  const row = await centre(one, railRow('Обзор'));
  await one.mouse.move(row.x, row.y);
  await wait(one, 450);
  const opened = await view(one);
  check(`18 ${name}: the overlay opens away from the edge`, opened.overlay && (expectEnd ? opened.overlay.right === state.first.right : opened.overlay.x === state.first.x), {state, opened});
  check(`18 ${name}: console clean`, one.noise.length === 0, one.noise);
  await one.closeAll();
}
{
  const one = await page(alone(' side="end"'), {width: 390, hasTouch: true});
  await one.locator('#m .sf-admin-nav-menu-button').click();
  await wait(one, 400);
  const state = await view(one);
  check('18 phone end: the drawer slides in from the end', state.drawer && state.drawer.right === 390, state);
  await one.closeAll();
}

// ── 19: one panel ────────────────────────────────────────────────────────────
{
  const one = await page(shell(' panels="one"'), {width: 1440});
  const start = await view(one);
  check('19 one overlay: one column, branches inline (R8)', start.panels === 'one' && !start.second && start.first?.w === 56 && start.branches === 'inline', start);
  const row = await centre(one, railRow('Обзор'));
  await one.mouse.move(row.x, row.y);
  await wait(one, 450);
  const opened = await view(one);
  check('19 one overlay: the rest opens the panel over the content', opened.overlay?.w === 256 && opened.content === start.content, opened);
  const tree = await one.evaluate(() => [...document.querySelectorAll('#m [data-sf-admin-nav-overlay] .sf-admin-nav-children [role], #m [data-sf-admin-nav-overlay] .sf-admin-nav-children a')].map((node) => node.textContent.trim()).filter(Boolean));
  check('19 one overlay: the current root is open inline', tree.some((text) => text.includes('DNS-зоны')), tree);
  await one.closeAll();
}
{
  const one = await page(shell(' panels="one" first-level="rail" branches="flyout"'), {width: 1440});
  const start = await view(one);
  check('19 one rail: branches flyout', start.branches === 'flyout' && start.first?.w === 56, start);
  await one.locator(railRow('Люди')).click();
  await wait(one, 300);
  const flown = await view(one);
  const group = await one.evaluate(() => {
    const node = document.querySelector('#m [data-sf-admin-nav-flyout]');
    return node ? {role: node.getAttribute('role'), name: node.getAttribute('aria-label') ?? document.getElementById(node.getAttribute('aria-labelledby') ?? '')?.textContent?.trim()} : null;
  });
  check('19 one rail: a press opens the flyout beside the rail', flown.flyout && flown.flyout.x === start.first.right, flown);
  check('19 one rail: the flyout is a group named by its root', group?.role === 'group' && /Люди/u.test(group?.name ?? ''), group);
  await one.keyboard.press('Escape');
  await wait(one, 200);
  check('19 one rail: Escape closes the flyout', !(await view(one)).flyout, await view(one));
  await one.closeAll();
}
{
  const one = await page(shell(' panels="one" first-level="expanded" branches="drill"'), {width: 1440});
  const start = await view(one);
  check('19 one drill: expanded, drill', start.firstLevel === 'expanded' && start.branches === 'drill', start);
  await one.locator('#m .sf-admin-nav-first').getByText('Люди', {exact: true}).first().click();
  await wait(one, 300);
  const inside = await one.evaluate(() => ({back: Boolean(document.querySelector('#m [data-sf-admin-nav-drill-back]')), rows: [...document.querySelectorAll('#m .sf-admin-nav-first a')].map((node) => node.textContent.trim())}));
  check('19 one drill: a press goes inside the root, «Назад» shown', inside.back && inside.rows.some((text) => text.includes('Пользователи')), inside);
  await one.locator('#m [data-sf-admin-nav-drill-back]').click();
  await wait(one, 300);
  check('19 one drill: «Назад» returns', !(await one.evaluate(() => Boolean(document.querySelector('#m [data-sf-admin-nav-drill-back]')))));
  check('19 console clean', one.noise.length === 0, one.noise);
  await one.closeAll();
}

// ── 20: Cmd/Ctrl+B ───────────────────────────────────────────────────────────
{
  const one = await page(shell(), {width: 1440});
  for (const key of ['Meta+b', 'Control+b']) {
    await clearEvents(one);
    await one.locator('#content').click({position: {x: 5, y: 5}});
    await one.keyboard.press(key);
    await wait(one, 300);
    const hidden = await view(one);
    check(`20 ${key}: the column hides`, !hidden.second, hidden);
    await one.keyboard.press(key);
    await wait(one, 300);
    const shown = await view(one);
    check(`20 ${key}: the column shows again`, Boolean(shown.second), shown);
    const changes = (await events(one, 'column-change')).map((detail) => detail.open);
    check(`20 ${key}: column-change false then true`, changes.join() === 'false,true', changes);
  }
  await one.locator('#field').click();
  await one.keyboard.press('Control+b');
  await wait(one, 300);
  check('20: ignored in a field', Boolean((await view(one)).second), await view(one));
  check('20 console clean', one.noise.length === 0, one.noise);
  await one.closeAll();
}
{
  const one = await page(shell(' panels="one" first-level="expanded"'), {width: 1440});
  await clearEvents(one);
  await one.locator('#content').click({position: {x: 5, y: 5}});
  await one.keyboard.press('Control+b');
  await wait(one, 300);
  const collapsed = await view(one);
  const pin = () => one.evaluate(() => document.querySelector('#m .sf-admin-nav-pin')?.getAttribute('aria-pressed'));
  check('20 one: Ctrl+B folds the expanded panel to the overlay rail', collapsed.collapsed === 'true' && collapsed.first?.w === 56, collapsed);
  check('20 one: layout fired with source user', (await events(one, 'layout')).some((detail) => detail.collapsed === true && detail.source === 'user'), await events(one, 'layout'));
  const pressedOff = await pin();
  await one.locator('#m .sf-admin-nav-pin').first().click();
  await wait(one, 300);
  const expanded = await view(one);
  // aria-pressed while the panel stands in its other form (sf-menu's pin, C436 section 6).
  check('20 one: the pin unfolds it, aria-pressed follows', expanded.collapsed !== 'true' && expanded.first?.w === 256 && pressedOff === 'true' && (await pin()) === 'false', {expanded, pressedOff, pressedOn: await pin()});
  check('20 one console clean', one.noise.length === 0, one.noise);
  await one.closeAll();
}

// ── 21: phone 390 ────────────────────────────────────────────────────────────
{
  const one = await page(alone(), {width: 390, height: 800, hasTouch: true});
  const start = await view(one);
  const button = one.locator('#m .sf-admin-nav-menu-button');
  check('21: a menu outside the shell is its «Меню» button', start.firstLevel === 'drawer' && await button.isVisible() && !start.drawer, start);
  await button.click();
  await wait(one, 400);
  const opened = await view(one);
  const inside = await one.evaluate(() => Boolean(document.activeElement?.closest('#m [data-sf-admin-nav-drawer]')));
  check('21: «Меню» opens the drawer from the start, the focus moves in', opened.drawer && opened.drawer.x === 0 && inside && (await button.getAttribute('aria-expanded')) === 'true', opened);
  await one.locator('#m [data-sf-admin-nav-drawer]').getByText('Сервер', {exact: true}).first().click();
  await wait(one, 400);
  const screen = await one.evaluate(() => [...document.querySelectorAll('#m [data-sf-admin-nav-drawer] a')].filter((node) => node.getClientRects().length).map((node) => node.textContent.trim()));
  check('21: two panels as screens: the root opens its rows', screen.some((text) => text.includes('DNS-зоны')), screen);
  await one.keyboard.press('Escape');
  await wait(one, 200);
  await one.keyboard.press('Escape');
  await wait(one, 300);
  const closed = await view(one);
  check('21: Escape closes the drawer, the focus returns to «Меню»', !closed.drawer && await one.evaluate(() => document.activeElement?.classList.contains('sf-admin-nav-menu-button')), closed);
  await button.click();
  await wait(one, 400);
  await one.mouse.click(380, 400);
  await wait(one, 300);
  check('21: the scrim closes it', !(await view(one)).drawer, await view(one));
  check('21 console clean', one.noise.length === 0, one.noise);
  await one.closeAll();
}
{
  const one = await page(alone(' open="false"'), {width: 390, height: 800});
  const start = await view(one);
  check('21 page open: no button of the menu\'s own, folded away', !(await one.locator('#m .sf-admin-nav-menu-button').isVisible()) && !start.drawer, start);
  await one.evaluate(() => { document.getElementById('m').open = true; });
  await wait(one, 400);
  const opened = await view(one);
  check('21 page open: open true opens the drawer', Boolean(opened.drawer), opened);
  await one.keyboard.press('Escape');
  await wait(one, 300);
  const closed = await one.evaluate(() => ({open: document.getElementById('m').open, attribute: document.getElementById('m').getAttribute('open')}));
  check('21 page open: closing writes open false', closed.open === false && !(await view(one)).drawer, closed);
  check('21 page open console clean', one.noise.length === 0, one.noise);
  await one.closeAll();
}
{
  const one = await page(shell(), {width: 390, height: 800});
  const start = await view(one);
  check('21 shell: the shell hosts the menu, no second drawer', !(await one.locator('#m .sf-admin-nav-menu-button').count()) && !start.drawer, start);
  await one.closeAll();
}

// ── tablet and touch ─────────────────────────────────────────────────────────
{
  const one = await page(shell(' first-level="expanded"'), {width: 768});
  const state = await view(one);
  check('tablet 768: expanded is drawn as overlay (R10)', state.firstLevel === 'overlay' && state.resolved.includes('R10') && state.first?.w === 56, state);
  await one.closeAll();
  const fixed = await page(shell(' first-level="expanded" adapt="none"'), {width: 768});
  const kept = await view(fixed);
  check('tablet 768: adapt none keeps expanded', kept.firstLevel === 'expanded' && kept.first?.w === 256, kept);
  await fixed.closeAll();
}
{
  const one = await page(shell(), {width: 1024, hasTouch: true});
  const cdp = await one.context().newCDPSession(one);
  // A tap on the rail's empty stretch: the menu learns the input from its own presses.
  const rail = await centre(one, '#m .sf-admin-nav > .sf-admin-nav-first');
  const point = {x: rail.x, y: 600};
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: point.x, y: point.y}]});
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  await wait(one, 400);
  const state = await view(one);
  check('touch: the overlay acts as the rail (R14)', state.firstLevel === 'rail' && state.resolved.includes('R14'), state);
  const row = await centre(one, railRow('Обзор'));
  await one.mouse.move(row.x, row.y);
  await wait(one, 500);
  check('touch: a rest opens nothing', !(await view(one)).overlay, await view(one));
  await one.closeAll();
}

await close();
console.error(JSON.stringify(evidence));
finish(failures, 'sf-admin-menu C436 view (probes 15-21): overlay by rest and keyboard, the profile choice kept and printed, tooltips with counts, side end and RTL, one panel, Cmd/Ctrl+B, the phone drawer, tablet and touch hold');
