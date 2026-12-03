/* V131.59 — une restauration prépare une copie, puis attend son écriture durable.
   Les deux enregistrements IndexedDB sont dans une seule transaction. La copie
   « before-restore » est indépendante du secours périodique et reste récupérable. */
let v159RestoreBusy=false;
const V159_BEFORE_RESTORE_KEY=KEY+'-before-restore-v1';
function v159RestoreError(error){
  if(error?.message==='backup-version')return 'Cette sauvegarde nécessite une version plus récente de Mario Run.';
  if(error?.message==='restore-stale')return 'Les données ont changé depuis l’aperçu. Rouvre la sauvegarde pour vérifier à nouveau les classes.';
  if(error?.message==='restore-loading')return 'Attends la fin de l’ouverture des données avant de restaurer une sauvegarde.';
  if(error?.message==='restore-active')return 'Mets les chronomètres en pause avant de restaurer une sauvegarde.';
  if(error?.message==='checksum')return 'Sauvegarde tronquée ou modifiée : contrôle d’intégrité invalide.';
  if(error?.message==='backup-too-large')return 'Cette sauvegarde est trop volumineuse pour être importée en sécurité.';
  return 'Restauration non effectuée. Les données précédentes sont conservées. Vérifie le fichier et l’espace disponible sur l’iPad.';
}
function v159ValidateImport(env,verified){
  if(verified)return validateBackupEnvelope(env);
  if(env?.scope!=='full')throw new Error('legacy-format');
  v159ValidateLegacyBackup(env.payload);return env;
}
function v159PrepareRestore(env,mode='replace'){
  let next;
  if(env.scope==='full')next=normalizeRestoredState(cloneJson(env.payload));
  else{
    next=cloneJson(S);
    const incoming=cloneJson(env.payload.class);ensureGPProfiles(incoming);
    const index=next.classes.findIndex(c=>c.id===incoming.id);
    if(mode==='copy'||index<0){
      if(index>=0){do{incoming.id='restored-'+uid();}while(next.classes.some(c=>c.id===incoming.id));}
      const names=new Set(next.classes.map(c=>c.name.trim().toLocaleLowerCase('fr')));
      const original=incoming.name;
      let n=1;while(names.has(incoming.name.trim().toLocaleLowerCase('fr'))){incoming.name=original.slice(0,165)+' · restaurée'+(n>1?' '+n:'');n++;}
      next.classes.push(incoming);
    }else next.classes[index]=incoming;
    next.cur=incoming.id;
    next=normalizeRestoredState(next);
  }
  next.settings.pin=String(S.settings?.pin||'');
  // Le préparateur existant normalise/pause les chronos, jamais les calculs historiques.
  v159ValidateLegacyBackup(next);
  next.localDataUpdatedAt=Math.max(Date.now(),(Number(S.localDataUpdatedAt)||0)+1);
  return next;
}
function v159PersistRestore(previous,next){
  const now=Date.now();
  const before={state:previous,changedAt:Number(S.localDataUpdatedAt)||0,savedAt:now,version:APP_VERSION,checksum:backupChecksum(previous)};
  const record={state:JSON.stringify(next),changedAt:next.localDataUpdatedAt,savedAt:now,version:APP_VERSION};
  if(!primaryDB){
    if(!STORAGE_AVAILABLE)throw new Error('restore-storage');
    // setItem est atomique : en cas de quota, KEY reste intact. La copie est
    // obligatoire AVANT l'unique écriture qui remplace l'état de travail.
    const previousCheckpoint=localStorage.getItem(V159_BEFORE_RESTORE_KEY);
    localStorage.setItem(V159_BEFORE_RESTORE_KEY,JSON.stringify(before));
    try{localStorage.setItem(KEY,record.state);}
    catch(error){try{if(previousCheckpoint===null)localStorage.removeItem(V159_BEFORE_RESTORE_KEY);else localStorage.setItem(V159_BEFORE_RESTORE_KEY,previousCheckpoint);}catch(_){}throw error;}
    return Promise.resolve(record);
  }
  return new Promise((resolve,reject)=>{
    let conflict=false;
    try{
      const tx=primaryDB.transaction(IDB_PRIMARY_STORE,'readwrite'),store=tx.objectStore(IDB_PRIMARY_STORE);
      const read=store.get('current');
      read.onsuccess=()=>{
        const current=read.result;
        // Une autre fenêtre ne doit pas être écrasée par un aperçu devenu ancien.
        if(current&&Number(current.changedAt)>before.changedAt){conflict=true;tx.abort();return;}
        try{store.put(before,'before-restore');store.put(before,'recovery');store.put(record,'current');}
        catch(error){try{tx.abort();}catch(_){}reject(error);}
      };
      tx.oncomplete=()=>{primaryLastSavedAt=now;primaryRecoveryLastAt=now;primaryStorageStatus='actif';resolve(record);};
      tx.onerror=tx.onabort=()=>reject(conflict?new Error('restore-stale'):tx.error||new Error('restore-storage'));
    }catch(error){reject(error);}
  });
}
async function v159CommitRestore(env,mode,expected){
  if(v159RestoreBusy)return false;
  let next,record;
  try{
    if(typeof storageBootstrapDone!=='undefined'&&!storageBootstrapDone)throw new Error('restore-loading');
    if(JSON.stringify(S)!==expected)throw new Error('restore-stale');
    if(v158PwaSessionActive(S,{classHome:true}))throw new Error('restore-active');
    next=v159PrepareRestore(env,mode);
    v159RestoreBusy=true;
    clearTimeout(localSnapshotTimer);clearTimeout(idbMirrorTimer);
    toast('⏳ Enregistrement de la restauration…');
    record=await v159PersistRestore(expected,next);
  }catch(error){console.warn('[Mario Run] restauration non effectuée',error);toast('⚠️ '+v159RestoreError(error));return false;}
  finally{v159RestoreBusy=false;}
  // Aucun save() sans attente, aucun état de travail remplacé avant oncomplete.
  S=next;undoSlot=null;saveFail=false;
  if(primaryDB&&STORAGE_AVAILABLE){try{localStorage.setItem(KEY,record.state);}catch(error){console.warn('[Mario Run] secours local plein, restauration IndexedDB confirmée',error);}}
  ui.classHome=env.scope==='full';ui.tab=env.scope==='full'?'joueurs':'overview';ui.lessonStage='prepa';ui.sessionStage='hub';
  scheduleLocalSnapshot('après restauration');if(!primaryDB)scheduleIDBMirror();
  try{saveUi();closeSheet();render();}catch(error){console.error('[Mario Run] affichage après restauration',error);}
  toast('Sauvegarde restaurée ✅ · chronos en pause · état précédent conservé');return true;
}
function applyFullBackup(data,expected=JSON.stringify(S)){
  v159ValidateLegacyBackup(data);
  return v159CommitRestore({scope:'full',payload:data},'replace',expected);
}
function applyClassBackup(payload,mode='copy',expected=JSON.stringify(S)){
  validateBackupClass(payload.class);validateBackupTree(payload);
  return v159CommitRestore({scope:'class',payload},mode,expected);
}
function backupFreshnessWarning(env){
  const backupTs=Number(env?.createdAt)||0,localTs=Number(S?.localDataUpdatedAt)||0;
  if(!backupTs||!localTs||localTs<=backupTs+5000)return '';
  return `<div class="backup-warning" style="margin-top:10px;border-color:#f59e0b;background:#fff7ed"><b>⚠️ Attention :</b> cette sauvegarde date du <b>${backupDateTime(backupTs)}</b>, alors que des données plus récentes ont été enregistrées localement sur cet iPad le <b>${backupDateTime(localTs)}</b>. Elle peut donc être plus ancienne que ton travail actuel. Ne restaure que si c’est bien volontaire.</div>`;
}
function v159BackupClassList(classes){
  return `<ul style="padding-left:22px;max-height:240px;overflow:auto">${classes.map(c=>`<li style="padding:6px 0;overflow-wrap:anywhere"><b>${esc(c.name)}</b> · ${c.players.length} élève(s) · ${c.sessions?.length||0} séance(s) · ${c.races?.length||0} Grand Prix${c.draft?' · brouillon présent':''}</li>`).join('')}</ul>`;
}
function restoreBackupEnvelope(input,sourceLabel='Fichier',verified=true){
  let env;
  try{env=cloneJson(input);v159ValidateImport(env,verified);}
  catch(error){toast('⚠️ '+v159RestoreError(error));return false;}
  const expected=JSON.stringify(S),classes=env.scope==='class'?[env.payload.class]:env.payload.classes;
  const sameId=env.scope==='class'&&S.classes.some(c=>c.id===classes[0].id);
  const details=v159BackupClassList(classes);
  const meta=`<p><b>Source :</b> ${esc(sourceLabel)}<br><b>Date :</b> ${backupDateTime(env.createdAt)}<br>${verified?'✓ Contrôle d’intégrité réussi.':'⚠ Ancien format compatible, sans empreinte d’intégrité d’origine.'}</p>`;
  const choice=sameId?`<fieldset style="border:1px solid var(--line);border-radius:12px;padding:10px"><legend>Une classe porte déjà cet identifiant</legend><label style="display:flex;align-items:center;gap:10px;min-height:48px"><input type="radio" name="v159-restore-mode" value="copy" checked> Ajouter comme copie, conserver la classe actuelle</label><label style="display:flex;align-items:center;gap:10px;min-height:48px"><input type="radio" name="v159-restore-mode" value="replace"> Remplacer volontairement la classe actuelle</label></fieldset>`:'';
  const behavior=env.scope==='full'?`<p><b>Restauration complète :</b> les ${S.classes.length} classe(s) actuelles et les réglages seront remplacés. Une seconde confirmation est nécessaire.</p>`:'<p>Les autres classes et les réglages de cet iPad seront conservés.</p>';
  ask('Vérifier la sauvegarde',`${meta}${details}${backupFreshnessWarning(env)}${behavior}${choice}<p>Une copie de l’état actuel doit être enregistrée avant toute restauration. Elle restera accessible dans Sauvegardes.</p>`,'Continuer',()=>{
    if(JSON.stringify(S)!==expected)return toast('⚠️ '+v159RestoreError(new Error('restore-stale')));
    // confirmOk retire la feuille avant le callback : le choix est mémorisé
    // par son événement change, sans lire un élément déjà supprimé.
    const mode=sameId&&v159RestoreMode==='replace'?'replace':'copy';
    const apply=()=>v159CommitRestore(env,mode,expected);
    if(env.scope==='full'||mode==='replace'){
      const affected=env.scope==='full'?S.classes:S.classes.filter(c=>c.id===classes[0].id);
      ask('Confirmer le remplacement ?',`<p><b>Ces données actuelles seront remplacées :</b></p>${v159BackupClassList(affected)}<p>La sauvegarde importée contient ${classes.length} classe(s). La copie de l’état précédent est obligatoire ; en cas d’échec d’écriture, le remplacement est annulé.</p>`,'Remplacer et restaurer',apply,true);
    }else return apply();
  },false);
  v159RestoreMode='copy';return true;
}
let v159RestoreMode='copy';
async function v159RestoreFile(file){
  if(!file||v159RestoreBusy)return;
  try{
    if(file.size>80*1024*1024)throw new Error('backup-too-large');
    const text=typeof file.text==='function'?await file.text():await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reader.onabort=()=>reject(reader.error||new Error('file-read'));reader.readAsText(file);});
    if(text.length>80*1024*1024)throw new Error('backup-too-large');
    const data=JSON.parse(text);
    if(data?.magic==='MARIO_RUN_BACKUP')return restoreBackupEnvelope(data,file.name||'Fichier',true);
    v159ValidateLegacyBackup(data);
    return restoreBackupEnvelope({scope:'full',payload:data},file.name||'Ancien fichier',false);
  }catch(error){console.warn('[Mario Run] import refusé',error);toast('⚠️ '+v159RestoreError(error));return false;}
}
async function v159RestorePrevious(){
  try{
    const records=[];
    if(primaryDB){try{const saved=await readPrimaryRecord(primaryDB,'before-restore');if(saved)records.push(saved);}catch(_){} }
    try{const saved=JSON.parse(localStorage.getItem(V159_BEFORE_RESTORE_KEY)||'null');if(saved)records.push(saved);}catch(_){}
    // Le stockage principal est la référence ; le secours local n'est lu que
    // si aucune copie principale n'existe (p. ex. ancien mode localStorage seul).
    const record=records[0];
    if(!record?.state)return toast('Aucun état précédent enregistré avant restauration.');
    if(backupChecksum(record.state)!==record.checksum)throw new Error('checksum');
    const payload=JSON.parse(record.state);v159ValidateLegacyBackup(payload);
    return restoreBackupEnvelope({scope:'full',payload,createdAt:record.savedAt},'État avant la dernière restauration',false);
  }catch(error){toast('⚠️ '+v159RestoreError(error));return false;}
}
function v159RestoreLocalSnapshot(){
  const snapshot=latestLocalSnapshot();if(!snapshot)return toast('Aucune copie locale disponible');
  return restoreBackupEnvelope({scope:'full',payload:snapshot.state,createdAt:snapshot.t},'Copie locale tournante',false);
}
async function v159RestoreMirror(){
  try{
    const record=await idbMirrorRead();if(!record?.state)return toast('Aucune copie IndexedDB disponible');
    return restoreBackupEnvelope({scope:'full',payload:JSON.parse(record.state),createdAt:record.savedAt},'Copie de secours IndexedDB',false);
  }catch(error){toast('⚠️ '+v159RestoreError(error));return false;}
}
if(typeof document!=='undefined'){
  document.addEventListener('change',event=>{if(event.target?.name==='v159-restore-mode')v159RestoreMode=event.target.value;});
  // Une restauration ne dure qu'une transaction. Empêche une saisie ou un autre
  // import d'être appliqué sur l'ancien objet pendant cette courte attente.
  for(const type of ['click','change','input','keydown'])document.addEventListener(type,event=>{
    if(v159RestoreBusy){event.preventDefault();event.stopImmediatePropagation();}
  },true);
}
