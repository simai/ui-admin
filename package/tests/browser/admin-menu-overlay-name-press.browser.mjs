#!/usr/bin/env node
// Usage: node this-file /absolute/path/to/output
//
// sf-admin-menu 1.18.0 (candidate, third pass): DEV's return R6 of the admin
// C436 round (re-acceptance ui-control
// control/evidence/2026-11-29-admin-c436-reaccept, tools/repro.mjs), on the
// set's own demo page (package/demo/admin-shell.html, f=settings, the default
// overlay view) with the built bytes and the real Loader, by real mouse
// presses and moves:
//
//   R6 rest on «Главная» until the overlay opens, press «Люди» at its name
//      (off the rail's strip); the overlay closes and the column shows
//      «Люди»; the pointer goes onto the section column in one move (one
//      element under it, so no boundary event says it left the rail) and back
//      to «Главная» on the rail: a rest there opens the overlay again (650 ms
//      and 1.5 s), as before the R3 change. Also: from the name straight to
//      the rail, the same in the press's own moment («quick», before the column
//      is drawn), and a press at the icon square (through to the rail
//      control) then the column. Whether the old build failed a path depended
//      on when Chrome updated the hover under the closed overlay: DEV's repro
//      (playwright-core 1.62) failed «via column» 6/6; here «quick» is the
//      path that shows it most (dd236c9: red at 1440, 1024 and 768 RTL). A press on the rail itself still holds the overlay
//      closed while the pointer stays on the rail (R1), and a rest after the
//      pointer crossed the column opens it.
//   1440 LTR (three loads), 1440 RTL, 1024, 768 RTL; console clean.
import {createServer} from 'node:http';
import {existsSync, readFileSync, statSync} from 'node:fs';
import {dirname, extname, join, normalize, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {finish} from './admin-set-lab.mjs';

if (!process.argv[2]) throw new Error('Build output root is required');
const out = resolve(process.argv[2]);

// The checkout that holds the demo page (this file runs from package/tests or
// from the gates' overlay package/.overlay/tests).
let repo = dirname(fileURLToPath(import.meta.url));
while (!existsSync(join(repo, 'package', 'demo', 'admin-shell.html'))) {
  const up = dirname(repo);
  if (up === repo) throw new Error('package/demo/admin-shell.html not found above this probe');
  repo = up;
}
// / -> the checkout (the demo, data/, src/ports/); /fw/<part>/ -> the
// Framework's parts of the output; /set/ -> the set's smart folder.
const FW = {core: join(out, 'core', 'core'), rule: join(out, 'core', 'rule'), component: join(out, 'component', 'component'), smart: join(out, 'smart', 'smart'), utility: join(out, 'utility', 'utility')};
const TYPES = {'.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.html': 'text/html', '.png': 'image/png'};
const TEXT = new Set(['.js', '.mjs', '.css', '.json', '.svg', '.html']);
const server = createServer((request, response) => {
  let path = decodeURIComponent(new URL(request.url, 'http://probe').pathname);
  let base = repo;
  const fw = path.match(/^\/fw\/([a-z]+)(\/.*)$/u);
  if (fw && FW[fw[1]]) { base = FW[fw[1]]; path = fw[2]; }
  else if (path.startsWith('/set/')) { base = FW.smart; path = path.slice(4); }
  const file = join(base, normalize(path));
  if (!file.startsWith(base) || !existsSync(file) || statSync(file).isDirectory()) {
    response.writeHead(404);
    return response.end();
  }
  const type = extname(file);
  response.writeHead(200, {'content-type': `${TYPES[type] ?? 'application/octet-stream'}${TEXT.has(type) ? '; charset=utf-8' : ''}`, 'cache-control': 'no-store'});
  response.end(readFileSync(file));
}).listen(0, '127.0.0.1');
await new Promise((settle) => server.once('listening', settle));
const BASE = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({channel: process.env.LAB_CHANNEL || undefined, ignoreDefaultArgs: ['--hide-scrollbars']});

const failures = [];
const evidence = {};
const check = (name, ok, detail) => {
  if (!ok) failures.push(`${name}: ${JSON.stringify(detail ?? null)}`);
};
const wait = (page, ms) => page.waitForTimeout(ms);

async function page(width, dir) {
  const context = await browser.newContext({viewport: {width, height: 900}, locale: 'ru-RU'});
  const one = await context.newPage();
  one.noise = [];
  one.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) one.noise.push(`${message.type()}: ${message.text()}`);
  });
  one.on('pageerror', (error) => one.noise.push(`pageerror: ${error?.message ?? error}`));
  await one.goto(`${BASE}/package/demo/admin-shell.html?fw=/fw/&set=/set/&f=settings${dir ? `&dir=${dir}` : ''}`);
  await one.waitForFunction(() => document.querySelector('#m .sf-admin-nav:not(.sf-admin-nav--skeleton)'), null, {timeout: 20000});
  await one.evaluate(() => document.fonts.ready);
  await wait(one, 900);
  one.closeAll = () => context.close();
  return one;
}

const RAIL = '#m .sf-admin-nav > .sf-admin-nav-first';
const OVERLAY = '[data-sf-admin-nav-overlay]';
const COLUMN = '#m .sf-admin-nav > .sf-admin-nav-second';
const railKey = (key) => `${RAIL} [data-mirror="${key}"]`;
const state = (one) => one.evaluate(({OVERLAY, COLUMN}) => {
  const overlay = document.querySelector(OVERLAY);
  const second = document.querySelector(COLUMN);
  return {
    overlay: Boolean(overlay && overlay.getClientRects().length && overlay.getBoundingClientRect().width),
    column: second?.getClientRects().length ? second.getAttribute('aria-label') : null,
  };
}, {OVERLAY, COLUMN});
const box = (one, selector) => one.evaluate((name) => {
  const node = document.querySelector(name);
  if (!node || !node.getClientRects().length) return null;
  const r = node.getBoundingClientRect();
  return {x: r.x + r.width / 2, y: r.y + r.height / 2, left: r.left, right: r.right, top: r.top, bottom: r.bottom};
}, selector);
// The point of an overlay row: the middle of its name, or of its icon.
const rowPoint = (one, key, spot) => one.evaluate(({OVERLAY, key, spot}) => {
  const row = document.querySelector(`${OVERLAY} [data-mirror="${key}"]`);
  if (!row) return null;
  const label = row.querySelector('.sf-admin-nav-row-label')?.getBoundingClientRect();
  const icon = (row.querySelector('i.sf-icon') ?? row).getBoundingClientRect();
  if (spot === 'name' && label) return {x: label.x + label.width / 2, y: label.y + label.height / 2};
  return {x: icon.x + icon.width / 2, y: icon.y + icon.height / 2};
}, {OVERLAY, key, spot});

// One path: rest on «Главная», press «Люди», go back to the rail, rest there.
async function path(one, {spot, via}) {
  const home = await box(one, railKey('home'));
  await one.mouse.move(home.x, home.y, {steps: 2});
  await wait(one, 650);
  const opened = await state(one);
  const at = await rowPoint(one, 'people', spot);
  if (!opened.overlay || !at) return {opened, at, why: 'the overlay did not open by a rest'};
  await one.mouse.move(at.x, at.y, {steps: 2});
  await one.mouse.down();
  await one.mouse.up();
  // «quick»: straight on to the rail in the same moment, before the page
  // has drawn the column (no boundary event of the column can release a
  // hold then); the others wait for the column first.
  if (via !== 'quick') await wait(one, 500);
  const pressed = via === 'quick' ? null : await state(one);
  // Onto the section column's lower part in one move (DEV's repro: x 200,
  // y 700 at 1440), a rest there, then back to the rail.
  if (via === 'column') {
    const column = await box(one, COLUMN);
    if (column) await one.mouse.move(column.x, Math.min(700, column.bottom - 40));
    await wait(one, 450);
  }
  const back = await state(one);
  const rail = await box(one, railKey('home'));
  await one.mouse.move(rail.x, rail.y, {steps: via === 'column' ? 2 : 1});
  await wait(one, 650);
  const rested = await state(one);
  await wait(one, 850);
  const later = await state(one);
  return {opened, at: [Math.round(at.x), Math.round(at.y)], pressed, back, rested, later};
}

// Leave the menu and let its layers close.
async function leave(one, width) {
  await one.mouse.move(width / 2 + 100, 860, {steps: 2});
  await wait(one, 400);
}

for (const [width, dir, loads] of [[1440, '', 3], [1440, 'rtl', 1], [1024, '', 1], [768, 'rtl', 1]]) {
  for (let load = 1; load <= loads; load += 1) {
    const where = `${width}${dir ? ' rtl' : ''} load ${load}`;
    const one = await page(width, dir);
    for (const [spot, via] of [['name', 'column'], ['name', 'straight'], ['name', 'quick'], ['icon', 'column']]) {
      const run = await path(one, {spot, via});
      evidence[`${where} ${spot} via ${via}`] = run;
      check(`R6 ${where}: ${spot} via ${via}: the overlay opened by a rest first`, run.opened?.overlay === true, run);
      if (via !== 'quick') check(`R6 ${where}: ${spot} via ${via}: the press closes the overlay and the column shows «Люди»`, run.pressed?.overlay === false && run.pressed?.column === 'Люди', run);
      check(`R6 ${where}: ${spot} via ${via}: the column shows «Люди» after the rest`, run.later?.column === 'Люди', run);
      check(`R6 ${where}: ${spot} via ${via}: a rest on the rail opens the overlay again`, run.rested?.overlay === true && run.later?.overlay === true, run);
      await leave(one, width);
    }
    check(`R6 ${where}: console clean`, one.noise.length === 0, one.noise);
    await one.closeAll();
  }
}

// A press on the rail itself holds the overlay closed while the pointer stays
// on the rail (R1 «held closed by a press»); after the pointer crossed the
// column a rest opens it again.
{
  const one = await page(1440, '');
  const home = await box(one, railKey('home'));
  await one.mouse.move(home.x, home.y);
  await one.mouse.down();
  await one.mouse.up();
  const other = await box(one, railKey('people'));
  await one.mouse.move(other.x, other.y, {steps: 3});
  await wait(one, 900);
  const held = await state(one);
  const column = await box(one, COLUMN);
  await one.mouse.move(column ? column.x : 600, column ? Math.min(700, column.bottom - 40) : 700);
  await wait(one, 300);
  await one.mouse.move(other.x, other.y, {steps: 2});
  await wait(one, 650);
  const again = await state(one);
  evidence['rail press'] = {held, again};
  check('R6 rail press: held closed while on the rail, open again after the pointer crossed the column', !held.overlay && again.overlay, {held, again});
  check('R6 rail press: console clean', one.noise.length === 0, one.noise);
  await one.closeAll();
}

await browser.close();
server.close();
console.error(JSON.stringify(evidence));
finish(failures, 'sf-admin-menu C436 return R6 (demo page): after a press in the overlay at a row\'s name, a rest on the rail opens the overlay again (via the column, straight, and after an icon press); 1440/1024/768, LTR and RTL; a press on the rail still holds it while the pointer stays on the rail');
