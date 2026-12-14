// Does a host keep the reason a change is made with, and confirm a delete first?
//
// The kit (property-view-port 1.23.0) states the reason in cases that need
// more than one call: a save with a reason is kept with the change and shows
// up as the history event's reason; a record that requires one refuses a save
// without it and writes nothing; a delete the host confirms first is refused
// confirm_required, then applied when raised again with the digest and the
// reason. The catalogue rows in check-port-conformance.mjs and check-polygon.mjs
// reach each answer and check its keys; neither can see whether the reason
// that went in is the reason that comes out, or whether the refused save left
// the record alone. So this drives the host through the sequence and compares
// the values. Both checkers run it, over their own host, because the reference
// and the polygon are two hosts a consumer can copy.

/**
 * @param build    (options) => a property-view host; options are
 *                 {capabilities, changeReason, confirms}
 * @param target   { record_id, collection, capabilities: the host's base list,
 *                 save: [section, group, values] a valid save of one group }
 * @returns a list of failures, empty when the host keeps to the port
 */
export const checkChangeReasons = async (build, { record_id, collection, capabilities, save }) => {
  const failures = [];
  const fail = (intent, said, extra = {}) => failures.push({ intent, said, ...extra });
  const base = { record_id, collection };
  const [section, group, values] = save;
  const read = async (host) => (await host.raise('record.load', { ...base, reason: 'connected' }))?.record ?? null;
  const newest = async (host) => (await host.raise('record.history', { ...base, limit: 1 }))?.events?.[0] ?? null;

  // 1. Announced and optional: the record says so, a reason sent with a save
  //    is kept trimmed, and the applied answer names the revision it made.
  {
    const host = build({
      capabilities: [...capabilities, 'change-reason', 'record-history'],
      changeReason: { required: false, max_length: 500, hint: 'Например: условия договора' },
    });
    const record = await read(host);
    if (record?.change_reason?.required !== false || record?.change_reason?.hint !== 'Например: условия договора') {
      fail('record.load', 'a host announcing change-reason does not answer the record\'s change_reason', { got: record?.change_reason ?? null });
    }
    const saved = await host.raise('group.save', { ...base, section, group, values, revision: record?.revision, reason: '  Скидка по договору  ' });
    if (saved?.answer !== 'applied' || String(saved.revision) !== String(Number(record?.revision) + 1)) {
      fail('group.save', 'a save with a reason is not applied with the revision it made', { got: saved?.answer, revision: saved?.revision });
    }
    const event = await newest(host);
    if (event?.reason !== 'Скидка по договору') {
      fail('record.history', 'the newest event does not carry the reason the save was made with, trimmed', { got: event?.reason ?? null });
    }
  }

  // 2. Not announced: no change_reason on the record, and a reason that
  //    arrives anyway is not kept.
  {
    const host = build({ capabilities: [...capabilities, 'record-history'] });
    const record = await read(host);
    if (record && 'change_reason' in record) {
      fail('record.load', 'a host without change-reason answers a change_reason');
    }
    await host.raise('group.save', { ...base, section, group, values, revision: record?.revision, reason: 'Не должна сохраниться' });
    const event = await newest(host);
    if (event && 'reason' in event) {
      fail('record.history', 'a host without change-reason kept a reason', { got: event.reason });
    }
  }

  // 3. Required: a save without a reason is refused reason_required, one
  //    over the limit reason_invalid, both with a message and nothing written.
  {
    const host = build({
      capabilities: [...capabilities, 'change-reason'],
      changeReason: { required: true, max_length: 20 },
    });
    const before = await read(host);
    const missing = await host.raise('group.save', { ...base, section, group, values, revision: before?.revision });
    if (missing?.answer !== 'refused' || missing.reason !== 'reason_required' || !missing.message) {
      fail('group.save', 'a save without the required reason is not refused reason_required with a message', { got: missing });
    }
    const long = await host.raise('group.save', { ...base, section, group, values, revision: before?.revision, reason: 'Слишком длинная причина изменения' });
    if (long?.answer !== 'refused' || long.reason !== 'reason_invalid' || !long.message) {
      fail('group.save', 'a reason over max_length is not refused reason_invalid with a message', { got: long });
    }
    const after = await read(host);
    if (String(after?.revision) !== String(before?.revision)) {
      fail('group.save', 'a save refused for its reason moved the record on', { before: before?.revision, after: after?.revision });
    }
  }

  // 4. A delete confirmed first: refused confirm_required with a digest and a
  //    summary naming the record; the record stays. With the digest and no
  //    reason, reason_required; with both, applied, and the record is gone.
  {
    const host = build({
      capabilities: [...capabilities, 'change-reason'],
      changeReason: { required: true },
      confirms: ['record.delete'],
    });
    const record = await read(host);
    const first = await host.raise('record.delete', { ...base, revision: record?.revision });
    const digest = first?.confirm?.digest;
    if (first?.answer !== 'refused' || first.reason !== 'confirm_required' || !digest
        || !String(first.confirm?.summary ?? '').includes(String(record?.label ?? '\u0000'))) {
      fail('record.delete', 'the first delete is not refused confirm_required with a digest and a summary naming the record', { got: first });
      return failures;
    }
    if (!(await read(host))) fail('record.delete', 'the record went on the first raise, before anyone confirmed');
    const unexplained = await host.raise('record.delete', { ...base, revision: record?.revision, confirm: digest });
    if (unexplained?.answer !== 'refused' || unexplained.reason !== 'reason_required') {
      fail('record.delete', 'a confirmed delete without the required reason is not refused reason_required', { got: unexplained });
    }
    const done = await host.raise('record.delete', { ...base, revision: record?.revision, confirm: digest, reason: 'Дубликат' });
    if (done?.answer !== 'applied') fail('record.delete', 'the delete raised with the digest and a reason is not applied', { got: done });
    const gone = await host.raise('record.load', { ...base, reason: 'connected' });
    if (gone?.answer === 'applied') fail('record.delete', 'the record still loads after the confirmed delete');
  }

  return failures;
};
