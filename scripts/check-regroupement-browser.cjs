const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const {v13155State}=require('../tests/helpers/backup-app.cjs');
let browser;
(async()=>{
 fs.mkdirSync('output',{recursive:true});
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:768,height:1024},acceptDownloads:true});
 let page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/');await page.waitForFunction(()=>typeof storageBootstrapDone!=='undefined'&&storageBootstrapDone);
 const fixture=v13155State(),base=fixture.classes[0],player=base.players[0];base.name='4e Validation fictive · 35 élèves';base.sessions=[];
 base.players=Array.from({length:35},(_,i)=>({...structuredClone(player),id:'p'+(i+1),name:'Élève fictif '+String(i+1).padStart(2,'0'),xp:0,spent:0}));
 await page.evaluate(async data=>{
  S=normalizeRestoredState(data);S.preparation.gpMinutes=0;S.settings.malusStartSession=2;const c=cls(),template=structuredClone(c.draft);c.sessions=[];
  for(let n=0;n<6;n++){
   const d=structuredClone(template);d.id='fixture-session-'+n;d.title='Cycle 2026 · parcours 99 · séance '+(n+1);d.e={};c.draft=d;
   const deltas={};
   for(const [i,p] of c.players.entries()){
    const e=entry(d,p.id),t=target(p,d.courses[0],d);e.cp[0]=[0,1,2,3,4].map(k=>Math.max(0,t-(n<2?1:n<4&&k>2?1:0)));e.w[0]=Array(5).fill(false);e.warm=n===5&&i%3===0?'good':'done';
    const r=calc(d,p),rs=releveSummary(r);p.xp+=r.coins;
    deltas[p.id]={xp:r.coins,carr:r.carr,objs:r.objs,totalObjs:r.per.length,attained:r.per.filter(x=>x.ok&&!x.exceeded).length,exceeded:r.per.filter(x=>x.exceeded).length,regular:r.per.filter(x=>x.regular).length,walks:r.per.filter(x=>x.walked).length,...rs,warm:r.warmDelta,warmQuality:e.warm,coinDetails:JSON.stringify(sessionCoinSnapshot(r,d))};
   }
   const participation={};if(n===5){delete deltas.p35;participation.p35={status:'absent-justified'};delete deltas.p33.coinDetails;}
   c.sessions.push({id:d.id,title:d.title,t:1796000000000+n*864e5,deltas,participation,hasGP:false,assessmentType:'training',assessmentCoefficient:.5,evaluationProtocolId:DEFAULT_EVALUATION_PROTOCOL_ID});
  }
  c.draft=structuredClone(template);c.draft.id='draft-unfinished';c.draft.e={};for(const p of c.players){const e=entry(c.draft,p.id);e.cp[0]=[target(p,c.draft.courses[0],c.draft),null,null,null,null];}
  ui.classHome=false;ui.tab='joueurs';save();await writePrimaryRecord(JSON.stringify(S),S.localDataUpdatedAt);render();
 },fixture);
 assert.equal(await page.locator('.v160-student-card').count(),35);
 const expected=await page.evaluate(()=>{const p=cls().players[0];return{cycle:fmtGrade(cycleGradeForPlayer(cls(),p).avg),coins:v160RecordedCoins(cls().sessions.at(-1).deltas[p.id]),fingerprint:JSON.stringify(S)};});
 for(const size of [{width:768,height:1024},{width:1024,height:768}]){
  await page.setViewportSize(size);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  const card=page.locator('.v160-student-card').filter({has:page.locator('[data-id="p1"]')});
  assert.match(await card.innerText(),new RegExp(expected.cycle.replace(',','\\,')));
  assert.equal(Number(await card.locator('[data-student-bonus]').getAttribute('data-student-bonus')),expected.coins.bonus);
  assert.equal(Number(await card.locator('[data-student-malus]').getAttribute('data-student-malus')),expected.coins.malus);
  await page.screenshot({path:`output/V13160-cartes-${size.width}.png`,animations:'disabled'});
 }
 assert.equal(await page.locator('.v160-student-card [data-id="p35"]').locator('..').innerText().then(s=>s.includes('Net enregistré : 0')),false);
 await page.locator('.v160-student-card [data-id="p1"]').click();
 await page.getByRole('heading',{name:'📈 Progression individuelle'}).waitFor();
 await page.locator('.v160-progress-history>summary').click();assert.equal(await page.locator('.v160-progress-row').count(),6);
 assert.match(await page.locator('.v160-individual-progress').innerText(),/Séance 6/);
 assert.equal(await page.evaluate(()=>JSON.stringify(S)),expected.fingerprint,'Viewing cards and progression must not alter stored data');
 await page.screenshot({path:'output/V13160-progression.png',animations:'disabled'});
 await page.locator('.sheet-x[data-a="closeSheet"]').click();
 // Class synthesis and individually foldable original reports.
 await page.evaluate(()=>{ui.tab='bilan';render();window.scrollTo(0,0);});
 assert.equal(await page.locator('.v160-bilan-student').count(),35);assert.equal(await page.locator('.v160-bilan-student[open]').count(),0);
 const summary=await page.locator('.v160-class-summary').innerText();assert.match(summary,/34.*note de séance/);assert.match(summary,/100 %/);
 assert.equal(await page.evaluate(()=>JSON.stringify(S)),expected.fingerprint,'Class reporting must not change stored results');
 await page.locator('.v160-bilan-student>summary').first().click();assert.equal(await page.locator('.v160-bilan-student[open]').count(),1);
 await page.locator('.v160-bilan-student[open] [data-a="openPlayer"]').click();await page.getByRole('heading',{name:'📈 Progression individuelle'}).waitFor();await page.locator('.sheet-x[data-a="closeSheet"]').click();
 for(const size of [{width:768,height:1024},{width:1024,height:768}]){await page.setViewportSize(size);await page.evaluate(()=>window.scrollTo(0,0));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.screenshot({path:`output/V13160-bilan-${size.width}.png`,animations:'disabled'});}
 await page.evaluate(()=>A.goPrepare());
 for(const id of ['session','paddock','courses','verify']){await page.locator('[data-a="v160PrepFocus"][data-id="'+id+'"]').click();await page.waitForFunction(id=>document.querySelector('[data-a="prepToggle"][data-id="'+id+'"]').getAttribute('aria-expanded')==='true',id);}
 assert.equal(await page.evaluate(()=>cls().draft.id),'draft-unfinished');await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'output/V13160-preparation.png',animations:'disabled'});
 await page.evaluate(()=>A.homeClasses());assert.match(await page.locator('.class-card').innerText(),/Séance à reprendre/);await page.screenshot({path:'output/V13160-accueil.png',animations:'disabled'});
 await page.locator('[data-a="classOpen"]').click();await page.locator('[data-a="v157ResumeSession"]').click();
 const count=await page.locator('.terrain-student-row').count(),groupCount=await page.evaluate(()=>{const c=cls(),inf=seanceSegmentInfo(c.draft),g=seanceGroups(c,c.draft);return (inf.group===1?g.one:g.two).length;});assert.equal(count,groupCount);assert.ok(count>=17);
 await page.evaluate(()=>{globalThis.__signals=[];globalThis.__oldSessionCue=sessionCue;sessionCue=(kind,...args)=>{__signals.push(kind);return __oldSessionCue(kind,...args);};});
 await page.locator('[data-a="seanceTimerToggle"]').click();const signals=await page.evaluate(()=>__signals.length);
 const first=page.locator('.terrain-student-row').first();await first.locator('.coin-details>summary').click();await first.locator('[data-a="cpStep"][data-d="1"]').click();
 assert.equal(await page.evaluate(()=>__signals.length),signals,'No sound may be emitted for reading entry');assert.equal(await first.locator('.coin-details[open]').count(),1);
 const navigation=await page.evaluate(async()=>{const header=document.querySelector('#app>.top'),times=[];for(let i=0;i<20;i++){const start=performance.now();A.terrainReleveSet({k:String(i%5)});await new Promise(r=>requestAnimationFrame(r));times.push(performance.now()-start);}return{times,headerRetained:document.querySelector('#app>.top')===header,timerActive:!!cls().draft.timer.t0};});
 assert.equal(navigation.headerRetained,true);assert.equal(navigation.timerActive,true);assert.equal(await page.evaluate(()=>__signals.length),signals);

 for(const size of [{width:768,height:1024},{width:1024,height:768}]){
  await page.setViewportSize(size);await page.locator('.terrain-student-row').last().scrollIntoViewIfNeeded();const box=await page.locator('#seance-timer-value').boundingBox();assert.ok(box.y>=0&&box.y+box.height<=size.height);assert.ok(await page.locator('[data-a="seanceTimerToggle"]').isVisible());await page.screenshot({path:`output/V13160-seance-${size.width}.png`,animations:'disabled'});
 }
 await page.locator('[data-a="seanceTimerToggle"]').click();assert.equal(await page.evaluate(()=>cls().draft.timer.t0),null);await page.evaluate(()=>writePrimaryRecord(JSON.stringify(S),S.localDataUpdatedAt));
 // Saved balance, class, draft and detail survive closing/reopening a tab.
 await page.close();page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:8765/');await page.waitForFunction(()=>typeof storageBootstrapDone!=='undefined'&&storageBootstrapDone);
 assert.equal(await page.evaluate(()=>cls().players.length),35);assert.equal(await page.evaluate(()=>cls().draft.id),'draft-unfinished');
 await context.setOffline(true);await page.reload();await page.waitForFunction(()=>typeof storageBootstrapDone!=='undefined'&&storageBootstrapDone);
 await page.evaluate(()=>A.openGradeSheet());await page.locator('[data-a4="download"][href]').waitFor({timeout:60000});
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-a4="download"]').click()]);await download.saveAs('output/V13160-PDF-hors-ligne.pdf');
 const pdf=fs.readFileSync('output/V13160-PDF-hors-ligne.pdf');assert.equal(pdf.subarray(0,8).toString(),'%PDF-1.4');assert.ok(pdf.toString('latin1').endsWith('%%EOF'));assert.match(pdf.toString('latin1'),/MediaBox \[0 0 595.276 841.89\]/);
 assert.deepEqual(errors,[]);
 const report={version:'V131.60 candidate',pupils:35,orientations:['768x1024','1024x768'],checks:['35 student cards','cycle average and recorded bonus/malus match engine','unknown details stay unknown','chronological progression','viewing does not mutate state','close/reopen preserves class and unfinished draft','class summary and 35 foldable reports','original report and individual progress access','four preparation shortcuts','home resume marker','timer stays visible while scrolling the active group of a 35-pupil class','entry remains silent with details open','offline reload','native A4 PDF offline'],pdfBytes:pdf.length,readingNavigation:navigation,errors};
 fs.writeFileSync('output/V13160-browser-final.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));await browser.close();
})().catch(async e=>{console.error(e);await browser?.close();process.exitCode=1;});
