function writePrimaryRecord(stateText,changedAt,{forceRecovery=false}={}){
  if(!primaryDB)throw new Error('IndexedDB principal fermé');
  const now=Date.now(),stamp=Number(changedAt)||now;
  // Le texte est capturé immédiatement par save(), avant toute nouvelle interaction.
  const record={state:stateText,changedAt:stamp,savedAt:now,version:APP_VERSION};
  const shouldRecover=forceRecovery||!primaryRecoveryLastAt||now-primaryRecoveryLastAt>=IDB_PRIMARY_RECOVERY_INTERVAL;
  return new Promise((resolve,reject)=>{
    let settled=false;
    try{
      const tx=primaryDB.transaction(IDB_PRIMARY_STORE,'readwrite'),store=tx.objectStore(IDB_PRIMARY_STORE);
      store.put(record,'current');
      if(shouldRecover)store.put(record,'recovery');
      tx.oncomplete=()=>{
        if(settled)return;settled=true;
        primaryLastSavedAt=Math.max(primaryLastSavedAt,now);
        if(shouldRecover)primaryRecoveryLastAt=now;
        primaryStorageStatus='actif';resolve(record);
      };
      const fail=()=>{
        if(settled)return;settled=true;
        primaryStorageErrorCount++;
        primaryStorageStatus='erreur — secours local disponible';
        reject(tx.error||new Error('Écriture IndexedDB impossible'));
      };
      tx.onerror=fail;tx.onabort=fail;
    }catch(err){if(settled)return;settled=true;primaryStorageErrorCount++;primaryStorageStatus='erreur — secours local disponible';reject(err);}
  });
}
