const assert=require('node:assert/strict');
const test=require('node:test');
const {application,fixture,reading,plain}=require('./helpers/validation-app.cjs');

for (const commit of ['commitCoursesAndContinueGP', 'commitCurrentSession']) {
  test(`${commit}: a double entry and duplicated credit callback award coins, body points and history only once`, async () => {
    const app = application(), { c, d } = fixture(app);
    const oldHistory = plain(c.sessions), expected = c.players.map(p => plain(app.calc(d, p)));
    app[commit](); app[commit]();
    assert.equal(app.asks.length, 1);
    const raw = app.rawCallbacks[0];
    await app.confirm(); await raw(); await raw();
    assert.equal(c.sessions.length, 2);
    assert.equal(app.counts.logs, 2);
    c.players.forEach((p, i) => {
      assert.equal(p.xp, 100 + expected[i].coins); assert.equal(p.carr, 5 + expected[i].carr); assert.equal(p.log.length, 1);
      assert.deepEqual(JSON.parse(c.sessions[1].deltas[p.id].coinDetails), plain(app.sessionCoinSnapshot(expected[i], d)));
    });
    assert.deepEqual(plain(c.sessions.slice(0, 1)), oldHistory);
    assert.equal(c.draft, null);
  });
}

test('confirmation tickets run once, cancel pending buttons, and reject superseded callbacks', () => {
  const app = application(); fixture(app);
  let called = 0;
  const button = app.button('save', '');
  assert.equal(app.v157BeginValidation('save'), true); assert.equal(app.v157BeginValidation('save'), false);
  assert.equal(button.disabled, true); assert.equal(button.attributes['aria-busy'], 'true');
  const callback = app.v157ConfirmationCallback(() => { called++; }); callback(); callback();
  assert.equal(called, 1); assert.equal(button.disabled, false); assert.equal(button.attributes['aria-busy'], undefined);
  app.v157BeginValidation('save'); const cancelled = app.v157ConfirmationCallback(() => { called++; });
  app.v157CancelConfirmation(); cancelled(); assert.equal(called, 1); assert.equal(button.disabled, false);
  const superseded = app.v157ConfirmationCallback(() => { called++; });
  const latest = app.v157ConfirmationCallback(() => { called += 10; }); superseded(); latest();
  assert.equal(called, 11);
});

test('closing a save confirmation releases the lock and permits a deliberate retry', async () => {
  const app = application(), { c, d } = fixture(app), key = app.v157CommitKey(c, d);
  app.commitCurrentSession(); const obsolete = app.pendingCallback();
  assert.equal(app.v157ValidationPending(key), true); app.cancel(); obsolete();
  assert.equal(app.v157ValidationPending(key), false); assert.equal(c.sessions.length, 1);
  app.commitCurrentSession(); assert.equal(app.asks.length, 2); await app.confirm(); assert.equal(c.sessions.length, 2);
});

for (const changed of ['class', 'draft', 'record']) {
  test(`an open credit callback cannot save after its ${changed} identity changes`, async () => {
    const app = application(), { state, c, d } = fixture(app);
    app.commitCurrentSession();
    if (changed === 'class') { const other = plain(c); other.id = 'other'; state.classes.push(other); state.cur = 'other'; }
    if (changed === 'draft') c.draft = { ...plain(d), id: 'replacement' };
    if (changed === 'record') c.sessions.push({ id: d.id, title: 'Already saved', deltas: {} });
    await app.confirm();
    assert.equal(c.players[0].xp, 100); assert.equal(c.players[0].carr, 5); assert.equal(app.counts.logs, 0);
    assert.equal(c.sessions.length, changed === 'record' ? 2 : 1);
  });
}

test('a no-result save releases its pending lock without opening confirmation', () => {
  const app = application(), { c, d } = fixture(app, { values: [null, null] });
  c.players.forEach(p => { d.e[p.id].wu = false; });
  app.commitCurrentSession();
  assert.equal(app.asks.length, 0); assert.equal(app.v157ValidationPending(app.v157CommitKey(c, d)), false);
});

test('reading validation requires the exact draft, segment, index and group on the rendered action', () => {
  const app = application(), { d } = fixture(app);
  for (const field of ['draft', 'segment', 'k', 'group']) {
    const data = reading(d); delete data[field]; app.v157ValidateReading(data);
  }
  for (const patch of [{ draft: 'old' }, { segment: '1' }, { k: '1' }, { group: '2' }, { k: '-1' }, { k: 'NaN' }, { segment: '' }]) {
    app.v157ValidateReading({ ...reading(d), ...patch });
  }
  assert.equal(app.counts.undo, 0); assert.equal(app.asks.length, 0);
  assert.deepEqual(plain(d.timer.validatedReleves), {});
  app.v157ValidateReading(reading(d));
  assert.equal(app.v157ReadingValidated(d, 0, 0), true); assert.equal(app.counts.undo, 1);
});

test('a double tap and an old rendered action cannot validate the following reading', () => {
  const app = application(), { c, d } = fixture(app);
  const oldData = reading(d), cooldown = app.v157ReadingCooldownKey(c, d);
  const nextButton = app.button(app.v157ReadingKey(c, d, 0, 1), cooldown);
  app.v157ValidateReading(oldData);
  assert.equal(app.ui.terrainReleve, 1); assert.equal(nextButton.disabled, true);
  app.v157ValidateReading(reading(d, { k: 1 })); app.v157ValidateReading(oldData);
  assert.equal(app.v157ReadingValidated(d, 0, 1), false);
  app.advance(399); assert.equal(nextButton.disabled, true);
  app.advance(1); assert.equal(nextButton.disabled, false); assert.equal(app.v157ReadingCooling(c, d), false);
  app.v157ValidateReading(oldData); assert.equal(app.v157ReadingValidated(d, 0, 1), false);
  app.v157ValidateReading(reading(d, { k: 1 })); assert.equal(app.v157ReadingValidated(d, 0, 1), true);
  assert.equal(app.counts.undo, 2);
});

test('an already validated reading rejects repeat validation even after its cooldown', () => {
  const app = application(), { d } = fixture(app);
  app.v157ValidateReading(reading(d)); app.advance(400); app.ui.terrainReleve = 0;
  app.v157ValidateReading(reading(d));
  assert.equal(app.counts.undo, 1); assert.equal(app.ui.terrainReleve, 0);
});

test('two taps on an incomplete reading open one confirmation; cancellation leaves its values untouched', async () => {
  const app = application(), { c, d } = fixture(app, { values: [null, 10, 10] });
  const before = plain(d.e), key = app.v157ReadingKey(c, d, 0, 0);
  app.v157ValidateReading(reading(d)); app.v157ValidateReading(reading(d));
  assert.equal(app.asks.length, 1); assert.equal(app.v157ValidationPending(key), true);
  const obsolete = app.pendingCallback(); app.cancel(); obsolete();
  assert.equal(app.v157ValidationPending(key), false); assert.equal(app.v157ReadingValidated(d, 0, 0), false);
  assert.deepEqual(plain(d.e), before); app.advance(400);
  app.v157ValidateReading(reading(d)); await app.confirm();
  assert.equal(app.v157ReadingValidated(d, 0, 0), true); assert.deepEqual(plain(d.e), before);
});

test('confirming an incomplete reading after a long pause still blocks a tap on the following reading', async () => {
  const app = application(), { c, d } = fixture(app, { values: [null, 10, 10] });
  app.v157ValidateReading(reading(d)); app.advance(1500); await app.confirm();
  assert.equal(app.v157ReadingCooling(c, d), true); assert.equal(app.ui.terrainReleve, 1);
  app.v157ValidateReading(reading(d, { k: 1 })); assert.equal(app.v157ReadingValidated(d, 0, 1), false);
  app.advance(400); app.v157ValidateReading(reading(d, { k: 1 }));
  assert.equal(app.v157ReadingValidated(d, 0, 1), true);
});

for (const changed of ['timer', 'class', 'draft', 'reading', 'segment']) {
  test(`an incomplete-reading confirmation cannot validate after the ${changed} changes`, async () => {
    const app = application(), { state, c, d } = fixture(app, { values: [null, 10, 10] });
    const oldTimer = d.timer; app.v157ValidateReading(reading(d));
    if (changed === 'timer') d.timer = { ...plain(d.timer), validatedReleves: {} };
    if (changed === 'class') { const other = plain(c); other.id = 'other'; state.classes.push(other); state.cur = 'other'; }
    if (changed === 'draft') c.draft = { ...plain(d), id: 'next-draft' };
    if (changed === 'reading') app.ui.terrainReleve = 1;
    if (changed === 'segment') d.timer.segment = 1;
    await app.confirm();
    assert.deepEqual(plain(oldTimer.validatedReleves), {}); assert.equal(app.counts.undo, 0);
  });
}

test('Corriger reopens only its reading and segment flag, preserves timer/data, and permits revalidation', () => {
  const app = application(), { d } = fixture(app);
  d.timer.validatedReleves = { 0: { 0: true, 1: true, 2: true }, 1: { 0: true } };
  d.timer.validatedSegments = { 0: true, 1: true }; d.timer.completed = true;
  const beforeData = plain(d.e), beforeTimer = { phase: d.timer.phase, t0: d.timer.t0, acc: d.timer.acc };
  assert.equal(app.v157CanEditReading(d, 'p1', 0, 0), false);
  app.v157CorrectReading(reading(d));
  assert.equal(app.v157ReadingValidated(d, 0, 0), false); assert.equal(app.v157CanEditReading(d, 'p1', 0, 0), true);
  assert.deepEqual(plain(d.timer.validatedReleves), { 0: { 1: true, 2: true }, 1: { 0: true } });
  assert.deepEqual(plain(d.timer.validatedSegments), { 1: true }); assert.equal(d.timer.completed, false);
  assert.deepEqual({ phase: d.timer.phase, t0: d.timer.t0, acc: d.timer.acc }, beforeTimer);
  assert.deepEqual(plain(d.e), beforeData);
  app.v157ValidateReading(reading(d)); assert.equal(app.v157ReadingValidated(d, 0, 0), false, 'Correction also blocks a trailing double tap.');
  app.advance(400); app.v157ValidateReading(reading(d));
  assert.equal(app.v157ReadingValidated(d, 0, 0), true); assert.equal(d.timer.validatedSegments[0], true);
  assert.equal(app.v157CanEditCourse(d, 'p1', 0), false); assert.equal(app.counts.undo, 2);
});

for (const rotation of ['alternate', 'block']) {
  test(`editing guards map Luigi first and ${rotation} rotation to the actual validated course/group`, () => {
    const app = application(), { c, d } = fixture(app, { courses: 2 });
    d.firstGroup = 'luigi'; d.groupRotation = rotation;
    const marioSecondCourse = 3;
    const luigiFirstCourse = 0;
    assert.equal(app.v157ReadingSegmentForPlayer(d, 'p1', 1), marioSecondCourse);
    assert.equal(app.v157ReadingSegmentForPlayer(d, 'p2', 0), luigiFirstCourse);
    assert.equal(app.v157ReadingSegmentForPlayer(d, 'p1', 0), rotation === 'block' ? 2 : 1);
    assert.equal(app.v157ReadingSegmentForPlayer(d, 'p2', 1), rotation === 'block' ? 1 : 2);
    d.timer.validatedReleves = { [marioSecondCourse]: { 1: true } };
    assert.equal(app.v157CanEditReading(d, 'p1', 1, 1), false);
    assert.equal(app.v157CanEditReading(d, 'p1', 1, 0), true);
    assert.equal(app.v157CanEditReading(d, 'p1', 0, 1), true);
    assert.equal(app.v157CanEditReading(d, 'p2', 1, 1), true);
    assert.equal(app.v157CanEditCourse(d, 'p1', 1), false); assert.equal(app.v157CanEditCourseForAll(d, 1), false);
    assert.equal(app.v157CanEditCourseForAll(d, 0), true);
    c.absent.push('p1'); assert.equal(app.v157CanEditReading(d, 'p1', 1, 1), true);
    assert.equal(app.v157CanEditReading(d, 'unknown', 1, 1), false);
    assert.equal(app.v157CanEditReading(d, 'p2', 1, 99), false);
  });
}

test('finishing a recorded session once preserves the queued preparation across retries and reload', async () => {
  const app = application(), { state, c } = fixture(app); c.draft = null;
  state.preparation.queuedPresetId = 'next-prepared';
  app.v157FinishSession(); app.v157FinishSession(); assert.equal(app.asks.length, 1);
  const raw = app.rawCallbacks[0]; await app.confirm(); await raw(); app.v157FinishSession();
  assert.equal(app.counts.reset, 1); assert.equal(app.counts.snapshot, 1);
  assert.equal(app.v157SessionFinished(c), true); assert.equal(c.sessions[0].finishedAt, 1794000000000);
  assert.equal(state.preparation.sessionPresetId, 'next-prepared');
  const reloaded = application(); reloaded.setState(plain(state)); reloaded.v157FinishSession();
  assert.equal(reloaded.asks.length, 0); assert.equal(reloaded.counts.reset, 0);
  assert.equal(reloaded.getState().preparation.sessionPresetId, 'next-prepared');
  const restoredClass = reloaded.getState().classes[0];
  restoredClass.sessions.push({ id: 'new-session', title: 'Nouvelle séance', t: 1794000000100, deltas: {} });
  reloaded.v157FinishSession(); await reloaded.confirm();
  assert.equal(reloaded.counts.reset, 1); assert.equal(reloaded.v157SessionFinished(restoredClass), true);
});

test('saving and finishing a draft credits once and does not reset the next preparation twice', async () => {
  const app = application(), { state, c, d } = fixture(app), expected = app.calc(d, c.players[0]).coins;
  state.preparation.queuedPresetId = 'next-prepared';
  app.commitCurrentSession(true); const raw = app.rawCallbacks[0]; await app.confirm(); await raw();
  app.commitCurrentSession(true); app.v157FinishSession();
  assert.equal(c.sessions.length, 2); assert.equal(c.players[0].xp, 100 + expected);
  assert.equal(app.counts.reset, 1); assert.ok(c.sessions[1].finishedAt > 0);
  assert.equal(state.preparation.sessionPresetId, 'next-prepared');
});

for (const changed of ['class', 'session', 'draft']) {
  test(`a finish confirmation cannot reset preparation after its ${changed} changes`, async () => {
    const app = application(), { state, c, d } = fixture(app); c.draft = null;
    app.v157FinishSession();
    if (changed === 'class') { const other = plain(c); other.id = 'other'; state.classes.push(other); state.cur = 'other'; }
    if (changed === 'session') c.sessions.push({ id: 'new-session', title: 'Nouvelle séance', deltas: {} });
    if (changed === 'draft') c.draft = d;
    await app.confirm(); assert.equal(app.counts.reset, 0); assert.equal(c.sessions[0].finishedAt, undefined);
  });
}

test('finishing with no recorded session or class leaves preparation and data intact', () => {
  const app = application(), { state, c } = fixture(app); c.draft = null; c.sessions = [];
  const before = plain(state.preparation); app.v157FinishSession();
  assert.equal(app.counts.reset, 0); assert.equal(app.asks.length, 0); assert.deepEqual(plain(state.preparation), before);
  state.classes = []; app.v157FinishSession(); assert.equal(app.counts.reset, 0); assert.equal(app.asks.length, 0);
});

test('optional finishedAt survives full/class gzip backups and schema-4 restore without rewriting old history', async () => {
  const app = application(), { state, c } = fixture(app); c.draft = null;
  c.sessions.push({ id: 'recent', title: 'Séance terminée', t: 1794000000000, finishedAt: 1794000000001, evaluationProtocolId: 'mario-run-session-v1', total: 12, n: 1, deltas: { p1: { xp: 12, carr: 0 } } });
  const before = plain(c.sessions); assert.equal(app.schema, 4);
  for (const scope of ['full', 'class']) {
    const envelope = app.makeBackupEnvelope(scope); assert.equal(envelope.schema, 2);
    app.validateBackupEnvelope(envelope);
    const code = await app.encodeBackupEnvelope(envelope); assert.ok(code.startsWith('MR2G.'));
    const decoded = await app.decodeBackupCode(code);
    const copy = scope === 'full' ? decoded.envelope.payload.classes[0] : decoded.envelope.payload.class;
    assert.deepEqual(plain(copy.sessions), before);
    const input = scope === 'full' ? decoded.envelope.payload : { ...app.defaults(), cur: copy.id, classes: [copy] };
    const restored = app.normalizeRestoredState(plain(input));
    assert.equal(restored.v, 4); assert.deepEqual(plain(restored.classes[0].sessions), before);
    assert.equal(Object.hasOwn(restored.classes[0].sessions[0], 'finishedAt'), false);
    app.setState(restored); app.v157FinishSession(); assert.equal(app.counts.reset, 0); assert.equal(app.asks.length, 0);
  }
  app.setState(state);
});
