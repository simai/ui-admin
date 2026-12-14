// The record panel's host, as the port declares one (simai.property-view-port
// 1.15.0: it reads one group at a time when asked to, behind `group-load`;
// 1.21.0: the history and the neighbours behind `record-history` and
// `record-neighbours`, and a save over a moved revision refused
// `revision_moved`; 1.22.0: view.publish and view.lock; 1.23.0: the reason a
// change is made with, behind `change-reason`, a delete confirmed first, and
// a record that has no history said `not-offered`).
//
// This is a reference, so the data is a fixture — but the ANSWERS are the port's
// own, because that is the only part a consumer can copy. The Framework ships a
// conformance kit with the port (simai.composite.host-port.conformance.v1, 28
// cases), and this host is driven through it by
// scripts/check-port-conformance.mjs: a fixture that answered «applied» to
// everything would be a drawing of a host, and the first consumer to meet a
// refusal would have nothing to copy (owner, 2026-10-09).
//
// Plain JavaScript rather than TypeScript so the page and the conformance
// runner can import the same module without a build step between them.

import {
  changeReasonOf, emptyLayer, historyChange, historyPage, lockPath, neighboursIn, publishLayers, readReason, seedHistory,
} from './property-view-extras.mjs';

const copy = (value) => JSON.parse(JSON.stringify(value));

export const RECORD = {
  record_id: 'r-1',
  collection: 'admin.solutions',
  revision: 7,
  // What this person may do with the record (port 1.12.0): change its fields.
  actions: ['record.edit'],
  label: 'SIMAI: Платежи №178',
  sections: [
    {
      key: 'main',
      label: 'Общее',
      groups: [
        {
          key: 'main',
          label: 'Основное',
          columns: 2,
          fields: [
            { key: 'code', label: 'Код решения', propertyType: 'string', value: 'simai.payments', width: 'half', required: true },
            { key: 'title', label: 'Название', propertyType: 'string', value: 'SIMAI: Платежи №178', width: 'half', required: true },
            { key: 'section', label: 'Раздел', propertyType: 'record', width: 'half',
              value: { value: 'sec-1', label: 'Платежи и биллинг', href: '/workbench.html' } },
            { key: 'status', label: 'Статус', propertyType: 'choice', width: 'half', value: 'active',
              options: [
                { value: 'active', label: 'В работе' },
                { value: 'done', label: 'Готово' },
                { value: 'frozen', label: 'Заморожено' },
              ] },
            { key: 'summary', label: 'Описание', propertyType: 'text', width: 'full',
              value: 'Приём платежей, возвраты и сверка с банком.' },
          ],
        },
        {
          key: 'dates',
          label: 'Сроки',
          columns: 2,
          fields: [
            { key: 'released', label: 'Выпущено', propertyType: 'date', value: '2026-09-18', width: 'half' },
            { key: 'public', label: 'Доступно всем', propertyType: 'boolean', value: true, width: 'half' },
          ],
        },
      ],
    },
  ],
};

// Which records this host refuses and which it cannot reach. A host that always
// says yes teaches a consumer nothing about the two answers they will actually
// have to handle.
const FORBIDDEN = /forbidden/;
const UNREACHABLE = /unavailable|missing/;

export const PROFILES = [
  { id: 'default', label: 'Обычный', shared: true },
  { id: 'expert', label: 'Экспертный', shared: true },
  { id: 'mine', label: 'Персональный', shared: false },
];

// `profiles` is here so a caller can stand the host up with a list of its own —
// one shared view, say, which is the state in which removing it is refused and
// which no sequence of calls on the default list reaches.
// `confirms` names the saves this host asks to confirm first (port 1.14.0): a
// real host does it for a save with consequences -- changing a contract's type
// re-prices it -- and a consumer needs a host that does it to copy.
// `sealed` names the fields this reader may not see in the history (a password
// always is), `neighbours` the ids of the view the record was opened from, in
// order, and `movedRefusal` makes a save over a revision that moved refused
// `revision_moved` with the current revision, as Larena answers it, instead of
// `conflict` (port 1.21.0): the component reads both the same way.
// `changeReason` is how the record takes a reason with a write, for a host
// that announces `change-reason` (port 1.23.0): {required, max_length, hint}.
// `historyOffered` false is a record that keeps no history: record.history is
// answered unavailable `not-offered`, and the card removes its entry.
export const NEIGHBOURS = ['r-0', 'r-1', 'r-2'];
export const createPropertyViewHost = ({
  record = RECORD, capabilities = [], profiles = PROFILES, confirms = [],
  sealed = [], neighbours = NEIGHBOURS, movedRefusal = false,
  changeReason = { required: false }, historyOffered = true,
} = {}) => {
  const state = {
    record: copy(record), views: {}, profiles: copy(profiles), profile: copy(profiles)[0]?.id ?? null, next: 4, locked: [],
    deleted: false,
  };
  const layer = (kind) => state.views[kind] ?? { revision: 'v1', view: emptyLayer() };

  // The record's fields as the history names them, and its history so far.
  const historyFields = () => (state.record.sections ?? []).flatMap((section) => (section.groups ?? [])
    .flatMap((group) => (group.fields ?? []).map((field) => ({
      key: field.key, label: field.label, value: field.value,
      sealed: sealed.includes(field.key) || field.propertyType === 'password',
    }))));
  const history = seedHistory(state.record.revision, historyFields(), { reasons: capabilities.includes('change-reason') });
  // A save that wrote something is one event of the record's revision, with
  // the reason it was made with when the person gave one (port 1.23.0).
  const remember = (values, reason = null, kind = 'update') => {
    const changes = historyFields()
      .filter((field) => Object.prototype.hasOwnProperty.call(values, field.key))
      .map((field) => historyChange(field, field.value, values[field.key], field.sealed));
    return () => history.push({
      id: String(state.record.revision), revision: state.record.revision,
      time: new Date().toISOString(), actor: 'Вы', kind, changes, ...(reason ? { reason } : {}),
    });
  };
  // A stale save: conflict, or refused revision_moved by a host that says so.
  const stale = () => (movedRefusal
    ? { answer: 'refused', reason: 'revision_moved', revision: state.record.revision, message: 'Запись изменилась, обновите её' }
    : { answer: 'conflict', reason: 'stale-revision', revision: state.record.revision, message: 'Запись изменилась, обновите её' });

  // The record a read answers with carries the list this host is keeping, not
  // the one the fixture was written with: the list is the host's.
  const answerRecord = () => {
    const answer = copy(state.record);
    // How this record takes a reason (port 1.23.0), only from a host that
    // announces it: the card reads it to draw the field and to ask for it.
    const rule = changeReasonOf(capabilities, changeReason);
    if (rule) answer.change_reason = rule;
    answer.view = {
      ...(answer.view ?? {}), profiles: copy(state.profiles), profile: state.profile,
      ...(state.locked.length ? { locked: [...state.locked] } : {}),
    };
    return answer;
  };
  const asRead = () => ({ answer: 'applied', record: answerRecord() });
  // A write that was applied names the revision it made (port 1.23.0), beside
  // the record as it now stands.
  const asWritten = () => ({ ...asRead(), revision: state.record.revision });

  // A save the host asks about first is refused with confirm_required and a
  // digest of exactly what would be written; the same save re-sent with that
  // digest is applied. The digest covers the values and the revision, so a
  // confirmation given for one save never applies another, and a stale one is
  // asked again with the new digest rather than applied.
  const digestOf = (intent, payload) => {
    const text = JSON.stringify([intent, payload.record_id ?? null, payload.section ?? null, payload.group ?? null, payload.values ?? {}, state.record.revision]);
    let hash = 0x811c9dc5;
    for (let index = 0; index < text.length; index += 1) {
      hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193) >>> 0;
    }
    return hash.toString(16).padStart(8, '0');
  };
  const askFirst = (intent, payload, summary = 'Изменения затронут связанные записи. Сохранить?') => {
    if (!confirms.includes(intent)) return null;
    const digest = digestOf(intent, payload);
    if (payload.confirm === digest) return null;
    return {
      answer: 'refused', reason: 'confirm_required',
      confirm: { digest, summary },
    };
  };

  // The intents that read or write the record itself: once it is deleted,
  // each is refused as a record this host no longer knows.
  const ON_THE_RECORD = new Set(['record.load', 'record.open', 'record.save', 'record.delete', 'group.load', 'group.save', 'record.history']);

  return {
    version: '1.23.0',
    capabilities,

    async raise(intent, payload = {}) {
      const recordId = String(payload.record_id ?? '');

      if (state.deleted && recordId === String(state.record.record_id) && ON_THE_RECORD.has(intent)
          && payload.mode !== 'create') {
        return { answer: 'refused', reason: 'record-unknown', message: 'Запись удалена' };
      }

      // An empty object of the collection for a create (port 1.12.0): the
      // record's own arrangement, every value empty, no id and no revision --
      // so a view arranged once is arranged for creating too.
      if (intent === 'record.load' && payload.mode === 'create') {
        const empty = copy(state.record);
        empty.record_id = null;
        empty.revision = null;
        for (const section of empty.sections ?? []) {
          for (const group of section.groups ?? []) {
            for (const field of group.fields ?? []) field.value = null;
          }
        }
        return { answer: 'applied', record: empty };
      }

      // Making the object: refused with errors keyed by field, or applied with
      // the new id and the object as it now stands.
      if (intent === 'record.create') {
        const values = payload.values ?? {};
        if (!String(values.title ?? '').trim()) {
          return { answer: 'refused', reason: 'validation', errors: { title: 'Название не может быть пустым' } };
        }
        const made = copy(state.record);
        made.record_id = `r-new-${state.next++}`;
        made.revision = 1;
        for (const section of made.sections ?? []) {
          for (const group of section.groups ?? []) {
            for (const field of group.fields ?? []) {
              field.value = Object.prototype.hasOwnProperty.call(values, field.key) ? values[field.key] : null;
            }
          }
        }
        return { answer: 'applied', record_id: made.record_id, record: made };
      }

      // The whole object as one revision, from a surface open all at once.
      if (intent === 'record.save') {
        if (String(payload.revision ?? '') !== String(state.record.revision)) return stale();
        const values = payload.values ?? {};
        if (Object.prototype.hasOwnProperty.call(values, 'title') && !String(values.title ?? '').trim()) {
          return { answer: 'refused', reason: 'validation', errors: { title: 'Название не может быть пустым' } };
        }
        // The reason is read before the confirmation: a card asks for it
        // before it sends (port 1.23.0), so one missing here came from a card
        // that did not read change_reason, and nothing is written.
        const given = readReason(capabilities, changeReason, payload);
        if (given.refusal) return given.refusal;
        const asked = askFirst(intent, payload);
        if (asked) return asked;
        const write = remember(values, given.reason);
        for (const section of state.record.sections ?? []) {
          for (const group of section.groups ?? []) {
            for (const field of group.fields ?? []) {
              if (Object.prototype.hasOwnProperty.call(values, field.key)) field.value = values[field.key];
            }
          }
        }
        state.record.revision += 1;
        write();
        return asWritten();
      }

      // Deleting the record (port 1.23.0): a host that confirms it first
      // refuses the first raise confirm_required, with a summary that names
      // the record and a digest of it at this revision; the same raise with
      // the digest -- and the reason, when the record takes one -- deletes it.
      // A host that never asks deletes on the first raise, as before.
      if (intent === 'record.delete') {
        if (FORBIDDEN.test(recordId)) {
          return { answer: 'refused', reason: 'access-denied', message: 'Нет доступа к записи' };
        }
        if (payload.revision != null && String(payload.revision) !== String(state.record.revision)) {
          return { answer: 'conflict', reason: 'stale-revision', revision: state.record.revision, message: 'Запись изменилась, обновите её' };
        }
        const asked = askFirst(intent, payload, `Запись «${state.record.label}» будет удалена.`);
        if (asked) return asked;
        const given = readReason(capabilities, changeReason, payload);
        if (given.refusal) return given.refusal;
        remember({}, given.reason, 'delete')();
        state.deleted = true;
        return { answer: 'applied', record_id: state.record.record_id };
      }

      if (intent === 'record.load') {
        // An empty arrangement and a refused read look identical on screen
        // unless the refusal is said out loud, and only the second is something
        // a person can act on.
        if (FORBIDDEN.test(recordId)) {
          return { answer: 'refused', reason: 'access-denied', message: 'Нет доступа к записи' };
        }
        if (UNREACHABLE.test(recordId)) {
          return { answer: 'unavailable', reason: 'host-down', message: 'Источник данных недоступен' };
        }
        return asRead();
      }

      // One group of the record (port 1.15.0, capability `group-load`): the
      // head and the arrangement as record.load answers them, every group with
      // its field count, and the fields of the one group asked for. A section
      // nobody opens is then never read -- which is the point for a host whose
      // groups sit in different tables, and why a reference has to show it.
      //
      // The revision is the RECORD's, never the group's. A host that kept one
      // per group would let a save of «Сроки» pass against a state of
      // «Основное» somebody else has since changed: the two groups are one
      // object, and a change to either is a change to it. So both reads below
      // answer state.record.revision, the one record.load answers.
      if (intent === 'group.load') {
        // Not announced, not answered: the component's adapter reads the
        // record once per revision instead and never asks, so an answer here
        // would only hide a component that asked when it should not have.
        if (!capabilities.includes('group-load')) {
          return { answer: 'unavailable', reason: 'capability-not-provided' };
        }
        // The record's own refusals first, with record.load's reasons: a group
        // of a record this person may not read is not «a group not found».
        if (FORBIDDEN.test(recordId)) {
          return { answer: 'refused', reason: 'access-denied', message: 'Нет доступа к записи' };
        }
        if (UNREACHABLE.test(recordId)) {
          return { answer: 'unavailable', reason: 'host-down', message: 'Источник данных недоступен' };
        }
        const read = answerRecord();
        // No section named: group keys are unique in this record, so the key
        // alone finds it. No group named: the one the panel opens on -- the
        // first group of the first section -- because the component knows no
        // arrangement before its first read and must not guess a key.
        const sections = (read.sections ?? [])
          .filter((section) => payload.section == null || section.key === payload.section);
        const wanted = payload.group ?? null;
        let found = null;
        for (const section of sections) {
          const group = (section.groups ?? []).find((item) => wanted === null || item.key === wanted);
          if (group) { found = { section, group }; break; }
        }
        // An empty group drawn for a key the arrangement no longer holds would
        // be a section with nothing in it and no way to tell why; the refusal
        // lets the component read the arrangement again.
        if (!found) {
          return { answer: 'refused', reason: 'unknown-group', message: 'Такой группы в записи нет' };
        }
        // Every other group keeps its place and its size but not its fields:
        // `fields` empty with a count is a group not read yet, never an empty
        // one, and the count lets the panel draw its skeleton to size.
        for (const section of read.sections ?? []) {
          for (const group of section.groups ?? []) {
            group.field_count = (group.fields ?? []).length;
            if (group !== found.group) group.fields = [];
          }
        }
        return {
          answer: 'applied',
          record: read,
          section: found.section.key,
          group: found.group.key,
          revision: read.revision,
        };
      }

      if (intent === 'group.save') {
        // The revision the read carried is what a write is compared against --
        // record.load's or group.load's, which is the same number. Answering
        // applied to a stale one would lose somebody else's save without anyone
        // being told; the conflict names the current revision (port 1.15.0), so
        // the component keeps what was typed and reads the record again at it.
        if (String(payload.revision ?? '') !== String(state.record.revision)) return stale();
        const values = payload.values ?? {};
        if (Object.prototype.hasOwnProperty.call(values, 'title') && !String(values.title ?? '').trim()) {
          return { answer: 'refused', reason: 'validation', errors: { title: 'Название не может быть пустым' } };
        }
        const given = readReason(capabilities, changeReason, payload);
        if (given.refusal) return given.refusal;
        const asked = askFirst(intent, payload);
        if (asked) return asked;
        const write = remember(values, given.reason);
        const group = state.record.sections
          .find((section) => section.key === payload.section)?.groups
          .find((item) => item.key === payload.group);
        for (const field of group?.fields ?? []) {
          if (Object.prototype.hasOwnProperty.call(values, field.key)) field.value = values[field.key];
        }
        state.record.revision += 1;
        write();
        return asWritten();
      }

      // The record's change history, a page at a time (port 1.21.0). Not
      // announced, not answered; a record this person may not read is refused
      // with record.load's reason rather than drawn as an empty history.
      if (intent === 'record.history' || intent === 'record.neighbours') {
        const capability = intent === 'record.history' ? 'record-history' : 'record-neighbours';
        if (!capabilities.includes(capability)) {
          return { answer: 'unavailable', reason: 'capability-not-provided' };
        }
        // Since port 1.23.0 the history's refusals have words of their own:
        // access_denied for a record this person may not read, and
        // history_unavailable for a read that failed and may be retried.
        const isHistory = intent === 'record.history';
        if (FORBIDDEN.test(recordId)) {
          return { answer: 'refused', reason: isHistory ? 'access_denied' : 'access-denied', message: 'Нет доступа к записи' };
        }
        if (UNREACHABLE.test(recordId)) {
          return { answer: 'unavailable', reason: isHistory ? 'history_unavailable' : 'host-down', message: 'Источник данных недоступен' };
        }
        // A record that keeps no history is not an empty one: the card
        // removes the entry and closes an open history (port 1.23.0).
        if (isHistory && !historyOffered) {
          return { answer: 'unavailable', reason: 'not-offered', message: 'У этой записи нет истории изменений' };
        }
        // The neighbours over the view the record was opened from: this
        // fixture's view is the `neighbours` list, archived records not in it.
        return intent === 'record.history' ? historyPage(history, payload) : neighboursIn(neighbours, recordId);
      }

      if (intent === 'field.options') {
        if (!capabilities.includes('field-options')) {
          return { answer: 'unavailable', reason: 'capability-not-provided' };
        }
        if (FORBIDDEN.test(String(payload.field ?? ''))) {
          return { answer: 'refused', reason: 'access-denied' };
        }
        // One page of candidates, not every candidate: a host that answers with
        // all of them makes the component's paging meaningless and its own
        // query unbounded. An absent next_cursor means this was the last page.
        const search = String(payload.search ?? '').toLowerCase();
        const all = [
          { value: 'sec-1', label: 'Платежи и биллинг' },
          { value: 'sec-2', label: 'Коммуникации' },
          { value: 'sec-3', label: 'Инфраструктура' },
        ].filter((option) => !search || option.label.toLowerCase().includes(search));
        return { answer: 'applied', options_page: { items: all, next_cursor: null } };
      }

      if (intent === 'field.upload') {
        if (!capabilities.includes('field-upload')) {
          return { answer: 'refused', reason: 'capability-not-provided' };
        }
        // What the host rejects is the host's business; the reference rejects
        // by size so the refused answer is reachable at all. A silent failure
        // leaves a person looking at a field that did not change.
        const file = payload.file ?? {};
        if (Number(file.size ?? 0) > 16 * 1024 * 1024) {
          return { answer: 'refused', reason: 'file-too-large', message: 'Файл больше 16 МБ' };
        }
        // The same shape the field already reads, so the view shows the stored
        // file without a second read.
        return {
          answer: 'applied',
          file: { value: 'u-1', label: String(file.name ?? 'file'), mime: 'application/pdf', href: '/workbench.html' },
        };
      }

      if (intent === 'record.open') return { answer: 'applied' };

      // The named views, and the three acts that keep the list of them.
      if (intent === 'view.profile' || intent === 'view.create'
          || intent === 'view.rename' || intent === 'view.delete') {
        if (!capabilities.includes('view-settings')) {
          return { answer: 'unavailable', reason: 'capability-not-provided' };
        }
        const wanted = String(payload.profile ?? '');

        if (intent === 'view.profile') {
          if (FORBIDDEN.test(wanted)) return { answer: 'refused', reason: 'access-denied' };
          const found = state.profiles.find((profile) => profile.id === wanted);
          if (!found) return { answer: 'refused', reason: 'unknown-view' };
          state.profile = found.id;
          return asRead();
        }

        if (intent === 'view.create') {
          // The same right that governs the shared layer governs a shared view.
          if (payload.shared && !capabilities.includes('shared-view-settings')) {
            return { answer: 'refused', reason: 'access-denied', message: 'Общий вид заводит администратор' };
          }
          const id = `view-${state.next++}`;
          state.profiles.push({ id, label: String(payload.label ?? 'Новый вид'), shared: Boolean(payload.shared) });
          state.profile = id;
          return asRead();
        }

        const found = state.profiles.find((profile) => profile.id === wanted);
        if (!found) return { answer: 'refused', reason: 'unknown-view' };

        if (intent === 'view.rename') {
          // The label and nothing else: the id is what anything pointing at
          // this view points at.
          found.label = String(payload.label ?? found.label);
          return asRead();
        }

        // Removing. The last shared one stays: a scope with none has nothing
        // for a person who has made none of their own.
        if (found.shared && state.profiles.filter((profile) => profile.shared).length < 2) {
          return { answer: 'refused', reason: 'last-shared-view', message: 'Это единственный общий вид' };
        }
        state.profiles.splice(state.profiles.indexOf(found), 1);
        if (state.profile === found.id) state.profile = state.profiles[0]?.id ?? null;
        return asRead();
      }

      if (intent === 'view.save') {
        const target = payload.target ?? {};
        if (!capabilities.includes('view-settings')) {
          return { answer: 'unavailable', reason: 'capability-not-provided' };
        }
        if (target.kind === 'shared' && !capabilities.includes('shared-view-settings')) {
          return { answer: 'refused', reason: 'access-denied', message: 'Общий вид меняет администратор' };
        }
        const stored = layer(target.kind);
        if (target.revision && String(target.revision) !== String(stored.revision)) {
          // The conflict carries the stored layer, not only its revision:
          // without it the component is left drawing an arrangement that is no
          // longer the one on the server.
          return { answer: 'conflict', reason: 'stale-revision', revision: stored.revision, view: copy(stored.view) };
        }
        state.views[target.kind] = { revision: `v${Number(String(stored.revision).slice(1)) + 1}`, view: copy(payload.view ?? emptyLayer()) };
        return { answer: 'applied', revision: state.views[target.kind].revision };
      }

      if (intent === 'view.reset') {
        if (!capabilities.includes('view-settings')) {
          return { answer: 'unavailable', reason: 'capability-not-provided' };
        }
        state.views = {};
        return { answer: 'applied', revision: 'v0', view: emptyLayer() };
      }

      // «Сохранить для всех» and «Закрыть для изменений» (port 1.22.0): both
      // write the shared layer, so both are offered to the person who may.
      if (intent === 'view.publish' || intent === 'view.lock') {
        if (!capabilities.includes('view-settings')) {
          return { answer: 'unavailable', reason: 'capability-not-provided' };
        }
        if (!capabilities.includes('shared-view-settings')) {
          return { answer: 'refused', reason: 'access-denied', message: 'Общий вид меняет администратор' };
        }
        const views = { personal: layer('personal'), shared: layer('shared') };
        const given = intent === 'view.publish' ? publishLayers(views, payload) : lockPath(views, state.locked, payload);
        if (given.answer === 'applied') Object.assign(state.views, views);
        return given;
      }

      return { answer: 'unavailable', reason: 'unknown-intent' };
    },
  };
};
