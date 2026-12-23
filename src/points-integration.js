/* Explicit adapters installed after the legacy declarations/actions. Non-versioned
   courses delegate unchanged. No migration of old drafts or saved results. */
(function installPointsRectangle(){
  const wrap=(name,adapter)=>{const legacy=globalThis[name];if(typeof legacy==='function')globalThis[name]=adapter(legacy);};
  const hasPoints=d=>(d?.courses||[]).some(pointsCourse);
  wrap('courseReps',old=>(co,d)=>pointsCourse(co)?1:old(co,d));
  wrap('courseReleveSec',old=>(co,d)=>pointsCourse(co)?Number(co.dur):old(co,d));
  wrap('target',old=>(p,co,d)=>pointsCourse(co)?pointsTarget(p,co,d)?.points??null:old(p,co,d));
  wrap('courseLabel',old=>(co,d)=>pointsCourse(co)?`${fmtDur(co.dur)} · un relevé final · course aux points`:old(co,d));
  wrap('sessionCourseText',old=>co=>pointsCourse(co)?`${fmtDur(co.dur)} · un relevé final · trois compteurs`:old(co));
  wrap('autoSyncPreparation',old=>(...args)=>{pointsPrepare(S.seanceCfg);return old(...args);});
  wrap('createSessionDraft',old=>c=>{if(c.draft)return old(c);pointsPrepare(S.seanceCfg);const d=old(c);if(hasPoints(d)){pointsFreeze(d,c);save();}return d;});
  wrap('entry',old=>(d,pid)=>{
    const e=old(d,pid);if(!hasPoints(d))return e;
    if(!Array.isArray(e.pointsCounts))e.pointsCounts=[];
    e.cp=e.cp||[];e.w=e.w||[];e.rg=e.rg||[];
    d.courses.forEach((co,i)=>{if(!pointsCourse(co))return;if(!e.pointsCounts[i])e.pointsCounts[i]={width:null,length:null,diagonal:null};pointsSync(e,i,co,d);});return e;
  });
  wrap('calc',old=>(d,p)=>{
    if(!hasPoints(d))return old(d,p);
    const e=entry(d,p.id),result=old(d,p);
    result.per=result.per.map((per,i)=>{
      const co=d.courses[i];if(!pointsCourse(co))return per;
      const score=pointsScore(e,i,co,d),maximum=pointsTarget(p,co,d),q=pointsParams(co,d),applicable=score.complete&&per.t!=null&&per.t>0;
      const ok=applicable&&score.score>=per.t,exceeded=ok&&score.score>per.t;
      const releveCoins=applicable?per.releveCoins:0,extraCoins=applicable?per.coinDetails.extraCoins:0;
      const objectivePenalty=applicable?per.coinDetails.objectivePenalty:0,rawNet=releveCoins-objectivePenalty,net=Math.max(0,rawNet);
      const details={...per.coinDetails,baseCoins:releveCoins-extraCoins,extraCoins,regularBonus:0,noWalkBonus:0,walkPenalty:0,regularityPenalty:0,objectivePenalty,bonus:0,malus:objectivePenalty,rawNet,net,floorAdjustment:net-rawNet,regular:false,noWalk:false,walked:false,ok,complete:score.complete,readingsComplete:score.complete,filled:score.complete?1:0,expected:1,
        points:{version:1,parameters:q,counts:score.counts,score:score.score,partialScore:score.partial,duration:co.dur,vma:pointsVma(p,d),maximum,speeds:{width:.5,length:.9,diagonal:1.2}}};
      return {...per,s:score.score??0,filled:score.complete?1:0,ok,exceeded,regular:false,noWalk:false,walked:false,b:0,malus:objectivePenalty,net,releveCoins,attainedReleves:ok&&!exceeded?1:0,exceededReleves:exceeded?1:0,unmetReleves:applicable&&!ok?1:0,regularReleves:0,walkReleves:0,coinDetails:details};
    });
    result.coins=Math.max(0,result.warmDelta+result.per.reduce((sum,per)=>sum+per.net,0));result.objs=result.per.filter(per=>per.ok).length;return result;
  });
  wrap('sessionSpeedAdjustment',old=>(p,d,r)=>hasPoints(d)?old(p,d,{...r,per:(r?.per||[]).filter((_per,i)=>!pointsCourse(d.courses[i]))}):old(p,d,r));
  wrap('sessionGradeForPlayer',old=>(c,s,p)=>{
    const grade=old(c,s,p);if(!grade||grade.excluded)return grade;
    let detail=s?.deltas?.[p.id]?.coinDetails;if(typeof detail==='string'){try{detail=JSON.parse(detail);}catch(_){detail=null;}}
    if(Array.isArray(detail?.courses)&&detail.courses.some(co=>co.points?.version===1&&co.points.score==null))return {...grade,total:null,provisional:true,detail:'Compteurs de course aux points incomplets.'};return grade;
  });
  wrap('v160RecordedMetrics',old=>delta=>{
    const metrics=old(delta);let detail=delta?.coinDetails;if(typeof detail==='string'){try{detail=JSON.parse(detail);}catch(_){detail=null;}}
    return metrics&&Array.isArray(detail?.courses)&&detail.courses.length&&detail.courses.every(co=>co.points?.version===1)?{...metrics,regular:null,regularPct:null,walks:null}:metrics;
  });
  wrap('terrainRowHtml',old=>(p,d,co,ci,...args)=>pointsCourse(co)?pointsRow(p,d,co,ci):old(p,d,co,ci,...args));
  wrap('courseCoinDetailsHtml',old=>(detail,key,label,...args)=>detail?.points?.version===1?pointsDetails(detail,key,typeof label==='string'?label:label?.label||'Course'):old(detail,key,label,...args));
  wrap('deviceConfigPanel',old=>cfg=>{pointsPrepare(cfg);return cfg.device==='points'?pointsDevicePanel(cfg):old(cfg);});
  wrap('v157PreparationView',old=>mode=>{
    pointsPrepare(S.seanceCfg);const html=old(mode);if(S.seanceCfg.device!=='points')return html;
    return html.replace(/<div class="panel prep-device-quick">[\s\S]*?<\/p><\/div>/,pointsDevicePanel(S.seanceCfg));
  });
  wrap('seanceConfigPanel',old=>(c,cfg)=>{
    pointsPrepare(cfg);let html=old(c,cfg);if(cfg.device!=='points')return html;
    html=html.replace(/<div class="tip"><span>🎯<\/span><div><b>Références :<\/b>[\s\S]*?<\/div><\/div>/,`<p class="hint">${pointsCaveat()}</p>`);
    html=html.replace(/<label class="small">Temps de relevé <select[\s\S]*?<\/select><\/label>/g,'<span class="chip">Un relevé final</span>');
    html=html.replace(/<label class="small">Intensité <select[\s\S]*?<\/select><\/label>/g,'');
    html=html.replace(/<select class="inp compact" data-f="courseDur" data-i="(\d+)">[\s\S]*?<\/select>/g,(_s,i)=>`<input class="inp compact" type="number" inputmode="numeric" min="1" max="3600" step="1" value="${pointsNumber(cfg.courses[i].dur)??''}" data-f="courseDur" data-i="${i}" aria-label="Durée course ${Number(i)+1} en secondes"> s`);
    return html.replaceAll('objectif par relevé','maximum théorique sur la durée totale');
  });
  wrap('plotObjectivePreview',old=>(c,cfg,...args)=>{pointsPrepare(cfg);return (cfg.courses||[]).length&&cfg.courses.every(pointsCourse)?pointsObjectives(c,cfg,...args):old(c,cfg,...args);});
  const sheetCfg=(c,cfg)=>hasPoints(c?.draft)?c.draft:(pointsPrepare(cfg),cfg);
  wrap('objectiveSheet',old=>(c,cfg)=>old(c,sheetCfg(c,cfg)));
  wrap('observationSheet',old=>(c,cfg)=>{const current=sheetCfg(c,cfg);return current.courses?.every(pointsCourse)?pointsObservation(c,current):old(c,current);});
  wrap('observationSheetBlank',old=>(c,cfg)=>{const current=sheetCfg(c,cfg);return current.courses?.every(pointsCourse)?pointsObservation(c,current,true):old(c,current);});
  wrap('seanceSetup',old=>c=>{pointsPrepare(S.seanceCfg);return S.seanceCfg.device==='points'?old(c).replace('Terrain de handball 40 × 20 m',pointsTerrainText(pointsParams(null,S.seanceCfg))):old(c);});
  wrap('seanceEntry',old=>c=>{
    let html=old(c);const d=c.draft;if(!hasPoints(d))return d.courses.some(co=>co.device==='points')?'<p class="hint" role="status">Ancien protocole aux points conservé pour ce brouillon. Terminer cette séance avant d’utiliser les trois compteurs du nouveau protocole.</p>'+html:html;
    return html.replace('class="v157-session"','class="v157-session points-session"').replace('Saisie des relevés','Course aux points · relevé final').replace('Un relevé à la fois. La cible 🎯 remplit uniquement la case choisie. Une case vide reste différente d’une marche 🚶. Consulte les pièces en touchant « Détail ».','Renseigne les trois compteurs à la fin de la course, y compris les zéros. Une case vide reste non renseignée. '+pointsRules()+' Consulte les pièces en touchant « Détail ».');
  });
  if(typeof F!=='undefined'){
    F.pointsCount=(value,data)=>pointsSetCount(value,data);
    const oldDur=F.courseDur;F.courseDur=(value,data)=>{
      const co=S.seanceCfg.courses[data.i];if(!pointsCourse(co))return oldDur(value,data);
      const n=pointsNumber(value);if(!Number.isInteger(n)||n<1||n>3600){toast('Durée attendue : 1 à 3 600 secondes entières.');return;}
      co.dur=n;co.releves=1;co.releveSec=n;autoSyncPreparation();rerender();
    };
    const param=F.deviceParam;F.deviceParam=(value,data)=>{
      if((data.device||S.seanceCfg.device)!=='points')return param(value,data);
      const key=data.key,n=pointsNumber(value),dimension=['widthM','lengthM'].includes(key),award=['widthPts','lengthPts','diagPts'].includes(key);
      if(!dimension&&!award)return;
      if(n==null||n<(dimension?1:0)||n>(dimension?500:100)||Math.abs(n*10-Math.round(n*10))>1e-8){toast('Vérifie la valeur : dimensions de 1 à 500 m, points de 0 à 100, au dixième près.');rerender();return;}
      return param(value,{...data,device:'points'});
    };
  }
  if(typeof A!=='undefined'){
    const validate=A.seanceValidateGroup;A.seanceValidateGroup=(...args)=>{
      const invalid=hasPoints(cls()?.draft)&&document.querySelector('.points-counter-grid input[aria-invalid="true"]');
      if(invalid){toast('Valeur refusée : corrige le compteur pour saisir un nombre entier de trajets terminés.');invalid.focus();return;}
      return validate(...args);
    };
    for(const action of ['cpTarget','cpStep','cpAll','cpWalk','cpReg','courseAllTargets']){
      const old=A[action];A[action]=(data,el)=>pointsCourse(cls()?.draft?.courses?.[Number(data?.i)])?toast('Renseigne les trois compteurs de trajets terminés.'):old(data,el);
    }
    const mode=A.seanceMode;A.seanceMode=data=>hasPoints(cls()?.draft)?toast('La course aux points utilise ses trois compteurs et son relevé final.'):mode(data);
  }
  if(typeof document!=='undefined')document.addEventListener('input',event=>{
    const field=event.target;if(field?.dataset?.f!=='pointsCount')return;
    if(field.value!==''&&pointsCount(field.value)==null){
      field.setAttribute('aria-invalid','true');field.setCustomValidity?.('Un nombre entier de trajets terminés est attendu.');
      const score=field.closest?.('.points-entry-row')?.querySelector('[data-points-score]');if(score)score.textContent='Valeur refusée : saisir un nombre entier de trajets terminés.';return;
    }
    field.removeAttribute('aria-invalid');field.setCustomValidity?.('');
    if(!pointsSetCount(field.value,field.dataset,{render:false}))return;
    const d=cls()?.draft,ci=Number(field.dataset.i),p=cls()?.players.find(p=>p.id===field.dataset.id),row=field.closest?.('.points-entry-row');if(!row||!p)return;
    const result=pointsScore(entry(d,p.id),ci,d.courses[ci],d),score=row.querySelector('[data-points-score]');
    if(score)score.textContent=result.complete?'Score final : '+pointsFmt(result.score)+' points':'Saisie à compléter · total provisoire '+pointsFmt(result.partial??0)+' points';
    const inf=seanceSegmentInfo(d);if(!inf.done&&typeof updateTerrainCurrentMissing==='function')updateTerrainCurrentMissing(cls(),d,inf,d.courses[ci],0);
    const button=document.querySelector('[data-a="seanceValidateGroup"]');if(button&&!button.disabled){const groups=seanceGroups(cls(),d),list=inf.group===1?groups.one:groups.two,missing=list.filter(p=>entry(d,p.id).cp?.[ci]?.[0]==null).length;button.textContent='✅ Valider le dernier relevé'+(missing?' · '+missing+' manquant'+(missing>1?'s':''):'');}
    const detail=row.querySelector('.coin-details');if(detail)detail.outerHTML=courseCoinDetailsHtml(calc(d,p).per[ci]?.coinDetails,`live:${d.id}:${p.id}:${ci}`);
  });
})();
