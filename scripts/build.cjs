#!/usr/bin/env node
'use strict';

// Immutable V131.57 build baseline with the validated V131.58–V131.61 layers.
// Each replacement is checked; the middle gzip and pedagogical engines stay protected.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { gunzipSync, gzipSync } = require('node:zlib');
const ROOT = path.resolve(__dirname, '..');
const BASE_COMMIT = '2da654a2ea50ee7f0f1d8ae6ae3c715afd3ff10d';
const PART_NAMES = [1, 2, 3].map(i => `app-part-${i}.gz`);

function baselineFile(name) {
  try {
    return execFileSync('git', ['show', `${BASE_COMMIT}:${name}`], {
      cwd: ROOT, maxBuffer: 40 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe']
    });
  } catch (error) {
    throw new Error(`Impossible de lire ${name} dans la V131.57 (${BASE_COMMIT}). Conserver ce commit dans l’historique Git.`, { cause: error });
  }
}
function replaceExactly(text, before, after, count = 1) {
  const found = text.split(before).length - 1;
  if (found !== count) throw new Error(`Remplacement ambigu : ${JSON.stringify(before.slice(0, 90))} ; attendu ${count}, trouvé ${found}.`);
  return text.split(before).join(after);
}
function source(name) { return fs.readFileSync(path.join(ROOT, 'src', name), 'utf8').trimEnd() + '\n'; }
function replaceBlock(html,start,end,file){
  const a=html.indexOf(start), b=html.indexOf(end,a+start.length);
  if(a<0||b<=a)throw new Error(`Bloc V131.57 introuvable : ${start}`);
  return replaceExactly(html,html.slice(a,b),source(file));
}
function reconstruct() {
  const archived=PART_NAMES.map(baselineFile), parts=archived.map(part=>gunzipSync(part));
  const original=Buffer.concat(parts).toString('utf8');
  let html=replaceExactly(original,'PWA V131.57','PWA V131.58',4);
  html=replaceExactly(html,"pwa:'V131.57'","pwa:'V131.58'");
  html=replaceExactly(html,'Mario_Run_Diagnostic_V131_57.json','Mario_Run_Diagnostic_V131_58.json');
  // Only the two literal text nodes are removed. Legacy CSS escapes are retained.
  const visualFixes=[
    ['</style>\n\n\\n<style id="v131-47-modern-ui">','</style>\n\n<style id="v131-47-modern-ui">'],
    ['</style>\\n\n<style id="v131-50-ipad-fixed-navigation">','</style>\n<style id="v131-50-ipad-fixed-navigation">'],
  ];
  let prefixByteDelta=0;
  for(const [before,after] of visualFixes){
    const index=html.indexOf(before);
    if(index<0||Buffer.byteLength(html.slice(0,index+before.length),'utf8')>=parts[0].length)throw new Error('Ancre visuelle hors du premier fragment.');
    prefixByteDelta+=Buffer.byteLength(after)-Buffer.byteLength(before);
    html=replaceExactly(html,before,after);
  }
  const writeStart=html.indexOf('function writePrimaryRecord('),writeEnd=html.indexOf('function parseStorageCandidate(',writeStart);
  if(writeStart<0||writeEnd<=writeStart||Buffer.byteLength(html.slice(0,writeEnd))>=parts[0].length+prefixByteDelta)throw new Error('Bloc de stockage hors du premier fragment.');
  const oldWrite=html.slice(writeStart,writeEnd),newWrite=source('primary-storage-write.js');
  prefixByteDelta+=Buffer.byteLength(newWrite)-Buffer.byteLength(oldWrite);
  html=replaceExactly(html,oldWrite,newWrite);
  // Changements ciblés du premier fragment ; le fragment médian reste identique.
  for(const [start,end,file] of [
    ['function freezeTimerAfterLoad(', 'function migrate(', 'timer-freeze.js'],
    ['function pauseActiveTimers()', 'function autoSave()', 'timer-pause.js'],
  ]){
    const a=html.indexOf(start),b=html.indexOf(end,a+start.length);
    if(a<0||b<=a||Buffer.byteLength(html.slice(0,b))>=parts[0].length+prefixByteDelta)throw new Error('Bloc de chronomètre hors du premier fragment.');
    const before=html.slice(a,b),after=source(file);
    prefixByteDelta+=Buffer.byteLength(after)-Buffer.byteLength(before);html=replaceExactly(html,before,after);
  }
  html=replaceBlock(html,'function mrSyncFixedHeader()','function render()','header-layout.js');
  html=replaceExactly(html,"app.innerHTML = vClassHome(); renderSheet(); return;","app.innerHTML = vClassHome(); renderSheet(); mrSyncFixedHeader(); v158RememberSessionContext(); return;");
  const lastTimer="  try { tickWarmupTimer(); } catch (err) { console.error('[Mario Run] tickWarmupTimer a échoué', err); }";
  html=replaceExactly(html,lastTimer,lastTimer+'\n  v158RememberSessionContext();');
  html=replaceBlock(html,'function rerender()','function banners()','session-render.js');
  for(const name of ['reading-validation.js','validation-ui.js','session-commit.js']){
    const old=execFileSync('git',['show',`${BASE_COMMIT}:src/${name}`],{cwd:ROOT,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trimEnd();
    html=replaceExactly(html,old,source(name).trimEnd());
  }
  html=replaceBlock(html,'/* V131.39 — gestion PWA : mise à jour explicite et visible. */','</script>','pwa-updates.js');
  html=replaceExactly(html,'/* V131.57 — une validation est liée',source('session-cancel.js')+'/* V131.57 — une validation est liée');
  html=replaceExactly(html,"  seanceCancel: () => ask('Annuler la saisie ?', 'Les résultats saisis pour cette séance seront perdus.', 'Annuler la séance', () => { cls().draft = null; save(); render(); }, true),",'  seanceCancel: () => v161CancelSession(),');
  html=replaceExactly(html,"'seanceValidateGroup','v157CorrectReading','terrainReleveSet'","'seanceValidateGroup','v157CorrectReading','v160ConfirmMissingReading','v160CompleteMissingReading','v160ReviewLastCourse','terrainReleveSet'");
  // V131.59 : partir du rendu V131.58 ci-dessus, puis remplacer seulement
  // l'import/restauration. Les médias et frontières des deux premiers gzip restent fixes.
  const saveBefore="function save(touchData=true) {";
  const saveAfter=saveBefore+"\n  if(typeof v159RestoreBusy!=='undefined'&&v159RestoreBusy)return;";
  html=replaceExactly(html,saveBefore,saveAfter);
  prefixByteDelta+=Buffer.byteLength(saveAfter)-Buffer.byteLength(saveBefore);
  html=replaceBlock(html,'function cloneJson(','function backupDateTime(','backup-codec.js');
  html=replaceBlock(html,'function applyFullBackup(','async function restoreBackupText(','backup-restore.js');
  const importStart=html.indexOf("$('#import-file').addEventListener('change', e => {");
  const importEnd=html.indexOf('/* ---------- Import de listes',importStart);
  if(importStart<0||importEnd<=importStart)throw new Error('Import de sauvegarde introuvable');
  html=replaceExactly(html,html.slice(importStart,importEnd),"$('#import-file').addEventListener('change', e => {const file=e.target.files[0];e.target.value='';if(file)v159RestoreFile(file);});\n\n");
  const localAction=html.match(/^  localSnapshotRestore: [^\n]+$/m)?.[0];
  if(!localAction)throw new Error('Action de copie locale introuvable');
  html=replaceExactly(html,localAction,'  localSnapshotRestore: () => v159RestoreLocalSnapshot(),');
  const diagStart=html.indexOf('  diagRestoreIDB:async()=>');
  const diagEnd=html.indexOf('  undoLast:',diagStart);
  if(diagStart<0||diagEnd<=diagStart)throw new Error('Action de secours introuvable');
  html=replaceExactly(html,html.slice(diagStart,diagEnd),'  diagRestoreIDB: () => v159RestoreMirror(),\n');
  html=replaceExactly(html,"  backupCenter: () => openSheet('backupCenter',{}),","  backupCenter: () => openSheet('backupCenter',{}),\n  restorePreviousBackup: () => v159RestorePrevious(),");
  html=replaceExactly(html,'<button class="btn btn-ghost block" data-a="pasteBackup">','<button class="btn btn-ghost block" style="min-height:48px;margin-bottom:10px" data-a="restorePreviousBackup">↶ Retrouver l’état avant la dernière restauration</button>\n    <button class="btn btn-ghost block" data-a="pasteBackup">');
  html=html.replaceAll('PWA V131.58','PWA V131.59').replaceAll("pwa:'V131.58'","pwa:'V131.59'").replaceAll('Mario_Run_Diagnostic_V131_58.json','Mario_Run_Diagnostic_V131_59.json');
  // V131.60 : modèles de lecture et vues, sans réécriture du moteur de notes.
  html=replaceExactly(html,'function pCard(p) {',source('student-followup-data.js')+'function pCard(p) {');
  html=replaceBlock(html,'function pCard(p) {','function playerGrid()','student-cards.js');
  html=replaceBlock(html,'function playerGradesPanel(','function playerHistoryBars(','student-progress.js');
  html=replaceExactly(html,'<div class="pgrid" id="pgrid">','<div class="pgrid v160-player-grid" id="pgrid">');
  html=replaceExactly(html,'  ${playerGradesPanel(cls(),p)}\n','');
  html=replaceExactly(html,'  <div class="coins-big">🪙 ${fmtNum(coins(p))} <small>pièces disponibles</small></div>','  <div class="coins-big">🪙 ${fmtNum(coins(p))} <small>pièces disponibles</small></div>\n  ${playerGradesPanel(cls(),p)}');
  html=replaceExactly(html,'function pCard(p) {',source('class-followup.js')+'function pCard(p) {');
  html=replaceBlock(html,'function vClassHome()','function vWelcome()','home-classes.js');
  html=replaceBlock(html,'function v157PreparationView(','function inlineSheetView(','preparation-view.js');
  html=replaceBlock(html,'function seanceEntry(','function refreshRow(','session-view.js');
  html=replaceExactly(html,"  backupCenter: () => openSheet('backupCenter',{}),","  backupCenter: () => openSheet('backupCenter',{}),\n  v160PrepFocus: d => v160FocusPreparation(d.id),\n  v160ConfirmMissingReading: (d,el) => v160ConfirmMissingReading(d,el),\n  v160CompleteMissingReading: d => v160CompleteMissingReading(d),\n  v160ReviewLastCourse: () => v160ReviewLastCourse(),");
  const bilanStart=html.indexOf('VIEWS.bilan = () => {'),bilanEnd=html.indexOf('/* ---------- Feuilles (sheets)',bilanStart);
  if(bilanStart<0||bilanEnd<=bilanStart)throw new Error('Bilan introuvable');
  const previousBilan=html.slice(bilanStart,bilanEnd);
  let bilan=replaceExactly(previousBilan,'  const sessionGrades=',"  const v160Cycles=new Map(ps.map(p=>[p.id,cycleGradeForPlayer(c,p)]));\n  const sessionGrades=");
  bilan=replaceExactly(bilan,'cycleG=cycleGradeForPlayer(c,p), lastG=','cycleG=v160Cycles.get(p.id), lastG=');
  bilan=replaceExactly(bilan,"<div class=\"names\">${items.length?items.join(' · '):'Aucun élève concerné'}</div>","<details class=\"v160-metric-names\"><summary>Voir les élèves concernés (${ids.length})</summary><div class=\"names\">${items.length?items.join(' · '):'Aucun élève concerné'}</div></details>");
  bilan=replaceExactly(bilan,'${cycleGradeInfo}${classGradeInfo}','<details class="v160-grade-rules"><summary>Comprendre les moyennes et coefficients</summary>${cycleGradeInfo}${classGradeInfo}</details>');
  bilan=replaceExactly(bilan,'📈 Bilan de classe','Repères de la dernière séance');
  bilan=replaceExactly(bilan,'Critères de la dernière séance enregistrée, recalculés à partir des relevés renseignés :','Critères de la dernière séance, issus des compteurs enregistrés :');
  bilan=replaceExactly(bilan,'Les élèves sans relevé saisi ne sont pas comptés.','Ces pourcentages décrivent les élèves concernés par chaque critère ; les taux par relevé figurent plus haut.');
  bilan=replaceExactly(bilan,'    return `<div class="panel" style="margin-bottom:8px">','    return v160BilanStudentDetails(c,p,cycleG,lastG,`<div class="panel" style="margin-bottom:8px">');
  bilan=replaceExactly(bilan,'${playerAdviceFromMetrics(x,p)}</div></div>`;','${playerAdviceFromMetrics(x,p)}</div></div>`);');
  bilan=replaceExactly(bilan,'${classSummary}<div class="panel next-session-box">','${v160ClassLearningSummary(c,lastS,cycleClassGrade,v160Cycles)}${classSummary}<div class="panel next-session-box">');
  bilan=replaceExactly(bilan,'${playerAdviceFromMetrics(x,p)}','${esc(playerAdviceFromMetrics(x,p))}');
  html=replaceExactly(html,previousBilan,bilan);
  const followupStyle='<style id="v13160-pedagogical-followup">\n'+source('pedagogical-followup.css')+'</style>\n';
  html=replaceExactly(html,'</head>',followupStyle+'</head>');
  prefixByteDelta+=Buffer.byteLength(followupStyle);
  html=html.replaceAll('PWA V131.57','PWA V131.60').replaceAll('PWA V131.59','PWA V131.60').replaceAll("pwa:'V131.59'","pwa:'V131.60'").replaceAll('Mario_Run_Diagnostic_V131_59.json','Mario_Run_Diagnostic_V131_60.json');
  html=html.replaceAll('PWA V131.60','PWA V131.61').replaceAll("pwa:'V131.60'","pwa:'V131.61'").replaceAll('Mario_Run_Diagnostic_V131_60.json','Mario_Run_Diagnostic_V131_61.json');
  // RC1 : seuls les libellés de version changent depuis alpha 2.
  html=html.replaceAll('PWA V131.61','PWA V131.61 RC1').replaceAll("pwa:'V131.61'","pwa:'V131.61 RC1'");
  const pointsLayer=['points-course.js','points-ui.js','points-integration.js'].map(source).join('\n');
  html=replaceExactly(html,'/* La saisie reste silencieuse, y compris l’amorçage audio des gestes tactiles.',pointsLayer+'\n/* La saisie reste silencieuse, y compris l’amorçage audio des gestes tactiles.');
  html=html.replaceAll('PWA V131.61 RC1','PWA V131.62 alpha 1').replaceAll("pwa:'V131.61 RC1'","pwa:'V131.62 alpha 1'");
  return {archived,parts,original,html,prefixByteDelta};
}
function buildArtifacts(){
  const reconstructed=reconstruct(), {archived,parts,html,prefixByteDelta}=reconstructed;
  // Keep the middle fragment intact after the visual and storage prefix edits.
  const merged=Buffer.from(html,'utf8'),cut1=parts[0].length+prefixByteDelta,cut2=cut1+parts[1].length;
  const chunks=[merged.subarray(0,cut1),merged.subarray(cut1,cut2),merged.subarray(cut2)];
  const artifacts=new Map(PART_NAMES.map((name,i)=>[name,chunks[i].equals(parts[i])?archived[i]:gzipSync(chunks[i],{level:9,mtime:0})]));
  let loader=baselineFile('index.html').toString('utf8');
  const start=loader.indexOf('<script>'),end=loader.indexOf('</script>',start);
  if(start<0||end<=start)throw new Error('Chargeur de référence introuvable.');
  loader=replaceExactly(loader,loader.slice(start+8,end),'\n'+source('boot-loader.js'));
  loader=replaceExactly(loader,'<meta charset="utf-8">','<meta charset="utf-8"><meta name="mario-run-shell" content="13162">');
  artifacts.set('index.html',Buffer.from(loader));
  artifacts.set('sw.js',Buffer.from(source('service-worker.js')));
  return {...reconstructed,artifacts};
}
function main(args=process.argv.slice(2)){
  if(args.some(arg=>!['--check','--extract'].includes(arg)))throw new Error('Usage : node scripts/build.cjs [--check] [--extract]');
  const check=args.includes('--check'),{artifacts,original,html}=buildArtifacts();
  if(args.includes('--extract')){
    const dir=path.join(ROOT,'work');fs.mkdirSync(dir,{recursive:true});
    fs.writeFileSync(path.join(dir,'app-v13157.html'),original);
    fs.writeFileSync(path.join(dir,'app-v13162.html'),html);
  }
  for(const [name,content] of artifacts){
    const destination=path.join(ROOT,name), current=fs.existsSync(destination)?fs.readFileSync(destination):null;
    if(current?.equals(content))continue;
    if(PART_NAMES.includes(name)&&current){try{if(gunzipSync(current).equals(gunzipSync(content)))continue;}catch(_){}}
    if(check)throw new Error(`${name} n’est pas à jour : exécuter npm run build.`);
    fs.writeFileSync(destination,content);
  }
  process.stdout.write(check?'Artefacts V131.62 alpha 1 vérifiés.\n':'Artefacts V131.62 alpha 1 reconstruits.\n');
}
module.exports={BASE_COMMIT,PART_NAMES,baselineFile,replaceExactly,reconstruct,buildArtifacts,main};
if(require.main===module){try{main();}catch(error){process.stderr.write(`${error.message}\n`);process.exitCode=1;}}
