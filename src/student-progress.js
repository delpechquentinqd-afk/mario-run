function v160GradeStatus(row){
  const label=row.grade?.participation?.status&&row.grade.participation.status!=='present'?esc(row.grade.disposition?.label||'Statut particulier'):'';
  if(row.grade?.penalty)return (label||'Non noté')+' · pénalité cycle';
  if(row.grade?.excluded)return (label||'Non noté')+' · exclu du calcul';
  if(row.grade?.provisional)return 'En attente de validation';
  if(row.note!=null)return fmtGrade(row.note)+'/20'+(label?' · '+label:'');
  if(row.hasResult===false)return 'Sans résultat enregistré';
  return 'Note non disponible';
}
function v160ProgressRow(row,p,c=cls()){
  const m=row.metrics,coefficient=row.session.assessmentCoefficient||sessionAssessmentCoefficient(row.session);
  const metrics=m?`<span>Objectifs : ${m.success==null?'non enregistré':`${m.success}/${m.total} ${m.unit} (${m.successPct} %)`}</span><span>Régularité : ${m.regular==null?'non enregistrée':`${m.regular}/${m.total} ${m.unit} (${m.regularPct} %)`}</span><span>Marche : ${m.walks==null?'non enregistrée':m.walks+' '+m.unit}</span>`:'<span>Relevés détaillés non enregistrés.</span>';
  const coins=row.coins.known?`<span class="v160-bonus">Bonus ${coinSignedAmount(row.coins.bonus,true)} 🪙</span><span class="v160-malus">Malus ${row.coins.malus?'−'+coinAmount(row.coins.malus):'0'} 🪙</span>`:'<span>Détail bonus/malus non enregistré.</span>';
  const key='progress-record:'+c.id+':'+p.id+':'+row.session.id;
  return `<li class="v160-progress-row"><div class="v160-progress-head"><div><b>Séance ${row.number} · ${esc(row.session.title||'Sans titre')}</b><small>${fmtDate(row.session.t)} · ${esc(sessionAssessmentLabel(row.session))} · coef. ${esc(String(coefficient).replace('.',','))}</small></div><strong class="v160-grade-label">${v160GradeStatus(row)}</strong></div><div class="v160-progress-metrics">${metrics}</div><div class="v160-progress-coins">${coins}${row.coins.net!=null?`<b>Net crédité : ${coinAmount(row.coins.net)} 🪙</b>`:''}</div><details class="v160-record-detail" data-v157-disclosure="${esc(key)}" ${v157DisclosureOpen(key)?'open':''}><summary>Consulter le détail enregistré</summary>${savedCoinDetailsHtml(row.session.deltas?.[p.id],`progress:${row.session.id}:${p.id}`)}</details></li>`;
}
function playerGradesPanel(c,p){
  const f=v160PlayerFollowup(c,p),current=f.cycle,recent=f.rows.slice(-12),known=recent.filter(r=>r.note!=null);
  const chart=recent.map(r=>`<div class="mr-grade-column" title="Séance ${r.number} · ${esc(r.session.title)} · ${v160GradeStatus(r)}"><span>${r.note==null?'—':fmtGrade(r.note)}</span><i class="${r.note==null?'missing':''}" style="height:${r.note==null?5:Math.max(6,r.note/20*100)}%"></i><small>S${r.number}</small></div>`).join('');
  const change=f.trend?`<p class="v160-trend">Écart de note : <b>${coinSignedAmount(f.trend.delta)} point${Math.abs(f.trend.delta)>1?'s':''}</b> entre S${f.trend.from} et S${f.trend.to}, à protocole, type de séance et présence de Grand Prix identiques.</p>`:'<p class="hint">Deux notes comparables sont nécessaires pour décrire une évolution.</p>';
  const latest=f.rows.slice(-12).reverse().map(r=>v160ProgressRow(r,p,c)).join('');
  const olderKey='progress-older:'+c.id+':'+p.id;
  const older=f.rows.length>12?`<details class="v160-older-history" data-v157-disclosure="${esc(olderKey)}" ${v157DisclosureOpen(olderKey)?'open':''}><summary>Voir les ${f.rows.length-12} séances antérieures</summary><ol class="v160-progress-list">${f.rows.slice(0,-12).reverse().map(r=>v160ProgressRow(r,p,c)).join('')}</ol></details>`:'';
  return `<div class="panel v160-individual-progress"><h3>📈 Progression individuelle</h3><div class="mr-grade-summary"><b>Moyenne du cycle : ${current.avg==null?'—':fmtGrade(current.avg)+'/20'}</b><span>${current.count} séance${current.count>1?'s':''} notée${current.count>1?'s':''}${current.penaltyPoints?' · pénalités cycle −'+fmtGrade(current.penaltyPoints)+' pt':''}</span></div>${known.length?`<div class="mr-grades-chart" aria-label="Notes enregistrées des douze dernières séances">${chart}</div>`:'<p class="hint">Les notes apparaîtront après les premières séances notées.</p>'}${change}<details class="v160-progress-history" data-v157-disclosure="${esc('progress:'+c.id+':'+p.id)}" ${v157DisclosureOpen('progress:'+c.id+':'+p.id)?'open':''}><summary>Historique des ${f.rows.length} séances enregistrées</summary><ol class="v160-progress-list">${latest||'<li>Aucune séance enregistrée.</li>'}</ol>${older}</details><p class="hint">La moyenne utilise les coefficients et pénalités existants. Les montants de bonus/malus sont ceux des instantanés, avant planchers ; le net crédité reste la référence. Aucun montant ancien n’est reconstitué.</p></div>`;
}
