const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path'),{gunzipSync}=require('node:zlib');
const html=Buffer.concat([1,2,3].map(i=>gunzipSync(fs.readFileSync(path.join(__dirname,'..',`app-part-${i}.gz`))))).toString('utf8');
function app(){
 const c={id:'classe',players:Array.from({length:6},(_,i)=>({id:'p'+i,name:'Élève '+i})),sessions:[]};
 const grades={},cycles=new Map(c.players.map(p=>[p.id,{count:3,avg:12}]));
 const esc=v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
 const ctx=vm.createContext({console,esc,fmtDate:()=> 'date',cycleGradeForPlayer:(_c,p)=>cycles.get(p.id),sessionGradeForPlayer:(_c,_s,p)=>grades[p.id]||null,
  evaluationProtocolForSession:(_c,s)=>({id:s.protocol||'protocole-a'}),sessionAssessmentType:s=>s.kind||'training',
  studentCharPill:()=>'<span class="student-char-pill">M</span>',v157DisclosureOpen:()=>false,fmtGrade:n=>String(n),v160GradeStatus:r=>r.note==null?'Non noté':r.note+'/20'});
 const a=html.indexOf('function v160RecordedNumber('),b=html.indexOf('function pCard(',a);assert.ok(a>0&&b>a);vm.runInContext(html.slice(a,b),ctx);
 return{ctx,c,grades,cycles};
}
const metric=(total,success,regular=0,walks=0)=>({totalReleves:total,attainedReleves:success,exceededReleves:0,regularReleves:regular,walkReleves:walks});
const plain=v=>JSON.parse(JSON.stringify(v));
test('class percentages use recorded reading denominators, not averages of pupil percentages',()=>{
 const a=app(),last={deltas:{p0:metric(100,100,80),p1:metric(1,0,0)}};const d=a.ctx.v160ClassLearningData(a.c,last,a.cycles);
 assert.equal(d.successPct,99);assert.equal(d.totals.success,100);assert.equal(d.totals.successTotal,101);assert.equal(d.regularPct,79);
});
test('missing counts do not dilute known rates and their coverage stays explicit',()=>{
 const a=app(),last={deltas:{p0:metric(5,4,5),p1:{xp:20},p2:{totalReleves:5}}};const d=a.ctx.v160ClassLearningData(a.c,last,a.cycles);
 assert.equal(d.records,3);assert.equal(d.totals.successRecords,1);assert.equal(d.successPct,80);assert.equal(d.totals.walkRecords,1);
});
test('legacy courses are not mixed with recent reading counts',()=>{
 const a=app(),last={deltas:{p0:metric(5,4),p1:{totalObjs:30,attained:0,exceeded:0,regular:20,walks:1}}};const d=a.ctx.v160ClassLearningData(a.c,last,a.cycles);
 assert.equal(d.records,2);assert.equal(d.successPct,80);assert.equal(d.totals.successTotal,5);
 const old=a.ctx.v160ClassLearningData(a.c,{deltas:{p1:last.deltas.p1}},a.cycles);assert.equal(old.successPct,null);assert.equal(old.regularPct,null);
});
test('known zero walking and unknown walking remain distinct',()=>{
 const a=app();let d=a.ctx.v160ClassLearningData(a.c,{deltas:{p0:metric(5,2)}},a.cycles);assert.equal(d.totals.walks,0);assert.equal(d.totals.walkRecords,1);
 d=a.ctx.v160ClassLearningData(a.c,{deltas:{p0:{totalReleves:5}}},a.cycles);assert.equal(d.totals.walkRecords,0);
 const impossible=a.ctx.v160RecordedMetrics(metric(5,2,1,7));assert.equal(impossible.walks,null);
});
test('note zero, missing, provisional, excluded and cycle penalty are separate statuses',()=>{
 const a=app();Object.assign(a.grades,{p0:{total:0},p1:{total:null,provisional:true},p2:{total:null,excluded:true},p3:{total:null,excluded:true,penalty:1},p5:{total:12}});
 const d=a.ctx.v160ClassLearningData(a.c,{deltas:{p0:{},p1:{},p5:{}}},a.cycles);
 assert.deepEqual(plain(d.groups.graded.map(p=>p.id)),['p0','p5']);assert.deepEqual(plain(d.groups.pending.map(p=>p.id)),['p1']);assert.deepEqual(plain(d.groups.excluded.map(p=>p.id)),['p2']);assert.deepEqual(plain(d.groups.penalty.map(p=>p.id)),['p3']);assert.deepEqual(plain(d.groups.missing.map(p=>p.id)),['p4']);
});
test('support uses the existing threshold: two graded sessions and cycle average below ten',()=>{
 const a=app();a.cycles.set('p0',{count:1,avg:4});a.cycles.set('p1',{count:2,avg:9.9});a.cycles.set('p2',{count:2,avg:10});a.cycles.set('p3',{count:0,avg:null});a.cycles.set('p4',{count:2,avg:0});
 const d=a.ctx.v160ClassLearningData(a.c,{deltas:{}},a.cycles);assert.deepEqual(plain(d.groups.support.map(p=>p.id)),['p1','p4']);
});
test('stored records for a removed pupil are retained in the recorded metrics only',()=>{
 const a=app(),d=a.ctx.v160ClassLearningData(a.c,{deltas:{former:metric(5,5)}},a.cycles);assert.equal(d.records,1);assert.equal(d.successPct,100);assert.equal(Object.values(d.groups).flat().some(p=>p.id==='former'),false);
});
test('summary escapes names and distinguishes results coverage from pupil percentages',()=>{
 const a=app();a.c.players[0].name='<img src=x>';a.cycles.set('p0',{count:2,avg:8});
 const text=a.ctx.v160ClassLearningSummary(a.c,{title:'<script>',t:1,deltas:{p0:metric(5,4,5)}},{avg:12,students:5},a.cycles);
 assert.match(text,/&lt;img/);assert.match(text,/&lt;script&gt;/);assert.match(text,/5\/6 élèves/);assert.match(text,/4\/5 relevés enregistrés/);assert.match(text,/1\/1 résultats/);assert.doesNotMatch(text,/<img|<script/);
});
test('empty class summary explains the absence of results, without fabricated zeros',()=>{
 const a=app(),text=a.ctx.v160ClassLearningSummary(a.c,null,{avg:null,students:0},a.cycles);assert.match(text,/Aucune séance validée/);assert.doesNotMatch(text,/0\/20|0 %/);
});
test('all derived class data and summaries leave stored state untouched',()=>{
 const a=app(),last={title:'Bilan',deltas:{p0:metric(5,4,5)}};a.c.sessions.push(last);const before=JSON.stringify(a.c);
 a.ctx.v160ClassLearningData(a.c,last,a.cycles);a.ctx.v160ClassLearningSummary(a.c,last,{avg:12,students:6},a.cycles);a.ctx.v160BilanStudentDetails(a.c,a.c.players[0],a.cycles.get('p0'),{total:12},'<p>Corps</p>');assert.equal(JSON.stringify(a.c),before);
});
test('individual class results use native touch disclosure, retain character pill and existing actions',()=>{
 const a=app(),text=a.ctx.v160BilanStudentDetails(a.c,a.c.players[0],{avg:12},{total:13},'<p>Détail initial</p>');assert.match(text,/^<details/);assert.doesNotMatch(text,/<details[^>]*\sopen/);assert.match(text,/student-char-pill/);assert.match(text,/data-a="openPlayer"/);assert.match(text,/Détail initial/);assert.match(text,/Cycle : 12\/20/);
});
test('preparation shortcut reuses the existing disclosure action and never writes pedagogical settings',()=>{
 const a=app();let opened=false,toggled=0,scrolled=0;const node={getAttribute:()=>opened?'true':'false',scrollIntoView:()=>scrolled++};
 a.ctx.document={querySelector:()=>node};a.ctx.requestAnimationFrame=f=>f();a.ctx.A={prepToggle:({id})=>{assert.equal(id,'courses');toggled++;opened=true;}};
 a.ctx.v160FocusPreparation('courses');a.ctx.v160FocusPreparation('courses');a.ctx.v160FocusPreparation('constructor');assert.equal(toggled,1);assert.equal(scrolled,2);
});
test('original bilan details and custom-grade editing remain shipped inside disclosures',()=>{
 for(const source of ['${gradeBlock(c,lastS,p)}','${savedCoinDetailsHtml(lastS?.deltas?.[p.id]','${esc(playerAdviceFromMetrics(x,p))}','data-a="openGradeSheet"'])assert.ok(html.includes(source),source);
 assert.match(html,/v160BilanStudentDetails\(c,p,cycleG,lastG/);assert.match(html,/v160ClassLearningSummary\(c,lastS,cycleClassGrade,v160Cycles\)/);
});
