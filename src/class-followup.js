/* Synthèse de classe : notes réutilisées, compteurs enregistrés et couverture explicite. */
function v160ClassLearningData(c,last,cycles=new Map((c?.players||[]).map(p=>[p.id,cycleGradeForPlayer(c,p)]))){
  const records=Object.values(last?.deltas||{}),metrics=records.map(v160RecordedMetrics).filter(m=>m?.unit==='relevés');
  const totals={success:0,successTotal:0,successRecords:0,regular:0,regularTotal:0,regularRecords:0,walks:0,walkRecords:0};
  for(const m of metrics){
    if(m.success!=null){totals.success+=m.success;totals.successTotal+=m.total;totals.successRecords++;}
    if(m.regular!=null){totals.regular+=m.regular;totals.regularTotal+=m.total;totals.regularRecords++;}
    if(m.walks!=null){totals.walks+=m.walks;totals.walkRecords++;}
  }
  const groups={graded:[],pending:[],excluded:[],penalty:[],missing:[],support:[],progress:[]};
  for(const p of c?.players||[]){
    const g=last?sessionGradeForPlayer(c,last,p):null,note=v160RecordedNumber(g?.total),cycle=cycles.get(p.id);
    if(g?.penalty)groups.penalty.push(p);
    else if(g?.excluded)groups.excluded.push(p);
    else if(note!=null)groups.graded.push(p);
    else if(g?.provisional||last?.deltas?.[p.id])groups.pending.push(p);
    else groups.missing.push(p);
    // Réutiliser la comparaison individuelle existante ; ne pas présenter une
    // progression ancienne comme un résultat de la dernière séance.
    if(c.sessions?.length>=2&&c.sessions.at(-1)===last){
      const f=v160PlayerFollowup(c,p,cycle);
      if(f.trend?.delta>0&&f.trend.to===f.last?.number)groups.progress.push(p);
    }
    // Repère déjà présent dans l'accueil de classe : ce n'est pas une nouvelle règle de note.
    if(cycle?.count>=2&&cycle.avg!=null&&cycle.avg<10)groups.support.push(p);
  }
  return {records:records.length,totals,groups,
    successPct:totals.successTotal?Math.round(totals.success/totals.successTotal*100):null,
    regularPct:totals.regularTotal?Math.round(totals.regular/totals.regularTotal*100):null};
}
function v160ClassGroup(title,students,note,key){
  return `<details class="v160-class-group" data-v157-disclosure="${esc(key)}" ${v157DisclosureOpen(key)?'open':''}><summary>${esc(title)} <span>${students.length}</span></summary>${note?`<p class="hint">${esc(note)}</p>`:''}${students.length?`<div class="v160-pupil-links">${students.map(p=>`<button class="btn btn-ghost" data-a="openPlayer" data-id="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>`:'<p class="hint">Aucun élève dans cette catégorie.</p>'}</details>`;
}
function v160ClassLearningSummary(c,last,cycle,cycles){
  if(!last)return '<section class="panel v160-class-summary"><h2>📈 Bilan pédagogique de classe</h2><p>Aucune séance validée. Les moyennes et les indicateurs apparaîtront à partir des résultats enregistrés.</p></section>';
  const d=v160ClassLearningData(c,last,cycles),t=d.totals;
  const group=(id,title,students,note)=>v160ClassGroup(title,students,note,'bilan-group:'+c.id+':'+id);
  const percent=(n,part,total)=>n==null?'—':`${n} %<small>${part}/${total} relevés enregistrés</small>`;
  return `<section class="panel v160-class-summary"><div class="v160-bilan-heading"><h2>📈 Bilan pédagogique de classe</h2><span>${esc(last.title||'Dernière séance')} · ${fmtDate(last.t)}</span></div><div class="v160-class-dashboard"><div><span>Moyenne du cycle</span><strong>${cycle.avg==null?'—':fmtGrade(cycle.avg)+'/20'}</strong><small>${cycle.students}/${c.players.length} élèves avec une moyenne calculable</small></div><div><span>Objectifs atteints ou dépassés</span><strong>${percent(d.successPct,t.success,t.successTotal)}</strong><small>Détail disponible pour ${t.successRecords}/${d.records} résultats</small></div><div><span>Courses régulières</span><strong>${percent(d.regularPct,t.regular,t.regularTotal)}</strong><small>Relevés dans des courses validées régulières</small></div><div><span>Marches enregistrées</span><strong>${t.walkRecords?t.walks:'—'}</strong><small>Détail disponible pour ${t.walkRecords}/${d.records} résultats</small></div></div><p class="hint">Les taux sont pondérés par les relevés enregistrés. Les anciennes données sans ces compteurs restent inconnues, sans être assimilées à zéro.</p><div class="v160-class-groups">${group('support','À accompagner',d.groups.support,'Moyenne inférieure à 10/20 après au moins deux séances notées : repère déjà utilisé dans l’accueil de classe.')}${group('progress','En progression',d.groups.progress,'Écart positif entre la première et la dernière note comparable, selon le suivi individuel existant. La dernière note doit concerner cette séance.')}${group('pending','Notes en attente',d.groups.pending,'Résultats présents, note encore indisponible ou provisoire.')}${group('missing','Sans résultat pour cette séance',d.groups.missing,'Absence de résultat exploitable ; aucune note à zéro n’est créée.')}${group('status','Statuts particuliers',d.groups.excluded.concat(d.groups.penalty),'Absences, dispenses et pénalités restent traitées par les règles de notation existantes.')}</div><p class="hint">${d.groups.graded.length} élève(s) avec une note de séance · ${d.groups.excluded.length} exclu(s) du calcul · ${d.groups.penalty.length} pénalité(s) de cycle · ${d.groups.pending.length} en attente.</p></section>`;
}
function v160BilanStudentDetails(c,p,cycle,lastGrade,body){
  const key='bilan-student:'+c.id+':'+p.id;
  return `<details class="panel v160-bilan-student" data-v157-disclosure="${esc(key)}" ${v157DisclosureOpen(key)?'open':''}><summary><span class="v160-bilan-student-name">${studentCharPill(p)}<b>${esc(p.name)}</b></span><span class="v160-bilan-grades"><span>Séance : ${v160GradeStatus({note:v160RecordedNumber(lastGrade?.total),grade:lastGrade,hasResult:!!c.sessions?.at(-1)?.deltas?.[p.id]})}</span><b>Cycle : ${cycle.avg==null?'—':fmtGrade(cycle.avg)+'/20'}</b></span><span class="v160-detail-caption">Détails ▾</span></summary><div class="v160-bilan-student-body"><button class="btn btn-blue" data-a="openPlayer" data-id="${esc(p.id)}">📈 Ouvrir la progression individuelle</button>${body}</div></details>`;
}
function v160FocusPreparation(id){
  if(!['session','paddock','courses','verify'].includes(id))return;
  const selector='[data-a="prepToggle"][data-id="'+id+'"]';
  const button=document.querySelector(selector);if(!button)return;
  if(button.getAttribute('aria-expanded')!=='true')A.prepToggle({id});
  requestAnimationFrame(()=>document.querySelector(selector)?.scrollIntoView({block:'start',behavior:'auto'}));
}
