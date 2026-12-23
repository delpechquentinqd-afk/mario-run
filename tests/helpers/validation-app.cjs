const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { gunzipSync } = require('node:zlib');
const test = require('node:test');

const root = path.resolve(__dirname, '../..');
const html = Buffer.concat([1, 2, 3].map(i => gunzipSync(readFileSync(path.join(root, `app-part-${i}.gz`))))).toString('utf8');
const plain = value => JSON.parse(JSON.stringify(value));
const source = name => readFileSync(path.join(root, 'src', name), 'utf8');
function block(start, end) {
  const from = html.indexOf(start), to = html.indexOf(end, from + start.length);
  assert.ok(from >= 0 && to > from, `Delivered source markers: ${start} / ${end}`);
  return html.slice(from, to);
}
function declaration(name) {
  const match = html.match(new RegExp(`^const ${name}[^\\n]*`, 'm'));
  assert.ok(match, `Delivered declaration: ${name}`);
  return match[0];
}

// Execute the real calculations, validation paths, timer identity and backups.
// Only navigation, feedback, Grand Prix setup and speed adjustment are stubbed.
function application() {
  let now = 1794000000000, confirmation;
  const scheduled = [], buttons = [], asks = [], rawCallbacks = [], toasts=[];
  const observedPrompts=new WeakSet();
  const observePrompt=()=>{const p=context?.api?.readingPrompt();if(p&&!observedPrompts.has(p)){observedPrompts.add(p);asks.push({title:'Saisies manquantes',body:p.missing.map(p=>p.name).join(', ')});rawCallbacks.push(()=>context.v160ConfirmMissingReading(context.v160PromptData(p)));}};
  const counts = { save: 0, render: 0, undo: 0, reset: 0, snapshot: 0, logs: 0, signals:[] };
  const noOp = () => {};
  class ClockDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  let context;
  const cancel = () => {
    confirmation = undefined;
    const prompt=context.api.readingPrompt();if(prompt)context.v160CompleteMissingReading(context.v160PromptData(prompt));
    context.ui.sheet = null;
    context.v157CancelConfirmation();
  };
  context = vm.createContext({
    console, Date: ClockDate, Blob, Response, TextDecoder, TextEncoder, CompressionStream,
    DecompressionStream, atob, btoa,
    window: { CompressionStream, DecompressionStream, scrollTo: noOp },
    document: { querySelectorAll: () => buttons, getElementById:()=>null },
    setTimeout: (callback, delay) => { scheduled.push({ at: now + delay, callback }); return scheduled.length; },
    clearTimeout: noOp,
    ui: { open: {}, coinOpen: {}, terrainReleve: 0 },
    esc: value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    fmtNum: String, clamp: (n, min, max) => Math.max(min, Math.min(max, n)),
    ask: (title, body, label, callback) => {
      asks.push({ title, body, label }); rawCallbacks.push(callback);
      confirmation = context.v157ConfirmationCallback(callback);
      context.ui.sheet = { type: 'confirm' };
    },
    target: () => 10,
    bySpeedDesc: (a, b) => Number(b.speed) - Number(a.speed),
    ensureGPProfiles: noOp, sessionSpeedAdjustment: () => null,
    level: () => 1, stage: () => 0,
    addLog: (player, ...args) => { player.log.push(args); counts.logs++; },
    selectedSessionPreset: () => null,
    sessionAssessmentType: () => 'session', sessionAssessmentCoefficient: () => 0.5,
    sessionParticipationSnapshot: () => ({}), gpThemeParams: () => ({ pct: 100 }),
    deviceParams: () => ({ spacing: 25, lapM: 100, releveSec: 90 }),
    resetGPProfileRace: noOp, autoSyncPreparation: noOp,
    save: () => { counts.save++; }, saveUi: noOp,
    render: () => { counts.render++; }, rerender: () => { counts.render++; observePrompt(); },
    closeSheet: cancel, fanfare: noOp, confetti: noOp, toast: message=>toasts.push(message),
    pushUndo: () => { counts.undo++; }, focusActiveSeanceEntry: noOp,
    sessionCue: kind=>counts.signals.push(kind), visualSignal: noOp, seanceIntermittentState:()=>null, seanceReleveMarks:()=>[90,180,270], seanceElapsed:d=>d.timer.acc+(d.timer.t0?ClockDate.now()-d.timer.t0:0), fmtTimerSec:String,
    writeLocalSnapshot: () => { counts.snapshot++; },
    resetAndApplyQueuedNext: () => {
      counts.reset++;
      const state = context.api.getState();
      state.preparation = { gpMinutes: 0, sessionPresetId: state.preparation.queuedPresetId || 'default', queuedPresetId: null };
      const c = state.classes.find(c => c.id === state.cur);
      if (c) { c.draft = null; c.gpSession = null; c.gpSequence = null; }
    },
  });
  vm.runInContext([
    declaration('APP_VERSION'), declaration('DATA_SCHEMA_VERSION'), declaration('KEY'),
    block('function currentSchoolYear()', 'const LOCAL_SNAPSHOT_KEY'),
    block('const DEFAULT_CARDS =', 'const DURS ='), declaration('RELEVE_TARGET_COINS'),
    block('function defaultCardTier(', 'function cardTier('),
    block('const EVALUATION_PROTOCOLS=', 'const charOf ='),
    block('function defaults()', 'function readLocalSnapshots()'),
    block('const PARTICIPATION_META=', 'const CYCLE_PENALTY_POINTS='),
    block('function participationRecord(', 'function pauseActiveTimers('),
    block('function resetRunnerRolesBySpeed(', 'const runnerLabel ='),
    block('function inferClassLevel(', 'function sessionLevels('), declaration('cls'),
    block('function courseIsIntermittent(', 'function courseWorkSec('), declaration('ncp'),
    source('session-scoring.js'), source('coin-details-ui.js'),
    block('function seanceTotals(', 'function roleMini('),
    block('function seanceTimerEnsure(', 'function seanceElapsed('),
    block('function seanceTimerAdvance(', 'let seanceTimerInterval='),
    block('let seanceTimerInterval=', 'function focusActiveSeanceEntry('),
    block('function terrainReleveIndex(', '/* Saisie terrain'),
    block('function releveSummary(', 'function sessionSpeedAdjustment('),
    source('validation-state.js'), source('session-cancel.js'), source('session-commit.js'), source('reading-validation.js'), source('validation-ui.js'),
    block('function cloneJson(', 'function backupDateTime('),
    'let S; globalThis.api = { defaults, migrate, normalizeRestoredState, makeBackupEnvelope,',
    'validateBackupEnvelope, encodeBackupEnvelope, decodeBackupCode, calc, sessionCoinSnapshot,',
    'commitCoursesAndContinueGP, commitCurrentSession, v157FinishSession, v157SessionFinished,',
    'v157BeginValidation, v157EndValidation, v157ValidationPending, v157CancelValidationPending,',
    'v157ConfirmationCallback, v157CancelConfirmation, v157CanCommit, v157CommitKey, v157FinishKey,',
    'v157SyncValidationButtons, v157ReadingCooldownKey, v157ReadingCooling, v157BlockReadingTaps,',
    'v157ValidateReading, v157CorrectReading, v157ReadingValidated, v157ReadingKey,',
    'v157ReadingIdentityMatches, v157CanEditReading, v157CanEditCourse, v157CanEditCourseForAll,',
    'v161CancelSession, tickSeanceTimer, readingPrompt:()=>v160ReadingPrompt, readingNotice:()=>v160ReadingNotice, v160PromptData, v160ConfirmMissingReading, v160CompleteMissingReading, v160ReviewLastCourse, v157ReadingValidationControls, seanceSegmentInfo, seanceGroups, setCurrentParticipation, v160RecordedParticipants, v157ReadingSegmentForPlayer, setState(value) { S = value; }, getState() { return S; }, schema: DATA_SCHEMA_VERSION };',
  ].join('\n'), context, { filename: 'actual-validation-and-backups.js' });
  return {
    ...context.api, context, ui: context.ui, asks, rawCallbacks, counts, buttons, toasts,
    cancel,
    async confirm() {
      const p=context.api.readingPrompt();if(p)return context.v160ConfirmMissingReading(context.v160PromptData(p));
      assert.equal(typeof confirmation, 'function', 'The action requests its usual confirmation.');
      const callback = confirmation; confirmation = undefined; context.ui.sheet = null;
      await callback();
    },
    pendingCallback: () => {const p=context.api.readingPrompt();return p?()=>context.v160ConfirmMissingReading(context.v160PromptData(p)):confirmation;},
    advance(ms) {
      now += ms;
      for (;;) {
        const i = scheduled.findIndex(item => item.at <= now);
        if (i < 0) break;
        scheduled.splice(i, 1)[0].callback();
      }
    },
    button(key, cooldown) {
      const attributes = {};
      const button = { dataset: { validationKey: key, validationCooldown: cooldown }, disabled: false,
        setAttribute: (key, value) => { attributes[key] = value; }, removeAttribute: key => { delete attributes[key]; }, attributes };
      buttons.push(button); return button;
    },
  };
}

function fixture(app, { values = [10, 10, 10], courses = 1 } = {}) {
  const state = app.defaults();
  state.cur = 'class-test'; state.schoolYear = '2026-2027'; state.settings.malusStartSession = 2;
  state.preparation.gpMinutes = 0;
  const course = { dur: values.length * 90, pct: 100, releves: values.length, releveSec: 90, device: 'plots' };
  const rows = Array.from({ length: courses }, () => plain(values));
  state.seanceCfg.courses = Array.from({ length: courses }, () => plain(course));
  state.classes = [{
    id: 'class-test', name: '4e Test', schoolYear: state.schoolYear,
    players: ['p1', 'p2'].map((id, i) => ({ id, name: `Élève ${i + 1}`, speed: 12 - i * 2,
      runnerRole: i ? 'luigi' : 'mario', char: i ? 'luigi' : 'mario', xp: 100, spent: 20, carr: 5, coach: null, note: '', log: [] })),
    teams: [], absent: [], participation: {}, hands: {}, races: [],
    gp: { mode: 'teams', profile: 'teams', order: [], t0: null, acc: 0, hands: {} },
    sessions: [{ id: 'old-session', title: 'Séance historique', t: 1793400000000, total: 17, n: 1,
      deltas: { p1: { xp: 17, carr: 0, objs: 1, totalObjs: 1, regular: 1, warm: 0 } } }],
    draft: { id: 'draft-test', title: 'Séance 999', mode: 'detail',
      courses: Array.from({ length: courses }, () => plain(course)), interval: 90, spacing: 25, device: 'plots', warmBonus: 5, warmMalus: 3,
      firstGroup: 'mario', groupRotation: 'alternate',
      e: Object.fromEntries(['p1', 'p2'].map(id => [id, { ab: false, cp: plain(rows), w: rows.map(row => row.map(() => false)), rg: rows.map(() => false),
        q: 0, qo: false, wu: true, rc: false, warm: 'done' }])),
      timer: { segment: 0, phase: 'run', t0: null, acc: 12000, completed: false, validatedSegments: {}, validatedReleves: {} },
    },
  }];
  const normalized = app.migrate(state); app.setState(normalized);
  return { state: normalized, c: normalized.classes[0], d: normalized.classes[0].draft };
}
function reading(d, { segment = d.timer.segment, k = 0, group = 1 } = {}) {
  return { draft: d.id, segment: String(segment), k: String(k), group: String(group) };
}


module.exports={application,fixture,reading,plain};
