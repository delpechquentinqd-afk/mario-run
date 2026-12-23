/* Course aux points rectangle v1. New drafts only; legacy courses are never upgraded. */
const POINTS_RECTANGLE_VERSION=1;
const POINTS_ROUTES=[{key:'width',label:'Largeur',pace:'Marche',factor:.5,metres:'widthM',award:'widthPts'},{key:'length',label:'Longueur',pace:'Course',factor:.9,metres:'lengthM',award:'lengthPts'},{key:'diagonal',label:'Diagonale',pace:'Sprint',factor:1.2,metres:'diagonalM',award:'diagPts'}];
function pointsNumber(value){return (typeof value==='number'||typeof value==='string'&&value.trim()!=='')&&Number.isFinite(Number(value))?Number(value):null;}
function pointsCourse(co){return co?.device==='points'&&co.pointsVersion===POINTS_RECTANGLE_VERSION&&!courseIsIntermittent(co);}
function pointsParams(co,d){
  const q=co&&Object.prototype.hasOwnProperty.call(co,'pointsSpec')?co.pointsSpec:deviceParams('points',d),out={version:POINTS_RECTANGLE_VERSION};
  for(const key of ['widthM','lengthM','widthPts','lengthPts','diagPts']){const n=pointsNumber(q?.[key]);if(n==null||n<(key.endsWith('M')?1:0)||n>(key.endsWith('M')?500:100)||Math.abs(n*10-Math.round(n*10))>1e-8)return null;out[key]=n;}
  out.diagonalM=Math.hypot(out.widthM,out.lengthM);return out;
}
function pointsPrepare(cfg){
  if(!cfg||cfg!==S.seanceCfg)return cfg;
  for(const co of cfg.courses||[]){
    if(courseDevice(co)==='points') {co.device='points';co.mode='continuous';co.pointsVersion=POINTS_RECTANGLE_VERSION;co.releves=1;co.releveSec=co.dur;delete co.pointsSpec;}
    else if(co.pointsVersion){delete co.pointsVersion;delete co.pointsSpec;}
  }return cfg;
}
const pointsMaximumCache=new Map();
function pointsMaximum(vma,duration,q){
  vma=pointsNumber(vma);duration=pointsNumber(duration);
  if(!q||vma==null||vma<=0||duration==null||duration<=0)return null;
  const key=JSON.stringify([vma,duration,q.widthM,q.lengthM,q.widthPts,q.lengthPts,q.diagPts]);
  if(pointsMaximumCache.has(key))return pointsMaximumCache.get(key);
  const routes=POINTS_ROUTES.map(route=>({...route,time:q[route.metres]/(vma/3.6*route.factor),units:Math.round(q[route.award]*10)}));
  if(routes.some(r=>!Number.isFinite(r.time)||r.time<=0||!Number.isSafeInteger(r.units)||r.units<0))return null;
  const active=routes.filter(r=>r.units>0).sort((a,b)=>b.units/b.time-a.units/a.time||a.time-b.time);
  const counts={width:0,length:0,diagonal:0},eps=Number.EPSILON*64*Math.max(1,duration,...routes.map(r=>r.time));
  let bestUnits=0,bestTime=0,bestCounts={...counts};
  const gcd=(a,b)=>{while(b){const r=a%b;a=b;b=r;}return a;};
  if(active.length){
    const best=active[0],others=active.slice(1);
    // Exact dominance bound: k=p_best/gcd(p_best,p_j) copies of j can be
    // replaced by p_j/gcd copies of best for equal points and no more time.
    const limit=r=>r?Math.min(Math.floor((duration+eps)/r.time),best.units/gcd(best.units,r.units)-1):0;
    const a=others[0],b=others[1];
    for(let i=0;i<=limit(a);i++){
      const ta=a?i*a.time:0,ua=a?i*a.units:0;
      if(ua+(duration-ta)*best.units/best.time+1e-7<bestUnits)continue;
      const maxB=b?Math.min(limit(b),Math.floor((duration-ta+eps)/b.time)):0;
      for(let j=0;j<=maxB;j++){
        const used=ta+(b?j*b.time:0),remaining=duration-used;
        let n=Math.max(0,Math.floor((remaining+eps)/best.time));
        while(n&&used+n*best.time>duration+eps)n--;
        const units=ua+(b?j*b.units:0)+n*best.units,time=used+n*best.time;
        if(time<=duration+eps&&(units>bestUnits||units===bestUnits&&time<bestTime-eps)){
          bestUnits=units;bestTime=time;bestCounts={...counts,[best.key]:n};if(a)bestCounts[a.key]=i;if(b)bestCounts[b.key]=j;
        }
      }
    }
  }
  const result=Object.freeze({points:bestUnits/10,counts:Object.freeze(bestCounts),seconds:bestTime,times:Object.freeze(Object.fromEntries(routes.map(r=>[r.key,r.time])))});
  if(pointsMaximumCache.size>=512)pointsMaximumCache.delete(pointsMaximumCache.keys().next().value);
  pointsMaximumCache.set(key,result);return result;
}
function pointsVma(p,d){return d?.pointsVmas&&Object.prototype.hasOwnProperty.call(d.pointsVmas,p.id)?d.pointsVmas[p.id]:p.speed;}
function pointsTarget(p,co,d){return pointsMaximum(pointsVma(p,d),co.dur,pointsParams(co,d));}
function pointsCounts(e,i){return e?.pointsCounts?.[i]||{width:null,length:null,diagonal:null};}
function pointsCount(value){const n=pointsNumber(value);return n!=null&&Number.isSafeInteger(n)&&n>=0&&n<=100000?n:null;}
function pointsScore(e,i,co,d){
  const raw=pointsCounts(e,i),q=pointsParams(co,d),counts=Object.fromEntries(POINTS_ROUTES.map(r=>[r.key,pointsCount(raw[r.key])]));
  const complete=POINTS_ROUTES.every(r=>counts[r.key]!=null),any=POINTS_ROUTES.some(r=>counts[r.key]!=null);
  const units=q?POINTS_ROUTES.reduce((n,r)=>n+(counts[r.key]??0)*Math.round(q[r.award]*10),0):null;
  return {counts,complete:complete&&!!q,any,partial:units==null?null:units/10,score:complete&&q?units/10:null};
}
function pointsSync(e,i,co,d){
  const result=pointsScore(e,i,co,d);
  // The legacy reading slot stays null until all three counters are explicit.
  e.cp[i]=[result.complete?result.score:null];e.w[i]=[false];e.rg[i]=false;return result;
}
function pointsFreeze(d,c){
  const courses=(d.courses||[]).filter(pointsCourse);if(!courses.length)return d;
  d.pointsVmas=Object.fromEntries(c.players.map(p=>[p.id,pointsNumber(p.speed)]));
  courses.forEach(co=>{co.pointsSpec=pointsParams(co,d);co.releves=1;co.releveSec=co.dur;});return d;
}
function pointsSetCount(value,data,{render=true}={}){
  const c=cls(),d=c?.draft,i=Number(data?.i),p=c?.players.find(p=>p.id===data?.id),co=d?.courses?.[i];
  if(!d||!p||data.draft!==d.id||(data.segment!=null&&Number(data.segment)!==seanceTimerEnsure(d).segment)||!pointsCourse(co)||!POINTS_ROUTES.some(r=>r.key===data.key)||!v157CanEditReading(d,p.id,i,0))return false;
  const empty=typeof value==='string'&&value.trim()==='',n=empty?null:pointsCount(value);
  if(!empty&&n==null){toast('Saisis un nombre entier de trajets terminés, ou laisse la case vide.');return false;}
  const e=entry(d,p.id);if(!e.pointsCounts)e.pointsCounts=[];
  if(!e.pointsCounts[i])e.pointsCounts[i]={width:null,length:null,diagonal:null};
  if(e.pointsCounts[i][data.key]===n)return true;
  pushUndo('compteur course aux points');e.pointsCounts[i][data.key]=n;pointsSync(e,i,co,d);save();
  if(render)refreshRow(p.id);return true;
}
function pointsFmt(n){const value=pointsNumber(n);return value==null?'—':String(Math.round(value*100)/100).replace('.',',');}
function pointsRules(){return 'Largeur en marchant · longueur en courant · diagonale en sprintant. Choix et répétitions libres, aucun trajet obligatoire. Seuls les trajets entièrement terminés dans la bonne allure rapportent des points.';}
function pointsCaveat(){return 'Maximum théorique à 50 % / 90 % / 120 % de VMA : vitesses supposées maintenues, sans temps de virage ni de relance. Ce calcul ne garantit pas la performance réelle.';}
function pointsTerrainText(q){return q?`${pointsFmt(q.lengthM)} × ${pointsFmt(q.widthM)} m · diagonale ${pointsFmt(q.diagonalM)} m · barème ${pointsFmt(q.widthPts)} / ${pointsFmt(q.lengthPts)} / ${pointsFmt(q.diagPts)} points`:'Dimensions ou barème à renseigner.';}
