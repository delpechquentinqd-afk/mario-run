const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {source,fixture}=require('./helpers/points-app.cjs');
function model(){const c=vm.createContext({S:{seanceCfg:{}},courseIsIntermittent:()=>false,deviceParams:()=>({widthM:20,lengthM:40,widthPts:1,lengthPts:2,diagPts:4})});vm.runInContext(source('points-course.js'),c);return c;}
const plain=v=>JSON.parse(JSON.stringify(v));
function params(c,values={}){return c.pointsParams({pointsSpec:{widthM:20,lengthM:40,widthPts:1,lengthPts:2,diagPts:4,...values}});}
function brute(vma,duration,q){const ts=[q.widthM/(vma/3.6*.5),q.lengthM/(vma/3.6*.9),q.diagonalM/(vma/3.6*1.2)],ps=[q.widthPts,q.lengthPts,q.diagPts];let max=0;
 for(let a=0;a*ts[0]<=duration+1e-10;a++)for(let b=0;a*ts[0]+b*ts[1]<=duration+1e-10;b++)for(let d=0;a*ts[0]+b*ts[1]+d*ts[2]<=duration+1e-10;d++)max=Math.max(max,a*ps[0]+b*ps[1]+d*ps[2]);return max;
}
test('reference: 64 points, 16 full diagonals, 178.885 seconds, without a global intensity or reduction',()=>{const c=model(),r=c.pointsMaximum(12,180,params(c));assert.equal(r.points,64);assert.deepEqual(plain(r.counts),{width:0,length:0,diagonal:16});assert.ok(Math.abs(r.seconds-178.8854382)<1e-6);});
test('mixed combinations and custom prices agree with exhaustive integer enumeration',()=>{
 const c=model();let mixed=0;
 for(const widthM of [10,20,30])for(const lengthM of [20,40])for(const duration of [17,40,83])for(const prices of [[1,2,4],[4,2,1],[1,8,2],[0,2,3],[.7,1.3,2.1]]){
  const q=params(c,{widthM,lengthM,widthPts:prices[0],lengthPts:prices[1],diagPts:prices[2]}),r=c.pointsMaximum(12,duration,q),expected=brute(12,duration,q);assert.ok(Math.abs(r.points-expected)<1e-8,JSON.stringify({q,duration,r,expected}));if(Object.values(r.counts).filter(x=>x>0).length>1)mixed++;
 }assert.ok(mixed>0);
});
test('a width or length can beat diagonals and no category is mandatory',()=>{const c=model();assert.ok(c.pointsMaximum(12,180,params(c,{widthPts:10,diagPts:0})).counts.width>0);assert.ok(c.pointsMaximum(12,180,params(c,{lengthPts:10,diagPts:0})).counts.length>0);});
test('an unfinished route scores zero, exact time boundaries remain inclusive',()=>{const c=model(),q=params(c,{widthPts:0,lengthPts:0,diagPts:4}),t=q.diagonalM/4;assert.equal(c.pointsMaximum(12,t-1e-7,q).points,0);assert.equal(c.pointsMaximum(12,t,q).points,4);assert.equal(c.pointsMaximum(12,t*16-1e-7,q).points,60);});
test('invalid or missing speed/duration/configuration never invents a target',()=>{const c=model(),q=params(c);for(const x of [null,undefined,'',NaN,Infinity,-1,0]){assert.equal(c.pointsMaximum(x,180,q),null);assert.equal(c.pointsMaximum(12,x,q),null);}for(const values of [{widthM:null},{lengthM:0},{diagPts:-1},{widthPts:''}])assert.equal(params(c,values),null);assert.equal(c.pointsMaximum(12,1,q).points,0);assert.equal(c.pointsMaximum(12,180,params(c,{widthPts:0,lengthPts:0,diagPts:0})).points,0);});
test('VMA, dimensions, duration and each price participate in the cached target',()=>{const c=model(),q=params(c);const before=c.pointsMaximum(12,180,q);assert.equal(c.pointsMaximum(12,180,q),before);assert.notEqual(c.pointsMaximum(16,180,q).points,before.points);assert.notEqual(c.pointsMaximum(12,240,q).points,before.points);assert.notEqual(c.pointsMaximum(12,180,params(c,{lengthM:60})).points,before.points);assert.notEqual(c.pointsMaximum(12,180,params(c,{diagPts:8})).points,before.points);});
test('new draft freezes its own geometry, prices, VMA and one final reading',()=>{const h=fixture(),{app,c,d,state}=h,ctx=app.context;assert.equal(d.courses[0].releves,1);assert.equal(ctx.courseReleveSec(d.courses[0],d),180);assert.equal(ctx.target(c.players[0],d.courses[0],d),64);state.seanceCfg.deviceCfg.points.diagPts=100;state.seanceCfg.courses[0].dur=900;c.players[0].speed=20;assert.equal(ctx.target(c.players[0],d.courses[0],d),64);assert.equal(d.courses[0].pointsSpec.diagPts,4);assert.equal(d.courses[0].dur,180);});
test('three counters distinguish empty, partial and true zero; total is always derived',()=>{const h=fixture(),{app,c,d}=h,p=c.players[0],ctx=app.context;assert.equal(ctx.entry(d,p.id).cp[0][0],null);h.set(p.id,'width','0');h.set(p.id,'length','0');assert.equal(ctx.entry(d,p.id).cp[0][0],null);assert.equal(app.calc(d,p).per[0].coinDetails.points.score,null);h.set(p.id,'diagonal','0');assert.equal(ctx.entry(d,p.id).cp[0][0],0);h.set(p.id,'diagonal','16');assert.equal(ctx.entry(d,p.id).cp[0][0],64);h.set(p.id,'width','');assert.equal(ctx.entry(d,p.id).cp[0][0],null);assert.equal(h.set(p.id,'length','1.5'),false);assert.equal(h.set(p.id,'length','-1'),false);});
test('walking/regularity rewards and penalties are disabled while the existing objective credit remains',()=>{const h=fixture(),{app,c,d}=h,p=c.players[0];for(const k of ['width','length'])h.set(p.id,k,'0');h.set(p.id,'diagonal','16');let r=app.calc(d,p);assert.equal(r.coins,5);const detail=r.per[0].coinDetails;for(const k of ['regularBonus','noWalkBonus','walkPenalty','regularityPenalty'])assert.equal(detail[k],0);h.set(p.id,'diagonal','0');r=app.calc(d,p);assert.equal(r.per[0].coinDetails.objectivePenalty,app.getState().settings.objMalus);assert.equal(r.per[0].net,0);});
test('score cannot change VMA or use legacy direct-score shortcuts',()=>{const h=fixture(),{app,c,d}=h,ctx=app.context,p=c.players[0];for(const k of ['width','length'])h.set(p.id,k,'0');h.set(p.id,'diagonal','30');assert.equal(ctx.sessionSpeedAdjustment(p,d,app.calc(d,p)),null);const before=JSON.stringify(d.e);for(const action of ['cpTarget','cpStep','cpAll','cpWalk','cpReg','courseAllTargets'])ctx.A[action]({id:p.id,i:'0',k:'0',d:'1'});assert.equal(JSON.stringify(d.e),before);});

test('preparation dimensions, prices and duration immediately change its target without altering the running draft',()=>{
 const h=fixture(),{app,c,d,state}=h,ctx=app.context,p=c.players[0],cfg=state.seanceCfg;
 ctx.F.deviceParam('60',{device:'points',key:'lengthM'});assert.equal(cfg.deviceCfg.points.lengthM,60);assert.equal(ctx.target(p,d.courses[0],d),64);assert.notEqual(ctx.target(p,cfg.courses[0],cfg),64);
 ctx.F.deviceParam('8',{device:'points',key:'diagPts'});assert.equal(cfg.deviceCfg.points.diagPts,8);const before=ctx.target(p,cfg.courses[0],cfg);ctx.F.courseDur('240',{i:'0'});assert.ok(ctx.target(p,cfg.courses[0],cfg)>before);assert.equal(cfg.courses[0].releves,1);assert.equal(d.courses[0].dur,180);
});
test('validation locks all three counters and correction restores deliberate editing',()=>{
 const h=fixture(),{app,c,d}=h,p=c.players[1],ctx=app.context;for(const key of ['width','length','diagonal'])h.set(p.id,key,'0');
 d.timer.segment=1;d.timer.phase='awaiting';d.timer.acc=180000;const data={draft:d.id,segment:'1',group:'2',k:'0'};
 // The first pupil is left unknown; final validation does not insert a zero.
 app.v157ValidateReading(data);assert.equal(app.v157ReadingValidated(d,1,0),true);assert.equal(h.set(p.id,'diagonal','2'),false);app.cancel();app.advance(450);ctx.v160ReviewLastCourse();app.v157CorrectReading(data);assert.equal(h.set(p.id,'diagonal','2'),true);assert.equal(ctx.entry(d,p.id).cp[0][0],8);
});
test('35 pupils and both groups finish one final reading, save zero scores and never double-credit',async()=>{
 const h=fixture({pupils:35}),{app,c,d}=h,ctx=app.context;
 for(const p of c.players)for(const key of ['width','length','diagonal'])h.set(p.id,key,'0');
 d.timer.segment=1;d.timer.phase='awaiting';d.timer.acc=180000;const xp=c.players.map(p=>p.xp);app.v157ValidateReading({draft:d.id,segment:'1',group:'2',k:'0'});assert.equal(d.timer.completed,true);await app.confirm();
 const saved=c.sessions.at(-1);assert.equal(Object.keys(saved.deltas).length,35);assert.ok(c.players.every((p,i)=>p.xp===xp[i]));const before=JSON.stringify(c);app.commitCoursesAndContinueGP();assert.equal(JSON.stringify(c),before);
 const detail=JSON.parse(saved.deltas.p1.coinDetails).courses[0].points;assert.equal(detail.score,0);assert.deepEqual(plain(detail.counts),{width:0,length:0,diagonal:0});
});
test('recording retains all counters, the exact price table, maximum and VMA; changing preparation cannot rewrite the snapshot',async()=>{
 const h=fixture(),{app,c,d,state}=h,ctx=app.context,p=c.players[0];for(const key of ['width','length'])h.set(p.id,key,'0');h.set(p.id,'diagonal','16');const expected=app.calc(d,p).coins,xp=p.xp;
 app.commitCurrentSession();await app.confirm();assert.equal(p.xp,xp+expected);assert.equal(p.speed,12);const delta=c.sessions.at(-1).deltas[p.id],before=delta.coinDetails,s=JSON.parse(before).courses[0].points;assert.equal(s.score,64);assert.equal(s.maximum.points,64);assert.equal(s.parameters.diagPts,4);assert.equal(s.vma,12);
 state.seanceCfg.deviceCfg.points.diagPts=100;p.speed=18;const shown=ctx.savedCoinDetailsHtml(delta,'saved');assert.match(shown,/16/);assert.match(shown,/× 4/);assert.match(shown,/non applicable/i);assert.equal(delta.coinDetails,before);
});
test('partial counters can be saved without silently becoming a zero score or an automatic note',async()=>{
 const h=fixture(),{app,c,d}=h,p=c.players[0],ctx=app.context;h.set(p.id,'width','3');assert.equal(ctx.entry(d,p.id).cp[0][0],null);app.commitCurrentSession();await app.confirm();const s=c.sessions.at(-1),delta=s.deltas[p.id],detail=JSON.parse(delta.coinDetails).courses[0].points;
 assert.equal(detail.score,null);assert.equal(detail.counts.width,3);assert.equal(detail.counts.length,null);assert.equal(delta.xp,0);const grade=ctx.sessionGradeForPlayer(c,s,p);assert.equal(grade.total,null);assert.equal(grade.provisional,true);
});
test('full and class backups retain counters, zero/missing distinction and frozen parameters on reopening',async()=>{
 for(const scope of ['full','class']){
  const h=fixture(),{app,c,d}=h,p=c.players[0];h.set(p.id,'width','0');h.set(p.id,'diagonal','2');const envelope=app.makeBackupEnvelope(scope),code=await app.encodeBackupEnvelope(envelope),decoded=await app.decodeBackupCode(code);app.validateBackupEnvelope(decoded.envelope);
  const state=scope==='full'?decoded.envelope.payload:{...app.defaults(),cur:c.id,classes:[decoded.envelope.payload.class]};const next=require('./helpers/points-app.cjs').application();next.setState(next.normalizeRestoredState(state));const nc=next.getState().classes[0],nd=nc.draft;
  assert.deepEqual(plain(nd.e[p.id].pointsCounts[0]),{width:0,length:null,diagonal:2});assert.equal(nd.courses[0].pointsSpec.diagPts,4);assert.equal(next.context.createSessionDraft(nc),nd);assert.equal(next.calc(nd,nc.players[0]).per[0].coinDetails.points.score,null);assert.equal(next.context.target(nc.players[0],nd.courses[0],nd),64);
 }
});
test('old points drafts keep their recorded protocol and values; plots and figure eight delegate unchanged',()=>{
 for(const device of ['plots','points','points8']){
  const h=fixture(),{app,c,d}=h,ctx=app.context;d.device=device;d.courses[0]={dur:180,pct:100,releves:2,releveSec:90,device};d.e={};const p=c.players[0],e=ctx.entry(d,p.id);e.cp[0]=[10,12];const before=JSON.stringify(d),legacy=ctx.pointsTestLegacy.calc(d,p),after=app.calc(d,p);assert.deepEqual(plain(after),plain(legacy));assert.equal(ctx.createSessionDraft(c),d);assert.equal(d.courses[0].pointsVersion,undefined);assert.equal(JSON.stringify(d),before);assert.equal(ctx.target(p,d.courses[0],d),ctx.pointsTestLegacy.target(p,d.courses[0],d));
 }
});
test('observation A4 has exactly three trajectory rows per pupil, current prices, duration, tally zones and long names',()=>{
 const h=fixture(),{app,c,d,state}=h,ctx=app.context;c.players[0].name='Prénom composé NomSansEspacesTrèsLong'.repeat(3)+' <fictif>';d.courses[0].pointsSpec.diagPts=7;state.seanceCfg.deviceCfg.points.diagPts=99;
 const sheet=ctx.pointsObservation(c,d);assert.equal((sheet.match(/class="points-tallies"/g)||[]).length,6);assert.match(sheet,/180 secondes/);assert.match(sheet,/40 × 20/);assert.match(sheet,/>7<\/td>/);assert.doesNotMatch(sheet,/>99<\/td>|<fictif>/);assert.match(sheet,/&lt;fictif&gt;/);assert.match(sheet,/Total final/);assert.match(sheet,/Marche/);assert.match(sheet,/Sprint/);assert.doesNotMatch(sheet,/points-sheet-note/);
 const table=ctx.pointsObjectives(c,d);assert.match(table,/maximum théorique/);assert.match(table,/112/);assert.doesNotMatch(table,/Math\.round|80 %/);
});
test('three controls stay tactile, final score is automatic and no manual target/walk action is rendered',()=>{
 const h=fixture(),{app,c,d}=h,ctx=app.context;const row=ctx.pointsRow(c.players[0],d,d.courses[0],0);assert.equal((row.match(/data-f="pointsCount"/g)||[]).length,3);assert.match(row,/placeholder="—"/);assert.doesNotMatch(row,/data-a="cpTarget"|data-a="cpWalk"/);assert.match(row,/Maximum théorique : 64/);assert.match(row,/Saisie à compléter/);
});
test('a delayed counter input cannot modify another segment or a committed session',async()=>{
 const h=fixture(),{app,c,d}=h,ctx=app.context,p=c.players[0],data={draft:d.id,id:p.id,i:'0',key:'width',segment:'0'};
 d.timer.segment=1;const before=JSON.stringify(d.e);assert.equal(ctx.pointsSetCount('4',data),false);assert.equal(JSON.stringify(d.e),before);
 h.set(p.id,'width','0');h.set(p.id,'length','0');h.set(p.id,'diagonal','16');app.commitCurrentSession();await app.confirm();
 const saved=JSON.stringify(c);assert.equal(ctx.pointsSetCount('9',data),false);assert.equal(JSON.stringify(c),saved);
});
test('saved point details handle incomplete metadata without rendering imported markup',()=>{
 const h=fixture(),ctx=h.app.context,detail=h.app.calc(h.d,h.c.players[0]).per[0].coinDetails;
 detail.points.parameters=null;detail.points.duration='<img src=x>';detail.points.counts.width='<b>9</b>';
 const html=ctx.pointsDetails(detail,'saved');assert.doesNotMatch(html,/<img src=x>|<b>9<\/b>|NaN/);assert.match(html,/&lt;img src=x&gt;/);assert.match(html,/Score final en attente/);
});
test('multiple courses retain separate counters and an absent pupil receives no score or coins',async()=>{
 const h=fixture({pupils:35,courses:2}),{app,c,d}=h,ctx=app.context;app.setCurrentParticipation(c,'p35','absent-justified');
 for(const p of c.players.filter(p=>p.id!=='p35'))for(let i=0;i<2;i++)for(const key of ['width','length','diagonal'])h.set(p.id,key,key==='diagonal'?String(i+1):'0',i);
 assert.equal(ctx.entry(d,'p1').cp[0][0],4);assert.equal(ctx.entry(d,'p1').cp[1][0],8);
 app.commitCurrentSession();await app.confirm();const s=c.sessions.at(-1),snapshot=JSON.parse(s.deltas.p1.coinDetails);assert.equal(snapshot.courses[0].points.counts.diagonal,1);assert.equal(snapshot.courses[1].points.counts.diagonal,2);assert.equal(s.deltas.p35,undefined);
});
test('invalid input stays visibly rejected and cannot validate the previous accepted number',()=>{
 const h=fixture(),{app,c,d}=h,ctx=app.context,p=c.players[0];for(const k of ['width','length','diagonal'])h.set(p.id,k,'0');
 const score={textContent:''},attrs={},field={dataset:{f:'pointsCount',draft:d.id,id:p.id,i:'0',key:'width'},value:'1.5',setAttribute:(k,v)=>attrs[k]=v,removeAttribute:k=>delete attrs[k],setCustomValidity(){},closest:()=>({querySelector:()=>score}),focus(){this.focused=true;}};
 const before=JSON.stringify(d.e);ctx.pointsInputListener({target:field});assert.equal(attrs['aria-invalid'],'true');assert.match(score.textContent,/Valeur refusée/);assert.equal(JSON.stringify(d.e),before);
 ctx.document.querySelector=()=>field;ctx.A.seanceValidateGroup({draft:d.id,segment:'0',group:'1',k:'0'});assert.equal(field.focused,true);assert.equal(app.v157ReadingValidated(d,0,0),false);assert.match(app.toasts.at(-1),/corrige le compteur/);
 field.value='2';field.closest=()=>null;ctx.pointsInputListener({target:field});assert.equal(attrs['aria-invalid'],undefined);assert.equal(ctx.entry(d,p.id).cp[0][0],2);
});
test('real preparation and session views expose the three counters, exact duration and matching instructions',()=>{
 const h=fixture({pupils:35}),ctx=h.app.context,prep=ctx.seanceConfigPanel(h.c,h.state.seanceCfg),session=ctx.seanceEntry(h.c);
 for(const key of ['lengthM','widthM','widthPts','lengthPts','diagPts'])assert.match(prep,new RegExp('data-key="'+key+'"'));
 assert.match(prep,/data-f="courseDur"[^>]*aria-label="Durée course 1 en minutes"/);assert.match(prep,/value="180" selected>3 min/);assert.doesNotMatch(prep,/data-f="courseIntensity"|data-f="courseReleveSec"/);
 const inf=ctx.seanceSegmentInfo(h.d),groups=ctx.seanceGroups(h.c,h.d),n=(inf.group===1?groups.one:groups.two).length;
 assert.equal((session.match(/data-f="pointsCount"/g)||[]).length,n*3);assert.match(session,/Course aux points · relevé final/);assert.match(session,/Renseigne les trois compteurs/);assert.match(session,/id="seance-timer-value"/);assert.doesNotMatch(session,/La cible 🎯 remplit|data-a="cpWalk"/);
});
