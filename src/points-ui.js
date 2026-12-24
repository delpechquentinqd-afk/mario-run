/* All figures below are read from the same model used for the score/snapshot. */
function pointsDurationOptions(selected){
  const value=typeof selected==='number'||typeof selected==='string'&&selected.trim()!==''?Number(selected):NaN;
  const values=[90,180,360,540,720],valid=Number.isFinite(value)&&value>0;
  const label=seconds=>`${Math.floor(seconds/60)} min${seconds%60?' '+String(Math.round(seconds%60*1000)/1000).replace('.',',')+' s':''}`;
  // Keep a saved nonstandard value visible without offering new nonstandard choices.
  const current=!valid?'<option value="" selected disabled>Choisir une durée</option>':!values.includes(value)?`<option value="${value}" selected disabled>Durée enregistrée : ${label(value)}</option>`:'';
  return current+values.map(seconds=>`<option value="${seconds}" ${seconds===value?'selected':''}>${label(seconds)}</option>`).join('');
}
function pointsDurationControl(co,i){
  return `<label class="small points-duration-field"><span>Durée (minutes)</span><select class="inp compact" data-f="courseDur" data-i="${i}" aria-label="Durée course ${i+1} en minutes">${pointsDurationOptions(co.dur)}</select></label>`;
}
function pointsPreparationView(render,mode){
  pointsPrepare(S.seanceCfg);let html=render(mode);if(S.seanceCfg.device!=='points')return html;
  if(mode==='essential')(S.seanceCfg.courses||[]).forEach((co,i)=>{
    if(!pointsCourse(co))return;
    const row=`<div><b>Course ${i+1}</b><span>${esc(sessionCourseText(co))}</span></div>`;
    html=html.replace(row,row.replace('</span></div>',`</span>${pointsDurationControl(co,i)}</div>`));
  });
  return html.replace(/<div class="panel prep-device-quick">[\s\S]*?<\/p><\/div>/,pointsDevicePanel(S.seanceCfg));
}
function pointsDevicePanel(cfg){
  const q=deviceParams('points',cfg),geom=pointsParams(null,cfg);
  const field=(label,key,value,unit,min,max,step)=>`<label class="device-param"><span>${label}</span><span class="device-param-input"><input class="inp compact" type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${esc(String(value??''))}" data-f="deviceParam" data-device="points" data-key="${key}"> ${unit}</span></label>`;
  return `<div class="panel device-config-box points-configuration"><div class="row"><h2 class="grow">🏟️ Course aux points</h2><label>Dispositif <select class="inp" data-f="cfgDevice"><option value="plots">Course aux plots</option><option value="points" selected>Course aux points</option><option value="points8">Course en huit</option></select></label></div><p>${pointsRules()}</p><div class="device-param-grid">${field('Longueur','lengthM',q.lengthM,'m',1,500,.1)}${field('Largeur','widthM',q.widthM,'m',1,500,.1)}${field('Points par largeur','widthPts',q.widthPts,'pt',0,100,.1)}${field('Points par longueur','lengthPts',q.lengthPts,'pt',0,100,.1)}${field('Points par diagonale','diagPts',q.diagPts,'pt',0,100,.1)}</div><p>Diagonale calculée : <b>${pointsFmt(geom?.diagonalM)} m</b>. Un seul relevé, à la fin de chaque course. La durée se règle en minutes pour chaque course.</p><p class="hint">${pointsCaveat()}</p></div>`;
}
function pointsMaximumHtml(max){
  return max?`<b>Maximum théorique : ${pointsFmt(max.points)} points</b><details class="points-theory"><summary>Comprendre le maximum</summary><p>${pointsCaveat()}</p><p>Une combinaison optimale possible : ${max.counts.width} largeur(s), ${max.counts.length} longueur(s), ${max.counts.diagonal} diagonale(s) · ${pointsFmt(max.seconds)} s. Les choix réels restent libres.</p></details>`:'<b>Maximum théorique indisponible : vérifier VMA, durée et terrain.</b>';
}
function pointsRow(p,d,co,ci){
  const e=entry(d,p.id),result=pointsScore(e,ci,co,d),max=pointsTarget(p,co,d),locked=!v157CanEditReading(d,p.id,ci,0),detail=calc(d,p).per[ci]?.coinDetails;
  return `<div class="terrain-student-row points-entry-row" data-player="${esc(p.id)}" data-course="${ci}" data-releve="0"><div class="terrain-student-name">${av(p,'sm')}<div class="grow"><div class="nm">${esc(p.name)}</div><div class="points-maximum">${pointsMaximumHtml(max)}</div></div></div><div class="points-counter-grid">${POINTS_ROUTES.map(route=>`<label><span>${route.label}s · ${route.pace.toLowerCase()}</span><input class="inp" type="number" inputmode="numeric" min="0" max="100000" step="1" placeholder="—" value="${result.counts[route.key]??''}" ${locked?'disabled':''} data-f="pointsCount" data-draft="${esc(d.id)}" data-segment="${seanceTimerEnsure(d).segment}" data-id="${esc(p.id)}" data-i="${ci}" data-key="${route.key}" aria-label="${route.label}s terminées de ${esc(p.name)}"></label>`).join('')}</div><p class="points-score" data-points-score>${result.complete?`Score final : <strong>${pointsFmt(result.score)} points</strong>`:`Saisie à compléter · total provisoire ${pointsFmt(result.partial??0)} points`}</p><p class="hint">Un zéro doit être saisi explicitement ; une case vide reste non renseignée.</p>${courseCoinDetailsHtml(detail,`live:${d.id}:${p.id}:${ci}`)}</div>`;
}
function pointsDetails(detail,key,label='Course'){
  const p=detail.points,q=p.parameters,counts=Object.fromEntries(POINTS_ROUTES.map(r=>[r.key,pointsCount(p.counts?.[r.key])]));
  const rows=POINTS_ROUTES.map(r=>`<tr><th>${r.label} · ${r.pace.toLowerCase()}</th><td>${counts[r.key]??'—'}</td><td>× ${pointsFmt(q?.[r.award])}</td><td>${counts[r.key]==null||!q?'—':pointsFmt(counts[r.key]*q[r.award])} pt</td></tr>`).join('');
  return `<details class="coin-details points-record" data-coin-key="${esc(key)}" ${coinDetailOpen(key)?'open':''}><summary><span class="coin-net"><span>${esc(label)} · pièces</span><strong>${coinAmount(detail.net)} 🪙 net</strong></span><span class="coin-summary-status">${p.score==null?'Compteurs incomplets':'Score '+pointsFmt(p.score)+' pt'}</span><span class="coin-summary-action">Détail ▾</span></summary><div class="coin-detail-body"><p>${pointsTerrainText(q)} · durée ${esc(String(p.duration??'—'))} s · VMA ${pointsFmt(p.vma)} km/h</p><table class="points-saved-table"><tbody>${rows}</tbody></table><p><b>${p.score==null?'Score final en attente':'Total : '+pointsFmt(p.score)+' points'}</b> · maximum théorique enregistré : ${pointsFmt(p.maximum?.points)} pt</p>${coinDetailRow('Objectif atteint',detail.baseCoins,detail.ok?'obtained':p.score==null?'pending':'unearned',p.score==null?'Trois compteurs attendus.':'Comparaison au maximum théorique.',false,'base')}${coinDetailRow('Dépassement',detail.extraCoins,detail.extraCoins?'obtained':'unearned','Barème de pièces existant.',false,'extra')}${coinDetailRow('Bonus de régularité',0,'inactive','Un seul relevé final : non applicable.',false,'regularity')}${coinDetailRow('Bonus absence de marche',0,'inactive','La largeur marchée fait partie du dispositif.',false,'noWalk')}${coinDetailRow('Malus pour marche',0,'inactive','Largeur en marchant autorisée.',true,'walkPenalty')}${coinDetailRow('Malus objectif non atteint',detail.objectivePenalty,detail.objectivePenalty?'obtained':detail.malusActive?'none':'inactive',p.score==null?'Compteurs incomplets : aucun jugement.':detail.malusActive?'Règle existante de l’objectif.':'Séance avant le seuil des malus.',true,'objectivePenalty')}${coinDetailRow('Malus irrégularité',0,'inactive','Un seul relevé final : non applicable.',true,'regularityPenalty')}<p><b>Total net : ${coinAmount(detail.net)} 🪙</b></p><p class="hint">${pointsCaveat()}</p></div></details>`;
}
function pointsObjectives(c,cfg,bare=false,rowsOverride=null,pageInfo=null,columnsOverride=null){
  const rows=rowsOverride||objectiveRows(c),columns=columnsOverride||objectiveColumns(cfg);
  const body=rows.map(p=>`<tr><td class="plot-student"><span class="objective-student-line">${charPill(charOf(p),runnerLabel(p),'objective-student-pill',20)}<span class="objective-student-meta"><b class="objective-full-name">${esc(p.name)}</b><small>VMA ${pointsFmt(pointsVma(p,cfg))} km/h</small></span></span></td>${columns.map(x=>`<td class="plot-target">${pointsFmt(pointsTarget(p,x.course,cfg)?.points)}<br><small>${bare?'points':'points · maximum théorique'}</small></td>`).join('')}</tr>`).join('');
  return `<div class="panel plot-preview points-objectives">${bare?'':'<h2>Maximums théoriques individualisés</h2><p>'+pointsCaveat()+'</p>'}${columns.map(x=>`<p><b>Course ${x.ci+1} · ${pointsFmt(x.course.dur)} s</b> · ${pointsTerrainText(pointsParams(x.course,cfg))}</p>`).join('')}${pageInfo?.total>1?`<p>Page ${pageInfo.index}/${pageInfo.total} · élèves ${pageInfo.start}-${pageInfo.end} sur ${pageInfo.totalRows}</p>`:''}<div class="objective-scroll"><table class="objective-sync-table"><thead><tr><th class="plot-student">Élève</th>${columns.map(x=>`<th>Course ${x.ci+1}<br>${pointsFmt(x.course.dur)} s${bare?'<br><small>Objectif (points)</small>':''}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div></div>`;
}
function pointsObservation(c,cfg,blank=false){
  const groups=seanceGroups(c,cfg),pairs=blank?[{a:null,b:null}]:Array.from({length:Math.max(groups.one.length,groups.two.length)},(_,i)=>({a:groups.one[i],b:groups.two[i]}));
  const courses=(cfg.courses||[]).map((co,ci)=>({co,ci,q:pointsParams(co,cfg)})).filter(item=>item.q);
  if(!courses.length)return '';
  const hasGrandPrix=Number(S.preparation?.gpMinutes??15)>0,grandPrix=hasGrandPrix?grandPrixObservationSummary(c):'<p class="points-no-gp">Séance préparée sans Grand Prix.</p>';
  // One packet per pair, at most two A4 sections; no course or counter is dropped.
  const split=courses.length<=2?courses.length:Math.ceil(courses.length/2),parts=[courses.slice(0,split),courses.slice(split)].filter(part=>part.length),pages=[];
  const identity=(p,role)=>`<div class="points-paper-person">${p?observationCharPill(charOf(p),runnerLabel(p)):observationCharPill(roleChar(role.toLowerCase()),'Coureur '+role)}<span><b>${role} · ${p?esc(p.name):'________________________'}</b><small>VMA : ${p?pointsFmt(pointsVma(p,cfg)):'______'} km/h</small></span></div>`;
  const courseBlock=({co,ci,q},pair)=>{
    const goal=p=>p?pointsFmt(pointsTarget(p,co,cfg)?.points):'______';
    const rows=POINTS_ROUTES.map(route=>`<tr><th>${route.label}<small class="points-pace">${route.pace}</small></th><td>${pointsFmt(q[route.award])}</td><td class="points-tallies"></td><td></td><td></td><td class="points-tallies"></td><td></td><td></td></tr>`).join('');
    return `<div class="points-course-block" data-course="${ci}"><div class="points-course-heading"><b>Course ${ci+1} · durée ${pointsFmt(co.dur)} secondes</b> · ${pointsTerrainText(q)}</div><div class="points-course-targets">Objectif Mario : ${goal(pair.a)} points · Objectif Luigi : ${goal(pair.b)} points</div><table class="obs-pair-table points-observation-table points-joint-table"><colgroup><col style="width:16%"><col style="width:8%"><col style="width:22%"><col style="width:8%"><col style="width:8%"><col style="width:22%"><col style="width:8%"><col style="width:8%"></colgroup><thead><tr><th rowspan="2">Trajet / allure</th><th rowspan="2">Pts / trajet</th><th colspan="3">Mario</th><th colspan="3">Luigi</th></tr><tr><th>Bâtons</th><th>Nombre</th><th>Points</th><th>Bâtons</th><th>Nombre</th><th>Points</th></tr></thead><tbody>${rows}</tbody><tfoot><tr class="points-paper-total"><th colspan="2">Total final</th><td colspan="3">Mario : __________ points</td><td colspan="3">Luigi : __________ points</td></tr></tfoot></table></div>`;
  };
  pairs.forEach((pair,pairIndex)=>parts.forEach((part,side)=>{
    pages.push(`<section class="obs-pair-sheet points-sheet" data-points-pair="${pairIndex}" data-points-page="${side+1}">${sheetHeader('Course aux points · Observation',WORK_HEADER_IMAGE)}<div class="points-paper-meta"><b>Classe : ${blank?'________________':esc(c.name)}</b> · date : ____ / ____ / ____ · page ${side+1}/${parts.length}</div><div class="points-paper-people">${identity(pair.a,'Mario')}${identity(pair.b,'Luigi')}</div>${side===0?`<p class="points-paper-instructions">${pointsRules()} Fais un bâton par trajet terminé, puis compte et multiplie chaque catégorie par son barème.</p>`:''}${part.map(item=>courseBlock(item,pair)).join('')}${side===parts.length-1?grandPrix:''}</section>`);
  }));
  return pages.join('');
}
