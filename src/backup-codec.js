function cloneJson(v){return JSON.parse(JSON.stringify(v));}
function backupChecksum(str){
  let x=2166136261>>>0;
  for(let i=0;i<str.length;i++){x^=str.charCodeAt(i);x=Math.imul(x,16777619)>>>0;}
  return x.toString(16).padStart(8,'0');
}
function normalizeRestoredState(data){
  const n=migrate(data||{});
  n.customSessions=Array.isArray(n.customSessions)?n.customSessions:[];
  n.uiPrefs={displayLevel:'essential',prepOpen:{paddock:true,session:false,verify:false},bankFavorites:[],warmFavorites:[],...(n.uiPrefs||{})};
  n.uiPrefs.prepOpen={paddock:true,session:true,verify:true,...(n.uiPrefs.prepOpen||{})};
  n.uiPrefs.bankFavorites=Array.isArray(n.uiPrefs.bankFavorites)?n.uiPrefs.bankFavorites:[];
  n.uiPrefs.warmFavorites=Array.isArray(n.uiPrefs.warmFavorites)?n.uiPrefs.warmFavorites:[];
  n.preparation={...defaults().preparation,...(n.preparation||{})};
  (n.classes||[]).forEach(c=>ensureGPProfiles(c));
  n.locked=false;
  return n;
}
function fullBackupState(){
  const out=cloneJson(S);
  out.locked=false;out.lastBackup=null;out.lastFullBackup=null;out.lastClassBackup=null;
  // Le PIN enseignant est propre à l'iPad et n'est jamais exporté dans un code.
  if(out.settings) out.settings.pin='';
  pauseTimersInState(out);
  return out;
}
function pauseTimersInState(state){
  const now=Date.now();
  (state?.classes||[]).forEach(c=>{
    [c.gp,...Object.values(c.gpProfiles||{})].forEach(timer=>{if(timer?.t0){timer.acc=Math.max(0,Number(timer.acc)||0)+Math.max(0,now-timer.t0);timer.t0=null;}});
    if(c.draft?.timer?.t0){const t=c.draft.timer;t.acc=Math.max(0,Number(t.acc)||0)+Math.max(0,now-t.t0);t.t0=null;}
    if(c.warmupState?.t0){const w=c.warmupState;w.acc=Math.max(0,Number(w.acc)||0)+Math.max(0,now-w.t0);w.t0=null;}
  });
  return state;
}
function classBackupState(){
  const c=cls();if(!c)throw new Error('no-class');
  const copy=cloneJson(c);pauseTimersInState({classes:[copy]});
  return {class:copy,className:c.name||'',classId:c.id||''};
}
function makeBackupEnvelope(scope){
  const payload=scope==='class'?classBackupState():fullBackupState(),payloadJson=JSON.stringify(payload);
  return {magic:'MARIO_RUN_BACKUP',schema:2,scope,appVersion:APP_VERSION,createdAt:Date.now(),className:scope==='class'?(cls()?.name||''):null,checksum:backupChecksum(payloadJson),payload};
}
function validBackupId(v){return typeof v==='string'&&v.length>0&&v.length<=120&&/^[A-Za-z0-9_-]+$/.test(v);}
function backupFinite(v,min=-1e9,max=1e9){const n=Number(v);return Number.isFinite(n)&&n>=min&&n<=max;}
function validateBackupTree(value,depth=0,budget={nodes:0}){
  if(++budget.nodes>250000||depth>32)throw new Error('backup-complexity');
  if(value==null||typeof value==='boolean')return;
  if(typeof value==='number'){if(!Number.isFinite(value))throw new Error('backup-number');return;}
  if(typeof value==='string'){if(value.length>40*1024*1024)throw new Error('backup-string');return;}
  if(Array.isArray(value)){if(value.length>10000)throw new Error('backup-array');for(const x of value)validateBackupTree(x,depth+1,budget);return;}
  if(typeof value!=='object')throw new Error('backup-type');
  for(const [k,v] of Object.entries(value)){
    if(k==='__proto__'||k==='prototype'||k==='constructor')throw new Error('backup-key');
    if(k.length>200)throw new Error('backup-key');
    validateBackupTree(v,depth+1,budget);
  }
}
function validateBackupPlayer(p,seen){
  if(!p||typeof p!=='object'||!validBackupId(p.id)||seen.has(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>200)throw new Error('player-data');
  seen.add(p.id);
  ['xp','spent','carr'].forEach(k=>{if(p[k]!=null&&!backupFinite(p[k],0,1e9))throw new Error('player-data');});
  if(p.speed!=null&&!backupFinite(p.speed,3,30))throw new Error('player-speed');
  if(p.runnerRole!=null&&!['mario','luigi'].includes(p.runnerRole))throw new Error('player-role');
  if(p.note!=null&&(typeof p.note!=='string'||p.note.length>10000))throw new Error('player-note');
  if(p.log!=null&&(!Array.isArray(p.log)||p.log.length>5000))throw new Error('player-log');
}
function validateBackupSession(ss,playerIds){
  if(!ss||typeof ss!=='object'||!validBackupId(ss.id)||typeof ss.title!=='string'||ss.title.length>500)throw new Error('session-data');
  if(ss.t!=null&&!backupFinite(ss.t,0,9e15))throw new Error('session-data');
  if(ss.participation!=null){if(typeof ss.participation!=='object'||Array.isArray(ss.participation)||Object.keys(ss.participation).length>playerIds.size)throw new Error('session-participation');for(const [pid,r] of Object.entries(ss.participation)){if(!validBackupId(pid)||!r||typeof r!=='object'||Array.isArray(r)||!PARTICIPATION_META[r.status])throw new Error('session-participation');}}
  if(ss.deltas!=null){
    if(typeof ss.deltas!=='object'||Array.isArray(ss.deltas)||Object.keys(ss.deltas).length>playerIds.size)throw new Error('session-deltas');
    for(const [pid,d] of Object.entries(ss.deltas)){
      if(!validBackupId(pid)||!d||typeof d!=='object'||Array.isArray(d))throw new Error('session-deltas');
      ['xp','carr','objs','totalObjs','attained','exceeded','unmet','regular','walks','warm'].forEach(k=>{if(d[k]!=null&&!backupFinite(d[k],-1e6,1e6))throw new Error('session-deltas');});
      if(d.speedAdjustment!=null){
        const a=d.speedAdjustment;
        if(!a||typeof a!=='object'||!backupFinite(a.old,3,30)||!backupFinite(a.next,3,30))throw new Error('speed-adjustment');
      }
    }
  }
}
function validateBackupRace(r,playerIds){
  if(!r||typeof r!=='object'||!validBackupId(r.id)||typeof r.title!=='string'||r.title.length>500)throw new Error('race-data');
  if(r.t!=null&&!backupFinite(r.t,0,9e15))throw new Error('race-data');
  if(r.ranking!=null){
    if(!Array.isArray(r.ranking)||r.ranking.length>200)throw new Error('race-ranking');
    r.ranking.forEach(row=>{
      if(!row||typeof row!=='object'||!Array.isArray(row.pids)||row.pids.length>200)throw new Error('race-ranking');
      row.pids.forEach(pid=>{if(!validBackupId(pid))throw new Error('race-player');});
      if(row.reward!=null&&!backupFinite(row.reward,-1e6,1e6))throw new Error('race-reward');
    });
  }
}
function validateBackupClass(c){
  if(!c||typeof c!=='object'||!validBackupId(c.id)||typeof c.name!=='string'||!c.name.trim()||c.name.length>200||!Array.isArray(c.players)||c.players.length>200)throw new Error('class-data');
  const seen=new Set();
  c.players.forEach(p=>validateBackupPlayer(p,seen));
  c.players.forEach(p=>{if(p.coach!=null&&(!validBackupId(p.coach)||!seen.has(p.coach)))throw new Error('player-coach');if(p.char!=null&&(typeof p.char!=='string'||p.char.length>80))throw new Error('player-char');});
  if(c.absent!=null){if(!Array.isArray(c.absent)||c.absent.length>200)throw new Error('absent-data');c.absent.forEach(id=>{if(!validBackupId(id)||!seen.has(id))throw new Error('absent-data');});}
  if(c.participation!=null){if(typeof c.participation!=='object'||Array.isArray(c.participation)||Object.keys(c.participation).length>200)throw new Error('participation-data');for(const [pid,r] of Object.entries(c.participation)){if(!validBackupId(pid)||!seen.has(pid)||!r||typeof r!=='object'||Array.isArray(r)||!PARTICIPATION_META[r.status])throw new Error('participation-data');}}
  if(c.teams!=null){
    if(!Array.isArray(c.teams)||c.teams.length>100)throw new Error('team-data');
    const teamIds=new Set();
    c.teams.forEach(t=>{if(!t||typeof t!=='object'||!validBackupId(t.id)||teamIds.has(t.id)||typeof t.name!=='string'||t.name.length>200||!Array.isArray(t.members)||t.members.length>200)throw new Error('team-data');teamIds.add(t.id);t.members.forEach(id=>{if(!validBackupId(id)||!seen.has(id))throw new Error('team-member');});});
  }
  if(c.sessions!=null){if(!Array.isArray(c.sessions)||c.sessions.length>1000)throw new Error('session-data');c.sessions.forEach(ss=>validateBackupSession(ss,seen));}
  if(c.races!=null){if(!Array.isArray(c.races)||c.races.length>1000)throw new Error('race-data');c.races.forEach(r=>validateBackupRace(r,seen));}
  if(c.warmupState!=null&&typeof c.warmupState!=='object')throw new Error('warmup-data');
  if(c.draft!=null&&typeof c.draft!=='object')throw new Error('draft-data');
  return true;
}
function validateBackupEnvelope(env){
  if(!env||env.magic!=='MARIO_RUN_BACKUP'||Number(env.schema)!==2||!['full','class'].includes(env.scope))throw new Error('format-v2');
  if(typeof env.checksum!=='string'||!/^[0-9a-f]{8}$/i.test(env.checksum)||backupChecksum(JSON.stringify(env.payload))!==env.checksum)throw new Error('checksum');
  validateBackupTree(env.payload);
  if(env.dataSchema!=null&&(!Number.isInteger(env.dataSchema)||env.dataSchema<1||env.dataSchema>DATA_SCHEMA_VERSION))throw new Error('backup-version');
  if(env.scope==='full'){
    if(!env.payload||typeof env.payload!=='object'||!Array.isArray(env.payload.classes)||env.payload.classes.length>100)throw new Error('full-data');
    if(env.payload.settings!=null&&(typeof env.payload.settings!=='object'||Array.isArray(env.payload.settings)))throw new Error('settings-data');
    if(env.payload.cards!=null&&(!Array.isArray(env.payload.cards)||env.payload.cards.length>500))throw new Error('cards-data');
    if(env.payload.customSessions!=null&&(!Array.isArray(env.payload.customSessions)||env.payload.customSessions.length>500))throw new Error('custom-session-data');
    if(env.payload.v!=null&&(!Number.isInteger(env.payload.v)||env.payload.v<1||env.payload.v>DATA_SCHEMA_VERSION))throw new Error('backup-version');
    const classIds=new Set();
    env.payload.classes.forEach(c=>{validateBackupClass(c);if(classIds.has(c.id))throw new Error('duplicate-class');classIds.add(c.id);});
  }else{
    if(!env.payload||typeof env.payload!=='object'||!env.payload.class)throw new Error('class-data');
    validateBackupClass(env.payload.class);
  }
  return env;
}
function bytesToB64(bytes){let bin='';const chunk=0x8000;for(let i=0;i<bytes.length;i+=chunk)bin+=String.fromCharCode(...bytes.subarray(i,i+chunk));return btoa(bin);}
function b64ToBytes(str){const bin=atob(str),out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out;}
async function encodeBackupEnvelope(env){
  const json=JSON.stringify(env);
  if('CompressionStream' in window && 'DecompressionStream' in window){
    const cs=new CompressionStream('gzip'),ab=await new Response(new Blob([json]).stream().pipeThrough(cs)).arrayBuffer();
    return 'MR2G.'+bytesToB64(new Uint8Array(ab));
  }
  return 'MR2J.'+btoa(unescape(encodeURIComponent(json)));
}
// Limite aussi la taille après décompression : un petit gzip ne doit pas saturer l'iPad.
async function v159ReadBackupGzip(bytes,limit=80*1024*1024){
  if(!('DecompressionStream' in window))throw new Error('compression');
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true}),chunks=[];let size=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit)throw new Error('backup-too-large');chunks.push(decoder.decode(value,{stream:true}));}
    chunks.push(decoder.decode());return chunks.join('');
  }catch(error){try{await reader.cancel(error);}catch(_){}throw error;}
  finally{reader.releaseLock();}
}
function v159ValidateLegacyBackup(data){
  validateBackupEnvelope({magic:'MARIO_RUN_BACKUP',schema:2,scope:'full',payload:data,checksum:backupChecksum(JSON.stringify(data))});
  return data;
}
async function decompressLegacyBackup(code){
  if(code.startsWith('MCG1.'))return v159ReadBackupGzip(b64ToBytes(code.slice(5)));
  if(code.startsWith('MCJ1.'))return decodeURIComponent(escape(atob(code.slice(5))));
  return decodeURIComponent(escape(atob(code)));
}
async function decodeBackupCode(code){
  const s=String(code||'').trim();
  if(s.length>80*1024*1024)throw new Error('backup-too-large');
  if(s.startsWith('MR2G.'))return {version:2,envelope:validateBackupEnvelope(JSON.parse(await v159ReadBackupGzip(b64ToBytes(s.slice(5)))))};
  if(s.startsWith('MR2J.'))return {version:2,envelope:validateBackupEnvelope(JSON.parse(decodeURIComponent(escape(atob(s.slice(5))))))};
  const legacy=v159ValidateLegacyBackup(JSON.parse(await decompressLegacyBackup(s)));
  return {version:1,envelope:{scope:'full',payload:legacy,createdAt:null,checksum:null}};
}
