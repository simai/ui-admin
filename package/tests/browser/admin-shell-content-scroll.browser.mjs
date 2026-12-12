#!/usr/bin/env node
// Usage: node this-file /absolute/path/to/output
//
// sf-admin-shell scroll rule (owner decision q-e7f8dcdc10, 2026-12-12, which
// replaces C420's «the document scrolls»; reference: the LiteLLM admin): the
// document does not scroll, the bar, the menu and on a phone the top line are
// fixed parts of the frame, and only the work area scrolls, in its own box.
//
// In Chromium, Firefox and WebKit (headless), at 1440, 768 and 390, three
// loads each, on the built bytes with the real Loader:
//   1. a recorder reads, at the start of every animation frame, the box of the
//      bar, the menu's column (1440, 768) or the phone top line (390), the
//      document's scroll offset and the work area's;
//   2. the wheel scrolls the work area to its end in steps, then goes on past
//      the end (20 steps), then back to the top and past it (20 steps);
//   3. held: every recorded box of every fixed part equals the first one
//      (0.5 px), the document's offset is 0 on every frame, and the work area
//      reached its end and came back to 0.
// Once per engine and width (load 1), the duties the document had:
//   - a key that scrolls, with nothing focused, scrolls the work area;
//   - an anchor link scrolls the work area to its target, the document stays;
//   - a field focused far down is brought into the work area's view;
//   - a sticky data head in the content sticks at the work area's top;
//   - after a reload the work area comes back to where it was;
//   - print lets the work area grow to the content (nothing clipped);
//   - 390: the menu button still swaps the work area for the menu, and
//     Escape brings it back.
//
// What it cannot prove: headless engines do not rubber-band on synthetic
// wheel events, and the overscroll spec keeps the visual shift of a bounce
// out of getBoundingClientRect(), so "the menu does not move while the work
// area bounces" is held by the layout (the menu is not inside the box that
// bounces, and the root has overscroll-behavior none), not measured. Wheel
// past the edge proves that no scroll is handed on to the document.
import {createServer} from 'node:http';
import {existsSync, readFileSync, statSync} from 'node:fs';
import {createRequire} from 'node:module';
import {extname, join, resolve} from 'node:path';

if (!process.argv[2]) throw new Error('Build output root is required');

// Playwright from the checkout's modules, else from PLAYWRIGHT_MODULE (a folder
// holding node_modules/playwright).
const loadPlaywright = async () => {
  try {
    return await import('playwright');
  } catch (error) {
    if (!process.env.PLAYWRIGHT_MODULE) throw error;
    return createRequire(join(resolve(process.env.PLAYWRIGHT_MODULE), 'x.js'))('playwright');
  }
};
const playwright = await loadPlaywright();

const ENGINES = (process.env.PROBE_ENGINES || 'chromium,firefox,webkit').split(',');
const WIDTHS = [[1440, 900], [768, 1024], [390, 844]];
const LOADS = Number(process.env.PROBE_LOADS || 3);
const TYPES = {'.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.html': 'text/html'};

const out = resolve(process.argv[2]);
const parts = {core: join(out, 'core', 'core'), component: join(out, 'component', 'component'), smart: join(out, 'smart', 'smart'), utility: join(out, 'utility', 'utility')};
for (const [name, path] of Object.entries(parts)) if (!existsSync(path)) throw new Error(`${name} not found under ${out}`);
const registered = /registerPackage\(\s*["']([a-z][a-z0-9-]*)["']/u.exec(readFileSync(join(parts.smart, 'rule.js'), 'utf8'))?.[1] ?? 'admin';

const ANSWER = {
  answer: 'applied', revision: '1', echo: {site: 'main', profile: 'regular', sequence: null},
  site: {current: {key: 'main', label: 'Larena Panel', caption: 'panel.test'}, count: 1},
  current: 'dns',
  items: [
    {key: 'overview', kind: 'page', level: 'site', label: 'Обзор', icon: 'dashboard', href: '#/overview'},
    {key: 'dns', kind: 'page', level: 'site', label: 'DNS-зоны', icon: 'dns', href: '#/dns'},
    {key: 'sites', kind: 'page', level: 'site', label: 'Сайты', icon: 'web', href: '#/sites'},
  ],
  favourites: [],
  profiles: {current: 'regular', list: [{key: 'regular', label: 'Общий', kind: 'shared', renamable: false, removable: false}]},
  rights: {edit_personal: false, edit_shared: false, create_shared: false},
  person: {name: 'Rim', theme: 'light', language: 'ru', compact: false, languages: [{code: 'ru', native: 'Русский', english: 'Russian'}]},
};
const rows = (from, count) => Array.from({length: count}, (_, index) => `<p style="margin:0;block-size:40px">Строка ${from + index}</p>`).join('');
const PAGE = `<!doctype html><html lang="ru" class="theme-light"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>window.sfPath='/distr/';window.sfSmartPath='/distr/';window.SF_BOOT_CONFIG={preloader:{enabled:false},icons:{enabled:false},packages:{${registered}:{base:'/distr/smart'}}};</script>
<link rel="stylesheet" href="/distr/core/css/core.css">
<script src="/distr/core/lang/ru.js"></script>
<script src="/distr/core/js/core.js"></script></head><body style="margin:0">
<sf-admin-shell id="s" product="Larena Panel">
  <div slot="bar" id="bar" style="block-size: 40px; display: flex; align-items: center; padding-inline: 16px; background: var(--sf-surface-container)">Полоса сообщений</div>
  <sf-admin-menu slot="menu" id="m" aria-label="Меню" expected-columns="1"></sf-admin-menu>
  <sf-header-page slot="head" heading="DNS-зоны" star="false"></sf-header-page>
  <a slot="top-end" id="bell" href="#/notifications">Уведомления</a>
  <div id="content">
    <a id="to-deep" href="#deep">К записи 120</a>
    <div id="data-head" style="position: sticky; inset-block-start: var(--sf-admin-shell-stick, 0px); z-index: 1; block-size: 32px; background: var(--sf-surface-container)">Голова данных</div>
    ${rows(1, 60)}
    <label style="display:block">Поле внизу <input id="far-field" style="display:block;box-sizing:border-box;block-size:32px;inline-size:200px"></label>
    ${rows(61, 59)}
    <h2 id="deep" style="margin:0">Запись 120</h2>
    ${rows(121, 30)}
  </div>
</sf-admin-shell>
<script>customElements.whenDefined('sf-admin-menu').then(() => document.getElementById('m').setHostPort({
  port: 'simai.admin-navigation-port', version: '1.1.0', capabilities: [],
  async raise(intent) { return intent === 'navigation.load' ? structuredClone(${JSON.stringify(ANSWER)}) : {answer: 'applied'}; },
}));</script>
</body></html>`;

const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://lab').pathname);
  if (path === '/admin' || path === '/admin/other') {
    response.writeHead(200, {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store'});
    return response.end(PAGE);
  }
  const match = path.match(/^\/distr\/([^/]+)\/(.+)$/u);
  const file = match && parts[match[1]] ? join(parts[match[1]], match[2]) : '';
  if (!file || !existsSync(file) || statSync(file).isDirectory()) {
    response.writeHead(404);
    return response.end();
  }
  const charset = ['.js', '.mjs', '.css', '.json', '.svg', '.html'].includes(extname(file)) ? '; charset=utf-8' : '';
  response.writeHead(200, {'content-type': `${TYPES[extname(file)] ?? 'application/octet-stream'}${charset}`, 'cache-control': 'no-store'});
  response.end(readFileSync(file));
}).listen(0, '127.0.0.1');
await new Promise((settle) => server.once('listening', settle));
const base = `http://127.0.0.1:${server.address().port}`;

const failures = [];
const report = [];
const fail = (where, what) => failures.push(`${where}: ${what}`);

// The fixed parts at this width: the bar always; the menu's column on a wide
// screen, the top line on a phone.
// Warnings that only say the machine was slow: an icon subset that came late
// and a preload the page used after the browser's few seconds. They are not
// about scrolling; under a busy machine they red 1 run in 27. Errors and every
// other warning still fail the run.
const LOAD_TIMING = /icon subset font fallback applied|preloaded with link preload was not used within a few seconds/u;
const FIXED = (phone) => (phone ? ['#bar', '.sf-admin-shell__top'] : ['#bar', '.sf-admin-shell__nav']);

const ready = (page) => page.waitForFunction(() => ['sf-admin-shell', 'sf-admin-menu', 'sf-header-page'].every((tag) => customElements.get(tag)
  && [...document.querySelectorAll(tag)].every((host) => !host.hasAttribute('data-sf-style-pending')))
  && document.querySelector('.sf-admin-shell__main #content'), null, {timeout: 30000});

const startRecorder = (page, selectors) => page.evaluate((names) => {
  const main = document.querySelector('.sf-admin-shell__main');
  const frames = [];
  window.__rec = {frames, on: true};
  const tick = () => {
    if (!window.__rec.on) return;
    const boxes = names.map((name) => {
      const box = document.querySelector(name)?.getBoundingClientRect();
      return box ? [Math.round(box.left * 10) / 10, Math.round(box.top * 10) / 10, Math.round(box.width * 10) / 10, Math.round(box.height * 10) / 10] : null;
    });
    const root = document.scrollingElement ?? document.documentElement;
    frames.push({boxes, doc: root.scrollTop, y: window.scrollY, main: main ? main.scrollTop : null, room: main ? main.scrollHeight - main.clientHeight : null});
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}, selectors);

const stopRecorder = (page) => page.evaluate(() => {
  window.__rec.on = false;
  return window.__rec.frames;
});

const wheelSteps = async (page, dy, count) => {
  for (let index = 0; index < count; index += 1) {
    await page.mouse.wheel(0, dy);
    await page.waitForTimeout(30);
  }
};

const browsers = {};
try {
  for (const engine of ENGINES) {
    browsers[engine] = await playwright[engine].launch({headless: true, ...(engine === 'chromium' ? {ignoreDefaultArgs: ['--hide-scrollbars']} : {})});
    for (const [width, height] of WIDTHS) {
      const phone = width < 704;
      const selectors = FIXED(phone);
      for (let load = 1; load <= LOADS; load += 1) {
        const where = `${engine} ${width} load ${load}`;
        const context = await browsers[engine].newContext({locale: 'ru-RU', viewport: {width, height}});
        // Every request stays on the probe server: a gate does not depend on the
        // network (the icon subset from icons.simai.io is off above, so icons use
        // the full font from /distr/; anything else outside is aborted).
        const outside = [];
        await context.route((url) => !url.href.startsWith(base), (route) => { outside.push(route.request().url()); return route.abort(); });
        const page = await context.newPage();
        const noise = [];
        page.on('console', (message) => {
          if (['error', 'warning'].includes(message.type()) && !/Download the React DevTools/u.test(message.text()) && !(message.type() === 'warning' && LOAD_TIMING.test(message.text()))) noise.push(`${message.type()}: ${message.text()}`);
        });
        page.on('pageerror', (error) => noise.push(`pageerror: ${error?.message ?? error}`));
        try {
          await page.goto(`${base}/admin`);
          await ready(page);
          if (!phone) await page.waitForFunction(() => document.querySelector('#m[data-column]'), null, {timeout: 20000}).catch(() => {});
          await page.waitForTimeout(400);

          // ── frame by frame: scroll, past the end, back, past the top ──────
          await page.mouse.move(Math.round(width * 0.7), Math.round(height * 0.6));
          await startRecorder(page, selectors);
          const room = await page.evaluate(() => {
            const main = document.querySelector('.sf-admin-shell__main');
            return main ? main.scrollHeight - main.clientHeight : 0;
          });
          await wheelSteps(page, 120, Math.max(10, Math.ceil(Math.max(room, 3000) / 120)));
          await wheelSteps(page, 400, 20);
          await page.waitForTimeout(250);
          const atEnd = await page.evaluate(() => {
            const main = document.querySelector('.sf-admin-shell__main');
            return {main: main?.scrollTop ?? null, room: main ? main.scrollHeight - main.clientHeight : null, doc: (document.scrollingElement ?? document.documentElement).scrollTop};
          });
          await wheelSteps(page, -400, Math.ceil((atEnd.room ?? 0) / 400) + 2);
          await wheelSteps(page, -400, 20);
          await page.waitForTimeout(250);
          const frames = await stopRecorder(page);

          const first = frames[0]?.boxes ?? [];
          let moved = 0;
          let worst = 0;
          let docFrames = 0;
          let docWorst = 0;
          for (const frame of frames) {
            frame.boxes.forEach((box, index) => {
              if (!box || !first[index]) return;
              const off = Math.max(...box.map((value, at) => Math.abs(value - first[index][at])));
              if (off > 0.5) {
                moved += 1;
                worst = Math.max(worst, off);
              }
            });
            if (frame.doc !== 0 || frame.y !== 0) {
              docFrames += 1;
              docWorst = Math.max(docWorst, frame.doc, frame.y);
            }
          }
          const mainMax = Math.max(...frames.map((frame) => frame.main ?? 0));
          const mainLast = frames.at(-1)?.main ?? null;
          const missing = selectors.filter((name, index) => !first[index]);
          const row = {engine, width, load, frames: frames.length, fixed_moved_frames: moved, fixed_worst_px: worst, document_scrolled_frames: docFrames, document_worst: docWorst, main_max: mainMax, main_room: atEnd.room, main_end: atEnd.main, main_last: mainLast};
          report.push(row);
          if (missing.length) fail(where, `no fixed part ${missing.join(', ')}`);
          if (frames.length < 20) fail(where, `only ${frames.length} frames recorded`);
          if (moved) fail(where, `a fixed part moved on ${moved} frames (worst ${worst} px)`);
          if (docFrames) fail(where, `the document scrolled on ${docFrames} of ${frames.length} frames (up to ${docWorst} px)`);
          if (!(atEnd.room > 0) || mainMax < atEnd.room - 1) fail(where, `the work area did not scroll to its end: max ${mainMax} of ${atEnd.room}`);
          if (mainLast !== 0) fail(where, `the work area did not come back to its top: ${mainLast}`);

          // ── the document's duties, once per engine and width ───────────────
          if (load === 1) {
            const state = () => page.evaluate(() => ({
              main: Math.round(document.querySelector('.sf-admin-shell__main')?.scrollTop ?? -1),
              doc: (document.scrollingElement ?? document.documentElement).scrollTop,
            }));
            const toTop = () => page.evaluate(() => {
              document.querySelector('.sf-admin-shell__main').scrollTop = 0;
              document.activeElement?.blur?.();
            });
            const duty = {engine, width};

            await toTop();
            await page.keyboard.press('PageDown');
            await page.waitForTimeout(500);
            duty.key = await state();
            if (duty.key.main < 100 || duty.key.doc !== 0) fail(where, `PageDown with nothing focused did not scroll the work area: ${JSON.stringify(duty.key)}`);

            await toTop();
            await page.click('#to-deep');
            await page.waitForTimeout(500);
            duty.anchor = await page.evaluate(() => {
              const main = document.querySelector('.sf-admin-shell__main');
              const target = document.getElementById('deep').getBoundingClientRect();
              const area = main.getBoundingClientRect();
              return {main: Math.round(main.scrollTop), doc: (document.scrollingElement ?? document.documentElement).scrollTop, offset: Math.round(target.top - area.top), hash: location.hash};
            });
            if (duty.anchor.main < 1000 || duty.anchor.doc !== 0 || duty.anchor.offset < 0 || duty.anchor.offset > 80) fail(where, `the anchor did not bring its target to the work area's top: ${JSON.stringify(duty.anchor)}`);

            await toTop();
            await page.focus('#far-field');
            await page.waitForTimeout(400);
            duty.focus = await page.evaluate(() => {
              const main = document.querySelector('.sf-admin-shell__main');
              const field = document.getElementById('far-field').getBoundingClientRect();
              const area = main.getBoundingClientRect();
              return {main: Math.round(main.scrollTop), doc: (document.scrollingElement ?? document.documentElement).scrollTop, inView: field.top >= area.top && field.bottom <= area.bottom};
            });
            if (duty.focus.main < 500 || duty.focus.doc !== 0 || !duty.focus.inView) fail(where, `focusing a far field did not bring it into the work area: ${JSON.stringify(duty.focus)}`);

            await page.evaluate(() => { document.querySelector('.sf-admin-shell__main').scrollTop = 1500; });
            await page.waitForTimeout(200);
            duty.sticky = await page.evaluate(() => {
              const main = document.querySelector('.sf-admin-shell__main');
              return {top: Math.round(document.getElementById('data-head').getBoundingClientRect().top - main.getBoundingClientRect().top)};
            });
            if (Math.abs(duty.sticky.top) > 1) fail(where, `the sticky data head does not stand at the work area's top: ${JSON.stringify(duty.sticky)}`);

            await page.evaluate(() => { history.replaceState(null, '', '/admin'); document.querySelector('.sf-admin-shell__main').scrollTop = 1200; });
            await page.waitForTimeout(200);
            await page.reload();
            await ready(page);
            await page.waitForTimeout(800);
            duty.reload = await state();
            if (Math.abs(duty.reload.main - 1200) > 2 || duty.reload.doc !== 0) fail(where, `after a reload the work area is at ${duty.reload.main}, not 1200 (document ${duty.reload.doc})`);

            await page.emulateMedia({media: 'print'});
            await page.waitForTimeout(200);
            duty.print = await page.evaluate(() => {
              const main = document.querySelector('.sf-admin-shell__main');
              // A sticky head's travel counts as overflow in some engines, so
              // scrollHeight says nothing here: what holds is that main does not
              // clip (overflow visible) and is as tall as its content, and the
              // document is not cut to the window.
              const root = getComputedStyle(document.documentElement).overflowY;
              return {overflow: getComputedStyle(main).overflowY, root, content: Math.round(document.getElementById('content').getBoundingClientRect().height), main: Math.round(main.getBoundingClientRect().height)};
            });
            await page.emulateMedia({media: 'screen'});
            if (duty.print.overflow !== 'visible' || duty.print.root !== 'visible' || duty.print.main < duty.print.content) fail(where, `print clips the work area: ${JSON.stringify(duty.print)}`);

            if (phone) {
              await page.evaluate(() => { document.querySelector('.sf-admin-shell__main').scrollTop = 0; });
              await page.locator('.sf-admin-shell__menu-button button').click();
              await page.waitForTimeout(400);
              const opened = await page.evaluate(() => ({
                nav: Math.round(document.querySelector('.sf-admin-shell__nav').getBoundingClientRect().height),
                main: document.querySelector('.sf-admin-shell__main').getBoundingClientRect().height,
                doc: (document.scrollingElement ?? document.documentElement).scrollTop,
              }));
              await page.keyboard.press('Escape');
              await page.waitForTimeout(400);
              const closed = await page.evaluate(() => ({main: document.querySelector('.sf-admin-shell__main').getBoundingClientRect().height, open: document.getElementById('s').hasAttribute('menu-open')}));
              duty.drawer = {opened, closed};
              if (!(opened.nav > 0) || opened.main !== 0 || opened.doc !== 0 || closed.open || !(closed.main > 0)) fail(where, `the phone menu does not swap with the work area: ${JSON.stringify(duty.drawer)}`);
            }
            report.push({duty});
          }
          if (noise.length) fail(where, noise.join(' | '));
          if (outside.length) fail(where, `requests left the probe server: ${[...new Set(outside)].join(', ')}`);
        } catch (error) {
          fail(where, error.stack || error.message);
        } finally {
          await context.close();
        }
      }
    }
    await browsers[engine].close();
    delete browsers[engine];
  }
} finally {
  for (const browser of Object.values(browsers)) await browser.close().catch(() => {});
  server.close();
}

if (process.env.PROBE_REPORT) {
  const {writeFileSync} = await import('node:fs');
  writeFileSync(process.env.PROBE_REPORT, `${JSON.stringify({failures, report}, null, 1)}\n`);
}
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`admin-shell content scroll: ${ENGINES.join(', ')} at ${WIDTHS.map(([width]) => width).join(', ')}, ${LOADS} loads: the bar, the menu and the phone top line keep their box on every frame of wheel scroll and of wheel past both edges, the document stays at 0, the work area scrolls; keys, anchor, focus, sticky head, reload, print and the phone menu hold`);
