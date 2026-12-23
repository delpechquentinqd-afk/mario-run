/* V131.61 — une mise à jour reste proposée jusqu'à une actualisation autorisée. */
window.MARIO_RUN_PWA_INFO = {
  standalone:!!(navigator.standalone || window.matchMedia?.('(display-mode: standalone)').matches),
  version:'V131.63 alpha 3', online:navigator.onLine, updateReady:false
};
const v158PwaUpdateState = {
  registration:null, applying:false, reloadRequested:false,
  reloadDeferred:false, reloadDone:false, hadController:false, noticeTimer:null
};
function v158PwaSessionActive(state, view) {
  const classes = Array.isArray(state?.classes) ? state.classes : [];
  if (classes.some(c => c.draft?.timer?.t0 || c.gp?.t0 || c.warmupState?.t0 || Object.values(c.gpProfiles || {}).some(profile => profile?.t0))) return true;
  return !!view && view.classHome !== true && view.tab === 'lesson' && view.lessonStage === 'seance' && ['warmup','courses','gp'].includes(view.sessionStage);
}
function v158PwaCanApplyUpdate() {
  if (typeof storageBootstrapDone === 'undefined' || !storageBootstrapDone || typeof S === 'undefined') return false;
  return !v158PwaSessionActive(S, typeof ui === 'undefined' ? null : ui);
}
function v158PwaToast(message) { if (typeof toast === 'function') toast(message); }
function v158PwaUpdateNotice(reg = v158PwaUpdateState.registration) {
  const state = v158PwaUpdateState, info = window.MARIO_RUN_PWA_INFO;
  info.updateReady = !!reg?.waiting || state.reloadDeferred;
  info.updateApplying = state.applying;
  if ((info.updateReady || state.applying) && state.noticeTimer === null) {
    state.noticeTimer = setInterval(() => v158PwaUpdateNotice(),1000);
  } else if (!info.updateReady && !state.applying && state.noticeTimer !== null) {
    clearInterval(state.noticeTimer); state.noticeTimer = null;
  }
  if (typeof document === 'undefined') return;
  let box = document.getElementById('mario-run-update-notice');
  if (!info.updateReady && !state.applying) { box?.remove(); return; }
  // La proposition reste disponible, sans prendre de place pendant la séance.
  if (!v158PwaCanApplyUpdate()) { box?.remove(); return; }
  const host = document.getElementById('main') || document.getElementById('app') || document.body;
  if (!box) {
    box = document.createElement('div'); box.id = 'mario-run-update-notice'; box.setAttribute('role','status');
    box.style.cssText = 'position:relative;width:100%;box-sizing:border-box;background:#111827;color:#fff;border-radius:14px;margin:0 0 14px;padding:12px 14px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;font:600 14px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif';
    box.innerHTML = '<span style="flex:1;min-width:0">🔄 Une nouvelle version de Mario Run est prête.</span><button type="button" style="border:0;border-radius:10px;min-height:44px;padding:10px 14px;background:#fff;color:#111827;font-weight:800;font-size:14px">Mettre à jour</button>';
    box.querySelector('button').addEventListener('click', () => v158PwaRequestUpdate());
    host.insertBefore(box,host.firstChild);
  }
  const button = box.querySelector('button');
  if (button.disabled !== state.applying) button.disabled = state.applying;
  const label = state.applying ? 'Enregistrement…' : state.reloadDeferred ? 'Actualiser' : 'Mettre à jour';
  if (button.textContent !== label) button.textContent = label;
}
async function v158PwaSaveBeforeUpdate() {
  save(false);
  if (typeof saveUi === 'function') saveUi();
  if (typeof primaryDB !== 'undefined' && primaryDB) {
    await writePrimaryRecord(JSON.stringify(S), S.localDataUpdatedAt, {forceRecovery:true});
    return;
  }
  const payload = JSON.stringify(S);
  if (typeof STORAGE_AVAILABLE === 'undefined' || !STORAGE_AVAILABLE) throw new Error('STORAGE_UNAVAILABLE');
  localStorage.setItem(KEY, payload);
  if (localStorage.getItem(KEY) !== payload) throw new Error('STORAGE_UNAVAILABLE');
}
function v158PwaWorkerMessage(worker, data) {
  return new Promise((resolve,reject) => {
    const channel = new MessageChannel();
    const finish = (error,value) => { clearTimeout(timer); channel.port1.close(); channel.port2.close(); error ? reject(error) : resolve(value); };
    const timer = setTimeout(() => finish(new Error('UPDATE_TIMEOUT')), 8000);
    channel.port1.onmessage = event => {
      if (event.data?.ok) finish(null,event.data);
      else finish(new Error(event.data?.code || 'UPDATE_UNAVAILABLE'));
    };
    try { worker.postMessage(data, [channel.port2]); } catch (error) { finish(error); }
  });
}
function v158PwaUpdateError(error) {
  if (error?.message === 'SESSION_ACTIVE') return 'La séance a repris. Termine-la avant de réessayer la mise à jour.';
  if (error?.message === 'CACHE_NOT_READY') return 'La nouvelle version n’est pas entièrement disponible. Reconnecte Safari et vérifie la connexion privée, puis réessaie. La version actuelle reste ouverte.';
  if (error?.message === 'OTHER_WINDOWS_OPEN') return 'Ferme les autres onglets Mario Run, puis réessaie la mise à jour.';
  if (error?.message === 'STORAGE_UNAVAILABLE') return 'Les données doivent être enregistrées avant la mise à jour. Exporte une sauvegarde, puis réessaie.';
  return 'La mise à jour reste disponible. Les données n’ont pas été rechargées ; réessaie après leur enregistrement.';
}
function v158PwaRequestUpdate(reg = v158PwaUpdateState.registration) {
  const state = v158PwaUpdateState;
  if (state.applying || state.reloadDone) return;
  const worker = reg?.waiting, deferred = state.reloadDeferred;
  if (!worker && !deferred) { reg?.update?.().catch(() => {}); return; }
  if (!v158PwaCanApplyUpdate()) {
    v158PwaToast('Termine ou annule la séance en cours, puis reviens au bilan ou à l’accueil pour mettre à jour.');
    v158PwaUpdateNotice(reg); return;
  }
  let consumed = false;
  ask('Mettre à jour Mario Run ?', 'Les données de cet appareil seront enregistrées, puis l’application sera actualisée.', 'Enregistrer et actualiser', async () => {
    if (consumed || state.applying || state.reloadDone) return;
    consumed = true;
    if (!v158PwaCanApplyUpdate() || (!deferred && reg.waiting !== worker)) { v158PwaUpdateNotice(reg); return; }
    state.applying = true; v158PwaUpdateNotice(reg);
    try {
      await v158PwaSaveBeforeUpdate();
      if (!v158PwaCanApplyUpdate()) throw new Error('SESSION_ACTIVE');
      if (deferred) { state.reloadDone = true; location.reload(); return; }
      if (reg.waiting !== worker) throw new Error('UPDATE_CHANGED');
      const prepared = await v158PwaWorkerMessage(worker, {type:'PREPARE_UPDATE', confirmed:true});
      if (!v158PwaCanApplyUpdate() || reg.waiting !== worker) throw new Error('UPDATE_CHANGED');
      state.reloadRequested = true;
      await v158PwaWorkerMessage(worker, {type:'SKIP_WAITING', confirmed:true, token:prepared.token});
    } catch (error) {
      state.applying = false; state.reloadRequested = false;
      v158PwaUpdateNotice(reg); v158PwaToast(v158PwaUpdateError(error));
    }
  });
}
function v158PwaControllerChanged() {
  const state = v158PwaUpdateState, controlledBefore = state.hadController;
  state.hadController = !!navigator.serviceWorker.controller;
  if (!controlledBefore && !state.reloadRequested) return; // Première installation : aucun rechargement.
  if (!state.reloadRequested || !v158PwaCanApplyUpdate()) {
    state.applying = false; state.reloadRequested = false; state.reloadDeferred = true;
    v158PwaUpdateNotice(); return;
  }
  if (state.reloadDone) return;
  state.reloadDone = true; location.reload();
}
function v158PwaWatchRegistration(reg) {
  const state = v158PwaUpdateState, info = window.MARIO_RUN_PWA_INFO;
  if (!reg || state.registration === reg) { v158PwaUpdateNotice(reg); return; }
  state.registration = reg; window.MARIO_RUN_SW_REG = reg;
  info.serviceWorker = 'registered'; info.registration = reg.scope;
  const refresh = () => v158PwaUpdateNotice(reg);
  const watchWorker = worker => { if (worker) worker.addEventListener('statechange', () => setTimeout(refresh,0)); };
  watchWorker(reg.installing); refresh();
  reg.addEventListener('updatefound', () => { watchWorker(reg.installing); refresh(); });
  reg.update().catch(() => {});
  setInterval(() => { if (navigator.onLine) reg.update().catch(() => {}); },30*60*1000);
}
(function v158PwaStart() {
  const info = window.MARIO_RUN_PWA_INFO;
  const secure = location.protocol === 'https:' || ['localhost','127.0.0.1'].includes(location.hostname);
  if (!('serviceWorker' in navigator)) { info.serviceWorker = 'unsupported'; return; }
  if (!secure) { info.serviceWorker = 'secure-context-required'; return; }
  v158PwaUpdateState.hadController = typeof window.MARIO_RUN_BOOT_HAD_CONTROLLER === 'boolean'
    ? window.MARIO_RUN_BOOT_HAD_CONTROLLER : !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', v158PwaControllerChanged);
  const existing = window.MARIO_RUN_SW_REG;
  if (existing) v158PwaWatchRegistration(existing);
  else if (window.MARIO_RUN_SW_REG_PROMISE?.then) {
    window.MARIO_RUN_SW_REG_PROMISE.then(reg => {
      if (reg) v158PwaWatchRegistration(reg);
      else info.serviceWorker = 'unavailable';
    }).catch(error => { info.serviceWorker='error'; info.error=String(error?.message || error); });
  }
  else navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(v158PwaWatchRegistration).catch(error => { info.serviceWorker='error'; info.error=String(error?.message || error); });
  window.addEventListener('online', () => { info.online=true; v158PwaUpdateState.registration?.update?.().catch(() => {}); });
  window.addEventListener('offline', () => { info.online=false; });
})();
