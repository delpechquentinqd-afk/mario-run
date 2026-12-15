const {restoreTimers}=require('./helpers/approved-v13161.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const {gzipSync}=require('node:zlib');
const {readFileSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {application,v13155State,plain,html,block}=require('./helpers/backup-app.cjs');
function fixture(options={}){const app=application(options);app.setState(app.normalizeRestoredState(v13155State()));return app;}
function envelope(app,scope='full'){return plain(app.makeBackupEnvelope(scope));}
function resign(app,e){e.checksum=app.backupChecksum(JSON.stringify(e.payload));return e;}
function fakeDB(app,{abort=false,throwPut=false,newer=false}={}){
  const records=new Map([['current',{state:JSON.stringify(app.getState()),changedAt:app.getState().localDataUpdatedAt+(newer?1:0)}]]);
  const db={transaction(){
    const pending=new Map(records);let stopped=false;
    const tx={error:null,abort(){stopped=true;queueMicrotask(()=>tx.onabort?.());},objectStore(){return {
      get(key){const request={};queueMicrotask(()=>{request.result=pending.get(key);request.onsuccess?.();if(stopped)return;if(abort){tx.abort();return;}queueMicrotask(()=>{if(stopped)return;records.clear();for(const [k,v] of pending)records.set(k,v);tx.oncomplete?.();});});return request;},
      put(value,key){if(throwPut)throw new Error('DataCloneError');pending.set(key,plain(value));}
    };}};
    return tx;
  }};
  app.setDB(db);return records;
}
function imported(app){const e=envelope(app);e.payload.classes[0].name='Classe importée';return resign(app,e);}
for(const scope of ['full','class'])test(`payload integrity rejects altered ${scope} backups before preview`,()=>{
  const a=fixture(),e=envelope(a,scope),before=JSON.stringify(a.getState());
  const c=scope==='full'?e.payload.classes[0]:e.payload.class;c.players[0].xp++;
  assert.equal(a.restoreBackupEnvelope(e),false);assert.equal(a.asks.length,0);assert.equal(JSON.stringify(a.getState()),before);assert.match(a.notices.at(-1),/intégrité/);
});
for(const format of ['json','MCJ1','MCG1','bare'])test(`legacy ${format} is still importable but always confirmed, even without local classes`,async()=>{
  const a=fixture(),data=v13155State();a.getState().classes=[];
  if(format==='json')await a.v159RestoreFile({name:'ancien.json',size:100,text:async()=>JSON.stringify(data)});
  else {const json=JSON.stringify(data),code=format==='MCG1'?'MCG1.'+gzipSync(json).toString('base64'):(format==='MCJ1'?'MCJ1.':'')+Buffer.from(json).toString('base64');const decoded=await a.decodeBackupCode(code);a.restoreBackupEnvelope(decoded.envelope,'Ancien code',false);}
  assert.equal(a.getState().classes.length,0);assert.equal(a.asks.length,1);assert.match(a.asks[0].message,/sans empreinte/);
});
for(const schema of [5,99,'4',-1])test(`unsupported data schema ${schema} is rejected, not silently migrated`,()=>{
  const a=fixture(),e=envelope(a);e.payload.v=schema;resign(a,e);
  assert.equal(a.restoreBackupEnvelope(e),false);assert.equal(a.asks.length,0);
});
test('duplicate class IDs and prototype keys are rejected in V2 and legacy imports',()=>{
  const a=fixture(),data=v13155State();data.classes.push(plain(data.classes[0]));assert.throws(()=>a.v159ValidateLegacyBackup(data),/duplicate-class/);
  const malicious=JSON.parse(JSON.stringify(v13155State()).replace('"v":4','"v":4,"__proto__":{"polluted":true}'));
  assert.throws(()=>a.v159ValidateLegacyBackup(malicious),/backup-key/);assert.equal({}.polluted,undefined);
});
test('all export formats remain schema 2 and round-trip without changing balances or PIN',async()=>{
  const a=fixture(),before=JSON.stringify(a.getState());
  const e=envelope(a),encoded=await a.encodeBackupEnvelope(e),decoded=await a.decodeBackupCode(encoded);
  assert.equal(decoded.envelope.schema,2);assert.deepEqual(plain(decoded.envelope),e);
  const jsonCode='MR2J.'+Buffer.from(JSON.stringify(e)).toString('base64');assert.deepEqual(plain((await a.decodeBackupCode(jsonCode)).envelope),e);
  assert.equal(JSON.stringify(a.getState()),before);
});
test('gzip expansion is bounded and truncated gzip rejected',async()=>{
  const a=fixture(),compressed=gzipSync('x'.repeat(5000));
  await assert.rejects(a.v159ReadBackupGzip(compressed,1000),/backup-too-large/);
  assert.equal(await a.v159ReadBackupGzip(gzipSync('élève'),10),'élève');
  await assert.rejects(a.v159ReadBackupGzip(compressed.subarray(0,compressed.length-4)));
});
test('file size is checked before reading and malformed JSON never shows a confirmation',async()=>{
  const a=fixture();let read=false;
  await a.v159RestoreFile({size:81*1024*1024,text:async()=>{read=true;}});assert.equal(read,false);
  await a.v159RestoreFile({size:1,text:async()=>'{'});assert.equal(a.asks.length,0);
});
test('preview escapes names and lists classes, pupils, sessions, Grand Prix and draft without mutation',()=>{
  const a=fixture(),e=imported(a);e.payload.classes[0].name='<img src=x onerror=alert(1)>';resign(a,e);const before=JSON.stringify(a.getState());
  a.restoreBackupEnvelope(e,'<script>');const preview=a.asks[0].message;
  for(const term of ['&lt;img','&lt;script&gt;','1 élève(s)','6 séance(s)','0 Grand Prix','brouillon présent'])assert.ok(preview.includes(term),term);
  assert.doesNotMatch(preview,/<img|<script/);assert.equal(JSON.stringify(a.getState()),before);
});
test('complete restore requires two confirmations and cancellation leaves all data untouched',()=>{
  const a=fixture(),before=JSON.stringify(a.getState());a.restoreBackupEnvelope(imported(a));
  assert.equal(a.asks.length,1);a.asks[0].callback();assert.equal(a.asks.length,2);assert.equal(a.asks[1].danger,true);assert.match(a.asks[1].message,/4e A/);
  assert.equal(JSON.stringify(a.getState()),before);assert.equal(a.memory.size,0);
});
test('class import defaults to a copy, preserving the original even for a duplicate identifier',async()=>{
  const a=fixture(),e=envelope(a,'class'),before=plain(a.getState().classes[0]);a.restoreBackupEnvelope(e);await a.asks[0].callback();
  assert.equal(a.getState().classes.length,2);assert.deepEqual(plain(a.getState().classes[0]),before);
  const copy=a.getState().classes[1];assert.notEqual(copy.id,before.id);assert.match(copy.name,/restaurée/);assert.deepEqual(plain(copy.sessions),before.sessions);assert.equal(a.getState().settings.pin,'1234');
});
test('class replacement needs explicit choice and an additional destructive confirmation',async()=>{
  const a=fixture(),e=envelope(a,'class');e.payload.class.name='Remplacée';resign(a,e);a.restoreBackupEnvelope(e);a.setMode('replace');a.asks[0].callback();
  assert.equal(a.asks.length,2);assert.equal(a.getState().classes[0].name,'4e A');await a.asks[1].callback();assert.equal(a.getState().classes.length,1);assert.equal(a.getState().classes[0].name,'Remplacée');
});
test('changed state invalidates either confirmation and revalidation must start over',async()=>{
  const a=fixture();a.restoreBackupEnvelope(imported(a));a.getState().classes[0].players[0].xp++;a.asks[0].callback();assert.equal(a.asks.length,1);assert.match(a.notices.at(-1),/changé/);
  a.restoreBackupEnvelope(imported(a));a.asks.at(-1).callback();a.getState().classes[0].players[0].xp++;assert.equal(await a.asks.at(-1).callback(),false);
});
test('a running timer blocks restoring without touching the timer or draft',async()=>{
  const a=fixture(),e=imported(a);a.getState().classes[0].draft.timer.t0=Date.now();const before=JSON.stringify(a.getState());
  assert.equal(await a.applyFullBackup(e.payload),false);assert.equal(JSON.stringify(a.getState()),before);assert.match(a.notices.at(-1),/chronomètres en pause/);
});
for(const failure of ['mario-cartes-eps-before-restore-v1','mario-cartes-eps'])test(`local quota failure at ${failure} preserves working data and original persistent value`,async()=>{
  const a=fixture({localFailure:failure}),before=JSON.stringify(a.getState());a.memory.set('mario-cartes-eps',before);
  assert.equal(await a.applyFullBackup(imported(a).payload),false);assert.equal(JSON.stringify(a.getState()),before);assert.equal(a.memory.get('mario-cartes-eps'),before);assert.equal(a.isBusy(),false);
});
test('local restore preserves the previous exact record and it can be recovered after reopening',async()=>{
  const a=fixture(),before=JSON.stringify(a.getState());a.memory.set('mario-cartes-eps',before);
  assert.equal(await a.applyFullBackup(imported(a).payload),true);assert.equal(a.getState().classes[0].name,'Classe importée');
  assert.equal(JSON.parse(a.memory.get('mario-cartes-eps-before-restore-v1')).state,before);
  await a.v159RestorePrevious();a.asks.at(-1).callback();await a.asks.at(-1).callback();assert.equal(a.getState().classes[0].name,'4e A');
  assert.equal(a.getState().settings.pin,'1234');
});
for(const kind of ['abort','throwPut','newer'])test(`atomic IndexedDB ${kind} preserves current, previous, and memory`,async()=>{
  const a=fixture(),before=JSON.stringify(a.getState()),records=fakeDB(a,{[kind]:true}),persistent=plain([...records]);
  assert.equal(await a.applyFullBackup(imported(a).payload),false);assert.equal(JSON.stringify(a.getState()),before);assert.deepEqual(plain([...records]),persistent);assert.equal(a.isBusy(),false);
});
test('memory switches only after IndexedDB commit and repeated taps cannot start another restore',async()=>{
  const a=fixture(),before=JSON.stringify(a.getState()),records=fakeDB(a),e=imported(a);
  const first=a.applyFullBackup(e.payload);assert.equal(a.isBusy(),true);assert.equal(JSON.stringify(a.getState()),before);a.save();assert.equal(JSON.stringify(a.getState()),before);assert.equal(a.memory.size,0);
  assert.equal(await a.applyFullBackup(e.payload),false);assert.equal(await first,true);
  assert.equal(records.get('before-restore').state,before);assert.equal(records.get('recovery').state,before);assert.equal(records.get('current').state,JSON.stringify(a.getState()));
});
test('successful IndexedDB restore remains valid if compatibility localStorage is full',async()=>{
  const a=fixture({allLocalFail:true}),before=JSON.stringify(a.getState()),records=fakeDB(a);
  assert.equal(await a.applyFullBackup(imported(a).payload),true);assert.equal(records.get('before-restore').state,before);assert.equal(a.getState().classes[0].name,'Classe importée');
});
test('restoration preserves historical results, scoring settings, PIN and paused draft through actual codec',async()=>{
  const a=fixture(),e=imported(a),expected=plain(e.payload.classes[0]);const decoded=await a.decodeBackupCode(await a.encodeBackupEnvelope(e));
  assert.equal(await a.applyFullBackup(decoded.envelope.payload),true);
  assert.deepEqual(plain(a.getState().classes[0].sessions),expected.sessions);assert.deepEqual(plain(a.getState().classes[0].draft),expected.draft);assert.equal(a.getState().settings.regBonus,7);assert.equal(a.getState().settings.pin,'1234');
});
test('the shipped file, clipboard, rotating snapshot and IndexedDB mirror paths use the same restore pipeline',()=>{
  assert.match(html,/if\(file\)v159RestoreFile\(file\)/);assert.match(html,/return restoreBackupEnvelope\(env,sourceLabel/);
  assert.match(html,/localSnapshotRestore: \(\) => v159RestoreLocalSnapshot\(\)/);assert.match(html,/diagRestoreIDB: \(\) => v159RestoreMirror\(\)/);
  assert.match(html,/restorePreviousBackup: \(\) => v159RestorePrevious\(\)/);
  assert.match(html,/function save\(touchData=true\) \{\n  if\(typeof v159RestoreBusy/);
});
test('V131.58 pedagogical rules, PDF, media, timer and class storage format remain byte-identical',()=>{
  const {gunzipSync}=require('node:zlib');
  const previous=Buffer.concat([1,2,3].map(i=>gunzipSync(execFileSync('git',['show',`2634687879c758cfb4668728fd8adbbaff7ed343:app-part-${i}.gz`],{maxBuffer:40*1024*1024,stdio:['ignore','pipe','pipe']})))).toString('utf8');
  for(const [start,end] of [['function entry(', 'function srow('],['  copySheetPages: async () => {','  objectivePrint: () =>'],['function seanceTimerAdvance(','function focusActiveSeanceEntry('],['const GP_STEPS =','/* ---------- Vue Cartes ---------- */'],['function defaults()','function readLocalSnapshots()']])assert.equal(restoreTimers(block(start,end),previous),previous.slice(previous.indexOf(start),previous.indexOf(end,previous.indexOf(start)+start.length)),start);
  const assets=s=>[...s.matchAll(/data:[A-Za-z0-9.+/-]+;base64,[A-Za-z0-9+/=]+/g)].map(m=>require('node:crypto').createHash('sha256').update(m[0]).digest('hex'));
  assert.deepEqual(assets(html),assets(previous));
});
test('restoration is blocked while primary storage is still opening',async()=>{
 const a=fixture();a.context.storageBootstrapDone=false;const before=JSON.stringify(a.getState());
 assert.equal(await a.applyFullBackup(imported(a).payload),false);assert.equal(JSON.stringify(a.getState()),before);assert.match(a.notices.at(-1),/fin de l’ouverture/);
});
test('previous local-only copy remains recoverable when IndexedDB becomes available later',async()=>{
 const a=fixture();await a.applyFullBackup(imported(a).payload);fakeDB(a);
 assert.equal(await a.v159RestorePrevious(),true);assert.equal(a.asks.length,1);
});
test('corrupted before-restore copy cannot be restored',async()=>{
 const a=fixture();a.memory.set('mario-cartes-eps-before-restore-v1',JSON.stringify({state:JSON.stringify(v13155State()),checksum:'00000000'}));
 assert.equal(await a.v159RestorePrevious(),false);assert.equal(a.asks.length,0);assert.match(a.notices.at(-1),/intégrité/);
});
test('older Safari FileReader path uses the same mandatory preview',async()=>{
 const a=fixture();a.context.FileReader=class{readAsText(){this.result=JSON.stringify(v13155State());this.onload();}};
 assert.equal(await a.v159RestoreFile({name:'ancien-ipad.json',size:200}),true);assert.equal(a.asks.length,1);
});
test('repeated class copies have unique identifiers and readable distinct names',async()=>{
 const a=fixture(),payload=envelope(a,'class').payload;
 assert.equal(await a.applyClassBackup(payload),true);assert.equal(await a.applyClassBackup(payload),true);
 const classes=a.getState().classes;assert.equal(new Set(classes.map(c=>c.id)).size,3);assert.equal(new Set(classes.map(c=>c.name)).size,3);
 assert.match(classes[2].name,/restaurée 2/);
});

test('a failed local write preserves the preceding recovery checkpoint too',async()=>{
 const a=fixture({localFailure:'mario-cartes-eps'}),key='mario-cartes-eps-before-restore-v1';a.memory.set(key,'previous-checkpoint');
 assert.equal(await a.applyFullBackup(imported(a).payload),false);assert.equal(a.memory.get(key),'previous-checkpoint');
});
test('primary before-restore wins over a more recent local fallback attempt',async()=>{
 const a=fixture(),records=fakeDB(a),payload=imported(a).payload;await a.applyFullBackup(payload);
 const current=JSON.stringify(a.getState());a.memory.set('mario-cartes-eps-before-restore-v1',JSON.stringify({state:current,checksum:a.backupChecksum(current),savedAt:Date.now()+1000}));
 await a.v159RestorePrevious();a.asks.at(-1).callback();await a.asks.at(-1).callback();assert.equal(a.getState().classes[0].name,'4e A');
});
