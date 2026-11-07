/* V131.58 — seules les reprises de la même saisie remplacent le contenu principal.
   Les vues et calculs existants produisent toujours tout le contenu actualisé. */
let v158SessionContext=null;
function v158SessionRenderContext(){
  if(ui.classHome||S.locked||ui.sheet||ui.tab!=='lesson'||ui.lessonStage!=='seance'||ui.sessionStage!=='courses')return null;
  const c=cls(),d=c?.draft;
  if(!c||!d||!c.players?.length)return null;
  const main=document.getElementById('main'),header=document.querySelector('#app>.top'),nav=document.querySelector('#nav-root .tabbar');
  if(!main||!header||!nav||!main.querySelector('.v157-session'))return null;
  return {c,d,classId:c.id,draftId:d.id,name:c.name,main,header,nav};
}
function v158RememberSessionContext(){
  v158SessionContext=v158SessionRenderContext();
}
function v158ReuseSessionAvatars(main,next){
  const previous=new Map();
  main.querySelectorAll('.terrain-student-row[data-player]').forEach(row=>{
    const avatar=row.querySelector('.terrain-student-name .av');
    if(avatar)previous.set(row.dataset.player,avatar);
  });
  next.querySelectorAll('.terrain-student-row[data-player]').forEach(row=>{
    const avatar=row.querySelector('.terrain-student-name .av'),old=previous.get(row.dataset.player);
    if(!avatar||!old)return;
    if(old.getAttribute('data-char')!==avatar.getAttribute('data-char')||old.className!==avatar.className||
       old.getAttribute('style')!==avatar.getAttribute('style'))return;
    // Les personnages sont des images embarquées : ne pas resérialiser leur HTML.
    const oldImage=old.querySelector('img'),image=avatar.querySelector('img');
    if(!!oldImage!==!!image)return;
    if(image){
      if(['src','class','style','width','height','alt'].some(name=>oldImage.getAttribute(name)!==image.getAttribute(name)))return;
    }else if(old.textContent!==avatar.textContent)return;
    avatar.replaceWith(old);
  });
}
function v158RenderSessionMain(){
  const previous=v158SessionContext,next=v158SessionRenderContext();
  if(!previous||!next||previous.c!==next.c||previous.d!==next.d||previous.classId!==next.classId||
     previous.draftId!==next.draftId||previous.name!==next.name||previous.main!==next.main||
     previous.header!==next.header||previous.nav!==next.nav)return false;
  const content=document.createElement('div');
  content.innerHTML=banners()+(VIEWS[ui.tab]||VIEWS.joueurs)();
  v158ReuseSessionAvatars(next.main,content);
  next.main.replaceChildren(...content.childNodes);
  updateUndoIndicators();
  try { renderSheet(); } catch (err) { console.error('[Mario Run] renderSheet a échoué', err); }
  try { tickChrono(); } catch (err) { console.error('[Mario Run] tickChrono a échoué', err); }
  try { tickSeanceTimer(); } catch (err) { console.error('[Mario Run] tickSeanceTimer a échoué', err); }
  try { tickWarmupTimer(); } catch (err) { console.error('[Mario Run] tickWarmupTimer a échoué', err); }
  v158RememberSessionContext();
  return true;
}
function rerender(){
  const y=window.scrollY;
  if(!v158RenderSessionMain())render();
  window.scrollTo(0,y);
}
