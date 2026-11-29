#!/usr/bin/env node
// Usage: node this-file /absolute/path/to/output
//
// sf-admin-menu 1.18.0 (candidate, second pass): DEV's return of the admin C436 round (acceptance
// ui-control control/evidence/2026-11-29-admin-c436-acceptance, R1-R4 and
// note 2) on the built bytes with the real Loader, by real mouse presses,
// keys and CDP touch:
//
//   R1 a pointer resting on the rail opens the overlay at 300 ms and no rail
//      tooltip rises over it after C59's 0.5 s: the name under the pointer is
//      the overlay's, topmost; LTR and RTL; with the overlay held closed (a
//      press) and in the rail view the tooltips are still there.
//   R2 the overlay's first level stands on the rail's grid: every icon, the
//      mark and the avatar have the same box closed and open (0 px), the
//      divider the same line; 1440, 1024 and 768 (rows 36), LTR and RTL; with
//      side="end" the rows stand on the rail's lines (y 0 px).
//   R3 a press anywhere in an overlay row acts on that row's item: the top,
//      the centre and the bottom of every row's icon and the middle of its
//      name, pressed for real, reach the rail control of the same key.
//   R4 one panel, overlay: a direct press on a rail root with rows opens the
//      overlay with that root unfolded (inline) or gone inside (drill); a
//      touch tap still opens its flyout (R14).
//   N2 two panels: the overlay ends on the section column's far edge (covers
//      it whole, no strip of it beside the overlay); the column stays in the
//      flow; with the column hidden it is the f6 step.
//   Phone 390: no overlay; the drawer's «Сервер» row opens its own screen by a
//   tap.
// Three loads at 1440 LTR; console clean; CLS 0.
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
    {key: 'install', kind: 'root', level: 'install', label: 'Установка', icon: 'dns', children: [
      {key: 'updates', kind: 'page', level: 'install', label: 'Обновления', icon: 'update', href: '#/updates'},
    ]},
  ],
  favourites: [],
  notifications: {unread: 3, href: '#/notifications'},
  profiles: {current: 'mine', list: [{key: 'regular', label: 'Общий', kind: 'shared', renamable: false, removable: false}, {key: 'mine', label: 'Мой', kind: 'personal', renamable: true, removable: true}]},
  rights: {edit_personal: true, edit_shared: false, create_shared: false},
  person: {name: 'Rim', email: 'rim@example.test', theme: 'light', language: 'ru', compact: false, languages: [{code: 'ru', native: 'Русский', english: 'Russian'}]},
};
// Every press that reaches a rail control is written down with the key it
// carries (capture, before the menu acts); a page link goes nowhere.
const PORT = `<script>
window.__pressed = [];
addEventListener('click', (event) => {
  const holder = event.target?.closest?.('#m [data-mirror]');
  if (holder && !holder.closest('[data-sf-admin-nav-overlay]')) window.__pressed.push(holder.dataset.mirror);
  if (event.target?.closest?.('a[href^="#/"]')) event.preventDefault();
}, true);
window.__cls = 0;
new PerformanceObserver((list) => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__cls += entry.value; }).observe({type: 'layout-shift', buffered: true});
window.__port = {port: 'simai.admin-navigation-port', version: '1.1.0', capabilities: ['notifications', 'menu-profiles'],
  async raise(intent) {
    if (intent === 'navigation.load') return structuredClone(${JSON.stringify(ANSWER)});
    if (intent === 'notifications.load') return {answer: 'applied', groups: [], unread: 3, next_cursor: null};
    if (intent === 'item.open') return {answer: 'refused'};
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

const failures = [];
const evidence = {};
const check = (name, ok, detail) => {
  if (!ok) failures.push(`${name}: ${JSON.stringify(detail ?? null)}`);
};
const {open, ready, close} = await lab(process.argv[2]);
const wait = (page, ms) => page.waitForTimeout(ms);

async function page(body, options = {}) {
  const one = await open(body, options);
  await ready(one, ['sf-admin-menu', 'sf-admin-shell']);
  await one.waitForFunction(() => document.querySelector('#m .sf-admin-nav:not(.sf-admin-nav--skeleton)'), null, {timeout: 20000});
  await one.evaluate(() => document.fonts.ready);
  await wait(one, 400);
  return one;
}

const RAIL = '#m .sf-admin-nav > .sf-admin-nav-first';
const OVERLAY = '[data-sf-admin-nav-overlay]';
const state = (one) => one.evaluate(({RAIL, OVERLAY}) => {
  const menu = document.getElementById('m');
  const box = (node) => {
    if (!node || !node.getClientRects().length) return null;
    const r = node.getBoundingClientRect();
    return r.width ? {x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), right: Math.round(r.right)} : null;
  };
  return {
    firstLevel: menu.dataset.firstLevel, column: menu.dataset.column,
    rail: box(document.querySelector(RAIL)), second: box(menu.querySelector('.sf-admin-nav > .sf-admin-nav-second')),
    overlay: box(document.querySelector(OVERLAY)), flyout: box(document.querySelector('[data-sf-admin-nav-flyout]')),
    content: Math.round(document.getElementById('content').getBoundingClientRect().x),
    tips: [...document.querySelectorAll('sf-tooltip')].filter((surface) => !surface.hidden).map((surface) => surface.getAttribute('text')),
    cls: Number((window.__cls ?? 0).toFixed(4)),
  };
}, {RAIL, OVERLAY});
// The boxes of every first-level control's glyph (icon, mark, avatar), by key.
const glyphs = (one, where) => one.evaluate(({root}) => {
  const host = document.querySelector(root);
  if (!host) return null;
  const out = {};
  for (const node of host.querySelectorAll('[data-mirror]')) {
    if (node.closest('.sf-admin-nav-children')) continue;
    const glyph = [...node.querySelectorAll('.sf-admin-nav-mark, .sf-avatar, i.sf-icon')].find((part) => part.getBoundingClientRect().width) ?? node;
    const r = glyph.getBoundingClientRect();
    if (r.width) out[node.dataset.mirror] = {x: Math.round(r.x * 2) / 2, y: Math.round(r.y * 2) / 2, w: Math.round(r.width), h: Math.round(r.height)};
  }
  out.dividers = [...host.querySelectorAll(':scope .sf-admin-nav-scroll > hr.sf-admin-nav-divider')].map((line) => Math.round(line.getBoundingClientRect().y * 2) / 2);
  return out;
}, {root: where === 'overlay' ? OVERLAY : RAIL});
const centre = (one, selector) => one.evaluate((name) => {
  const node = document.querySelector(name);
  if (!node) return null;
  const r = node.getBoundingClientRect();
  return {x: r.x + r.width / 2, y: r.y + r.height / 2};
}, selector);
const railKey = (key) => `${RAIL} [data-mirror="${key}"]`;
// Rest the mouse on a rail control until the overlay is open.
async function rest(one, key = 'overview') {
  const point = await centre(one, railKey(key));
  await one.mouse.move(point.x, point.y + 30);
  await one.mouse.move(point.x, point.y, {steps: 2});
  await wait(one, 450);
  return point;
}
// Leave the menu and its layers, so the overlay closes and nothing is held.
async function leave(one) {
  await one.mouse.move(1000, 700, {steps: 2});
  await wait(one, 260);
  // What the press opened (a menu, the bell's panel) closes by Escape; the
  // overlay is closed by now, so no Escape holds it.
  for (let step = 0; step < 2; step += 1) {
    await one.keyboard.press('Escape');
    await wait(one, 150);
  }
  // Escape gives the focus back to the rail control, which holds the overlay
  // closed until the focus leaves the rail (section 6): a press in the page's
  // field takes it out.
  await one.locator('#field').click();
  await wait(one, 100);
}

// ── R1, R2, N2: two panels, every width, LTR and RTL, three loads ─────────────
for (const [width, dir, loads] of [[1440, '', 3], [1440, 'rtl', 1], [1024, '', 1], [768, '', 1], [768, 'rtl', 1]]) {
  for (let load = 1; load <= loads; load += 1) {
    const where = `${width}${dir ? ' rtl' : ''} load ${load}`;
    const one = await page(shell('', {dir}), {width});
    const start = await state(one);
    const closed = await glyphs(one, 'rail');
    await rest(one, 'people');
    await wait(one, 650);
    const opened = await state(one);
    const over = await glyphs(one, 'overlay');
    check(`${where}: the overlay is open`, Boolean(opened.overlay), opened);
    // R1: no rail tooltip over the overlay after C59's 0.5 s.
    check(`R1 ${where}: no rail tooltip while the overlay is open`, opened.tips.length === 0, opened.tips);
    const point = await centre(one, railKey('people'));
    const top = await one.evaluate(({x, y}) => document.elementFromPoint(x + 60 * (document.documentElement.dir === 'rtl' ? -1 : 1), y)?.closest('[data-mirror]')?.dataset.mirror ?? null, point);
    check(`R1 ${where}: the name under the pointer is the overlay's own row`, top === 'people', top);
    // R2: every glyph keeps its box; the divider its line.
    const moved = {};
    for (const [key, box] of Object.entries(closed ?? {})) {
      if (key === 'dividers') continue;
      const after = over?.[key];
      if (!after) moved[key] = 'missing';
      else if (after.x !== box.x || after.y !== box.y || after.w !== box.w || after.h !== box.h) moved[key] = {closed: box, open: after};
    }
    check(`R2 ${where}: the glyphs are measured (8 or more, each drawn)`, Object.keys(closed ?? {}).length >= 9 && Object.entries(closed ?? {}).every(([key, box]) => key === 'dividers' || box.w > 0), closed);
    check(`R2 ${where}: every first-level glyph stands still when the overlay opens`, Object.keys(moved).length === 0, moved);
    check(`R2 ${where}: the divider stays on its line`, JSON.stringify(closed?.dividers) === JSON.stringify(over?.dividers), {closed: closed?.dividers, open: over?.dividers});
    // N2: the overlay ends on the section column's far edge.
    const ends = dir === 'rtl'
      ? opened.overlay?.x === opened.second?.x && opened.overlay?.right === start.rail?.right
      : opened.overlay?.x === start.rail?.x && opened.overlay?.right === start.second?.right;
    check(`N2 ${where}: the overlay covers the section column whole`, ends && opened.second?.x === start.second?.x && opened.content === start.content, {start, opened});
    evidence[`R1R2N2 ${where}`] = {rail: closed, overlay: over, box: opened.overlay, column: opened.second};
    await leave(one);
    check(`${where}: CLS 0`, (await state(one)).cls === 0, (await state(one)).cls);
    check(`${where}: console clean`, one.noise.length === 0, one.noise);
    await one.closeAll();
  }
}

// ── R1: tooltips stay where they belong ─────────────────────────────────────
{
  const one = await page(shell(' first-level="rail"'), {width: 1440});
  await rest(one, 'people');
  await wait(one, 400);
  const tips = (await state(one)).tips;
  check('R1 rail view: the rail tooltip shows with its count', tips.length === 1 && tips[0] === 'Люди', tips);
  await one.closeAll();
  // A press holds the overlay closed until the pointer leaves the rail: the
  // next control's tooltip says its name with the count.
  const held = await page(shell(), {width: 1440});
  const pressed = await centre(held, railKey('overview'));
  await held.mouse.move(pressed.x, pressed.y);
  await held.mouse.down();
  await held.mouse.up();
  const point = await centre(held, railKey('history'));
  await held.mouse.move(point.x, point.y, {steps: 3});
  await wait(held, 900);
  const after = await state(held);
  check('R1 held closed by a press: no overlay, the tooltip says the name with the count', !after.overlay && after.tips.includes('История, 12 непрочитанных'), after);
  await held.closeAll();
}

// ── Escape on an overlay a resting mouse opened: closed until the pointer
// leaves, then a rest opens it again (not held for a focus that never comes).
{
  const one = await page(shell(), {width: 1440});
  await rest(one, 'people');
  const before = await state(one);
  await one.keyboard.press('Escape');
  await wait(one, 150);
  const escaped = await state(one);
  await one.mouse.move(1000, 700, {steps: 2});
  await wait(one, 200);
  await rest(one, 'people');
  const again = await state(one);
  check('Escape by mouse: closes, and a rest after leaving opens it again', before.overlay && !escaped.overlay && again.overlay, {before, escaped, again});
  await one.closeAll();
}

// ── N2: the column hidden, the overlay is the f6 step ─────────────────────────
{
  const one = await page(shell(), {width: 1440});
  await one.keyboard.press('Control+b');
  await wait(one, 300);
  await rest(one, 'people');
  const hidden = await state(one);
  check('N2 column hidden: the overlay is 256 from the rail\'s edge', hidden.column === 'hidden' && hidden.overlay?.w === 256 && hidden.overlay?.x === hidden.rail?.x, hidden);
  await one.closeAll();
}

// ── R3: a press acts on the row it lands in ──────────────────────────────────
for (const [width, dir] of [[1440, ''], [1440, 'rtl'], [768, '']]) {
  const where = `${width}${dir ? ' rtl' : ''}`;
  const one = await page(shell('', {dir}), {width});
  await rest(one);
  const keys = await one.evaluate((OVERLAY) => [...document.querySelectorAll(`${OVERLAY} [data-mirror]`)].filter((node) => !node.disabled).map((node) => node.dataset.mirror), OVERLAY);
  await leave(one);
  const wrong = [];
  let pressed = 0;
  for (const key of keys) {
    for (const spot of ['top', 'centre', 'bottom', 'name']) {
      await rest(one);
      const target = await one.evaluate(({OVERLAY, key, spot}) => {
        const row = document.querySelector(`${OVERLAY} [data-mirror="${key}"]`);
        if (!row) return null;
        const glyph = [...row.querySelectorAll('.sf-admin-nav-mark, .sf-avatar, i.sf-icon')].find((part) => part.getBoundingClientRect().width) ?? row;
        const g = glyph.getBoundingClientRect();
        const r = row.getBoundingClientRect();
        const label = row.querySelector('.sf-admin-nav-row-label, .sf-admin-nav-site-label, .sf-admin-nav-person-name')?.getBoundingClientRect();
        const x = spot === 'name' && label ? label.x + Math.min(12, label.width / 2) : g.x + g.width / 2;
        const y = spot === 'top' ? g.y + 1 : spot === 'bottom' ? g.bottom - 1 : spot === 'name' && label ? label.y + label.height / 2 : g.y + g.height / 2;
        return {x, y, row: [Math.round(r.y), Math.round(r.bottom)]};
      }, {OVERLAY, key, spot});
      if (!target) {
        wrong.push({key, spot, why: 'no overlay row'});
        await leave(one);
        continue;
      }
      await one.evaluate(() => { window.__pressed.length = 0; });
      await one.mouse.move(target.x, target.y, {steps: 2});
      await one.mouse.down();
      await one.mouse.up();
      await wait(one, 150);
      const got = await one.evaluate(() => [...window.__pressed]);
      pressed += 1;
      if (got.length !== 1 || got[0] !== key) wrong.push({key, spot, at: [Math.round(target.x), Math.round(target.y)], got});
      await leave(one);
    }
  }
  check(`R3 ${where}: every press reaches the item of the row it lands in (${pressed} presses)`, wrong.length === 0 && pressed >= 24, wrong);
  evidence[`R3 ${where}`] = {keys, pressed, wrong};
  check(`R3 ${where}: console clean`, one.noise.length === 0, one.noise);
  await one.closeAll();
}

// ── R3: a press in the overlay on the root whose column is shown keeps it ────
// The overlay covers the column; the person presses a labelled root, so its
// column shows. The rail's own «press the shown root hides its column» (AM-49)
// stays for a press on the rail without the overlay (register AMR-31).
{
  const one = await page(shell(''), {width: 1440});
  const state = () => one.evaluate(() => {
    const second = document.querySelector('sf-admin-menu .sf-admin-nav > .sf-admin-nav-second');
    return {label: second?.getClientRects().length ? second.getAttribute('aria-label') : null};
  });
  const shownKey = await one.evaluate(() => document.querySelector('sf-admin-menu .sf-admin-nav > .sf-admin-nav-first a[data-key][aria-expanded="true"]')?.dataset.key ?? null);
  const before = await state();
  const results = {};
  for (const spot of ['icon', 'top']) {
    await rest(one);
    const at = await one.evaluate(({OVERLAY, key, spot}) => {
      const row = document.querySelector(`${OVERLAY} [data-mirror="${key}"]`);
      if (!row) return null;
      const r = row.getBoundingClientRect();
      const i = (row.querySelector('i.sf-icon') ?? row).getBoundingClientRect();
      return {x: i.x + i.width / 2, y: spot === 'icon' ? i.y + i.height / 2 : r.y + 3};
    }, {OVERLAY, key: shownKey, spot});
    if (at) {
      await one.mouse.move(at.x, at.y, {steps: 3});
      await one.mouse.down();
      await one.mouse.up();
      await wait(one, 400);
    }
    results[spot] = {at, column: (await state()).label};
    await leave(one);
  }
  check('R3 1440: a press in the overlay on the shown root keeps its column (icon and top)',
    Boolean(shownKey && before.label) && results.icon.column === before.label && results.top.column === before.label, {shownKey, before, results});
  // The rail itself, before the overlay rests open: the shown root hides its column.
  const rail = await one.evaluate((key) => {
    const node = document.querySelector(`sf-admin-menu .sf-admin-nav > .sf-admin-nav-first a[data-key="${key}"]`);
    const r = node.getBoundingClientRect();
    return {x: r.x + r.width / 2, y: r.y + r.height / 2};
  }, shownKey);
  await one.mouse.move(rail.x, rail.y);
  await one.mouse.down();
  await one.mouse.up();
  await wait(one, 400);
  const hidden = await state();
  check('R3 1440: a quick press on the rail\'s shown root still hides its column (AM-49)', hidden.label === null, hidden);
  evidence['R3 shown root'] = {shownKey, before, results, railPress: hidden};
  check('R3 shown root: console clean', one.noise.length === 0, one.noise);
  await one.closeAll();
}

// ── R4: one panel, a direct press on a rail root ─────────────────────────────
for (const [branches, dir] of [['inline', ''], ['inline', 'rtl'], ['drill', '']]) {
  const where = `${branches}${dir ? ' rtl' : ''}`;
  const one = await page(shell(` panels="one" branches="${branches}"`, {dir}), {width: 1440});
  const point = await centre(one, railKey('people'));
  await one.mouse.move(point.x, point.y);
  await one.mouse.down();
  await one.mouse.up();
  await wait(one, 250);
  const after = await state(one);
  const seen = await one.evaluate((OVERLAY) => {
    const overlay = document.querySelector(OVERLAY);
    const visible = (text) => [...(overlay?.querySelectorAll('a, .sf-admin-nav-heading') ?? [])].some((node) => node.textContent.includes(text) && node.getBoundingClientRect().height > 0);
    return {
      users: visible('Пользователи'), back: Boolean(overlay?.querySelector('[data-sf-admin-nav-drill-back]')),
      expanded: overlay?.querySelector('a.sf-admin-nav-row--first[data-key="people"]')?.getAttribute('aria-expanded') ?? null,
    };
  }, OVERLAY);
  const ok = branches === 'drill' ? after.overlay && seen.back && seen.users : after.overlay && seen.users && seen.expanded === 'true';
  check(`R4 one panel ${where}: a direct press on «Люди» opens it in the overlay`, ok, {after, seen});
  check(`R4 one panel ${where}: console clean`, one.noise.length === 0, one.noise);
  await one.closeAll();
}
{
  const one = await page(shell(' panels="one"'), {width: 1024, hasTouch: true});
  const point = await centre(one, railKey('people'));
  await one.touchscreen.tap(point.x, point.y);
  await wait(one, 400);
  const after = await state(one);
  check('R4 one panel touch: a tap opens the root\'s flyout (R14), no overlay', after.firstLevel === 'rail' && after.flyout && !after.overlay, after);
  await one.closeAll();
}

// ── touch on two panels: a tap acts on the rail item itself ─────────────────
{
  const one = await page(shell(), {width: 1024, hasTouch: true});
  const point = await centre(one, railKey('people'));
  await one.evaluate(() => { window.__pressed.length = 0; });
  await one.touchscreen.tap(point.x, point.y);
  await wait(one, 400);
  const got = await one.evaluate(() => [...window.__pressed]);
  const title = await one.evaluate(() => document.querySelector('#m .sf-admin-nav-second-label')?.textContent.trim() ?? null);
  const after = await state(one);
  check('touch two panels: a tap on «Люди» opens its column, no overlay', got.join() === 'people' && title === 'Люди' && !after.overlay, {got, title, after});
  await one.closeAll();
}

// ── phone 390: the drawer, no overlay ───────────────────────────────────────
{
  const one = await page(shell(), {width: 390, height: 800, hasTouch: true});
  await one.locator('#s').getByRole('button', {name: 'Меню'}).first().tap();
  await wait(one, 400);
  const row = await one.evaluate(() => {
    const node = [...document.querySelectorAll('#m [data-mirror="srv"]')].find((n) => n.getBoundingClientRect().height > 0);
    const r = node?.getBoundingClientRect();
    return r ? {x: r.x + r.width / 2, y: r.y + r.height / 2} : null;
  });
  check('phone 390: the drawer shows «Сервер»', Boolean(row), row);
  if (row) {
    await one.touchscreen.tap(row.x, row.y);
    await wait(one, 400);
  }
  const screen = await one.evaluate(() => ({
    overlay: Boolean(document.querySelector('[data-sf-admin-nav-overlay]')),
    title: [...document.querySelectorAll('#m .sf-admin-nav-second-label')].find((n) => n.getBoundingClientRect().height > 0)?.textContent.trim() ?? null,
  }));
  check('phone 390: a tap on «Сервер» opens its screen, no overlay', !screen.overlay && screen.title === 'Сервер', screen);
  check('phone 390: console clean', one.noise.length === 0, one.noise);
  await one.closeAll();
}

await close();
console.error(JSON.stringify(evidence));
finish(failures, 'sf-admin-menu C436 return (R1-R4, note 2): no rail tooltip over the overlay, the overlay on the rail\'s grid (0 px), every press acts on its own row, one panel opens the pressed root, the overlay ends on the column\'s edge; touch, RTL, 1440/1024/768/390');
