const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {v13155State}=require('../tests/helpers/backup-app.cjs');
fs.mkdirSync('output',{recursive:true});
let browser;
(async()=>{
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 const context=await browser.newContext({viewport:{width:768,height:1024},hasTouch:true,isMobile:true,acceptDownloads:true});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof storageBootstrapDone!=='undefined'&&storageBootstrapDone&&typeof v159RestoreFile==='function',{timeout:120000});
 const state=v13155State(),p=state.classes[0].players[0],entry=state.classes[0].draft.e.p1;
 state.classes[0].name='4e Test fictif · 35 élèves';state.schoolYear='2026-2027';
 state.classes[0].players=Array.from({length:35},(_,i)=>({...JSON.parse(JSON.stringify(p)),id:'p'+(i+1),name:'Élève fictif '+(i+1),runnerRole:i%2?'luigi':'mario'}));
 state.classes[0].draft.e=Object.fromEntries(state.classes[0].players.map(p=>[p.id,JSON.parse(JSON.stringify(entry))]));
 const env={magic:'MARIO_RUN_BACKUP',schema:2,scope:'full',payload:state,createdAt:Date.now()};
 env.checksum=await page.evaluate(e=>backupChecksum(JSON.stringify(e.payload)),env);
 await page.locator('#import-file').setInputFiles({name:'classe-fictive.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(env))});
 await page.getByRole('heading',{name:'Vérifier la sauvegarde'}).waitFor();
 assert.equal(await page.evaluate(()=>S.classes.length),0,'No data before either confirmation');
 await page.locator('[data-a="confirmOk"]').click();await page.getByRole('heading',{name:'Confirmer le remplacement ?'}).waitFor();
 await page.locator('[data-a="confirmOk"]').click();await page.waitForFunction(()=>S.classes[0]?.players.length===35);
 assert.equal(await page.evaluate(()=>S.settings.pin),'');
 // Tampered backup: no preview, current state untouched.
 const before=await page.evaluate(()=>JSON.stringify(S));
 const damaged=structuredClone(env);damaged.payload.classes[0].players[0].xp++;
 await page.locator('#import-file').setInputFiles({name:'corrompu.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(damaged))});
 await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>JSON.stringify(S)),before);assert.equal(await page.locator('#sheet-root .sheet').count(),0);
 // Real sheet and touch events: mode selection must survive confirmOk removing the sheet.
 await page.evaluate(()=>restoreBackupEnvelope(makeBackupEnvelope('class'),'Classe fictive'));
 for(const size of [{width:768,height:1024},{width:1024,height:768}]){
  await page.setViewportSize(size);
  const measure=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,labels:[...document.querySelectorAll('label:has(input[name="v159-restore-mode"])')].map(e=>e.getBoundingClientRect().height)}));
  assert.equal(measure.overflow,false);assert.ok(measure.labels.every(h=>h>=44));
  await page.waitForTimeout(300);await page.screenshot({animations:'disabled',path:`output/V13159-restore-${size.width}.png`});
 }
 await page.locator('[data-a="confirmOk"]').click();await page.waitForFunction(()=>S.classes.length===2);
 assert.notEqual(...await page.evaluate(()=>S.classes.map(c=>c.id)));assert.equal(await page.evaluate(()=>S.classes[0].players.length),35);
 // Keep an identifiable current state, then choose explicit replacement.
 await page.evaluate(()=>{S.classes[0].name='Classe actuelle à protéger';save();restoreBackupEnvelope(makeBackupEnvelope('class'),'Choix tactile');});
 await page.locator('input[name="v159-restore-mode"][value="replace"]').check();
 await page.locator('[data-a="confirmOk"]').click();await page.getByRole('heading',{name:'Confirmer le remplacement ?'}).waitFor();
 await page.locator('.sheet-x[data-a="closeSheet"]').first().click();assert.equal(await page.evaluate(()=>S.classes.length),2);
 await page.evaluate(()=>{const e=makeBackupEnvelope('class');e.payload.class.name='Classe remplacée volontairement';e.checksum=backupChecksum(JSON.stringify(e.payload));restoreBackupEnvelope(e);});
 await page.locator('input[name="v159-restore-mode"][value="replace"]').check();await page.locator('[data-a="confirmOk"]').click();await page.locator('[data-a="confirmOk"]').click();
 await page.waitForFunction(()=>S.classes.some(c=>c.name==='Classe remplacée volontairement'));assert.equal(await page.evaluate(()=>S.classes.length),2);

 // Real IndexedDB abort: atomic record rollback and unchanged memory.
 const result=await page.evaluate(async()=>{
  const previous=JSON.stringify(S),old=await readPrimaryRecord(primaryDB,'current'),env=makeBackupEnvelope('full');env.payload.classes[0].name='DOIT ÊTRE ANNULÉ';
  const original=primaryDB.transaction.bind(primaryDB);
  primaryDB.transaction=function(...args){const tx=original(...args);if(args[1]==='readwrite')queueMicrotask(()=>tx.abort());return tx;};
  const ok=await applyFullBackup(env.payload);primaryDB.transaction=original;
  return {ok,unchanged:previous===JSON.stringify(S),persisted:old.state===(await readPrimaryRecord(primaryDB,'current')).state};
 });assert.deepEqual(result,{ok:false,unchanged:true,persisted:true});
 // Real quota failure on local-only fallback.
 assert.equal(await page.evaluate(async()=>{
  const previous=JSON.stringify(S),db=primaryDB,proto=Storage.prototype,set=proto.setItem;primaryDB=null;
  proto.setItem=function(key,value){if(key===KEY)throw new DOMException('Quota','QuotaExceededError');return set.call(this,key,value);};
  let ok;try{ok=await applyFullBackup(fullBackupState());}finally{proto.setItem=set;primaryDB=db;}
  return !ok&&previous===JSON.stringify(S);
 }),true);
 // Reload after closing tab and recover the durable before-restore record.
 await page.close();const reopened=await context.newPage();
 await reopened.goto('http://127.0.0.1:8765/');await reopened.waitForFunction(()=>typeof storageBootstrapDone!=='undefined'&&storageBootstrapDone);
 assert.equal(await reopened.evaluate(()=>S.classes.length),2);assert.equal(await reopened.evaluate(()=>S.classes[0].players.length),35);
 await reopened.locator('[data-a="backupCenter"]').click();await reopened.locator('[data-a="restorePreviousBackup"]').click();
 await reopened.getByRole('heading',{name:'Vérifier la sauvegarde'}).waitFor();
 assert.match(await reopened.locator('#sheet-root').innerText(),/État avant la dernière restauration/);
 await reopened.locator('[data-a="confirmOk"]').click();await reopened.locator('[data-a="confirmOk"]').click();
 await reopened.waitForFunction(()=>!S.classes.some(c=>c.name==='Classe remplacée volontairement'));
 assert.equal(await reopened.evaluate(()=>S.classes.length),2);
 // Cached offline reload: complete loader/PWA, not a mocked HTML page.
 await context.setOffline(true);await reopened.reload();await reopened.waitForFunction(()=>typeof storageBootstrapDone!=='undefined'&&storageBootstrapDone,{timeout:120000});
 assert.equal(await reopened.evaluate(()=>S.classes.length),2);
 await reopened.evaluate(()=>A.openGradeSheet());
 await reopened.locator('[data-a4="download"][href]').waitFor({timeout:60000});
 const [download]=await Promise.all([reopened.waitForEvent('download'),reopened.locator('[data-a4="download"]').click()]);
 await download.saveAs('output/V13159-hors-ligne-A4.pdf');const pdf=fs.readFileSync('output/V13159-hors-ligne-A4.pdf');
 assert.equal(pdf.subarray(0,8).toString(),'%PDF-1.4');assert.ok(pdf.toString('latin1').endsWith('%%EOF'));assert.match(pdf.toString('latin1'),/MediaBox \[0 0 595.276 841.89\]/);
 const summary={offlinePdfBytes:pdf.length,browser:'Chromium tactile (simulation iPad)',sizes:['768 × 1024','1024 × 768'],pupils:35,checks:['JSON import: two confirmations','altered checksum rejected','default copy preserves original','explicit replacement radio, cancellation and committed replacement','real IndexedDB transaction abort','localStorage quota failure','close/reopen preserves classes','before-restore recovery committed after reopening','cached offline reload','native A4 PDF after restoration while offline'],javascriptErrors:errors};
 assert.deepEqual(errors,[]);fs.writeFileSync('output/V13159-browser-results.json',JSON.stringify(summary,null,2));
 console.log(JSON.stringify(summary));await browser.close();
})().catch(async e=>{console.error(e);await browser?.close();process.exitCode=1;});
