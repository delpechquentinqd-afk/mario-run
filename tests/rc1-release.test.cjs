// RC1 freeze and direct V131.60 storage hand-off, distinct from backup import.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createRequire}=require('node:module'),{execFileSync}=require('node:child_process'),{gunzipSync}=require('node:zlib');
const root=path.resolve(__dirname,'..'),stable='4d6c69bda83a814a03be7cf1a1ee46a554a4c436',alpha2='b2d3d4d23f7bd11a1f6006be5677084b3f5146b3';
const git=(ref,file)=>execFileSync('git',['show',`${ref}:${file}`],{cwd:root,maxBuffer:40*1024*1024,stdio:['ignore','pipe','pipe']});
const unpack=read=>Buffer.concat([1,2,3].map(i=>gunzipSync(read(`app-part-${i}.gz`)))).toString();
const html=unpack(f=>fs.readFileSync(path.join(root,f))),plain=v=>JSON.parse(JSON.stringify(v));
function cut(s,a,b){const x=s.indexOf(a),y=s.indexOf(b,x+a.length);assert.ok(x>=0&&y>x);return s.slice(x,y);}
function oldAPI(){
 const filename=path.join(root,'tests/helpers/backup-app.cjs'),actual=createRequire(filename);
 const wrapped={...fs,readFileSync(f,options){const rel=path.relative(root,String(f));if(/^app-part-[123]\.gz$/.test(rel)||rel.startsWith('src/')){const b=git(stable,rel);return options==='utf8'?b.toString():b;}return fs.readFileSync(f,options);}};
 const context=vm.createContext({module:{exports:{}},require:n=>n==='node:fs'?wrapped:actual(n),__dirname:path.dirname(filename),Buffer,console,Date,Blob,Response,TextDecoder,TextEncoder,CompressionStream,DecompressionStream,atob,btoa,setTimeout,clearTimeout});
 vm.runInContext(git(stable,'tests/helpers/backup-app.cjs').toString(),context);return context.module.exports;
}
function boot(records,local){
 const a=require('./helpers/backup-app.cjs').application(),ctx=a.context;for(const [k,v] of local)a.memory.set(k,v);
 const db={transaction(name,mode){assert.equal(name,'records');const staged=new Map(),tx={objectStore(){return{get(key){const req={};queueMicrotask(()=>{req.result=records.get(key);req.onsuccess?.();});return req;},put(value,key){staged.set(key,structuredClone(value));}};}};if(mode==='readwrite')setImmediate(()=>{for(const [k,v] of staged)records.set(k,v);tx.oncomplete?.();});return tx;}};
 Object.assign(ctx,{openPrimaryDB:async()=>db,latestLocalSnapshot:()=>null,idbMirrorRead:async()=>null});
 vm.runInContext(fs.readFileSync(path.join(root,'src/primary-storage-write.js'),'utf8')+'\n'+cut(html,'function parseStorageCandidate(','const STORAGE_AVAILABLE=')+'\nglobalThis.rc1Boot=bootstrapPrimaryStorage;',ctx);
 return{a,ctx,run:()=>ctx.rc1Boot()};
}
for(const preferred of ['IndexedDB','localStorage'])test(`direct V131.60 ${preferred} startup and reopening preserve both classes, cycle, results and drafts`,async()=>{
 const old=oldAPI(),s=old.v13155State(),first=s.classes[0],player=structuredClone(first.players[0]),entry=structuredClone(first.draft.e.p1);
 first.players=Array.from({length:35},(_,i)=>({...structuredClone(player),id:'p'+(i+1),name:'Élève fictif '+(i+1)}));first.draft.e=Object.fromEntries(first.players.map(p=>[p.id,structuredClone(entry)]));first.draft.e.p2.cp[0][1]=null;first.draft.e.p3.cp[0][2]=0;
 const second=structuredClone(first);second.id='second-fictif';second.name='Deuxième classe fictive';s.classes.push(second);s.lastFullBackup={t:1793952000000};
 const oldApp=old.application();const saved=plain(oldApp.migrate(s)),text=JSON.stringify(saved),stale=structuredClone(saved);oldApp.setState(saved);const dataVersion=oldApp.makeBackupEnvelope('full').appVersion;stale.localDataUpdatedAt--;
 const record=t=>({state:t,changedAt:saved.localDataUpdatedAt,savedAt:1793952000000,version:dataVersion});
 const records=new Map([['current',record(preferred==='IndexedDB'?text:JSON.stringify(stale))],['recovery',record(JSON.stringify(stale))]]),local=new Map([['mario-cartes-eps',preferred==='localStorage'?text:JSON.stringify(stale)]]);
 const app=boot(records,local);await app.run();assert.equal(app.ctx.primaryMigrationLabel,preferred);assert.equal(app.ctx.storageBootstrapDone,true);
 const result=plain(app.a.getState());for(const key of ['classes','cur','settings','protocols','schoolYear','lastFullBackup'])assert.deepEqual(result[key],saved[key],key);
 const next=boot(records,app.a.memory);await next.run();assert.deepEqual(plain(next.a.getState()),result);assert.equal(records.get('current').state,JSON.stringify(result));assert.equal(records.get('recovery').state,JSON.stringify(result));
});
test('RC1 freezes the complete alpha 2 document except the two explicit release labels',()=>{
 const before=unpack(f=>git(alpha2,f));const restored=unpack(f=>git('68e5809d7e22249eabe50ceb4691c92c253a9b88',f)).replaceAll('V131.61 RC1','V131.61');assert.equal(restored,before);
 assert.equal(JSON.parse(git('68e5809d7e22249eabe50ceb4691c92c253a9b88','package.json')).version,'131.61.0-rc.1');
});
test('RC1 retains the official V131.60 update protocol and storage identifiers',()=>{
 const protocol=s=>s.replace(/^\/\*[^]*?\*\//,'').replace(/version:'(?:V131.60|V131.61 RC1|V131.63 alpha 1)'/,"version:'release'");
 assert.equal(protocol(fs.readFileSync(path.join(root,'src/pwa-updates.js'),'utf8')),protocol(git(stable,'src/pwa-updates.js').toString()));
 const before=unpack(f=>git(stable,f));for(const name of ['APP_VERSION','DATA_SCHEMA_VERSION','KEY','IDB_PRIMARY_NAME','IDB_PRIMARY_STORE','IDB_MIRROR_DB']){
 const declaration=s=>s.match(new RegExp('^const '+name+'[^\\n]*','m'))?.[0];assert.ok(declaration(before));assert.equal(declaration(html),declaration(before),name);
 }
 assert.equal(fs.readFileSync(path.join(root,'manifest.json'),'utf8'),git(stable,'manifest.json').toString());
});
