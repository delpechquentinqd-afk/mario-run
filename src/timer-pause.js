/* V131.61 — fermer Safari pause aussi les chronos des profils GP secondaires. */
function pauseActiveTimers(){
  const now=Date.now();
  (S.classes||[]).forEach(c=>{
    [c.gp,...Object.values(c.gpProfiles||{})].forEach(timer=>{if(timer?.t0){timer.acc=Math.max(0,Number(timer.acc)||0)+Math.max(0,now-timer.t0);timer.t0=null;}});
    const t=c.draft?.timer;
    if(t?.t0){t.acc=Math.max(0,Number(t.acc)||0)+Math.max(0,now-t.t0);t.t0=null;}
    const w=c.warmupState;
    if(w?.t0){w.acc=Math.max(0,Number(w.acc)||0)+Math.max(0,now-w.t0);w.t0=null;}
  });
}
