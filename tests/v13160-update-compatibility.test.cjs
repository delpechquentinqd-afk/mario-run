// Use the actual stable V131.60 helper/encoder when a baseline worktree is present.
// The pinned gzip sources below keep this test independent of that optional directory.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{execFileSync}=require('node:child_process'),{createRequire}=require('node:module');
const current=require('./helpers/backup-app.cjs');
const base='4d6c69bda83a814a03be7cf1a1ee46a554a4c436',root=path.resolve(__dirname,'..');
function stable(){
 const filename=path.join(root,'tests/helpers/backup-app.cjs'),requireActual=createRequire(filename);
 const git=file=>execFileSync('git',['show',`${base}:${file}`],{cwd:root,maxBuffer:40*1024*1024,stdio:['ignore','pipe','pipe']});
 const fakeFS={...fs,readFileSync(file,options){const rel=path.relative(root,String(file));if(/^app-part-[123]\.gz$/.test(rel))return git(rel);if(rel.startsWith('src/')){const b=git(rel);return options==='utf8'?b.toString():b;}return fs.readFileSync(file,options);}};
 const context=vm.createContext({module:{exports:{}},exports:{},require:n=>n==='node:fs'?fakeFS:requireActual(n),__dirname:path.dirname(filename),__filename:filename,console,Buffer,Date,Blob,Response,TextDecoder,TextEncoder,CompressionStream,DecompressionStream,atob,btoa,setTimeout,clearTimeout});
 vm.runInContext(git('tests/helpers/backup-app.cjs').toString(),context);return context.module.exports;
}
for(const scope of ['full','class'])test(`V131.60 ${scope} gzip backup retains a 35-pupil cycle, history and draft on the next release`,async()=>{
 const old=stable(),encoder=old.application(),s=old.v13155State(),c=s.classes[0],player=structuredClone(c.players[0]),entry=structuredClone(c.draft.e.p1);
 c.players=Array.from({length:35},(_,i)=>({...structuredClone(player),id:'p'+(i+1),name:'Élève fictif '+(i+1)}));c.draft.e=Object.fromEntries(c.players.map(p=>[p.id,structuredClone(entry)]));
 c.sessions.at(-1).finishedAt=c.sessions.at(-1).t+1000;c.draft.e.p2.cp[0][1]=null;c.draft.e.p3.cp[0][2]=0;
 encoder.setState(s);const before=JSON.stringify(s),env=encoder.makeBackupEnvelope(scope),code=await encoder.encodeBackupEnvelope(env);
 const next=current.application(),decoded=await next.decodeBackupCode(code);next.validateBackupEnvelope(decoded.envelope);
 const payload=scope==='full'?decoded.envelope.payload:{...next.defaults(),cur:c.id,classes:[decoded.envelope.payload.class]};
 const restored=next.normalizeRestoredState(payload),rc=restored.classes[0];
 assert.equal(rc.players.length,35);for(const field of ['players','sessions','cycleSessionCount','races'])assert.deepEqual(JSON.parse(JSON.stringify(rc[field])),JSON.parse(JSON.stringify(c[field])));
 assert.deepEqual(JSON.parse(JSON.stringify(rc.draft.e)),JSON.parse(JSON.stringify(c.draft.e)));assert.equal(rc.draft.e.p2.cp[0][1],null);assert.equal(rc.draft.e.p3.cp[0][2],0);assert.equal(JSON.stringify(s),before);
});
