const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {fixture,source,html}=require('./helpers/points-app.cjs');
const plain=v=>JSON.parse(JSON.stringify(v));
function functionCode(name){const start=html.indexOf('function '+name+'('),end=html.indexOf('\nfunction ',start+10);assert.ok(start>=0&&end>start,name);return html.slice(start,end);}
function preparation(){
 const h=fixture({pupils:35}),ctx=h.app.context;
 Object.assign(ctx,{PERIODS:Array.from({length:30},(_,i)=>i+1),VIEWS:{},selectedSessionPreset:()=>null,WARMUP_BANK:[],preparationCoherence:()=>[],preparationReadiness:()=>[],effectiveLessonMinutes:()=>105,nextSessionPriorityReminder:()=>'',sessionBankPanel:()=>'',warmupBankPanel:()=>'',gpThemeSummary:()=>'',gpThemeParams:()=>({theme:'Capacité',pct:90}),gpPreparationCardsPanel:()=>'',gpTeams:()=>'',preparationDashboard:()=>'',paddockPanel:()=>'',effectiveTimePanel:()=>'',WARMUP_DURATION_OPTIONS:[600],MONEY_OPTIONS:[0,5],gpSheetTextLooksAuto:()=>false,prepDisplayLevel:()=> 'essential'});
 vm.runInContext(html.match(/^const RELEVE_TIME_OPTIONS[^\n]+/m)[0]+'\n'+html.match(/^const FIELD_WIDTH_OPTIONS[^\n]+/m)[0]+'\n'+html.match(/^const FIELD_LENGTH_OPTIONS[^\n]+/m)[0]+'\n'+['intensityForDuration','sessionCourseText'].map(functionCode).join('\n')+'\n'+source('preparation-section.js')+'\n'+source('preparation-view.js'),ctx);
 const original=ctx.v157PreparationView;ctx.v157PreparationView=mode=>ctx.pointsPreparationView(original,mode);h.state.preparation.gpMinutes=0;return {...h,ctx};
}
test('point duration menu uses minutes, preserves legacy seconds and offers whole minutes through 60',()=>{
 const {ctx}=preparation(),options=ctx.pointsDurationOptions(270);
 for(const [seconds,label] of [[18,'0,3 min'],[90,'1,5 min'],[180,'3 min'],[270,'4,5 min'],[3600,'60 min']])assert.match(options,new RegExp('value="'+seconds+'"[^>]*>'+label));
 assert.match(options,/value="270" selected/);assert.match(ctx.pointsDurationOptions(73),/value="73" selected>1 min 13 s/);
 for(const missing of [null,undefined,'',0,NaN])assert.match(ctx.pointsDurationOptions(missing),/selected disabled>Choisir une durée/);
});
for(const mode of ['essential','advanced','expert'])test(`real ${mode} preparation exposes one minute menu per point course without changing data`,()=>{
 const h=preparation(),{ctx,state,c}=h;state.seanceCfg.courses.push({...state.seanceCfg.courses[0],dur:450,releveSec:450});const before=JSON.stringify(state);
 const rendered=ctx.v157PreparationView(mode);assert.equal((rendered.match(/data-f="courseDur"/g)||[]).length,2);assert.equal((rendered.match(/aria-label="Durée course \d en minutes"/g)||[]).length,2);assert.match(rendered,/value="450" selected>7,5 min/);assert.equal(JSON.stringify(state),before);assert.equal(c.players.length,35);
});
test('selecting 5 minutes recalculates the point maximum without global intensity, rounding the saved duration or changing an active draft',()=>{
 const h=preparation(),{ctx,state,c,d}=h,before=plain(d),old=ctx.target(c.players[0],state.seanceCfg.courses[0],state.seanceCfg),pct=state.seanceCfg.courses[0].pct;
 ctx.F.courseDur('300',{i:'0'});assert.equal(state.seanceCfg.courses[0].dur,300);assert.equal(state.seanceCfg.courses[0].pct,pct);assert.equal(state.seanceCfg.courses[0].releves,1);assert.equal(state.seanceCfg.courses[0].releveSec,300);assert.deepEqual(plain(d),before);assert.notEqual(ctx.target(c.players[0],state.seanceCfg.courses[0],state.seanceCfg),old);assert.equal(ctx.target(c.players[0],state.seanceCfg.courses[0],state.seanceCfg),ctx.pointsTarget(c.players[0],state.seanceCfg.courses[0],state.seanceCfg).points);assert.equal(ctx.pointsTarget(c.players[0],d.courses[0],d).points,64);
 for(const bad of ['0','-60','3601','1.5','']){ctx.F.courseDur(bad,{i:'0'});assert.equal(state.seanceCfg.courses[0].dur,300);}
});
test('plot, figure-eight and intermittent controls are preserved',()=>{
 const h=preparation(),{ctx,state,c}=h;
 for(const device of ['plots','points8']){ctx.F.cfgDevice(device);const rendered=ctx.seanceConfigPanel(c,state.seanceCfg);assert.doesNotMatch(rendered,/points-duration-field|en minutes/);assert.match(rendered,/data-f="courseDur"/);}
 ctx.F.cfgDevice('plots');Object.assign(state.seanceCfg.courses[0],{mode:'intermittent',work:18,rest:18,reps:10});const rendered=ctx.seanceConfigPanel(c,state.seanceCfg);assert.match(rendered,/data-f="courseWork"/);assert.doesNotMatch(rendered,/data-f="courseDur"|points-duration-field/);
});
test('full backup retains selected duration and restoring does not round historical seconds to whole minutes',async()=>{
 const h=preparation(),{ctx,state,app}=h;ctx.F.courseDur('420',{i:'0'});const envelope=app.makeBackupEnvelope('full'),code=await app.encodeBackupEnvelope(envelope),decoded=await app.decodeBackupCode(code);app.validateBackupEnvelope(decoded.envelope);const restored=app.normalizeRestoredState(decoded.envelope.payload);assert.equal(restored.seanceCfg.courses[0].dur,420);
 state.seanceCfg.courses[0].dur=73;assert.match(ctx.seanceConfigPanel(h.c,state.seanceCfg),/value="73" selected>1 min 13 s/);assert.equal(state.seanceCfg.courses[0].dur,73);
});
function observation(options={}){
 const h=fixture(options),ctx=h.app.context;
 Object.assign(ctx,{GP_TITLE_IMAGE:'data:image/png;base64,ZmFrZQ==',objectiveCharPill:()=>'<span class="char-pill">Personnage conservé</span>',gpCardPrice:c=>c.gp.cardPrice,gpRaceLaps:()=>4,gpSheetDefaultText:()=> 'Grand Prix automatique de la séance préparée'});
 vm.runInContext(functionCode('grandPrixObservationSummary'),ctx);h.c.gp={...h.c.gp,cardPrice:35};h.state.preparation.gpMinutes=15;h.state.preparation.gpSheetText='Relais préparé : 6 tours Mario, 4 tours Luigi <fictif>';
 return {...h,ctx};
}
test('points observation removes the paragraph under Luigi and reuses the prepared Grand Prix with its text and price',()=>{
 const h=observation(),{ctx,c,d,state}=h,before=JSON.stringify(state),sheet=ctx.pointsObservation(c,d);
 assert.doesNotMatch(sheet,/points-sheet-note|aucun ajustement automatique de VMA par ce score/);assert.match(sheet,/Relais préparé : 6 tours Mario, 4 tours Luigi &lt;fictif&gt;/);assert.match(sheet,/Prix d’une carte :<\/b> 35/);assert.match(sheet,/Bilan des deux coureurs/);
 assert.ok(sheet.indexOf('gp-observation-summary')>sheet.lastIndexOf('points-paper-total'));assert.equal(JSON.stringify(state),before);assert.match(ctx.pointsMaximumHtml(ctx.pointsTarget(c.players[0],d.courses[0],d)),/sans temps de virage/);
});
test('a session prepared without Grand Prix prints no Grand Prix and adds none to saved data',()=>{
 const h=observation();h.state.preparation.gpMinutes=0;const before=JSON.stringify(h.state);assert.doesNotMatch(h.ctx.pointsObservation(h.c,h.d),/gp-observation-summary|points-sheet-note/);assert.equal(JSON.stringify(h.state),before);
});
test('35 pupils and several point courses print the Grand Prix once per pair after the final course',()=>{
 const h=observation({pupils:35,courses:2}),sheet=h.ctx.pointsObservation(h.c,h.d),groups=h.ctx.seanceGroups(h.c,h.d),pairs=Math.max(groups.one.length,groups.two.length);
 assert.equal((sheet.match(/class="obs-pair-sheet points-sheet"/g)||[]).length,pairs*2);assert.equal((sheet.match(/class="gp-observation-summary"/g)||[]).length,pairs);assert.ok(sheet.indexOf('gp-observation-summary')>sheet.indexOf('Course aux points · course 2'));
 const blank=h.ctx.pointsObservation(h.c,h.d,true);assert.equal((blank.match(/class="gp-observation-summary"/g)||[]).length,1);assert.match(blank,/Classe : ________________/);assert.match(blank,/Relais préparé/);
});
