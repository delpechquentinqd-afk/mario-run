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
test('point duration menu offers exactly 1:30, 3, 6, 9 and 12 minutes and preserves other saved values read-only',()=>{
 const {ctx}=preparation(),options=ctx.pointsDurationOptions(180);
 assert.deepEqual([...options.matchAll(/<option value="(\d+)"[^>]*>/g)].map(x=>Number(x[1])),[90,180,360,540,720]);
 for(const [seconds,label] of [[90,'1 min 30 s'],[180,'3 min'],[360,'6 min'],[540,'9 min'],[720,'12 min']])assert.match(options,new RegExp('value="'+seconds+'"[^>]*>'+label));
 assert.match(options,/value="180" selected/);assert.match(ctx.pointsDurationOptions(73),/value="73" selected disabled>Durée enregistrée : 1 min 13 s/);
 for(const missing of [null,undefined,'',0,NaN])assert.match(ctx.pointsDurationOptions(missing),/selected disabled>Choisir une durée/);
});
for(const mode of ['essential','advanced','expert'])test(`real ${mode} preparation exposes one minute menu per point course without changing data`,()=>{
 const h=preparation(),{ctx,state,c}=h;state.seanceCfg.courses.push({...state.seanceCfg.courses[0],dur:450,releveSec:450});const before=JSON.stringify(state);
 const rendered=ctx.v157PreparationView(mode);assert.equal((rendered.match(/data-f="courseDur"/g)||[]).length,2);assert.equal((rendered.match(/aria-label="Durée course \d en minutes"/g)||[]).length,2);assert.match(rendered,/value="450" selected disabled>Durée enregistrée : 7 min 30 s/);assert.equal(JSON.stringify(state),before);assert.equal(c.players.length,35);
});
test('selecting 6 minutes recalculates the point maximum without global intensity, rounding the saved duration or changing an active draft',()=>{
 const h=preparation(),{ctx,state,c,d}=h,before=plain(d),old=ctx.target(c.players[0],state.seanceCfg.courses[0],state.seanceCfg),pct=state.seanceCfg.courses[0].pct;
 ctx.F.courseDur('360',{i:'0'});assert.equal(state.seanceCfg.courses[0].dur,360);assert.equal(state.seanceCfg.courses[0].pct,pct);assert.equal(state.seanceCfg.courses[0].releves,1);assert.equal(state.seanceCfg.courses[0].releveSec,360);assert.deepEqual(plain(d),before);assert.notEqual(ctx.target(c.players[0],state.seanceCfg.courses[0],state.seanceCfg),old);assert.equal(ctx.target(c.players[0],state.seanceCfg.courses[0],state.seanceCfg),ctx.pointsTarget(c.players[0],state.seanceCfg.courses[0],state.seanceCfg).points);assert.equal(ctx.pointsTarget(c.players[0],d.courses[0],d).points,64);
 for(const bad of ['0','-60','3601','1.5','']){ctx.F.courseDur(bad,{i:'0'});assert.equal(state.seanceCfg.courses[0].dur,360);}
});
test('plot, figure-eight and intermittent controls are preserved',()=>{
 const h=preparation(),{ctx,state,c}=h;
 for(const device of ['plots','points8']){ctx.F.cfgDevice(device);const rendered=ctx.seanceConfigPanel(c,state.seanceCfg);assert.doesNotMatch(rendered,/points-duration-field|en minutes/);assert.match(rendered,/data-f="courseDur"/);}
 ctx.F.cfgDevice('plots');Object.assign(state.seanceCfg.courses[0],{mode:'intermittent',work:18,rest:18,reps:10});const rendered=ctx.seanceConfigPanel(c,state.seanceCfg);assert.match(rendered,/data-f="courseWork"/);assert.doesNotMatch(rendered,/data-f="courseDur"|points-duration-field/);
});
test('full backup retains selected duration and restoring does not round historical seconds to whole minutes',async()=>{
 const h=preparation(),{ctx,state,app}=h;ctx.F.courseDur('540',{i:'0'});const envelope=app.makeBackupEnvelope('full'),code=await app.encodeBackupEnvelope(envelope),decoded=await app.decodeBackupCode(code);app.validateBackupEnvelope(decoded.envelope);const restored=app.normalizeRestoredState(decoded.envelope.payload);assert.equal(restored.seanceCfg.courses[0].dur,540);
 state.seanceCfg.courses[0].dur=73;assert.match(ctx.seanceConfigPanel(h.c,state.seanceCfg),/value="73" selected disabled>Durée enregistrée : 1 min 13 s/);assert.equal(state.seanceCfg.courses[0].dur,73);
});
function observation(options={}){
 const h=fixture(options),ctx=h.app.context;
 Object.assign(ctx,{GP_TITLE_IMAGE:'data:image/png;base64,ZmFrZQ==',objectiveCharPill:()=>'<span class="char-pill">Personnage conservé</span>',gpCardPrice:c=>c.gp.cardPrice,gpRaceLaps:()=>4,gpSheetDefaultText:()=> 'Grand Prix automatique de la séance préparée'});
 vm.runInContext(functionCode('grandPrixObservationSummary'),ctx);h.c.gp={...h.c.gp,cardPrice:35};h.state.preparation.gpMinutes=15;h.state.preparation.gpSheetText='Relais préparé : 6 tours Mario, 4 tours Luigi <fictif>';
 return {...h,ctx};
}
test('points observation retains the prepared Grand Prix and removes the old paragraph under Luigi',()=>{
 const h=observation(),{ctx,c,d,state}=h,before=JSON.stringify(state),sheet=ctx.pointsObservation(c,d);
 assert.doesNotMatch(sheet,/points-sheet-note|aucun ajustement automatique de VMA par ce score/);assert.match(sheet,/Relais préparé : 6 tours Mario, 4 tours Luigi &lt;fictif&gt;/);assert.match(sheet,/Prix d’une carte :<\/b> 35/);assert.match(sheet,/Bilan des deux coureurs/);
 assert.ok(sheet.indexOf('gp-observation-summary')>sheet.lastIndexOf('points-paper-total'));assert.equal(JSON.stringify(state),before);assert.match(ctx.pointsMaximumHtml(ctx.pointsTarget(c.players[0],d.courses[0],d)),/sans temps de virage/);
});
test('a session prepared without Grand Prix prints no Grand Prix and adds none to saved data',()=>{
 const h=observation();h.state.preparation.gpMinutes=0;const before=JSON.stringify(h.state);const sheet=h.ctx.pointsObservation(h.c,h.d);assert.doesNotMatch(sheet,/gp-observation-summary|points-sheet-note/);assert.match(sheet,/Séance préparée sans Grand Prix/);assert.equal(JSON.stringify(h.state),before);
});
function observationPages(html){return [...html.matchAll(/<section class="obs-pair-sheet points-sheet"[^>]*>[\s\S]*?<\/section>/g)].map(x=>x[0]);}
test('35 pupils and two courses use one page per pair with Grand Prix only after both courses',()=>{
 const h=observation({pupils:35,courses:2}),sheet=h.ctx.pointsObservation(h.c,h.d),groups=h.ctx.seanceGroups(h.c,h.d),pairs=Math.max(groups.one.length,groups.two.length),pages=observationPages(sheet);
 assert.equal(pages.length,pairs);assert.equal((sheet.match(/class="gp-observation-summary"/g)||[]).length,pairs);
 for(const page of pages){assert.equal((page.match(/class="points-course-block"/g)||[]).length,2);assert.ok(page.indexOf('gp-observation-summary')>page.lastIndexOf('points-paper-total'));}
 const blank=h.ctx.pointsObservation(h.c,h.d,true);assert.equal(observationPages(blank).length,1);assert.match(blank,/Classe : ________________/);assert.match(blank,/Relais préparé/);
});
function installSheetRoutes(ctx){
 Object.assign(ctx,{VIEWS:{}});ctx.A.copySheetPages=()=>ctx.ui.sheet.html;
 const start=html.indexOf('VIEWS.fiches = () => {'),end=html.indexOf('function seanceJourney(',start);
 const a=html.indexOf('  sheetA4: d => {'),b=html.indexOf('\n  exportCurrentSheetPdf:',a);
 assert.ok(start>=0&&end>start&&a>=0&&b>a);
 vm.runInContext(functionCode('inlineSheetView')+'\n'+html.slice(start,end)+'\nObject.assign(A,{'+html.slice(a,b)+'});',ctx);
}
test('real observation view and A4 export keep three courses on recto/verso with Grand Prix only at the end',()=>{
 const h=observation({courses:3}),{ctx,state}=h;installSheetRoutes(ctx);ctx.ui.sheetsSub='observation';const before=JSON.stringify(state),view=ctx.VIEWS.fiches(),pages=observationPages(view);
 assert.equal(pages.length,2);assert.doesNotMatch(pages[0],/gp-observation-summary/);assert.match(pages[1],/gp-observation-summary/);assert.ok(pages[1].indexOf('gp-observation-summary')>pages[1].lastIndexOf('points-paper-total'));
 ctx.A.sheetA4({kind:'observation'});const exported=observationPages(ctx.ui.sheet.html);assert.equal(exported.length,2);assert.equal((exported.join('').match(/class="points-course-block"/g)||[]).length,3);assert.doesNotMatch(exported[0],/gp-observation-summary/);assert.match(exported[1],/gp-observation-summary/);assert.equal(JSON.stringify(state),before);
});
test('a prepared point session without a draft keeps the correct Grand Prix after the last course',()=>{
 const h=observation({courses:2}),{ctx,c,state}=h;c.draft=null;state.seanceCfg.device='points';state.seanceCfg.courses.forEach(co=>{co.dur=90;co.releveSec=90;});installSheetRoutes(ctx);ctx.ui.sheetsSub='observation';const pages=observationPages(ctx.VIEWS.fiches());assert.equal(pages.length,1);assert.ok(pages[0].indexOf('gp-observation-summary')>pages[0].lastIndexOf('points-paper-total'));assert.match(pages[0],/Prix d’une carte :<\/b> 35/);
});
test('real objective A4 sheet prints the objective and points without any maximum-theoretical annotation',()=>{
 const h=observation(),{ctx,c,d}=h;installSheetRoutes(ctx);ctx.A.sheetA4({kind:'objective'});const sheet=ctx.ui.sheet.html;assert.match(sheet,/Objectif/);assert.match(sheet,/64/);assert.doesNotMatch(sheet,/maximums? théoriques?/i);assert.match(ctx.pointsMaximumHtml(ctx.pointsTarget(c.players[0],d.courses[0],d)),/Maximum théorique : 64/);
});
test('one to five courses never exceed two A4 sides per pair, retain every counter and keep Grand Prix solely at the end',()=>{
 const h=observation({pupils:35,courses:5}),all=h.d.courses.slice(),groups=h.ctx.seanceGroups(h.c,h.d),pairCount=Math.max(groups.one.length,groups.two.length);
 for(let count=1;count<=5;count++)for(const gpMinutes of [0,15])for(const blank of [false,true]){
  h.d.courses=all.slice(0,count);h.state.preparation.gpMinutes=gpMinutes;const before=JSON.stringify(h.state),sheet=h.ctx.pointsObservation(h.c,h.d,blank),pages=observationPages(sheet),sides=count<=2?1:2,pairs=blank?1:pairCount;
  assert.equal(pages.length,pairs*sides);assert.equal((sheet.match(/class="points-tallies"/g)||[]).length,pairs*count*6);
  for(let i=0;i<pairs;i++){
   const packet=pages.slice(i*sides,(i+1)*sides);assert.ok(packet.length<=2);assert.equal((packet.join('').match(/class="points-course-block"/g)||[]).length,count);
   assert.equal((packet.join('').match(/class="gp-observation-summary"/g)||[]).length,gpMinutes?1:0);
   if(sides===2)assert.doesNotMatch(packet[0],/gp-observation-summary/);
   if(gpMinutes)assert.ok(packet.at(-1).indexOf('gp-observation-summary')>packet.at(-1).lastIndexOf('points-paper-total'));
  }
  assert.equal(JSON.stringify(h.state),before);
 }
});
