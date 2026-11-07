/* V131.58 — la hauteur fixe suit le vrai en-tête sans lire sa géométrie à chaque relevé. */
let v158HeaderNode=null,v158HeaderObserver=null,v158HeaderFrame=0,v158HeaderHeight=0;
function v158SetHeaderHeight(height){
  const next=Math.ceil(Number(height)||0);
  // Le mode terrain masque l’en-tête : garder sa dernière hauteur pour son retour.
  if(next<=0||next===v158HeaderHeight)return;
  v158HeaderHeight=next;
  document.documentElement.style.setProperty('--mr-header-height',`${next}px`);
}
function v158QueueHeaderMeasure(){
  if(v158HeaderFrame)return;
  v158HeaderFrame=requestAnimationFrame(()=>{
    v158HeaderFrame=0;
    if(v158HeaderNode?.isConnected)v158SetHeaderHeight(v158HeaderNode.getBoundingClientRect().height);
  });
}
function mrSyncFixedHeader(){
  const header=document.querySelector('#app>.top');
  if(header===v158HeaderNode){
    if(header&&!v158HeaderObserver)v158QueueHeaderMeasure();
    return;
  }
  v158HeaderObserver?.disconnect();v158HeaderObserver=null;
  if(v158HeaderFrame){cancelAnimationFrame(v158HeaderFrame);v158HeaderFrame=0;}
  v158HeaderNode=header;
  if(!header)return;
  if(typeof ResizeObserver==='function'){
    v158HeaderObserver=new ResizeObserver(entries=>{
      if(header!==v158HeaderNode||!header.isConnected)return;
      const entry=entries.find(item=>item.target===header);if(!entry)return;
      const size=entry.borderBoxSize,box=Array.isArray(size)?size[0]:size;
      if(Number.isFinite(Number(box?.blockSize)))v158SetHeaderHeight(box.blockSize);
      else v158QueueHeaderMeasure();
    });
    try{v158HeaderObserver.observe(header,{box:'border-box'});}
    catch(_){v158HeaderObserver.observe(header);}
  }else v158QueueHeaderMeasure();
}
window.addEventListener('resize',()=>{mrSyncFixedHeader();v158QueueHeaderMeasure();},{passive:true});
window.visualViewport?.addEventListener('resize',()=>{mrSyncFixedHeader();v158QueueHeaderMeasure();},{passive:true});
