#!/usr/bin/env node
// Usage: node scripts/check-polygon.mjs
//
// Is the polygon still a polygon?
//
// Three questions, and each one has already been answered wrongly here at least
// once:
//
//   1. Does the dataset still use every property type the Framework renders?
//      The old reference used six of fifteen, so nine renderers were shipped
//      without anyone having looked at one. The list of types is read out of the
//      shipped renderer set, so a type added to the Framework makes this fail
//      until the polygon shows it.
//   2. Is every one of those types on screen in the list as well as in the
//      record panel? Two cell renderers drew nothing at all for as long as they
//      had existed, and only a column could show it.
//   3. Does the host answer both ports the way the kits say a host answers?
//      A fixture that answers «applied» to everything is a drawing of a host.
//
// The kits are catalogues rather than scenarios -- two cases for one intent can
// expect different answers from the same input -- so this checks the same three
// things check-port-conformance.mjs does: every intent answered, every declared
// (intent, answer) reachable, and each answer carrying what the kit requires.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createPolygonHost } from '../src/ports/polygon-host.mjs';
import { createTreeHost } from '../src/ports/tree-host.mjs';
import { createNavigationHost } from '../src/ports/navigation-host.mjs';
import { projectRoot } from './runtime-base.mjs';
import { newestKit } from './port-kits.mjs';
import { checkGroupReads } from './group-reads.mjs';
import { checkChangeReasons } from './change-reasons.mjs';

const runtime = resolve(projectRoot, process.env.SIMAI_RUNTIME_ROOT ?? '.runtime');
const dataset = JSON.parse(readFileSync(resolve(projectRoot, 'data/polygon.json'), 'utf8'));
const navigationData = JSON.parse(readFileSync(resolve(projectRoot, 'data/navigation.json'), 'utf8'));
const failures = [];

// ─── 1 and 2: the types ───────────────────────────────────────────────────────

// Read out of the bytes that ship rather than restated here: a list written
// down in this repository would be a list of what somebody remembered.
const rendererSource = join(runtime, 'smart/field-renderers/js/field-renderers.js');
if (!existsSync(rendererSource)) {
  process.stderr.write(`no renderer set under ${rendererSource} — run \`npm run prepare:runtime\` first\n`);
  process.exit(2);
}
const source = readFileSync(rendererSource, 'utf8');
const viewMap = source.match(/VIEW_RENDERERS\s*=\s*\{([^}]*)\}/u);
if (!viewMap) {
  failures.push({ said: 'the shipped renderer set no longer declares VIEW_RENDERERS, so the type list cannot be read from it' });
}
const frameworkTypes = new Set(
  [...(viewMap?.[1] ?? '').matchAll(/([a-z][a-z0-9-]*)\s*:/gu)].map(([, name]) => name),
);

const fieldTypes = new Set((dataset.structure.fields ?? []).map((field) => field.property_type));
const columnTypes = new Set((dataset.structure.list.columns ?? [])
  .map((column) => (dataset.structure.fields ?? []).find((field) => field.key === column.key)?.property_type)
  .filter(Boolean));

for (const type of frameworkTypes) {
  if (!fieldTypes.has(type)) {
    failures.push({ type, said: 'the Framework renders this property type and the polygon has no field of it' });
  }
  if (!columnTypes.has(type)) {
    failures.push({ type, said: 'the polygon has a field of this type and no column of it, so its cell renderer is not on screen' });
  }
}
for (const type of fieldTypes) {
  if (!frameworkTypes.has(type)) {
    failures.push({ type, said: "the polygon declares this property type and the Framework's renderer set does not know it" });
  }
}

// A type with no value anywhere is a type nobody can look at either.
for (const field of dataset.structure.fields ?? []) {
  const filled = dataset.records.some((record) => {
    const value = record.values?.[field.key];
    return Array.isArray(value) ? value.length > 0 : value !== null && value !== undefined && value !== '';
  });
  if (!filled) {
    failures.push({ field: field.key, said: 'no record carries a value for this field, so nothing renders for it' });
  }
}

// ─── 3: the two ports ─────────────────────────────────────────────────────────

const kitFor = (portId) => {
  const found = newestKit(runtime, portId);
  if (!found) return null;
  const { version, root: kitRoot, manifest } = found;
  // Kept per case, not merged per (intent, answer): since property-view-port
  // 1.14.0 one answer has two shapes -- a group save refused for its errors,
  // and refused to be confirmed first -- and no single answer carries both.
  const required = new Map();
  for (const id of manifest.cases) {
    const path = join(kitRoot, 'cases', `${id}.json`);
    if (!existsSync(path)) continue;
    const testCase = JSON.parse(readFileSync(path, 'utf8'));
    // Since property-view-port 1.22.1 a case may allow more than one answer
    // (a save over a moved revision is refused or conflict): it is listed
    // under each, and reaching any one of them reaches the case.
    for (const answer of [testCase.then.answer].flat()) {
      const key = `${testCase.when.intent}|${answer}`;
      const cases = required.get(key) ?? [];
      cases.push({ case: id, keys: new Set(testCase.then.answer_must_include ?? []) });
      required.set(key, cases);
    }
  }
  return { version, manifest, required };
};

const TREE = ['tree', 'tree-move', 'row-actions'];
const ALL_LIST = ['row-actions', 'saved-views', 'shared-saved-views', 'shared-column-settings', 'bulk-under-filter', 'count-on-request', 'create-record', 'personal-column-settings'];
const ALL_PANEL = ['field-options', 'field-upload', 'view-settings', 'shared-view-settings', 'record-open'];
// Port 1.15.0: reading one group at a time is a capability. The rows that read
// a group announce it and the row that shows its absence does not.
const GROUPS_PANEL = [...ALL_PANEL, 'group-load'];
const collection = dataset.structure.structure_id;
const editable = dataset.records.find((record) => record.editable !== false);
const locked = dataset.records.find((record) => record.editable === false);

// How this polygon reaches each answer. The inputs are its own, because the kit
// does not carry them: a kit that named a forbidden id would be a test of one
// host rather than a statement about all of them.
const listReaches = [
  ['query.change', 'applied', ALL_LIST, 'default', { sequence: 1, query: { page: 1 } }],
  ['query.change', 'unavailable', ALL_LIST, 'unavailable', { sequence: 1, query: { page: 1 } }],
  ['query.change', 'refused', ALL_LIST, 'forbidden', { sequence: 1, query: { page: 1 } }],
  ['query.count', 'applied', ALL_LIST, 'default', { query: {} }],
  ['query.count', 'unavailable', [], 'default', { query: {} }],
  ['record.open', 'applied', ALL_LIST, 'default', { record_id: editable?.record_id }],
  ['record.open', 'refused', ALL_LIST, 'default', { record_id: 'no-such-record' }],
  ['record.mutate', 'applied', ALL_LIST, 'default', { action_id: 'edit', record_ids: [editable?.record_id], revisions: {} }],
  ['record.mutate', 'conflict', ALL_LIST, 'default', { action_id: 'edit', record_ids: [editable?.record_id], revisions: { [editable?.record_id]: 'stale' } }],
  ['record.mutate', 'refused', ALL_LIST, 'default', { action_id: 'edit', record_ids: [locked?.record_id], revisions: {} }],
  ['record.mutate', 'unavailable', [], 'default', { action_id: 'edit', record_ids: [editable?.record_id] }],
  ['bulk.apply_selected', 'applied', ALL_LIST, 'default', { action_id: 'publish', record_ids: [editable?.record_id] }],
  ['bulk.apply_selected', 'conflict', ALL_LIST, 'default', { action_id: 'publish', record_ids: [editable?.record_id], revisions: { [editable?.record_id]: 'stale' } }],
  ['bulk.apply_selected', 'refused', ALL_LIST, 'default', { action_id: 'publish', record_ids: ['no-such-record'] }],
  ['bulk.apply_under_filter', 'applied', ALL_LIST, 'default', { action_id: 'publish', filters: {} }],
  ['bulk.apply_under_filter', 'conflict', ALL_LIST, 'default', { action_id: 'publish', filters: {}, confirmed_total: 1 }],
  ['bulk.apply_under_filter', 'unavailable', [], 'default', { action_id: 'publish', filters: {} }],
  ['view.create_record', 'applied', ALL_LIST, 'default', { kind: collection }],
  ['view.create_record', 'refused', ALL_LIST, 'default', { kind: 'something.else' }],
  ['view.create_record', 'unavailable', ['row-actions'], 'default', { kind: collection }],
  ['settings.save_personal', 'unavailable', ['row-actions'], 'default', { columnSettings: {}, base_revision: 'personal-1' }],
  ['settings.save_personal', 'applied', ALL_LIST, 'default', { columnSettings: {}, base_revision: 'personal-1' }],
  ['settings.save_personal', 'conflict', ALL_LIST, 'default', { columnSettings: {}, base_revision: 'personal-9' }],
  ['settings.save_shared', 'applied', ALL_LIST, 'default', { columnSettings: {}, base_revision: 'shared-1', target: 'shared' }],
  ['settings.save_shared', 'unavailable', ['row-actions'], 'default', { columnSettings: {}, target: 'shared' }],
  // Pinning is a decision for everyone, so the personal layer may not make it.
  ['settings.save_personal', 'refused', ALL_LIST, 'default', { columnSettings: { title: { pinned: true } }, base_revision: 'personal-1' }],
  ['view.open', 'applied', ALL_LIST, 'default', { key: 'view-active', sequence: 2 }],
  ['view.open', 'refused', ALL_LIST, 'default', { key: 'no-such-view' }],
  ['view.open', 'unavailable', [], 'default', { key: 'view-active' }],
  ['view.save', 'applied', ALL_LIST, 'default', { key: 'view-active', base_revision: 'v1', label: 'В работе' }],
  ['view.save', 'conflict', ALL_LIST, 'default', { key: 'view-active', revision: 'v9' }],
  ['view.save', 'unavailable', [], 'default', { key: 'view-active' }],
  // Port 1.16.0: the polygon's own system view is not written through the
  // port, and the person's view state with personal-preferences: sent with
  // the first answer, merged against its revision, a conflict on an old one,
  // and never asked without the capability.
  ['view.save', 'refused', ALL_LIST, 'default', { key: 'view-all', label: 'Все решения', revision: 'v1', query: { filters: { status: { operator: 'in', values: ['active'] } } } },
    undefined, 'system-view-is-not-written'],
  ['query.change', 'applied', [...ALL_LIST, 'personal-preferences'], 'default', { sequence: 1, query: { page: 1, per_page: 20 } },
    undefined, 'preferences-come-with-the-first-answer'],
  ['preferences.save', 'applied', [...ALL_LIST, 'personal-preferences'], 'default', { preferences: { view_zone: 'closed' }, base_revision: 'p1' },
    undefined, 'preferences-save-merges-the-changed-fields'],
  ['preferences.save', 'conflict', [...ALL_LIST, 'personal-preferences'], 'default', { preferences: { page_size: 100 }, base_revision: 'p0' },
    undefined, 'preferences-save-conflict'],
  ['preferences.save', 'unavailable', ALL_LIST, 'default', { preferences: { page_size: 20 }, base_revision: 'p1' },
    undefined, 'preferences-without-the-capability-stay-in-the-browser'],
  ['view.save_shared', 'applied', ALL_LIST, 'default', { key: 'view-active', revision: 'v1', target: 'shared' }],
  ['view.save_shared', 'unavailable', ['saved-views'], 'default', { key: 'view-active', target: 'shared' }],
  ['view.delete', 'applied', ALL_LIST, 'default', { key: 'view-mine' }],
  ['view.delete', 'refused', ALL_LIST, 'default', { key: 'no-such-view' }],
  ['view.delete', 'unavailable', [], 'default', { key: 'view-mine' }],
  ['list.open', 'applied', ALL_LIST, 'default', {}],
  // Port 1.11.0: a boolean written in its cell, one confirmed first, and an
  // order written against a stale revision.
  ['record.set', 'applied', [...ALL_LIST, 'inline-edit'], 'default', { record_id: editable?.record_id, key: 'deprecated', value: true, revision: editable?.revision }],
  ['record.set', 'refused', [...ALL_LIST, 'inline-edit'], 'default', { record_id: editable?.record_id, key: 'public', value: true, revision: editable?.revision }],
  ['record.reorder', 'conflict', [...ALL_LIST, 'row-reorder'], 'default', { record_ids: [editable?.record_id], before: null, revision: 'o9' }],
  // The tree (port 1.8.0), answered by the site-pages host: a level, the
  // places a page may go, a move it did not offer, a stale move, and a move a
  // host without revisions confirms first.
  ['tree.expand', 'applied', TREE, 'default', { id: 'about', cursor: null, sequence: 2 }],
  ['node.targets', 'applied', TREE, 'default', { id: 'about' }],
  ['node.move', 'refused', TREE, 'confirm', { id: 'team', parent: null, index: null }],
  ['node.move', 'conflict', TREE, 'default', { id: 'about', parent: null, index: 0, revision: 'r9' }],
  // Port 1.17.0: a host that asks why a page moves. The confirmation offers
  // the reason field; raised again with the digest and a reason, the move is
  // applied and the host keeps the reason with the page.
  ['node.move', 'refused', TREE, 'reason', { id: 'team', parent: null, index: null },
    undefined, 'confirm-may-ask-a-reason'],
  ['node.move', 'applied', TREE, 'reason', { id: 'team', parent: null, index: null, confirm: 'move:team:root:end', reason: 'Раздел переезжает на верхний уровень' },
    undefined, 'confirmed-write-carries-the-reason'],
];

const panelReaches = [
  ['record.load', 'applied', ALL_PANEL, 'default', { record_id: editable?.record_id, collection }],
  ['record.load', 'refused', ALL_PANEL, 'default', { record_id: 'no-such-record', collection }],
  ['record.load', 'unavailable', ALL_PANEL, 'unavailable', { record_id: editable?.record_id, collection }],
  ['group.save', 'applied', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, section: 'main', group: 'main', values: { title: 'Новое название' }, revision: editable?.revision }],
  ['group.save', 'conflict', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, section: 'main', group: 'main', values: { title: 'Новое' }, revision: 'stale' }],
  ['group.save', 'refused', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, section: 'main', group: 'main', values: { title: '   ' }, revision: editable?.revision }],
  ['field.options', 'applied', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, field: 'section', search: '' }],
  ['field.options', 'refused', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, field: 'no-such-field' }],
  ['field.options', 'unavailable', [], 'default', { record_id: editable?.record_id, collection, field: 'section' }],
  ['field.upload', 'applied', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, field: 'cover', file: { name: 'a.pdf', size: 1024 } }],
  ['field.upload', 'refused', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, field: 'cover', file: { name: 'big.bin', size: 1024 * 1024 * 1024 } }],
  ['record.open', 'applied', ALL_PANEL, 'default', { record_id: editable?.record_id, collection }],
  ['record.load', 'applied', ALL_PANEL, 'default', { record_id: null, collection, mode: 'create' }],
  // A new record filled as an existing one is, so every required field has a value.
  ['record.create', 'applied', ALL_PANEL, 'default', { collection, values: { ...(editable?.values ?? {}), title: 'Новая запись' } }],
  ['record.create', 'refused', ALL_PANEL, 'default', { collection, values: {} }],
  ['record.save', 'applied', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, values: { title: 'Новое название' }, revision: editable?.revision }],
  ['record.save', 'conflict', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, values: { title: 'Новое' }, revision: 'stale' }],
  // Port 1.14.0: changing the licence is confirmed first, and a digest that
  // no longer matches is asked again rather than applied.
  ['group.save', 'refused', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, section: 'main', group: 'main', values: { licence: { value: 'lic-trial', label: 'Пробная, 30 дней' } }, revision: editable?.revision },
    undefined, 'group-save-may-ask-for-a-confirmation'],
  ['group.save', 'refused', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, section: 'main', group: 'main', values: { licence: { value: 'lic-trial', label: 'Пробная, 30 дней' } }, revision: editable?.revision, confirm: 'c0ffee' },
    undefined, 'a-stale-confirmation-is-asked-again'],
  ['record.save', 'refused', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, values: { licence: { value: 'lic-trial', label: 'Пробная, 30 дней' } }, revision: editable?.revision },
    undefined, 'save-may-ask-for-a-confirmation'],
  ['view.profile', 'applied', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, profile: 'expert' }],
  ['view.profile', 'refused', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, profile: 'no-such-profile' }],
  ['view.profile', 'unavailable', [], 'default', { record_id: editable?.record_id, collection, profile: 'expert' }],
  ['view.create', 'applied', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, label: 'Для продаж', shared: true }],
  ['view.create', 'refused', ['view-settings'], 'default', { record_id: editable?.record_id, collection, label: 'Для всех', shared: true }],
  ['view.rename', 'applied', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, profile: 'expert', label: 'Экспертный режим' }],
  ['view.delete', 'applied', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, profile: 'mine' }],
  ['view.save', 'applied', ALL_PANEL, 'default', { record_id: null, collection, target: { kind: 'personal' }, view: {} }],
  ['view.save', 'conflict', ALL_PANEL, 'default', { record_id: null, collection, target: { kind: 'personal', revision: 'v-old' }, view: {} }],
  ['view.save', 'refused', ['view-settings'], 'default', { record_id: null, collection, target: { kind: 'shared' }, view: {} }],
  ['view.save', 'unavailable', [], 'default', { record_id: null, collection, target: { kind: 'personal' }, view: {} }],
  ['view.reset', 'applied', ALL_PANEL, 'default', { record_id: null, collection }],
  // The last shared view stays: a scope with none has nothing for a person who
  // has made none of their own. Reached by standing the panel up with one,
  // which no sequence of calls on the default list arrives at.
  ['view.delete', 'refused', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, profile: 'only' },
    [{ id: 'only', label: 'Общий', shared: true }]],
  // Port 1.15.0: one group at a time. The structure's sections are «main»
  // (groups «main», «numbers») and «look» («visual»), and so on; a group it
  // does not hold is refused, never drawn empty. A row's eighth place is the
  // calls raised on the same host first, for the cases the kit states as a
  // sequence (`when.after`).
  ['group.load', 'applied', GROUPS_PANEL, 'default', { record_id: editable?.record_id, collection, section: 'look', group: 'visual', reason: 'started' },
    undefined, 'group-load-applied-carries-the-group-and-the-revision'],
  ['group.load', 'applied', GROUPS_PANEL, 'default', { record_id: editable?.record_id, collection, section: 'main', group: 'main', reason: 'connected' },
    undefined, 'group-load-revision-is-the-records',
    [['group.load', { record_id: editable?.record_id, collection, section: 'main', group: 'numbers', reason: 'started' }]]],
  ['group.load', 'applied', GROUPS_PANEL, 'default', { record_id: editable?.record_id, collection, group: null, reason: 'connected' },
    undefined, 'group-load-without-a-group-answers-the-first'],
  ['group.load', 'refused', GROUPS_PANEL, 'default', { record_id: editable?.record_id, collection, group: 'no-such-group', reason: 'requested' },
    undefined, 'group-load-unknown-group-is-refused'],
  ['group.load', 'unavailable', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, section: 'main', group: 'main', reason: 'started' },
    undefined, 'group-load-without-the-capability'],
  // Read «Основное», then «Числа» saved at the same revision moves the record
  // on: «Основное» sent at the revision its read gave is the conflict, and
  // the answer names the new one.
  ['group.save', 'conflict', GROUPS_PANEL, 'default', { record_id: editable?.record_id, collection, section: 'main', group: 'main', values: { title: 'Новое' }, revision: editable?.revision },
    undefined, 'group-save-after-group-load-stale-is-a-conflict',
    [['group.load', { record_id: editable?.record_id, collection, section: 'main', group: 'main', reason: 'started' }],
      ['group.save', { record_id: editable?.record_id, collection, section: 'main', group: 'numbers', values: { priority: 3 }, revision: editable?.revision }]]],
  // Port 1.21.0: a host like Larena's refuses a save over a moved revision
  // with revision_moved and the current revision, nothing written.
  ['group.save', 'refused', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, section: 'main', group: 'main', values: { title: 'Новое' }, revision: 'stale' },
    { movedRefusal: true }, 'group-save-revision-moved-is-a-conflict'],
  // The history a page at a time (the password always sealed, the budget by
  // the reader's rights here), and the neighbours over the list's own query.
  ['record.history', 'applied', [...ALL_PANEL, 'record-history'], 'default', { record_id: editable?.record_id, collection, cursor: null, kinds: null, limit: 2 },
    undefined, 'history-is-a-page-newest-first'],
  ['record.history', 'applied', [...ALL_PANEL, 'record-history'], 'default', { record_id: editable?.record_id, collection, cursor: null, kinds: ['update'] },
    { sealed: ['budget'] }, 'history-names-a-sealed-field-without-values'],
  ['record.history', 'unavailable', ALL_PANEL, 'default', { record_id: editable?.record_id, collection, cursor: null },
    undefined, 'history-without-the-capability'],
  ['record.neighbours', 'applied', [...ALL_PANEL, 'record-neighbours'], 'default', { record_id: editable?.record_id, collection, query: { sort: [{ key: 'title', direction: 'asc' }], include_archived: false } },
    undefined, 'neighbours-name-the-previous-and-the-next'],
  ['record.neighbours', 'unavailable', ALL_PANEL, 'default', { record_id: editable?.record_id, collection },
    undefined, 'neighbours-without-the-capability'],
  // Port 1.22.0: the personal layer published for everyone, and a lock,
  // against the fresh panel's revisions.
  ['view.publish', 'applied', ALL_PANEL, 'default', { record_id: null, collection, profile: 'default', personal_revision: 'personal-1', shared_revision: 'shared-1' },
    undefined, 'view-publish-merges-personal-into-shared'],
  ['view.publish', 'conflict', ALL_PANEL, 'default', { record_id: null, collection, profile: 'default', personal_revision: 'personal-1', shared_revision: 'shared-0' },
    undefined, 'view-publish-against-a-newer-shared-layer-is-a-conflict'],
  ['view.lock', 'applied', ALL_PANEL, 'default', { record_id: null, collection, profile: 'default', path: 'fields.status.hidden', locked: true, revision: 'shared-1' },
    undefined, 'view-lock-answers-the-locked-paths'],
  // Port 1.23.0: the reason a change is made with, behind change-reason; a
  // history whose events carry their reasons, and a record that keeps none;
  // a delete confirmed first, its summary naming the record.
  ['group.save', 'applied', [...ALL_PANEL, 'change-reason'], 'default', { record_id: editable?.record_id, collection, section: 'main', group: 'main', values: { title: 'Новое название' }, revision: editable?.revision, reason: 'Название по договору' },
    { changeReason: { required: false, max_length: 500, hint: 'Например: условия договора' } }, 'reason-is-sent-only-with-the-capability'],
  ['group.save', 'refused', [...ALL_PANEL, 'change-reason'], 'default', { record_id: editable?.record_id, collection, section: 'main', group: 'main', values: { title: 'Новое название' }, revision: editable?.revision },
    { changeReason: { required: true, max_length: 500 } }, 'reason-required-keeps-the-entries'],
  ['record.history', 'applied', [...ALL_PANEL, 'record-history', 'change-reason'], 'default', { record_id: editable?.record_id, collection, limit: 20 },
    undefined, 'history-event-carries-its-reason'],
  ['record.history', 'unavailable', [...ALL_PANEL, 'record-history'], 'default', { record_id: editable?.record_id, collection, limit: 20 },
    { historyOffered: false }, 'history-not-offered-hides-the-entry'],
  ['record.delete', 'refused', [...ALL_PANEL, 'change-reason'], 'default', { record_id: editable?.record_id, collection, revision: editable?.revision },
    undefined, 'delete-may-ask-for-a-confirmation'],
];

const drive = async (label, kit, reaches, build) => {
  if (!kit) {
    failures.push({ port: label, said: 'no conformance kit for this port under the pinned runtime' });
    return { reached: 0, declared: 0 };
  }
  const reached = new Set();
  // A row that names its case answers for that case alone; a row that names
  // none answers for every case of its (intent, answer) that no row names.
  const named = new Set(reaches.map((row) => row[6]).filter(Boolean));
  const casesFor = (key, name) => (kit.required.get(key) ?? [])
    .filter((entry) => (name ? entry.case === name : !named.has(entry.case)));
  for (const [intent, answer, capabilities, scenario, payload, profiles, caseName, before] of reaches) {
    const key = `${intent}|${answer}`;
    let given;
    try {
      const host = build({ capabilities, scenario, profiles });
      for (const [earlier, earlierPayload] of before ?? []) await host.raise(earlier, earlierPayload);
      given = await host.raise(intent, payload);
    } catch (error) {
      failures.push({ port: label, intent, answer, said: `raised ${String(error?.message ?? error).slice(0, 140)}` });
      continue;
    }
    if (given?.answer !== answer) {
      failures.push({ port: label, intent, expected: answer, got: given?.answer ?? null, said: 'the polygon cannot reach that answer' });
      continue;
    }
    for (const entry of casesFor(key, caseName)) {
      reached.add(entry.case);
      for (const name of entry.keys) {
        if (!(name in given)) {
          failures.push({ port: label, intent, answer, said: `the answer carries no ${name}`, case: entry.case });
        }
      }
    }
  }
  const declared = new Set();
  const unreached = new Map();
  for (const [key, cases] of kit.required) {
    for (const entry of cases) {
      declared.add(entry.case);
      if (reached.has(entry.case)) continue;
      const [intent, answer] = key.split('|');
      const gap = unreached.get(entry.case) ?? { intent, answers: [] };
      gap.answers.push(answer);
      unreached.set(entry.case, gap);
    }
  }
  for (const [name, { intent, answers }] of unreached) {
    failures.push({ port: label, intent, answer: answers.join(','), said: 'the kit declares this answer and the polygon reaches no case for it', case: name });
  }
  return { reached: reached.size, declared: declared.size };
};

const ALL_NAV = ['favourites', 'menu-profiles', 'notifications', 'preferences', 'search', 'sign-out', 'site-switch'];
const without = (name) => ALL_NAV.filter((capability) => capability !== name);
const emptyLayout = { schema_version: 1, items: {}, own: [] };

// How the navigation host reaches each answer. The kit says what the answer
// must carry; which site, profile or right gets there is this polygon's own.
const navigationReaches = [
  ['navigation.load', 'applied', ALL_NAV, 'default', { reason: 'connected', site: null, sequence: 1 }],
  ['navigation.load', 'refused', ALL_NAV, 'default', { reason: 'connected', site: 'no-such-site' }],
  ['navigation.load', 'unavailable', ALL_NAV, 'unavailable', { reason: 'connected', site: null }],
  ['item.open', 'applied', ALL_NAV, 'default', { key: 'data.catalog', href: '/admin/data/catalog' }],
  ['item.open', 'refused', ALL_NAV, 'default', { key: 'no-such-row' }],
  ['site.switch', 'applied', ALL_NAV, 'default', { site: 'shop.simai.ru', sequence: 4 }],
  ['site.switch', 'refused', ALL_NAV, 'default', { site: 'no-such-site' }],
  ['site.switch', 'unavailable', without('site-switch'), 'default', { site: 'shop.simai.ru' }],
  ['sites.search', 'applied', ALL_NAV, 'default', { query: '', cursor: null }],
  ['search.query', 'applied', ALL_NAV, 'default', { query: 'катал', sequence: 2 }],
  ['search.query', 'unavailable', without('search'), 'default', { query: 'x' }],
  ['search.choose', 'applied', ALL_NAV, 'default', { group: 'go', key: 'data.catalog' }],
  ['favourite.toggle', 'applied', ALL_NAV, 'default', { key: 'data.news', on: true }],
  ['favourite.toggle', 'refused', ALL_NAV, 'default', { key: 'no-such-row', on: true }],
  ['favourite.toggle', 'applied', ALL_NAV, 'default', { key: 'record:catalog:r-001', on: true, label: 'SIMAI: Платежи №100', icon: 'inventory_2', href: '/admin/data/catalog?record=r-001' }],
  ['view.profile', 'applied', ALL_NAV, 'default', { profile: 'expert' }],
  ['view.profile', 'refused', ALL_NAV, 'default', { profile: 'no-such-profile' }],
  ['view.create', 'applied', ALL_NAV, 'default', { label: 'Для контент-менеджеров', shared: true, from: 'regular' }],
  // Making a shared profile is an administrator's; an editor is refused.
  ['view.create', 'refused', ALL_NAV, 'editor', { label: 'Для всех', shared: true, from: 'regular' }],
  ['view.rename', 'applied', ALL_NAV, 'default', { profile: 'expert', label: 'Экспертный режим' }],
  ['view.delete', 'applied', ALL_NAV, 'default', { profile: 'personal' }],
  // The last shared profile stays; reached by standing the host up with one.
  ['view.delete', 'refused', ALL_NAV, 'one-shared', { profile: 'only' }],
  ['view.save', 'applied', ALL_NAV, 'default', { profile: 'personal', revision: 'p1', layout: emptyLayout }],
  ['view.save', 'conflict', ALL_NAV, 'default', { profile: 'regular', revision: 'stale', layout: emptyLayout }],
  ['view.save', 'refused', ALL_NAV, 'editor', { profile: 'regular', revision: 'r1', layout: emptyLayout }],
  ['view.save', 'unavailable', without('menu-profiles'), 'default', { profile: 'personal', revision: 'p1', layout: emptyLayout }],
  ['view.reset', 'applied', ALL_NAV, 'default', { profile: 'personal', revision: 'p1' }],
  ['preference.theme', 'applied', ALL_NAV, 'default', { theme: 'dark' }],
  ['preference.language', 'applied', ALL_NAV, 'default', { language: 'en' }],
  ['preference.language', 'refused', ALL_NAV, 'default', { language: 'xx' }],
  ['preference.compact', 'applied', ALL_NAV, 'default', { compact: true }],
  ['notifications.load', 'applied', ALL_NAV, 'default', { cursor: null }],
  ['notifications.load', 'unavailable', without('notifications'), 'default', { cursor: null }],
  ['notifications.read', 'applied', ALL_NAV, 'default', { all: true }],
  ['session.sign-out', 'applied', ALL_NAV, 'default', {}],
  // Port 1.2.0: background activity, offered by a host stood up with it.
  ['activity.load', 'applied', [...ALL_NAV, 'activity'], 'default', {}],
  ['activity.retry', 'applied', [...ALL_NAV, 'activity'], 'default', { id: 'r2' }],
  ['activity.cancel', 'applied', [...ALL_NAV, 'activity'], 'default', { id: 'r1' }],
  ['activity.load', 'unavailable', ALL_NAV, 'default', {}],
];

const listKit = kitFor('simai.dataview-port');
const panelKit = kitFor('simai.property-view-port');
const navigationKit = kitFor('simai.admin-navigation-port');

const list = await drive('simai.dataview-port', listKit, listReaches,
  ({ capabilities, scenario }) => (capabilities.includes('tree')
    ? createTreeHost({ capabilities, scenario })
    : createPolygonHost({ dataset, capabilities, scenario })));
// A row's sixth place is the panel's starting profiles, or an object of the
// panel's other options (sealed fields, a host that refuses revision_moved).
const panel = await drive('simai.property-view-port', panelKit, panelReaches,
  ({ capabilities, scenario, profiles }) => createPolygonHost({ dataset, scenario })
    .propertyView({ capabilities, ...(Array.isArray(profiles) ? { profiles } : (profiles ?? {})) }));
const navigation = await drive('simai.admin-navigation-port', navigationKit, navigationReaches,
  ({ capabilities, scenario }) => createNavigationHost({ data: navigationData, capabilities, scenario }));

// The numbers, not only the keys: every group read answers the record's
// revision and a conflict names the current one (port 1.15.0). Only when the
// pinned kit carries group.load at all.
if (panelKit?.required.has('group.load|applied')) {
  const groupFailures = await checkGroupReads(
    createPolygonHost({ dataset, scenario: 'default' }).propertyView({ capabilities: GROUPS_PANEL }),
    {
      record_id: editable?.record_id,
      collection,
      first: [dataset.structure.sections[0].key, dataset.structure.sections[0].groups[0].key],
      other: ['main', 'numbers', { priority: 3 }],
    },
  );
  failures.push(...groupFailures.map((failure) => ({ port: 'simai.property-view-port', ...failure })));
}

// The reason a change is made with (port 1.23.0): the values, not only the
// keys -- the reason that goes in is the one the history gives back, a refused
// save writes nothing, and the panel's delete is confirmed first.
if ([...(panelKit?.required.values() ?? [])].flat().some((entry) => entry.case === 'reason-required-keeps-the-entries')) {
  const reasonFailures = await checkChangeReasons(
    (options) => createPolygonHost({ dataset, scenario: 'default' }).propertyView(options),
    {
      record_id: editable?.record_id,
      collection,
      capabilities: ALL_PANEL,
      save: ['main', 'main', { title: 'Новое название' }],
    },
  );
  failures.push(...reasonFailures.map((failure) => ({ port: 'simai.property-view-port', ...failure })));
}

// ─── 4: a delete is asked first ───────────────────────────────────────────────
//
// The real Larena host refuses the first delete with `confirm_required` and
// applies the second call that carries the digest. A polygon that deleted in one
// step never showed the confirmation the data view draws between the two.
const deleteAsksFirst = await (async () => {
  const host = createPolygonHost({ dataset, capabilities: ALL_LIST, scenario: 'default' });
  const target = host.records.find((item) => item.editable !== false && (item.actions ?? []).includes('delete'));
  if (!target) return { said: 'no deletable record in the dataset' };
  const payload = { action_id: 'delete', record_ids: [target.record_id], revisions: {} };
  const first = await host.raise('record.mutate', payload);
  const digest = first?.data?.confirm?.digest;
  if (first?.answer !== 'refused' || first?.reason !== 'confirm_required' || !digest
    || first?.data?.confirm?.summary !== 'Запись будет удалена.') {
    return { said: 'the first delete is not refused with confirm_required, a digest and «Запись будет удалена.»', first };
  }
  if (!host.records.some((item) => item.record_id === target.record_id)) {
    return { said: 'the record went on the first call, before anyone confirmed' };
  }
  const wrong = await host.raise('record.mutate', { ...payload, confirm: `${digest}x` });
  if (wrong?.answer !== 'refused' || wrong?.reason !== 'confirm_required') {
    return { said: 'a digest that is not the one given was accepted', wrong };
  }
  const second = await host.raise('record.mutate', { ...payload, confirm: digest });
  if (second?.answer !== 'applied' || host.records.some((item) => item.record_id === target.record_id)) {
    return { said: 'the confirmed delete did not apply', second };
  }
  return null;
})();
if (deleteAsksFirst) failures.push({ intent: 'record.mutate', action: 'delete', ...deleteAsksFirst });

// ─── 5: the person's view state (dataview-port 1.16.0) ───────────────────────
//
// The values, not only the answers: the first answer to query.change carries
// the layer and the next one does not, a save merges only what it names (null
// removes), and a conflict names the current revision.
const preferencesHold = await (async () => {
  if (!listKit?.required.has('preferences.save|applied')) return null;
  const host = createPolygonHost({ dataset, capabilities: [...ALL_LIST, 'personal-preferences'], scenario: 'default' });
  const first = await host.raise('query.change', { sequence: 1, query: { page: 1 } });
  if (first?.data?.preferences?.revision !== 'p1') return { said: 'the first answer carries no preferences at revision p1', first: first?.data?.preferences };
  const second = await host.raise('query.change', { sequence: 2, query: { page: 1 } });
  if (second?.data && 'preferences' in second.data) return { said: 'a later answer carries the preferences again' };
  const sized = await host.raise('preferences.save', { preferences: { page_size: 50, view_zone: 'open' }, base_revision: 'p1' });
  const closed = await host.raise('preferences.save', { preferences: { view_zone: null }, base_revision: sized?.data?.preferences?.revision });
  const layer = closed?.data?.preferences ?? {};
  if (layer.page_size !== 50 || 'view_zone' in layer || layer.revision !== 'p3') {
    return { said: 'a save does not merge what it names (null removes) against the revision', layer };
  }
  const stale = await host.raise('preferences.save', { preferences: { page_size: 100 }, base_revision: 'p1' });
  if (stale?.answer !== 'conflict' || stale?.current_revision !== 'p3') return { said: 'a stale save is not a conflict naming p3', stale };
  return null;
})();
if (preferencesHold) failures.push({ port: 'simai.dataview-port', intent: 'preferences.save', ...preferencesHold });

process.stdout.write(`${JSON.stringify({
  schema: 'ui-admin.polygon.v1',
  records: dataset.records.length,
  fields: dataset.structure.fields.length,
  types: { framework: frameworkTypes.size, inFields: fieldTypes.size, inColumns: columnTypes.size },
  ports: {
    'simai.dataview-port': { version: listKit?.version ?? null, ...list },
    'simai.property-view-port': { version: panelKit?.version ?? null, ...panel },
    'simai.admin-navigation-port': { version: navigationKit?.version ?? null, ...navigation },
  },
  status: failures.length ? 'fail' : 'pass',
  failures,
}, null, 2)}\n`);

if (failures.length) process.exit(1);
