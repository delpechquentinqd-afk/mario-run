const test=require('node:test'),assert=require('node:assert/strict');
const {application,fixture,reading,plain}=require('./helpers/validation-app.cjs');
function class35({courses=1,first='mario',rotation='alternate',emptyLast=false}={}){
 const app=application(),f=fixture(app,{courses}),{c,d,state}=f,player=c.players[0];
 c.players=Array.from({length:35},(_,i)=>({...plain(player),id:'p'+(i+1),name:'Élève fictif '+String(i+1).padStart(2,'0'),speed:16-i/10,log:[]}));
 d.e=Object.fromEntries(c.players.map(p=>[p.id,{ab:false,cp:d.courses.map(()=>[10,10,10]),w:d.courses.map(()=>[false,false,false]),rg:d.courses.map(()=>false),q:0,qo:false,wu:false,rc:false,warm:'done'}]));
 d.firstGroup=first;d.groupRotation=rotation;d.timer.segment=courses*2-1;d.timer.phase='awaiting';d.timer.acc=270000;d.timer.t0=null;app.ui.terrainReleve=2;
 const inf=app.seanceSegmentInfo(d),groups=app.seanceGroups(c,d),list=inf.group===1?groups.one:groups.two;
 if(emptyLast)for(const p of list)d.e[p.id].cp[inf.courseIndex][2]=null;
 const action=()=>reading(d,{k:app.ui.terrainReleve,group:app.seanceSegmentInfo(d).group});
 return{app,...f,inf,list,action};
}

test('35 pupils: the 17 missing last readings produce a visible inline choice without a modal or automatic zero',async()=>{
 const h=class35({emptyLast:true}),{app,c,d}=h;
 assert.equal(h.list.length,17);const before=plain(d.e);
 app.v157ValidateReading(h.action());
 const text=app.v157ReadingValidationControls(c,d,h.inf,2);
 assert.match(text,/role="alert"/);assert.match(text,/17 élèves sans saisie au relevé 3 · groupe Luigi/);
 assert.match(text,/Compléter les saisies/);assert.match(text,/Valider en laissant 17 cases vides/);assert.match(text,/sans ajouter de zéro ni de marche/);
 assert.equal(app.ui.sheet,undefined,'The reading prompt does not hide the timer behind a modal.');
 assert.deepEqual(plain(d.e),before);assert.equal(d.timer.completed,false);
 await app.confirm();assert.equal(app.readingPrompt(),null);assert.equal(d.timer.validatedReleves['1']['2'],true);assert.equal(d.timer.completed,true);
 assert.equal(c.draft,d);assert.equal(app.ui.sheet.type,'confirm','Only the usual final recording needs its existing confirmation.');
 assert.ok(h.list.every(p=>d.e[p.id].cp[0][2]===null&&d.e[p.id].w[0][2]===false));
 await app.confirm();assert.equal(c.draft,null);assert.equal(app.ui.tab,'bilan');assert.equal(c.sessions.at(-1).id,d.id);
});

test('completing rather than confirming missing values leaves data untouched and makes deliberate retry possible',()=>{
 const h=class35({emptyLast:true}),{app,c,d}=h;app.v157ValidateReading(h.action());const before=plain(d.e),old=app.pendingCallback();
 app.cancel();assert.equal(app.readingPrompt(),null);assert.deepEqual(plain(d.e),before);assert.equal(app.v157ReadingValidated(d,1,2),false);
 assert.match(app.readingNotice().message,/Aucun zéro/);old();assert.equal(app.v157ReadingValidated(d,1,2),false);
 app.advance(450);for(const p of h.list)d.e[p.id].cp[0][2]=10;
 app.v157ValidateReading(h.action());assert.equal(d.timer.completed,true);assert.equal(app.readingPrompt(),null);assert.equal(c.draft,d);
});

for(const first of ['mario','luigi'])for(const rotation of ['alternate','block'])for(const gpMinutes of [0,5]){
 test(`last course progresses coherently for ${first} first, ${rotation}, GP=${gpMinutes}, 35 pupils`,async()=>{
  const h=class35({courses:2,first,rotation}),{app,c,d,state}=h;state.preparation.gpMinutes=gpMinutes;
  const expected=c.players.map(p=>app.calc(d,p).coins),xp=c.players.map(p=>p.xp);
  app.v157ValidateReading(h.action());assert.equal(d.timer.completed,true);assert.ok(app.counts.render>0);assert.equal(c.draft,d);
  await app.confirm();assert.equal(c.draft,null);assert.equal(c.sessions.at(-1).hasGP,gpMinutes>0);
  assert.equal(app.ui.sessionStage,gpMinutes?'gp':'hub');if(!gpMinutes)assert.equal(app.ui.tab,'bilan');
  c.players.forEach((p,i)=>assert.equal(p.xp,xp[i]+expected[i]));
 });
}

test('cancelling the final recording leaves completed courses recoverable, then commits once',async()=>{
 const h=class35(),{app,c,d}=h,expected=c.players.map(p=>app.calc(d,p).coins),xp=c.players.map(p=>p.xp);
 app.v157ValidateReading(h.action());assert.equal(d.timer.completed,true);app.cancel();assert.equal(c.draft,d);
 const saved=plain(app.getState()),reloaded=application();reloaded.setState(saved);assert.equal(saved.classes[0].draft.timer.completed,true);
 app.commitCoursesAndContinueGP();await app.confirm();app.commitCoursesAndContinueGP();
 assert.equal(c.sessions.filter(s=>s.id===d.id).length,1);c.players.forEach((p,i)=>assert.equal(p.xp,xp[i]+expected[i]));
});

test('an entirely empty class cannot be silently credited or converted to zero and remains editable',async()=>{
 const h=class35(),{app,c,d}=h;for(const e of Object.values(d.e)){e.cp=[[null,null,null]];e.wu=false;e.rc=false;}
 app.v157ValidateReading(h.action());await app.confirm();
 assert.equal(c.draft,d);assert.equal(c.sessions.length,1);assert.equal(app.ui.sheet,undefined);
 assert.match(app.readingNotice().message,/Aucun résultat à enregistrer/);assert.ok(c.players.every(p=>d.e[p.id].cp[0].every(v=>v===null)));
 app.v160ReviewLastCourse();assert.equal(d.timer.completed,false);app.advance(450);app.v157CorrectReading(h.action());
 assert.equal(app.v157CanEditReading(d,h.list[0].id,0,2),true);assert.equal(c.draft,d);
});

test('explicitly entered zero results can be recorded even when they award no coins or body points',async()=>{
 const h=class35(),{app,c,d,state}=h;state.settings.regBonus=0;state.settings.noWalkBonus=0;
 for(const e of Object.values(d.e)){e.cp=[[0,0,0]];e.wu=false;e.rc=false;e.warm='done';}
 assert.ok(c.players.every(p=>app.calc(d,p).coins===0&&app.calc(d,p).carr===0));
 app.v157ValidateReading(h.action());await app.confirm();
 assert.equal(c.sessions.at(-1).n,35);assert.equal(Object.keys(c.sessions.at(-1).deltas).length,35);assert.ok(c.players.every(p=>p.xp===100));
});

for(const status of ['absent-justified','absent-unjustified','medical','inapt']){
 test(`${status} pupils are excluded from missing readings and never acquire an automatic zero`,async()=>{
  const h=class35(),{app,c,d}=h;app.setCurrentParticipation(c,'p35',status);
  const groups=app.seanceGroups(c,d),inf=app.seanceSegmentInfo(d),list=inf.group===1?groups.one:groups.two;
  for(const p of list)d.e[p.id].cp[0][2]=null;
  app.v157ValidateReading(h.action());assert.ok(app.readingPrompt().missing.every(p=>p.id!=='p35'));assert.equal(app.readingPrompt().missing.length,17);
  await app.confirm();await app.confirm();assert.equal(c.sessions.at(-1).deltas.p35,undefined);assert.equal(c.players.at(-1).xp,100);
 });
}

test('multiple courses and both groups advance exactly once and only the final segment opens recording',async()=>{
 const h=class35({courses:3}),{app,c,d}=h;
 for(let segment=0;segment<6;segment++){
  d.timer.phase='awaiting';d.timer.segment=segment;app.ui.terrainReleve=2;app.advance(450);app.v157ValidateReading(h.action());
  assert.equal(d.timer.validatedSegments[String(segment)],true);
  if(segment<5){assert.equal(d.timer.segment,segment+1);assert.equal(c.sessions.length,1);assert.equal(app.ui.sheet,undefined);}
 }
 assert.equal(d.timer.completed,true);await app.confirm();assert.equal(c.sessions.length,2);
});

test('a stale action and repeated validation always give explicit feedback without changing the saved readings',()=>{
 const h=class35(),{app,d}=h,before=plain(d.e);
 app.v157ValidateReading({...h.action(),draft:'obsolete'});assert.match(app.toasts.at(-1),/a changé/);assert.deepEqual(plain(d.e),before);
 app.v157ValidateReading(h.action());app.cancel();app.advance(450);app.v157ValidateReading(h.action());assert.match(app.toasts.at(-1),/déjà validé/);
});

test('timer ends the final run, validation stays silent, and the course-start sound belongs to a real next run',()=>{
 const h=class35(),{app,c,d}=h;
 d.timer.phase='run';d.timer.acc=270000;d.timer.t0=1794000000000;
 app.tickSeanceTimer();assert.equal(d.timer.phase,'awaiting');assert.equal(d.timer.t0,null);assert.ok(app.counts.signals.includes('courseEnd'));
 const signals=[...app.counts.signals];app.v157ValidateReading(h.action());assert.deepEqual(app.counts.signals,signals);assert.equal(d.timer.completed,true);assert.equal(c.draft,d);
});

test('a rotation that expires with missing validation waits and starts the next group only after validation',()=>{
 const h=class35(),{app,d}=h;
 d.timer.segment=0;d.timer.phase='rotation';d.timer.acc=90000;d.timer.t0=1794000000000;
 app.tickSeanceTimer();assert.equal(d.timer.phase,'awaiting');assert.equal(d.timer.segment,0);assert.equal(d.timer.t0,null);
 assert.deepEqual(app.counts.signals,['rotationEnd']);
 app.v157ValidateReading(h.action());assert.equal(d.timer.segment,1);assert.equal(d.timer.phase,'run');assert.ok(d.timer.t0);assert.deepEqual(app.counts.signals,['rotationEnd','courseStart']);
});

test('changing reading while its inline confirmation is open releases the old lock',()=>{
 const h=class35({emptyLast:true}),{app,c,d}=h;app.v157ValidateReading(h.action());const old=app.readingPrompt();
 app.ui.terrainReleve=1;app.v157ReadingValidationControls(c,d,h.inf,1);
 assert.equal(app.readingPrompt(),null);assert.equal(app.v157ValidationPending(old.key),false);
 app.ui.terrainReleve=2;app.advance(450);app.v157ValidateReading(h.action());assert.ok(app.readingPrompt());
});
