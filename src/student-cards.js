/* Carte élève : montants enregistrés, jamais une simulation avec le barème actuel. */
function pCard(p) {
  const c=cls(),ch=charOf(p),role=currentGroupRole(p),cycleG=cycleGradeForPlayer(c,p),last=c?.sessions?.at(-1);
  const grade=last?sessionGradeForPlayer(c,last,p):null;
  const status=last?v160GradeStatus({note:v160RecordedNumber(grade?.total),grade,hasResult:!!last.deltas?.[p.id]}):'';
  const recorded=v160RecordedCoins(last?.deltas?.[p.id]);
  const cycleAvg=cycleG.avg!=null?fmtGrade(cycleG.avg):'—';
  const rewards=recorded.known?`<span class="v160-bonus" data-student-bonus="${recorded.bonus}">Bonus ${coinSignedAmount(recorded.bonus,true)} 🪙</span><span class="v160-malus" data-student-malus="${recorded.malus}">Malus ${recorded.malus?'−'+coinAmount(recorded.malus):'0'} 🪙</span>`:'<span class="v160-unrecorded">Détail bonus/malus non enregistré</span>';
  return `<div class="pcard v160-student-card">
    <button class="pcard-main" data-a="openPlayer" data-id="${p.id}" aria-label="Bilan et progression de ${esc(p.name)}">
      <div class="pc-body"><div class="pc-name"><span class="player-base-thumb" data-char="${esc(ch.id)}" aria-hidden="true">${ch.e}</span><span class="pc-name-text">${esc(p.name)}</span><span class="pc-level-inline">Niv. ${level(p)}</span></div>
        <div class="pc-cycle-grade-row v160-cycle-average"><span>Moyenne du cycle</span><strong class="pc-cycle-grade-badge ${cycleG.avg==null?'empty':''}">${cycleAvg}<small>/20</small></strong></div>
        <div class="v160-cycle-caption">${cycleG.count} séance${cycleG.count>1?'s':''} notée${cycleG.count>1?'s':''}${cycleG.penaltyPoints?` · pénalité cycle −${fmtGrade(cycleG.penaltyPoints)} pt`:''}</div>
        <div class="pc-stats"><span>🪙 ${fmtNum(coins(p))} disponibles</span><span>${p.speed?p.speed+' km/h':'Vitesse à renseigner'}</span></div>
        <div class="v160-card-rewards"><b>${last?'Dernière séance validée':'Aucune séance validée'}</b>${last?`<span class="v161-card-status">${status}</span>`:''}<div>${last?rewards:'<span class="v160-unrecorded">Les résultats apparaîtront après validation.</span>'}</div>${recorded.net!=null?`<span class="v160-net">Net enregistré : ${coinAmount(recorded.net)} 🪙${recorded.mismatch?' · détail différent du net':''}</span>`:''}</div>
        <div class="pc-kart-preview" aria-label="Kart du joueur">${kartSVG(p.color || '#E52521', level(p), '', 150)}</div>
        <div class="bar" title="Progression vers le niveau suivant"><i style="width:${levelPct(p)}%"></i></div><span class="v161-level-caption">Progression vers le niveau suivant</span>
        <span class="v160-card-open">Bilan et progression →</span>
      </div>
    </button>
    <div class="pc-role pc-role-static"><span class="player-group-badge role-${role}">${roleMini(role)} Groupe ${role==='mario'?'Mario':'Luigi'}</span></div>
  </div>`;
}
