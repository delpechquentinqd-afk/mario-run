const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { gunzipSync } = require('node:zlib');
const test = require('node:test');

const root = path.resolve(__dirname, '../..');
// Exercise the code actually delivered to the PWA, rather than a copy of its
// migration or backup implementation. The embedded images need no browser.
const html = Buffer.concat([1, 2, 3].map(i =>
  gunzipSync(readFileSync(path.join(root, `app-part-${i}.gz`)))
)).toString('utf8');

function block(start, end) {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from + start.length);
  assert.ok(from >= 0 && to > from, `Application source markers: ${start} / ${end}`);
  return html.slice(from, to);
}

function declaration(name) {
  const match = html.match(new RegExp(`^const ${name}[^\\n]*`, 'm'));
  assert.ok(match, `Application declaration: ${name}`);
  return match[0];
}

const plain = value => JSON.parse(JSON.stringify(value));

function application(options={}) {
  const memory=new Map(),notices=[],asks=[],dbRecords=new Map();
  const document={addEventListener(){}};
  const localStorage={getItem:key=>memory.get(key)||null,removeItem:key=>memory.delete(key),setItem(key,value){if(options.localFailure===key||options.allLocalFail)throw new Error("QuotaExceededError");memory.set(key,String(value));}};
  const context = vm.createContext({
    console:{log(){},warn(){},error(){}}, Blob, Response, TextDecoder, TextEncoder,
    document,localStorage,clearTimeout,setTimeout,
    uid:()=>"copy-"+Math.random().toString(36).slice(2),
    v158PwaSessionActive:state=>state.classes.some(c=>c.draft?.timer?.t0),
    toast:message=>notices.push(message),
    ask:(title,message,label,callback,danger)=>asks.push({title,message,label,callback,danger}),
    backupDateTime:stamp=>String(stamp||"—"),
    esc:value=>String(value??" ").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])),
    closeSheet(){},render(){},saveUi(){},scheduleLocalSnapshot(){},scheduleIDBMirror(){},
    CompressionStream, DecompressionStream, atob, btoa,
    window: { CompressionStream, DecompressionStream },
    // Profile initialization does not participate in scoring or data encoding.
    ensureGPProfiles: c => c,
    target: () => 8,
  });
  const source = [
    declaration('APP_VERSION'), declaration('DATA_SCHEMA_VERSION'),
    declaration('KEY'), declaration('IDB_PRIMARY_NAME'), declaration('IDB_PRIMARY_STORE'),
    block('function currentSchoolYear()', 'const LOCAL_SNAPSHOT_KEY'),
    block('const DEFAULT_CARDS =', 'const DURS ='),
    declaration('RELEVE_TARGET_COINS'),
    block('function defaultCardTier(', 'function cardTier('),
    block('const EVALUATION_PROTOCOLS=', 'const charOf ='),
    block('function defaults()', 'function readLocalSnapshots()'),
    block('const PARTICIPATION_META=', 'const CYCLE_PENALTY_POINTS='),
    block('function resetRunnerRolesBySpeed(', 'const runnerLabel ='),
    block('function inferClassLevel(', 'function sessionLevels('),
    declaration('cls'),
    block('function courseIsIntermittent(', 'function courseWorkSec('),
    declaration('ncp'),
    block('function entry(', 'function srow('),
    block('function cloneJson(', 'function backupDateTime('),
    block('function readPrimaryRecord(', 'function writePrimaryRecord('),
    block('/* V131.59 — une restauration', 'async function restoreBackupText('),
    block('function save(touchData=true)', 'let S=normalizeRuntimeState(load());'),
    "let S,primaryDB=null,primaryLastSavedAt=0,primaryRecoveryLastAt=0,primaryStorageStatus='',saveFail=false,undoSlot=null,localSnapshotTimer=null,idbMirrorTimer=null;const STORAGE_AVAILABLE=true;let ui={};",
    'globalThis.api = { migrate, normalizeRestoredState, makeBackupEnvelope,',
    'validateBackupEnvelope, encodeBackupEnvelope, decodeBackupCode, calc,',
    'setState(value) { S = value; }, getState() { return S; }, defaults, backupChecksum, v159ValidateLegacyBackup, v159ReadBackupGzip, restoreBackupEnvelope, applyFullBackup, applyClassBackup, v159RestoreFile, v159RestorePrevious, v159RestoreError, save, setMode(mode){v159RestoreMode=mode;}, setDB(db){primaryDB=db;}, isBusy(){return v159RestoreBusy;},',
    'storage: { DATA_SCHEMA_VERSION, KEY, IDB_PRIMARY_NAME, IDB_PRIMARY_STORE } };',
  ].join('\n');
  vm.runInContext(source, context, { filename: 'built-application-backup.js' });
  return Object.assign(context.api,{context,memory,notices,asks,options});
}

function v13155State() {
  const courses = [{ dur: 450, pct: 90, releves: 5, releveSec: 90, device: 'plots' }];
  return {
    v: 4, protocols: [], schoolYear: '2026-2027', cur: 'class-4e', locked: true,
    localDataUpdatedAt: 1793952000000,
    settings: {
      cardPrice: 35, levelXp: 200, carrWeight: 3, carrStep: 15,
      objBonus: 5, regBonus: 7, noWalkBonus: 3, walkMalus: 4,
      objMalus: 2, regMalus: 6, malusStartSession: 7,
      warmPts: 5, recovPts: 5, rewards: [], sound: true, haptic: true, pin: '1234',
    },
    preparation: {
      title: '6e 2026 : 3 × 5 minutes', warmup: 'Footing', warmDuration: 600,
      warmBonus: 5, warmMalus: 3, gpMinutes: 15, gpFormat: 'whole', gpCardsAuto: true,
    },
    seanceCfg: {
      courses, interval: 90, spacing: 25, device: 'plots', groupMode: 'speed', groupMap: {},
      deviceCfg: { plots: { spacing: 25, lapM: 100, releveSec: 90 } },
    },
    cards: [{ id: 'banane', name: 'Banane', tier: 'small', image: 'banane.png', enabled: true }],
    classes: [{
      id: 'class-4e', name: '4e A', schoolYear: '2026-2027', archived: false,
      evaluationPresetId: 'c4s8', evaluationProtocolId: 'cycle4-eval-3-6-90-v1',
      evaluationProtocolByPreset: { c4s8: 'cycle4-eval-3-6-90-v1' },
      players: [{
        id: 'p1', name: 'Élève exemple', speed: 10, runnerRole: 'mario',
        char: 'mario', xp: 260, spent: 75, carr: 10, coach: null, note: '', log: [],
      }],
      teams: [], absent: [], participation: {}, hands: {}, races: [],
      gp: { profile: 'whole', mode: 'individual', order: [], t0: null, acc: 0 },
      sessions: Array.from({ length: 6 }, (_, i) => ({
        id: `session-${i + 1}`, t: 1793400000000 + i * 86400000,
        title: `Cycle 2026 · séance ${i + 1}`, n: 1, total: 40, carrT: 5,
        evaluationProtocolId: 'mario-run-session-v1', protocolScores: {},
        deltas: { p1: {
          xp: 40, carr: 5, objs: 1, totalObjs: 1, attained: 1, exceeded: 0,
          unmet: 0, regular: 1, walks: 0, totalReleves: 5, regularReleves: 5,
          attainedReleves: 5, exceededReleves: 0, unmetReleves: 0, walkReleves: 0,
          warm: 0, warmQuality: 'done', speedAdjustment: null,
        } },
      })),
      cycleSessionCount: 8, effectiveSessionMinutes: 105,
      draft: {
        id: 'draft-v13155', t: 1793952000000, title: '6e 2026 : 3 × 5 minutes',
        mode: 'detail', courses: plain(courses), interval: 90, spacing: 25,
        device: 'plots', groupMode: 'speed', groupMap: {}, firstGroup: 'mario',
        warmBonus: 5, warmMalus: 3,
        e: { p1: {
          ab: false, cp: [[8, 8, 8, 9, 10]], w: [[false, false, false, false, false]],
          rg: [true], q: 0, qo: false, wu: false, rc: false, warm: 'done',
        } },
        timer: { segment: 0, phase: 'ready', t0: null, acc: 0, lastMark: 0, completed: false },
      },
    }],
  };
}


module.exports={application,v13155State,plain,html,block};
