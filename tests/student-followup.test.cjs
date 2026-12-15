const {restoreTimers}=require('./helpers/approved-v13161.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path'),{gunzipSync}=require('node:zlib'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const html=Buffer.concat([1,2,3].map(i=>gunzipSync(fs.readFileSync(path.join(root,`app-part-${i}.gz`))))).toString('utf8');
const block=(a,b)=>{const x=html.indexOf(a),y=html.indexOf(b,x+a.length);assert.ok(x>=0&&y>x);return html.slice(x,y);};
const plain=v=>JSON.parse(JSON.stringify(v));
function app(){
 const player={id:'p1',name:'Élève <test>',xp:200,spent:30,speed:11},c={id:'c1',players:[player],sessions:[]};let calls=0;
 const ctx=vm.createContext({console,ui:{},S:{settings:{regBonus:999,noWalkBonus:999,walkMalus:999}},
  sessionGradeForPlayer:(_c,s,p)=>{calls++;return s.grades?.[p.id]||null;},
  evaluationProtocolForSession:(_c,s)=>({id:s.protocol===null?null:s.protocol||'protocole-a'}),
  sessionAssessmentType:s=>s.kind||'training',sessionAssessmentLabel:s=>s.kind||'Séance',sessionAssessmentCoefficient:s=>s.coef||1,CYCLE_PENALTY_POINTS:2,
  cls:()=>c,charOf:()=>({id:'mario',e:'🏃'}),currentGroupRole:()=> 'mario',roleMini:()=> '🔴',level:()=>1,levelPct:()=>20,kartSVG:()=>'<svg></svg>',coins:p=>p.xp-p.spent,fmtNum:String,
  v157DisclosureOpen:()=>false,fmtDate:()=> '02/12/2026',esc:v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))});
 vm.runInContext([block('function fmtGrade(','function classCycleGrade('),block('function coinAmount(','function terrainReleveIndex('),block('function v160RecordedNumber(','function pCard('),block('function pCard(','function playerGrid('),block('function v160GradeStatus(','function playerHistoryBars(')].join('\n'),ctx);
 return {ctx,c,p:player,get calls(){return calls;}};
}
function snapshot({bonus=5,noWalk=3,walk=2,objective=4,regular=6,warm=0,net=17,mode='detail'}={}){
 return {version:1,mode,coins:net,warmDelta:warm,courses:[{version:1,regular:true,noWalk:true,readingsComplete:true,targetKnown:true,expected:5,net,baseCoins:25,extraCoins:0,regularBonus:bonus,noWalkBonus:noWalk,walkPenalty:walk,objectivePenalty:objective,regularityPenalty:regular}]};
}
function session(n,{note=12,protocol='protocole-a',kind='training',coef=1,delta={},grade={}}={}){
 return {id:'s'+n,title:'Séance 2026 '+n,t:n,protocol,kind,assessmentCoefficient:coef,grades:{p1:{total:note,hasGP:false,...grade}},deltas:{p1:delta}};
}
for(const value of [null,undefined,'',false,NaN,Infinity,'nope'])test(`missing numeric field ${String(value)} stays unknown`,()=>{
 assert.equal(app().ctx.v160RecordedNumber(value),null);
});
test('zero and numerical strings from older records remain valid',()=>{const a=app();assert.equal(a.ctx.v160RecordedNumber(0),0);assert.equal(a.ctx.v160RecordedNumber('0'),0);assert.equal(a.ctx.v160RecordedNumber('12.5'),12.5);});
test('bonuses and maluses are read from frozen snapshots, independently of current settings and floors',()=>{
 const a=app(),saved=snapshot({warm:5,net:17});saved.sessionFloorAdjustment=9;saved.courses[0].floorAdjustment=7;
 const data={xp:17,coinDetails:JSON.stringify(saved)},before=JSON.stringify(data),r=a.ctx.v160RecordedCoins(data);
 assert.equal(r.bonus,13);assert.equal(r.malus,12);assert.equal(r.net,17);assert.equal(r.known,true);assert.equal(JSON.stringify(data),before);
});
test('negative warm-up is counted as a recorded malus, never as a new calculation',()=>{
 const r=app().ctx.v160RecordedCoins({xp:4,coinDetails:snapshot({warm:-3})});assert.equal(r.bonus,8);assert.equal(r.malus,15);assert.equal(r.net,4);assert.equal(r.mismatch,true);
});
for(const detail of [null,'{bad',{}, {version:2},snapshot({mode:'quick'}),{...snapshot(),courses:[]},{...snapshot(),warmDelta:null}])test('missing, quick or incompatible detail is distinct from zero',()=>{
 const r=app().ctx.v160RecordedCoins({xp:0,coinDetails:detail});assert.equal(r.net,0);assert.equal(r.known,false);assert.equal(r.bonus,null);assert.equal(r.malus,null);
});
test('a real zero bonus/malus remains known; an incomplete component does not',()=>{
 const a=app(),s=snapshot({bonus:0,noWalk:0,walk:0,objective:0,regular:0});let r=a.ctx.v160RecordedCoins({xp:0,coinDetails:s});assert.equal(r.known,true);assert.equal(r.bonus,0);assert.equal(r.malus,0);
 s.courses[0].walkPenalty=null;r=a.ctx.v160RecordedCoins({xp:0,coinDetails:s});assert.equal(r.known,false);
});
test('recorded metrics retain their unit and never convert missing counts to zero',()=>{
 const a=app();let r=a.ctx.v160RecordedMetrics({totalReleves:10,attainedReleves:4,exceededReleves:2,regularReleves:8,walkReleves:0});assert.equal(r.successPct,60);assert.equal(r.regularPct,80);assert.equal(r.unit,'relevés');assert.equal(r.walks,0);
 r=a.ctx.v160RecordedMetrics({totalObjs:3,attained:2,exceeded:0,regular:1,walks:1});assert.equal(r.unit,'courses');assert.equal(r.successPct,67);
 r=a.ctx.v160RecordedMetrics({totalReleves:5});assert.equal(r.successPct,null);assert.equal(r.regularPct,null);assert.equal(r.walks,null);
 assert.equal(a.ctx.v160RecordedMetrics({totalReleves:0}),null);
});
test('inconsistent counts do not produce invented percentages',()=>{
 const r=app().ctx.v160RecordedMetrics({totalReleves:5,attainedReleves:6,exceededReleves:0,regularReleves:7});assert.equal(r.successPct,null);assert.equal(r.regularPct,null);
});
test('chronological sequence uses array order, never digits in titles or timestamp sorting',()=>{
 const a=app();a.c.sessions=[session(99,{note:10}),session(2026,{note:14})];a.c.sessions[0].t=9999;a.c.sessions[1].t=1;
 const f=a.ctx.v160PlayerFollowup(a.c,a.p);assert.deepEqual(plain(f.rows.map(r=>r.number)),[1,2]);assert.equal(f.trend.delta,4);
});
test('progress compares the same protocol, assessment type and Grand Prix status',()=>{
 const a=app();a.c.sessions=[session(1,{note:8}),session(2,{note:19,protocol:'other'}),session(3,{note:18,kind:'terminal'}),session(4,{note:20,grade:{hasGP:true}}),session(5,{note:12})];
 const f=a.ctx.v160PlayerFollowup(a.c,a.p);assert.deepEqual(plain(f.trend),{from:1,to:5,delta:4});
});
test('single, pending, excluded or absent results cannot produce a fake trend',()=>{
 const a=app();a.c.sessions=[session(1,{note:10}),session(2,{note:null,grade:{provisional:true}}),session(3,{note:null,grade:{excluded:true}}),session(4,{note:null}),session(5,{note:20,protocol:null})];assert.equal(a.ctx.v160PlayerFollowup(a.c,a.p).trend,null);
});
test('the existing weighted cycle average and penalties are reused without state writes',()=>{
 const a=app();a.c.sessions=[session(1,{note:10,coef:.5}),session(2,{note:14}),session(3,{note:18,coef:2}),session(4,{note:null,grade:{penalty:2,excluded:true}})];const before=JSON.stringify(a.c);
 const f=a.ctx.v160PlayerFollowup(a.c,a.p);assert.equal(f.cycle.avg,13.7);assert.equal(f.cycle.count,3);assert.equal(f.cycle.penaltyPoints,2);a.ctx.playerGradesPanel(a.c,a.p);assert.equal(JSON.stringify(a.c),before);
});
test('student cards label cycle average and actual available coins independently of latest credit',()=>{
 const a=app();a.c.sessions=[session(1,{delta:{xp:17,coinDetails:snapshot()}})];const rendered=a.ctx.pCard(a.p);
 assert.match(rendered,/Moyenne du cycle/);assert.match(rendered,/170 disponibles/);assert.match(rendered,/Net enregistré : 17/);assert.match(rendered,/data-student-bonus="8"/);assert.match(rendered,/data-student-malus="12"/);assert.match(rendered,/Élève &lt;test&gt;/);assert.match(rendered,/data-char="mario"/);
});
test('a pupil with no latest result is shown without bonus/malus claims',()=>{
 const a=app();a.c.sessions=[session(1)];delete a.c.sessions[0].deltas.p1;const text=a.ctx.pCard(a.p);assert.match(text,/Détail bonus\/malus non enregistré/);assert.doesNotMatch(text,/data-student-bonus/);assert.doesNotMatch(text,/Net enregistré : 0/);
});
test('all recorded sessions remain reachable beyond the first twelve and statuses are explicit',()=>{
 const a=app();a.c.sessions=Array.from({length:15},(_,i)=>session(i+1,{delta:{xp:i}}));a.c.sessions[14].grades.p1={total:null,provisional:true};
 const text=a.ctx.playerGradesPanel(a.c,a.p);assert.match(text,/Historique des 15/);assert.match(text,/3 séances antérieures/);assert.match(text,/En attente de validation/);assert.match(text,/Séance 1 ·/);assert.match(text,/Séance 15 ·/);
});
test('the shipped grading, scoring, coin snapshots, timer, PDF and restoration engine remain unchanged',()=>{
 const previous=Buffer.concat([1,2,3].map(i=>gunzipSync(execFileSync('git',['show',`ca544a4:app-part-${i}.gz`],{maxBuffer:40*1024*1024,stdio:['ignore','pipe','pipe']})))).toString('utf8');
 for(const [a,b] of [['function sessionRacesFor(','function gradeBlock('],['function entry(','function srow('],['function coinAmount(','function terrainReleveIndex('],['function seanceTimerAdvance(','function focusActiveSeanceEntry('],['  copySheetPages: async () => {','  objectivePrint: () =>'],['function cloneJson(','function backupDateTime('],['/* V131.59 — une restauration','async function restoreBackupText(']])assert.equal(restoreTimers(block(a,b),previous),previous.slice(previous.indexOf(a),previous.indexOf(b,previous.indexOf(a)+a.length)),a);
});
