/* V131.60 — projections en lecture seule des résultats validés.
   Les notes viennent exclusivement du moteur existant ; aucun barème n'est
   réappliqué aux pièces, aucun champ n'est ajouté aux sauvegardes. */
function v160RecordedNumber(value){
  if(typeof value!=='number'&&(typeof value!=='string'||!value.trim()))return null;
  const n=Number(value);return Number.isFinite(n)?n:null;
}
function v160RecordedCoins(delta){
  const credited=v160RecordedNumber(delta?.xp);
  let snapshot=delta?.coinDetails;
  if(typeof snapshot==='string'){try{snapshot=JSON.parse(snapshot);}catch(_){snapshot=null;}}
  const empty={net:credited,bonus:null,malus:null,known:false,mismatch:false,mode:null};
  if(!snapshot||snapshot.version!==1||typeof snapshot.coins!=='number'||!Number.isFinite(snapshot.coins)||!Array.isArray(snapshot.courses))return empty;
  const result={...empty,net:credited??snapshot.coins,mode:snapshot.mode,mismatch:credited!=null&&credited!==snapshot.coins};
  if(snapshot.mode!=='detail'||!snapshot.courses.length||typeof snapshot.warmDelta!=='number'||!Number.isFinite(snapshot.warmDelta))return result;
  let bonus=Math.max(0,snapshot.warmDelta),malus=Math.max(0,-snapshot.warmDelta);
  for(const course of snapshot.courses){
    const fields=['regularBonus','noWalkBonus','walkPenalty','objectivePenalty','regularityPenalty'];
    if(!course||fields.some(k=>typeof course[k]!=='number'||!Number.isFinite(course[k])||course[k]<0))return result;
    bonus+=course.regularBonus+course.noWalkBonus;
    malus+=course.walkPenalty+course.objectivePenalty+course.regularityPenalty;
  }
  return {...result,bonus,malus,known:true};
}
function v160RecordedMetrics(delta){
  if(!delta)return null;
  const value=key=>{const n=v160RecordedNumber(delta[key]);return n!=null&&n>=0?n:null;};
  const modern=value('totalReleves')>0,total=modern?value('totalReleves'):value('totalObjs');
  if(total==null||total<=0)return null;
  const attained=value(modern?'attainedReleves':'attained'),exceeded=value(modern?'exceededReleves':'exceeded');
  const regular=value(modern?'regularReleves':'regular'),walks=value(modern?'walkReleves':'walks');
  const success=attained!=null&&exceeded!=null&&attained+exceeded<=total?attained+exceeded:null;
  return {unit:modern?'relevés':'courses',total,success,regular:regular!=null&&regular<=total?regular:null,walks:walks!=null&&walks<=total?walks:null,
    successPct:success==null?null:Math.round(success/total*100),regularPct:regular==null||regular>total?null:Math.round(regular/total*100)};
}
function v160PlayerFollowup(c,p,cycle=cycleGradeForPlayer(c,p)){
  const rows=(c?.sessions||[]).map((session,index)=>{
    const grade=sessionGradeForPlayer(c,session,p),delta=session.deltas?.[p.id],protocol=evaluationProtocolForSession(c,session);
    const note=v160RecordedNumber(grade?.total);
    return {session,number:index+1,grade,note,hasResult:!!delta,metrics:v160RecordedMetrics(delta),coins:v160RecordedCoins(delta),
      comparison:protocol?.id&&note!=null&&!grade?.provisional&&!grade?.excluded?`${protocol.id}:${!!grade.hasGP}:${sessionAssessmentType(session)}`:null};
  });
  const lastGraded=rows.filter(r=>r.comparison).at(-1);
  const comparable=lastGraded?rows.filter(r=>r.comparison===lastGraded.comparison):[];
  const first=comparable[0],last=comparable.at(-1);
  const trend=comparable.length>=2?{from:first.number,to:last.number,delta:Math.round((last.note-first.note)*10)/10}:null;
  return {cycle,rows,trend,last:rows.at(-1)||null};
}
