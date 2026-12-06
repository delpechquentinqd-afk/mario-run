const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {application,fixture,plain}=require('./helpers/validation-app.cjs');
const backup=require('./helpers/backup-app.cjs');
for(const changed of ['class','draft','removed draft'])test(`a cancellation cannot remove another ${changed}`,async()=>{
 const app=application(),{c,d,state}=fixture(app),other=plain(c);other.id='other';other.draft.id='other-draft';state.classes.push(other);
 app.v161CancelSession();const beforeOther=JSON.stringify(other);
 if(changed==='class')state.cur='other';
 if(changed==='draft')c.draft={...plain(d),id:'new-draft'};
 if(changed==='removed draft')c.draft=null;
 const before=JSON.stringify(state);await app.confirm();assert.equal(JSON.stringify(state),before);assert.equal(JSON.stringify(other),beforeOther);assert.equal(app.counts.save,0);assert.match(app.toasts.at(-1),/Aucune saisie n’a été annulée/);
});
test('valid cancellation affects only its own draft and duplicated confirmation is harmless',async()=>{
 const app=application(),{c,state}=fixture(app),other=plain(c);other.id='other';state.classes.push(other);const before=JSON.stringify(other),history=JSON.stringify(c.sessions);
 app.v161CancelSession();const cb=app.rawCallbacks.at(-1);await app.confirm();await cb();
 assert.equal(c.draft,null);assert.equal(JSON.stringify(other),before);assert.equal(JSON.stringify(c.sessions),history);assert.equal(app.counts.save,1);
});
function state(){const s=backup.v13155State(),c=s.classes[0];c.gpProfiles=Object.fromEntries(['runner1','runner2','whole','teams'].map(key=>[key,{...plain(c.gp),profile:key,t0:Date.now()-4000,acc:1000}]));return s;}
for(const scope of ['full','class'])test(`${scope} backup pauses every GP profile in the exported copy, without changing live data`,()=>{
 const api=backup.application(),s=state();api.setState(s);const before=JSON.stringify(s),env=api.makeBackupEnvelope(scope),c=scope==='full'?env.payload.classes[0]:env.payload.class;
 for(const timer of Object.values(c.gpProfiles)){assert.equal(timer.t0,null);assert.ok(timer.acc>=5000&&timer.acc<10000);}
 assert.equal(JSON.stringify(s),before);api.validateBackupEnvelope(env);
});
test('reopening stored data pauses all profiles and preserves results, cycle, classes and readings',()=>{
 const api=backup.application(),s=state(),before=plain(s.classes[0]),out=api.normalizeRestoredState(plain(s)),c=out.classes[0];
 for(const timer of Object.values(c.gpProfiles)){assert.equal(timer.t0,null);assert.ok(timer.acc>=5000&&timer.acc<10000);}
 for(const field of ['sessions','players','cycleSessionCount','races'])assert.deepEqual(plain(c[field]),before[field]);
 assert.deepEqual(plain(c.draft.e),before.draft.e);
});
test('page closure pauses all profiles, including shared references, without counting time twice',()=>{
 const s=state(),c=s.classes[0],now=Date.now(),timer={t0:now-5000,acc:1000};c.gp=timer;c.gpProfiles.runner1=timer;
 const DateFixed=class extends Date{static now(){return now;}};
 const ctx=vm.createContext({S:s,Date:DateFixed});vm.runInContext(fs.readFileSync('src/timer-pause.js','utf8'),ctx);ctx.pauseActiveTimers();ctx.pauseActiveTimers();
 assert.equal(c.gp.t0,null);assert.equal(c.gp.acc,6000);assert.ok(Object.values(c.gpProfiles).every(p=>p.t0===null));
});
test('restore keeps the existing 30-minute clock-gap rule for secondary profiles',()=>{
 const api=backup.application(),s=state(),p=s.classes[0].gpProfiles.runner2;p.t0=Date.now()-3600000;p.acc=1200;
 const out=api.normalizeRestoredState(s);assert.equal(out.classes[0].gpProfiles.runner2.t0,null);assert.equal(out.classes[0].gpProfiles.runner2.acc,1200);
});
