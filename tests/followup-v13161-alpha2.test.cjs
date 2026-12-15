// Read-only presentation regressions; no browser/Safari layout is simulated here.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createRequire}=require('node:module'),{gunzipSync}=require('node:zlib'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
function harness(file){
 const filename=path.join(__dirname,file),actual=createRequire(filename),context=vm.createContext({require:n=>n==='node:test'?()=>{}:actual(n),__dirname,__filename:filename,module:{exports:{}},console,Buffer,process});
 vm.runInContext(fs.readFileSync(filename,'utf8')+'\nglobalThis.factory=app;',context);return context.factory();
}
const html=Buffer.concat([1,2,3].map(i=>gunzipSync(fs.readFileSync(path.join(root,`app-part-${i}.gz`))))).toString();
const cut=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x+a.length);assert.ok(x>=0&&y>x);return s.slice(x,y);};
function grade(status,{penalty=0,excluded=true,total=null,provisional=false,label=status}={}){return {participation:{status},disposition:{label},penalty,excluded,total,provisional};}
for(const [status,label,penalty] of [['absent-justified','Absence justifiée',0],['absent-unjustified','Absence non justifiée',1],['medical','Dispensé médical',0],['inapt','Inapte · non noté',0]])test(`cards and progress retain recorded participation: ${status}`,()=>{
 const a=harness('student-followup.test.cjs');vm.runInContext(cut(html,'const PARTICIPATION_META=','// PWA installée :')+'\n'+cut(html,'function sessionGradeForPlayer(','function fmtGrade('),a.ctx);
 a.c.sessions=[{id:'s',participation:{p1:{status}},deltas:{}}];
 const before=JSON.stringify(a.c),card=a.ctx.pCard(a.p),text=a.ctx.playerGradesPanel(a.c,a.p);
 assert.ok(card.includes(label));assert.ok(text.includes(label));assert.match(card,penalty?/pénalité cycle/:/exclu du calcul/);assert.doesNotMatch(card,/Net enregistré : 0|data-student-bonus=/);assert.equal(JSON.stringify(a.c),before);
});
test('current attendance cannot relabel a saved absence',()=>{
 const a=harness('student-followup.test.cjs');a.c.participation={p1:{status:'present'}};a.c.sessions=[{id:'s',grades:{p1:grade('medical',{label:'Dispensé médical'})},deltas:{}}];assert.match(a.ctx.pCard(a.p),/Dispensé médical/);
});
test('zero note, pending note and missing result have distinct card labels',()=>{
 const a=harness('student-followup.test.cjs'),s={id:'s',grades:{p1:{total:0}},deltas:{p1:{xp:0}}};a.c.sessions=[s];assert.match(a.ctx.pCard(a.p),/v161-card-status">0\/20/);assert.match(a.ctx.pCard(a.p),/Net enregistré : 0/);
 s.grades.p1={total:null,provisional:true};assert.match(a.ctx.pCard(a.p),/En attente de validation/);delete s.grades.p1;delete s.deltas.p1;assert.match(a.ctx.pCard(a.p),/Sans résultat enregistré/);assert.doesNotMatch(a.ctx.pCard(a.p),/v161-card-status">0\/20/);
});
test('status labels are escaped, including within historical chart titles',()=>{
 const a=harness('student-followup.test.cjs');a.c.sessions=[{id:'s',grades:{p1:grade('medical',{label:'<img src=x onerror="bad">'})},deltas:{}}];const text=a.ctx.playerGradesPanel(a.c,a.p)+a.ctx.pCard(a.p);assert.doesNotMatch(text,/<img|onerror="bad"/);assert.match(text,/&lt;img/);
});
test('the existing level bar is explicitly distinguished from grade progression',()=>{const a=harness('student-followup.test.cjs'),s=a.ctx.pCard(a.p);assert.match(s,/Progression vers le niveau suivant/);assert.match(s,/Bilan et progression →/);});
test('35-pupil class links and all group disclosures retain transient open state',()=>{
 const a=harness('class-followup.test.cjs');a.c.players=Array.from({length:35},(_,i)=>({id:'p'+i,name:'NomTrèsLongSansEspaces'.repeat(4)+' <'+i+'>'}));for(const p of a.c.players){a.cycles.set(p.id,{count:2,avg:8});a.grades[p.id]={total:null,provisional:true};}
 a.ctx.ui={};vm.runInContext(fs.readFileSync(path.join(root,'src/v13157-disclosures.js'),'utf8'),a.ctx);
 const key='bilan-group:classe:pending',before=JSON.stringify(a.c);a.ctx.v157TrackDisclosure({target:{matches:()=>true,dataset:{v157Disclosure:key},open:true}});
 const text=a.ctx.v160ClassLearningSummary(a.c,{id:'s',deltas:Object.fromEntries(a.c.players.map(p=>[p.id,{}]))},{avg:8,students:35},a.cycles);
 assert.match(text,/data-v157-disclosure="bilan-group:classe:pending" open/);for(const p of a.c.players)assert.ok(text.includes(`data-id="${p.id}"`));assert.match(text,/&lt;34&gt;/);assert.equal(JSON.stringify(a.c),before);assert.equal(a.ctx.v157DisclosureOpen('bilan-group:other:pending'),false);
});
test('older history and coin details stay open after rerender without entering backups',()=>{
 const a=harness('student-followup.test.cjs');a.c.sessions=Array.from({length:15},(_,i)=>({id:'s'+i,title:'Séance '+i,grades:{p1:{total:12}},deltas:{p1:{xp:2}}}));
 vm.runInContext(fs.readFileSync(path.join(root,'src/v13157-disclosures.js'),'utf8'),a.ctx);a.ctx.ui.v157Open={'progress-older:c1:p1':true,'progress-record:c1:p1:s0':true};const before=JSON.stringify(a.c),text=a.ctx.playerGradesPanel(a.c,a.p);
 assert.match(text,/data-v157-disclosure="progress-older:c1:p1" open/);assert.match(text,/data-v157-disclosure="progress-record:c1:p1:s0" open/);assert.equal(JSON.stringify(a.c),before);
});
test('class progression uses the existing comparable trend, never a pending or different-protocol result',()=>{
 const a=harness('class-followup.test.cjs');a.c.players=a.c.players.slice(0,4);a.c.sessions=[{id:'s1',protocol:'a',deltas:{}},{id:'s2',protocol:'b',deltas:{}},{id:'s3',protocol:'a',deltas:{}}];
 const notes={p0:[8,19,12],p1:[8,18,null],p2:[12,10,8],p3:[null,8,12]};a.ctx.sessionGradeForPlayer=(_c,s,p)=>({total:notes[p.id][Number(s.id.slice(1))-1],provisional:p.id==='p1'&&s.id==='s3'});
 const before=JSON.stringify(a.c),data=a.ctx.v160ClassLearningData(a.c,a.c.sessions.at(-1),a.cycles);assert.deepEqual(Array.from(data.groups.progress,p=>p.id),['p0']);assert.equal(JSON.stringify(a.c),before);
 const text=a.ctx.v160ClassLearningSummary(a.c,a.c.sessions.at(-1),{avg:12,students:4},a.cycles);assert.match(text,/En progression/);assert.match(text,/première et la dernière note comparable/);
});
test('A4 grade sheet keeps 35 long names exactly once across three pages and three assessment types',()=>{
 for(const protocol of [{kind:'training',label:'Séance'},{kind:'terminal',label:'Terminale'},{custom:true,label:'Personnalisé',criteria:[{id:'c'}]}]){
  const a=harness('class-followup.test.cjs');a.ctx.evaluationProtocolForSession=()=>protocol;a.ctx.byName=(x,y)=>x.name.localeCompare(y.name);a.ctx.sessionNumberInClass=()=>1;a.ctx.protocolTotalMax=()=>20;a.ctx.protocolExpectationHtml=()=>'';
  vm.runInContext(cut(html,'function gradeSheet(','VIEWS.bilan ='),a.ctx);
  a.c.name='Classe fictive';a.c.players=Array.from({length:35},(_,i)=>({id:'p'+i,name:`Prénom composé-${i} NomSansEspaces${'TrèsLong'.repeat(8)} <fictif>`}));
  for(const p of a.c.players)a.grades[p.id]=null;const before=JSON.stringify(a.c),text=a.ctx.gradeSheet(a.c,{title:'Test',t:1});
  assert.equal((text.match(/<section class="grade-sheet">/g)||[]).length,3);assert.match(text,/Élèves 27-35 sur 35/);for(const p of a.c.players)assert.equal(text.split(a.ctx.esc(p.name)).length-1,1);assert.equal(JSON.stringify(a.c),before);
 }
});
test('alpha 2 keeps all media, timer, PDF export and backup transaction code byte-identical to alpha 1',()=>{
 const base=Buffer.concat([1,2,3].map(i=>gunzipSync(execFileSync('git',['show',`7ff034a:app-part-${i}.gz`],{maxBuffer:40*1024*1024,stdio:['ignore','pipe','pipe']})))).toString();
 const media=s=>Array.from(s.matchAll(/data:[A-Za-z0-9.+/-]+;base64,[A-Za-z0-9+/=]+/g),m=>m[0]);assert.deepEqual(media(html),media(base));
 for(const [a,b] of [['function sessionRacesFor(','function gradeBlock('],['function seanceTimerAdvance(','function terrainReleveIndex('],['  copySheetPages: async () => {','  objectivePrint: () =>'],['function cloneJson(','function backupDateTime('],['/* V131.59 — une restauration','async function restoreBackupText(']])assert.equal(cut(html,a,b),cut(base,a,b),a);
 const style=s=>Array.from(s.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>/g),m=>m[0]).filter(s=>!s.includes('id="v13160-pedagogical-followup"'));assert.deepEqual(style(html),style(base));
});
