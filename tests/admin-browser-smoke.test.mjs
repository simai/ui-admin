import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright-core';

const projectRoot = resolve(import.meta.dirname, '..');
const serverEntry = resolve(projectRoot, 'server.js');
const viteEntry = resolve(projectRoot, 'node_modules/vite/bin/vite.js');
// Where to find a browser. The list used to be two Windows paths and nothing
// else, so on a Mac this test threw «Chrome or Microsoft Edge is required»
// before it measured anything -- the reference's only browser check had never
// run here at all (owner, 2026-10-09).
//
// playwright-core is already a dependency and brings its own chromium, which is
// the browser every probe in the Framework measures with. It is asked first, so
// the same bytes are measured in both repositories; an installed Chrome or Edge
// still answers when it is not there.
const browserCandidates = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
];
const mode = process.env.ADMIN_BROWSER_MODE === 'preview' ? 'preview' : 'dev';

let temporaryRoot;
let apiProcess;
let viteProcess;
let browser;
let apiOrigin;
let appOrigin;
let browserPath;
let output = '';

function delay(milliseconds) {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds));
}

function appendOutput(prefix, chunk) {
  output += `${prefix}${chunk}`;
}

async function findAvailablePort() {
  const probe = createServer();

  await new Promise((resolveListen, rejectListen) => {
    probe.once('error', rejectListen);
    probe.listen(0, '127.0.0.1', resolveListen);
  });
  const address = probe.address();
  const port = typeof address === 'object' && address ? address.port : null;
  await new Promise((resolveClose, rejectClose) => {
    probe.close((error) => (error ? rejectClose(error) : resolveClose()));
  });

  if (!port) {
    throw new Error('Unable to allocate a local port.');
  }

  return port;
}

async function waitFor(url, description) {
  // A loaded machine took 77 s to start the mock API (2026-10-19); the wait
  // ends as soon as the server answers, so a long deadline costs nothing.
  const deadline = Date.now() + 180_000;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);

      if (response.ok) {
        return;
      }
    } catch {
      // The process is still starting.
    }

    await delay(100);
  }

  throw new Error(`${description} did not start. Output:\n${output}`);
}

async function stopProcess(process) {
  if (!process || process.exitCode !== null || process.killed) {
    return;
  }

  process.kill();
  await once(process, 'exit');
}

async function runProductionBuild() {
  const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const buildProcess = spawn(npmCommand, ['run', 'build'], {
    cwd: projectRoot,
    env: process.env,
    shell: process.platform === 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  buildProcess.stdout.on('data', (chunk) => appendOutput('[production build] ', chunk));
  buildProcess.stderr.on('data', (chunk) => appendOutput('[production build] ', chunk));

  const [exitCode] = await once(buildProcess, 'exit');

  if (exitCode !== 0) {
    throw new Error(`Strict production build failed. Output:\n${output}`);
  }
}

async function readRuntimeRoot() {
  if (process.env.SIMAI_RUNTIME_ROOT) {
    const runtimeRoot = resolve(projectRoot, process.env.SIMAI_RUNTIME_ROOT);
    await access(resolve(runtimeRoot, 'core/js/core.js'));
    await access(resolve(runtimeRoot, 'smart/button/js/button.js'));

    return runtimeRoot;
  }

  // `.env` is a developer's local override and most machines do not have one:
  // reading it unconditionally threw ENOENT before the test measured anything.
  // The runtime this repository materialises for itself is the one to measure,
  // and `.env` only moves it elsewhere (owner, 2026-10-09).
  let value = '';
  try {
    const env = await readFile(resolve(projectRoot, '.env'), 'utf8');
    const line = env
      .split(/\r?\n/)
      .find((entry) => entry.trim().startsWith('SIMAI_RUNTIME_ROOT='));
    value = line?.split('=').slice(1).join('=').trim().replace(/^['"]|['"]$/g, '') ?? '';
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }

  if (!value) value = '.runtime';

  const runtimeRoot = resolve(projectRoot, value);
  await access(resolve(runtimeRoot, 'core/js/core.js'));

  // sf-view-table is in the component package (pro, larena before 2026-11-02) since ui-09bc6b371eca, so it is not in the
  // Framework runtime at all; what this check is for is that the smoke test
  // does not start against a runtime nobody materialised, and both halves of
  // what the page loads have to be there for that to mean anything.
  const packageRoot = resolve(projectRoot, process.env.SIMAI_PACKAGE_RUNTIME_ROOT ?? '.runtime-package');
  await access(resolve(packageRoot, 'rule.js'));
  await access(resolve(packageRoot, 'view-table/js/view-table.js'));

  return runtimeRoot;
}

async function resolveBrowserPath() {
  try {
    const bundled = chromium.executablePath();
    if (bundled) {
      await access(bundled);
      return bundled;
    }
  } catch {
    // No bundled browser; fall through to whatever this machine has installed.
  }
  for (const candidate of browserCandidates) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      // Try the next locally installed browser.
    }
  }

  throw new Error(
    'No browser for the smoke test: playwright-core has none installed '
    + '(`npx playwright install chromium`) and neither Chrome nor Edge is in the usual places.',
  );
}

test.before(async () => {
  browserPath = await resolveBrowserPath();
  const runtimeRoot = await readRuntimeRoot();
  const apiPort = await findAvailablePort();
  const vitePort = await findAvailablePort();

  temporaryRoot = await mkdtemp(join(tmpdir(), 'simai-admin-browser-smoke-'));
  apiOrigin = `http://127.0.0.1:${apiPort}`;
  appOrigin = `http://127.0.0.1:${vitePort}`;
  apiProcess = spawn(process.execPath, [serverEntry], {
    cwd: temporaryRoot,
    env: { ...process.env, PORT: String(apiPort) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  apiProcess.stdout.on('data', (chunk) => appendOutput('[api] ', chunk));
  apiProcess.stderr.on('data', (chunk) => appendOutput('[api] ', chunk));
  await waitFor(`${apiOrigin}/api/field-types`, 'Mock API');

  if (mode === 'preview') {
    await runProductionBuild();
  }

  const viteArguments = mode === 'preview'
    ? [viteEntry, 'preview', '--host', '127.0.0.1', '--port', String(vitePort), '--strictPort']
    : [viteEntry, '--host', '127.0.0.1', '--port', String(vitePort), '--strictPort'];

  viteProcess = spawn(process.execPath, viteArguments, {
    cwd: projectRoot,
    env: {
      ...process.env,
      SIMAI_RUNTIME_ROOT: runtimeRoot,
      VITE_API_PROXY_TARGET: apiOrigin,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  viteProcess.stdout.on('data', (chunk) => appendOutput('[vite] ', chunk));
  viteProcess.stderr.on('data', (chunk) => appendOutput('[vite] ', chunk));
  await waitFor(`${appOrigin}/`, 'Vite');

  browser = await chromium.launch({
    executablePath: browserPath,
    headless: true,
  });
});

test.after(async () => {
  await browser?.close();
  await stopProcess(viteProcess);
  await stopProcess(apiProcess);

  if (temporaryRoot) {
    await rm(temporaryRoot, { recursive: true, force: true });
  }
});

test(`Admin loads sf-view-table data through Vite ${mode} and mock API`, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  const failedRequests = [];

  page.on('pageerror', (error) => pageErrors.push(error.stack || error.message));
  page.on('requestfailed', (request) => failedRequests.push(request.url()));

  // The page that drives the components over HTTP, which is this test's
  // subject. It used to be the index; the index is the polygon now, and the
  // polygon answers from a host in the page and would make this test pass
  // while proving nothing about the transport.
  await page.goto(new URL('/mock-api.html', appOrigin).href, { waitUntil: 'networkidle' });

  try {
    await page.waitForFunction(() => {
      const table = document.querySelector('sf-view-table');

      return Boolean(
        customElements.get('sf-view-table') &&
          table?.getTableData?.().rows?.length,
      );
    });
  } catch (error) {
    const tableState = await page.evaluate(() => {
      const table = document.querySelector('sf-view-table');

      return {
        defined: Boolean(customElements.get('sf-view-table')),
        rows: table?.getTableData?.().rows?.length || 0,
        columns: table?.getColumns?.().length || 0,
      };
    });

    throw new Error(
      `Table did not load. State: ${JSON.stringify(tableState)}. ` +
      `Page errors: ${JSON.stringify(pageErrors)}. ` +
      `Failed requests: ${JSON.stringify(failedRequests)}. Cause: ${error.message}`,
    );
  }

  const state = await page.evaluate(() => {
    const table = document.querySelector('sf-view-table');
    const data = table?.getTableData?.() || {};

    return {
      componentDefined: Boolean(customElements.get('sf-view-table')),
      rows: data.rows?.length || 0,
      columns: table?.getColumns?.().length || 0,
      apiRequests: performance
        .getEntriesByType('resource')
        .map((entry) => entry.name)
        .filter((url) => url.includes('/api/tasks')).length,
    };
  });

  await page.screenshot({ path: join(temporaryRoot, 'admin-browser-smoke.png') });
  await page.close();

  assert.equal(state.componentDefined, true);
  assert.ok(state.rows > 0);
  assert.ok(state.columns > 0);
  assert.ok(state.apiRequests > 0);
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(failedRequests, []);
});

// The polygon itself, for two defects the docs team found on it and no unit
// could see (docs review, 2026-10-19).
// - The menu's ⌘K palette is fixed inside the sticky menu column, and a sticky
//   box is a stacking context: the list's sticky head was painted over the
//   palette and its rows could not be clicked. The probe asks the browser what
//   is under the middle of every palette row. Since sf-admin-menu 1.12.0 the
//   palette is SIMAI Framework's sf-search (owner decisions C162, C175): its
//   field is .sf-search-query and its rows .sf-search-row, in the window
//   (.sf-search-window) the menu's sf-search.sf-admin-nav-search lays over
//   the page, outside the element itself.
// - One delete reached the host twice -- the data view applies row actions
//   itself and the page raised `record.mutate` again -- and the second answer,
//   «refused (record-unknown)», was shown to the person. The probe counts the
//   intents the host receives for one delete.
test(`Polygon palette is above the list and one delete is one intent (Vite ${mode})`, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.stack || error.message));

  await page.goto(new URL('/', appOrigin).href, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    () => document.querySelector('#solutions sf-view-table')?.getTableData?.().rows?.length > 0,
    null,
    { timeout: 20_000 },
  );

  // Since sf-admin-menu 1.18.0 the phone's «Меню» button (hidden on a
  // desktop) also says aria-haspopup="dialog"; the ⌘K trigger is the other.
  await page.locator('sf-admin-menu [aria-haspopup="dialog"]:not(.sf-admin-nav-menu-button)').first().click();
  await page.keyboard.type('по');
  await page.waitForFunction(() => {
    const find = (root) => root.querySelector('.sf-search-window .sf-search-row')
      || [...root.querySelectorAll('*')].map((node) => node.shadowRoot && find(node.shadowRoot)).find(Boolean);
    return Boolean(find(document));
  }, null, { timeout: 10_000 });

  const palette = await page.evaluate(() => {
    const findAll = (root, selector) => [
      ...root.querySelectorAll(selector),
      ...[...root.querySelectorAll('*')].flatMap((node) => (node.shadowRoot ? findAll(node.shadowRoot, selector) : [])),
    ];
    const deepHit = (x, y) => {
      let hit = document.elementFromPoint(x, y);
      while (hit?.shadowRoot) {
        const inner = hit.shadowRoot.elementFromPoint(x, y);
        if (!inner || inner === hit) break;
        hit = inner;
      }
      return hit;
    };
    return findAll(document, '.sf-search-window .sf-search-query, .sf-search-window .sf-search-row').map((row) => {
      const box = row.getBoundingClientRect();
      const hit = deepHit(box.x + box.width / 2, box.y + box.height / 2);
      return { row: row.className, onTop: row.contains(hit), hit: hit ? `${hit.tagName}.${hit.className}` : null };
    });
  });
  assert.ok(palette.length >= 2, `the palette shows its field and a result: ${JSON.stringify(palette)}`);
  assert.deepEqual(palette.filter((row) => !row.onTop), [], 'every palette row is the topmost element under itself');
  await page.keyboard.press('Escape');

  // A delete is asked first, as the real Larena host asks (docs review,
  // round 4, 2026-10-20): the host refuses the first record.mutate with
  // confirm_required, the data view shows «Подтвердите изменение», and the
  // same call carrying the digest applies. That is still one delete: one
  // person's intent, one confirmation round, one record gone -- not the
  // repeated call that used to answer «record-unknown» (a006b42).
  const started = await page.evaluate(() => {
    const list = document.querySelector('#solutions');
    const table = list.querySelector('sf-view-table') ?? list.shadowRoot?.querySelector('sf-view-table');
    const port = list.hostPort;
    const raised = [];
    window.__deleteRaised = raised;
    const raise = port.raise;
    window.__deleteRestore = () => { port.raise = raise; };
    port.raise = async function (intent, payload, ...rest) {
      const answer = await raise.call(this, intent, payload, ...rest);
      if (intent === 'record.mutate') {
        raised.push({
          ids: payload.record_ids, action: payload.action_id ?? null, confirmed: Boolean(payload.confirm),
          answer: answer.answer, reason: answer.reason ?? null,
        });
      }
      return answer;
    };
    const target = list.records.find((record) => record.actions?.includes('delete')
      && !JSON.stringify(record).includes('Нет прав'));
    table.requestActionIntent('delete', [target.id]);
    return { id: target.id };
  });

  // The confirmation is sf-modal (sf-view 1.7.0): the element stays in the
  // view, its window is drawn in the modal's portal at the end of the body.
  const dialog = page.locator('[data-sf-modal-portal] [aria-modal="true"]').filter({ hasText: 'Подтвердите изменение' });
  await dialog.waitFor({ state: 'visible', timeout: 10_000 });
  const asked = await page.evaluate((id) => ({
    dialogText: [...document.querySelectorAll('[data-sf-modal-portal] [aria-modal="true"]')].map((node) => node.innerText).join('\n'),
    stillThere: document.querySelector('#solutions').records.some((record) => record.id === id),
    raised: [...window.__deleteRaised],
  }), started.id);
  assert.match(asked.dialogText, /Подтвердите изменение/);
  assert.match(asked.dialogText, /Запись будет удалена\./);
  assert.equal(asked.stillThere, true, 'the record stays until the delete is confirmed');
  assert.deepEqual(asked.raised, [
    { ids: [started.id], action: 'delete', confirmed: false, answer: 'refused', reason: 'confirm_required' },
  ], 'the first call asks for confirmation and deletes nothing');

  // sf-button hands its data-* to the button it draws.
  await page.locator('[data-sf-modal-portal] button[data-apply]').last().click();
  await page.waitForFunction(
    (id) => !document.querySelector('#solutions').records.some((record) => record.id === id),
    started.id,
    { timeout: 10_000 },
  );
  await page.waitForTimeout(500);
  const deletion = await page.evaluate((id) => {
    window.__deleteRestore();
    return {
      id,
      raised: window.__deleteRaised,
      gone: !document.querySelector('#solutions').records.some((record) => record.id === id),
      dialogs: document.querySelectorAll('#solutions sf-modal.sf-data-view-dialog').length,
      state: document.querySelector('#state')?.textContent ?? '',
      text: document.body.innerText,
    };
  }, started.id);
  await page.close();

  assert.deepEqual(deletion.raised, [
    { ids: [deletion.id], action: 'delete', confirmed: false, answer: 'refused', reason: 'confirm_required' },
    { ids: [deletion.id], action: 'delete', confirmed: true, answer: 'applied', reason: null },
  ], 'one delete is one intent: one confirmation round, then one applied call');
  assert.equal(deletion.gone, true);
  assert.equal(deletion.dialogs, 0, 'the confirmation closes');
  assert.equal(deletion.state, '');
  assert.doesNotMatch(deletion.text, /refused|record-unknown|confirm_required/);
  assert.deepEqual(pageErrors, []);
});

// On a phone the menu is its own «Меню» button and drawer (sf-admin-menu
// 1.18.0, owner decision C436). The polygon's own bar used to stand over the
// open menu's first row, so the site switch could not be pressed at 390 (docs
// review, round 4, 2026-10-20): every row of the open drawer must be the
// topmost element at its own centre, and Escape must close the drawer and give
// the focus back to the button.
test(`Polygon phone menu: every row is clickable in the drawer (Vite ${mode})`, async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.stack || error.message));

  await page.goto(new URL('/', appOrigin).href, { waitUntil: 'networkidle' });
  const button = page.locator('sf-admin-menu .sf-admin-nav-menu-button');
  await button.click();
  await page.waitForFunction(() => {
    const switcher = document.querySelector('sf-admin-menu [data-sf-admin-nav-drawer] .sf-admin-nav-site-trigger');
    return switcher && switcher.getBoundingClientRect().height > 0;
  }, null, { timeout: 10_000 });

  const menu = await page.evaluate(() => {
    const deepHit = (x, y) => {
      let hit = document.elementFromPoint(x, y);
      while (hit?.shadowRoot) {
        const inner = hit.shadowRoot.elementFromPoint(x, y);
        if (!inner || inner === hit) break;
        hit = inner;
      }
      return hit;
    };
    const describe = (node) => (node ? `${node.tagName}.${String(node.className).slice(0, 60)}` : null);
    const panel = document.querySelector('sf-admin-menu [data-sf-admin-nav-drawer] [role="dialog"]');
    const rows = [...panel.querySelectorAll('button, a[href]')]
      .filter((node) => {
        const box = node.getBoundingClientRect();
        return box.width > 0 && box.height > 0 && box.top >= 0 && box.bottom <= innerHeight;
      })
      .map((node) => {
        const box = node.getBoundingClientRect();
        const hit = deepHit(box.x + box.width / 2, box.y + box.height / 2);
        return {
          text: (node.innerText || node.getAttribute('aria-label') || '').trim().replace(/\s+/gu, ' ').slice(0, 40),
          top: Math.round(box.top),
          onTop: node.contains(hit),
          hit: describe(hit),
        };
      });
    const switcher = panel.querySelector('.sf-admin-nav-site-trigger');
    const box = switcher.getBoundingClientRect();
    const switchHit = deepHit(box.x + box.width / 2, box.y + box.height / 2);
    return {
      modal: panel.getAttribute('aria-modal'),
      expanded: document.querySelector('sf-admin-menu .sf-admin-nav-menu-button').getAttribute('aria-expanded'),
      switchText: switcher.innerText.trim().replace(/\s+/gu, ' '),
      switchOnTop: switcher.contains(switchHit),
      switchHit: describe(switchHit),
      rows,
    };
  });

  assert.equal(menu.modal, 'true');
  assert.equal(menu.expanded, 'true');
  assert.match(menu.switchText, /Сайт компании/u);
  assert.equal(menu.switchOnTop, true, `the site switch is the topmost element at its centre, not ${menu.switchHit}`);
  assert.ok(menu.rows.length >= 3, `the open menu shows its rows: ${JSON.stringify(menu.rows)}`);
  assert.deepEqual(menu.rows.filter((row) => !row.onTop), [], 'every menu row on screen is the topmost element at its centre');

  await page.keyboard.press('Escape');
  await page.waitForFunction(() => {
    const panel = document.querySelector('sf-admin-menu [data-sf-admin-nav-drawer] [role="dialog"]');
    return !panel || panel.getBoundingClientRect().width === 0;
  }, null, { timeout: 5_000 });
  const closed = await page.evaluate(() => ({
    expanded: document.querySelector('sf-admin-menu .sf-admin-nav-menu-button')?.getAttribute('aria-expanded'),
    focusOnButton: document.activeElement === document.querySelector('sf-admin-menu .sf-admin-nav-menu-button'),
  }));
  await page.close();

  assert.deepEqual(closed, { expanded: 'false', focusOnButton: true }, 'Escape closes the drawer and the focus goes back to «Меню»');
  assert.deepEqual(pageErrors, []);
});

// The record workbench opened an empty record panel over the list on load:
// sf-view-properties draws a panel while its element is not hidden, and the
// page's element was neither hidden nor given a record, so a skeleton sat over
// the rows for ever and its «Закрыть» and Escape only asked the page to close
// it, which nothing answered (found 2026-12-14). The probe asks the browser
// what is under a row before and after the panel, and presses everything.
test(`Workbench opens with no record panel, a row opens it, Close and Escape close it (Vite ${mode})`, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.stack || error.message));

  await page.goto(new URL('/workbench.html', appOrigin).href, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    () => document.querySelector('#solutions sf-view-table')?.getTableData?.().rows?.length > 0
      && customElements.get('sf-view-properties'),
    null,
    { timeout: 20_000 },
  );

  const row = page.locator('#solutions-table').getByText('SIMAI: Платежи №178').first();
  const panelState = () => page.evaluate(() => {
    const panel = document.querySelector('#record');
    const drawn = [...document.querySelectorAll('[data-sf-drawer-panel]')]
      .some((node) => getComputedStyle(node).visibility === 'visible' && node.getBoundingClientRect().width > 0);
    return { hidden: panel?.hidden ?? null, state: panel?.getAttribute('data-state') ?? null, drawn };
  });
  // What a press in the middle of the row would land on.
  const rowReachable = () => row.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return Boolean(hit && (node === hit || node.contains(hit) || hit.contains(node)));
  });
  const waitClosed = () => page.waitForFunction(() => document.querySelector('#record')?.hidden === true, null, { timeout: 5_000 });
  const openRecord = async () => {
    await row.click();
    await page.waitForFunction(() => {
      const panel = document.querySelector('#record');
      return panel && !panel.hidden && panel.getAttribute('data-state') === 'ready';
    }, null, { timeout: 10_000 });
  };

  await page.waitForTimeout(500);
  const onLoad = await panelState();
  assert.equal(onLoad.hidden, true, 'the record panel starts hidden');
  assert.equal(onLoad.drawn, false, 'no record panel is drawn on load');
  assert.equal(await rowReachable(), true, 'the row is pressable on load');

  await openRecord();
  assert.equal((await panelState()).drawn, true, 'a row press draws the record panel');

  await page.getByRole('button', { name: 'Закрыть' }).click();
  await waitClosed();
  await page.waitForTimeout(400);
  assert.equal((await panelState()).drawn, false, '«Закрыть» closes the panel');
  assert.equal(await rowReachable(), true, 'the row is pressable after «Закрыть»');

  await openRecord();
  await page.keyboard.press('Escape');
  await waitClosed();
  await page.waitForTimeout(400);
  assert.equal((await panelState()).drawn, false, 'Escape closes the panel');
  assert.equal(await rowReachable(), true, 'the row is pressable after Escape');

  await page.close();
  assert.deepEqual(pageErrors, []);
});
