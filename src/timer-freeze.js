/* V131.61 — tous les profils GP sont pausés lors de la reprise des données. */
function freezeTimerAfterLoad(timer, now=Date.now(), maxResumeGap=30*60*1000){
  if(!timer?.t0)return;
  const gap=now-Number(timer.t0);
  timer.acc=Math.max(0,Number(timer.acc)||0)+(Number.isFinite(gap)&&gap>=0&&gap<=maxResumeGap?gap:0);
  timer.t0=null;
}
function freezeClassTimersAfterLoad(c, now=Date.now()){
  freezeTimerAfterLoad(c?.gp,now);
  Object.values(c?.gpProfiles||{}).forEach(timer=>freezeTimerAfterLoad(timer,now));
  freezeTimerAfterLoad(c?.draft?.timer,now);
  freezeTimerAfterLoad(c?.warmupState,now);
}
