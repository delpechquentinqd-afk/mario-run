const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { gunzipSync } = require('node:zlib');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const writeSource = readFileSync(path.join(root, 'src/primary-storage-write.js'), 'utf8');
// All storage functions precede the embedded artwork in the first archive.
const html = gunzipSync(readFileSync(path.join(root, 'app-part-1.gz'))).toString('utf8');
const now = 1794000000000;
const plain = value => JSON.parse(JSON.stringify(value));

function block(start, end) {
  const from = html.indexOf(start), to = html.indexOf(end, from + start.length);
  assert.ok(from >= 0 && to > from, `Delivered storage source: ${start} / ${end}`);
  return html.slice(from, to);
}
function declaration(name) {
  const match = html.match(new RegExp(`^const ${name}[^\\n]*`, 'm'));
  assert.ok(match, `Delivered storage declaration: ${name}`);
  return match[0];
}

// The stub models transaction staging: put captures a cloned record immediately,
// while only completion commits it. Abort emits onabort alone unless a test
// explicitly requests a separate onerror event.
function application({ recoveryAt = 0, savedAt = now - 5000, closed = false, throwAt } = {}) {
  const transactions = [], committed = new Map(), local = new Map(), notifications = [], snapshots = [], warnings = [];
  const injectedError = new Error(`Synchronous ${throwAt} failure`);
  let clock = now;
  class ClockDate extends Date {
    static now() { return clock; }
  }
  const db = {
    transaction(storeName, mode) {
      if (throwAt === 'transaction') throw injectedError;
      const pending = new Map();
      const tx = {
        storeName, mode, error: null, calls: [],
        objectStore(name) {
          assert.equal(name, 'records');
          if (throwAt === 'objectStore') throw injectedError;
          return {
            put(record, key) {
              if (throwAt === key) throw injectedError;
              const captured = structuredClone(record);
              tx.calls.push({ key, record: captured }); pending.set(key, captured);
            },
          };
        },
        complete() {
          for (const [key, record] of pending) committed.set(key, record);
          pending.clear(); tx.oncomplete?.();
        },
        fail(error) { tx.error = error; tx.onerror?.(); },
        abort(error = null) { pending.clear(); tx.error = error; tx.onabort?.(); },
      };
      transactions.push(tx); return tx;
    },
  };
  const state = { v: 4, localDataUpdatedAt: now - 1000, classes: [{ id: 'class', players: [{ id: 'p1', xp: 23, carr: 4 }] }] };
  const context = vm.createContext({
    Date: ClockDate, primaryDB: closed ? null : db,
    primaryLastSavedAt: savedAt, primaryRecoveryLastAt: recoveryAt,
    primaryStorageStatus: 'actif', primaryStorageErrorCount: 2,
    storageBootstrapDone: true, STORAGE_AVAILABLE: true, saveFail: false, S: state,
    localStorage: { setItem: (key, value) => local.set(key, value) },
    scheduleLocalSnapshot: reason => snapshots.push(reason),
    scheduleIDBMirror: () => { throw new Error('The existing primary connection must not switch to the mirror.'); },
    toast: message => notifications.push(message),
    console: { warn: (...args) => warnings.push(args), error: (...args) => warnings.push(args) },
  });
  vm.runInContext([
    declaration('APP_VERSION'), declaration('KEY'), declaration('IDB_PRIMARY_STORE'),
    declaration('IDB_PRIMARY_RECOVERY_INTERVAL'), writeSource,
    block('function save(touchData=true)', '\nlet S='),
    'globalThis.api={writePrimaryRecord,save,version:APP_VERSION,key:KEY,interval:IDB_PRIMARY_RECOVERY_INTERVAL};',
  ].join('\n'), context, { filename: 'primary-storage-write-and-existing-save.js' });
  return { ...context.api, context, state, transactions, committed, local, notifications, snapshots, warnings, injectedError,
    advance(ms) { clock += ms; },
    status() {
      return { savedAt: context.primaryLastSavedAt, recoveryAt: context.primaryRecoveryLastAt,
        status: context.primaryStorageStatus, errors: context.primaryStorageErrorCount };
    },
  };
}

// A missing onabort rejection must fail deterministically instead of leaving the
// test itself waiting forever for the unresolved promise under regression.
function settlement(promise) {
  return Promise.race([
    promise.then(value => ({ state: 'fulfilled', value }), reason => ({ state: 'rejected', reason })),
    new Promise(resolve => setImmediate(() => resolve({ state: 'pending' }))),
  ]);
}

test('primary storage starts its transaction and captures unchanged current/recovery records synchronously', async () => {
  const app = application();
  const text = '{ "v":4, "classes":[{"name":"4e Étoile","xp":23}], "note":"\\n" }\n';
  const promise = app.writePrimaryRecord(text, now - 1000);
  assert.equal(app.transactions.length, 1);
  const tx = app.transactions[0];
  assert.equal(tx.storeName, 'records'); assert.equal(tx.mode, 'readwrite');
  const expected = { state: text, changedAt: now - 1000, savedAt: now, version: app.version };
  assert.deepEqual(tx.calls, [{ key: 'current', record: expected }, { key: 'recovery', record: expected }]);
  assert.equal(app.committed.size, 0);
  assert.equal((await settlement(promise)).state, 'pending');
  app.advance(1000); tx.complete();
  assert.deepEqual(plain(await promise), expected);
  assert.deepEqual([...app.committed.entries()], [['current', expected], ['recovery', expected]]);
  assert.deepEqual(app.status(), { savedAt: now, recoveryAt: now, status: 'actif', errors: 2 });
});

for (const [label, recoveryAge, forceRecovery, expectedKeys] of [
  ['first write', null, false, ['current', 'recovery']],
  ['recent recovery', 179999, false, ['current']],
  ['recovery interval boundary', 180000, false, ['current', 'recovery']],
  ['expired recovery', 180001, false, ['current', 'recovery']],
  ['forced recovery', 1, true, ['current', 'recovery']],
]) {
  test(`primary storage preserves recovery cadence: ${label}`, async () => {
    const recoveryAt = recoveryAge == null ? 0 : now - recoveryAge;
    const app = application({ recoveryAt });
    const promise = app.writePrimaryRecord('existing serialized backup', now - 10, { forceRecovery });
    const tx = app.transactions[0];
    assert.deepEqual(tx.calls.map(call => call.key), expectedKeys);
    tx.complete(); await promise;
    assert.equal(app.status().recoveryAt, expectedKeys.includes('recovery') ? now : recoveryAt);
  });
}

for (const [changedAt, expected] of [[undefined, now], [0, now], ['invalid', now], [String(now - 1000), now - 1000]]) {
  test(`primary storage preserves timestamp fallback for ${String(changedAt)}`, async () => {
    const app = application();
    const promise = app.writePrimaryRecord('serialized state', changedAt);
    const tx = app.transactions[0];
    assert.equal(tx.calls[0].record.changedAt, expected);
    tx.complete(); await promise;
  });
}

for (const withError of [false, true]) {
  test(`abort-only event rejects without waiting for onerror (${withError ? 'transaction error' : 'null transaction error'})`, async () => {
    const app = application({ recoveryAt: now - 1000 });
    const promise = app.writePrimaryRecord('serialized state', now - 10);
    const error = withError ? Object.assign(new Error('The transaction was aborted'), { name: 'AbortError' }) : null;
    app.transactions[0].abort(error);
    const result = await settlement(promise);
    assert.equal(result.state, 'rejected');
    if (withError) assert.equal(result.reason, error);
    else assert.equal(result.reason.message, 'Écriture IndexedDB impossible');
    assert.equal(app.committed.size, 0);
    assert.deepEqual(app.status(), { savedAt: now - 5000, recoveryAt: now - 1000,
      status: 'erreur — secours local disponible', errors: 3 });
  });
}

for (const withError of [false, true]) {
  test(`transaction error alone still rejects (${withError ? 'transaction error' : 'null transaction error'})`, async () => {
    const app = application({ recoveryAt: now - 1000 });
    const promise = app.writePrimaryRecord('serialized state', now - 10);
    const error = withError ? new Error('QuotaExceededError') : null;
    app.transactions[0].fail(error);
    const result = await settlement(promise);
    assert.equal(result.state, 'rejected');
    if (withError) assert.equal(result.reason, error);
    else assert.equal(result.reason.message, 'Écriture IndexedDB impossible');
    assert.equal(app.committed.size, 0);
    assert.deepEqual(app.status(), { savedAt: now - 5000, recoveryAt: now - 1000,
      status: 'erreur — secours local disponible', errors: 3 });
  });
}

for (const order of ['error then abort', 'abort then error']) {
  test(`a failed transaction settles and counts failure once: ${order}`, async () => {
    const app = application({ recoveryAt: now - 1000 });
    const promise = app.writePrimaryRecord('serialized state', now - 10);
    const tx = app.transactions[0], error = new Error('QuotaExceededError');
    if (order === 'error then abort') { tx.fail(error); tx.abort(error); }
    else { tx.abort(error); tx.fail(error); }
    tx.oncomplete(); tx.fail(new Error('duplicate event'));
    const result = await settlement(promise);
    assert.equal(result.state, 'rejected'); assert.equal(result.reason, error);
    assert.deepEqual(app.status(), { savedAt: now - 5000, recoveryAt: now - 1000,
      status: 'erreur — secours local disponible', errors: 3 });
  });
}

test('completion settles once and late duplicate events cannot alter storage status or counters', async () => {
  const app = application();
  const promise = app.writePrimaryRecord('serialized state', now - 10);
  const tx = app.transactions[0]; tx.complete();
  assert.equal((await settlement(promise)).state, 'fulfilled');
  app.context.primaryStorageStatus = 'later status';
  app.context.primaryRecoveryLastAt = now + 50;
  tx.oncomplete(); tx.fail(new Error('late error')); tx.abort();
  assert.deepEqual(app.status(), { savedAt: now, recoveryAt: now + 50, status: 'later status', errors: 2 });
});

for (const throwAt of ['transaction', 'objectStore', 'current', 'recovery']) {
  test(`synchronous ${throwAt} failure preserves fallback status and saved timestamps`, async () => {
    const app = application({ throwAt });
    const result = await settlement(app.writePrimaryRecord('serialized state', now - 10));
    assert.equal(result.state, 'rejected'); assert.equal(result.reason, app.injectedError);
    const tx = app.transactions[0]; if (tx) tx.abort(app.injectedError);
    assert.deepEqual(app.status(), { savedAt: now - 5000, recoveryAt: 0,
      status: 'erreur — secours local disponible', errors: 3 });
    assert.equal(app.committed.size, 0);
  });
}

test('a closed primary database keeps the existing synchronous error contract', () => {
  const app = application({ closed: true });
  assert.throws(() => app.writePrimaryRecord('serialized state', now), { message: 'IndexedDB principal fermé' });
  assert.equal(app.transactions.length, 0);
  assert.deepEqual(app.status(), { savedAt: now - 5000, recoveryAt: 0, status: 'actif', errors: 2 });
});

test('existing save keeps its immediate compatibility copy and warns on an abort-only primary write', async () => {
  const app = application();
  app.save();
  assert.equal(app.transactions.length, 1);
  assert.equal(app.state.localDataUpdatedAt, now);
  const copied = app.local.get(app.key);
  assert.equal(copied, JSON.stringify(app.state));
  assert.equal(app.transactions[0].calls[0].record.state, copied);
  assert.deepEqual(app.snapshots, ['auto']);
  assert.equal(app.notifications.length, 0);
  app.transactions[0].abort();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(app.local.get(app.key), copied);
  assert.equal(app.committed.size, 0);
  assert.equal(app.context.saveFail, true);
  assert.deepEqual(app.notifications, ['⚠️ IndexedDB inaccessible : une copie locale est conservée. Exporte une sauvegarde.']);
  assert.equal(app.status().status, 'erreur — secours local disponible');
  assert.equal(app.status().errors, 3);
});

test('existing save(false) keeps the saved data timestamp and does not schedule a new snapshot', async () => {
  const app = application({ recoveryAt: now - 1000 });
  const changedAt = app.state.localDataUpdatedAt;
  app.save(false);
  const tx = app.transactions[0];
  assert.equal(tx.calls[0].record.changedAt, changedAt);
  assert.equal(tx.calls[0].record.state, app.local.get(app.key));
  assert.deepEqual(app.snapshots, []);
  tx.complete(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(app.state.localDataUpdatedAt, changedAt);
  assert.equal(app.context.saveFail, false);
  assert.deepEqual(app.notifications, []);
});
