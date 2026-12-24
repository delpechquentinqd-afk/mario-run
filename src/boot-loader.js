/* V131.61 — un seul téléchargement initial ; les octets restent décodés ensemble. */
(async()=>{
  const msg=document.getElementById('msg');
  window.MARIO_RUN_BOOT_HAD_CONTROLLER=!!navigator.serviceWorker?.controller;
  const names=[1,2,3].map(i=>`./app-part-${i}.gz?v=13163stable1`);
  const deadline=Date.now()+120000;
  const cacheName='mario-run:'+encodeURIComponent(new URL('./',location.href).pathname)+':v131-63-stable1';
  const validPart=async(response,name)=>{
    const expected=new URL(name,location.href).href;
    if(!response||response.status!==200||response.redirected||!['basic','default'].includes(response.type)||(response.url&&response.url!==expected))return false;
    const type=(response.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
    if(!['application/gzip','application/x-gzip','application/octet-stream'].includes(type))return false;
    const reader=response.clone().body?.getReader();if(!reader)return false;
    let prefix=[];
    try{while(prefix.length<3){const {value,done}=await reader.read();if(done)break;prefix.push(...value.subarray(0,3-prefix.length));}}
    finally{reader.cancel().catch(()=>{});}
    return prefix[0]===31&&prefix[1]===139&&prefix[2]===8;
  };
  const readCached=async()=>{
    try{
      if(!('caches' in window))return null;
      const cache=await caches.open(cacheName),responses=await Promise.all(names.map(name=>cache.match(name)));
      return (await Promise.all(responses.map((response,i)=>validPart(response,names[i])))).every(Boolean)?responses:null;
    }catch(_){return null;}
  };
  const bounded=promise=>new Promise(resolve=>{
    const timer=setTimeout(()=>resolve(null),Math.max(0,deadline-Date.now()));
    Promise.resolve(promise).then(value=>{clearTimeout(timer);resolve(value);},()=>{clearTimeout(timer);resolve(null);});
  });
  const waitForInstall=reg=>{
    const worker=reg?.installing||reg?.waiting;
    if(!worker||['installed','activated','redundant'].includes(worker.state))return Promise.resolve();
    return bounded(new Promise(resolve=>{
      const changed=()=>{
        if(['installed','activated','redundant'].includes(worker.state)){
          worker.removeEventListener('statechange',changed);resolve();
        }
      };
      worker.addEventListener('statechange',changed);changed();
    }));
  };
  try{
    if(typeof DecompressionStream!=='function')throw new Error('Cette version nécessite iPadOS/Safari 16.4 ou plus récent.');
    let registration=Promise.resolve(null);
    if('serviceWorker' in navigator){
      registration=Promise.resolve().then(()=>navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}))
        .then(reg=>{window.MARIO_RUN_SW_REG=reg;return reg;})
        .catch(error=>{console.warn('SW',error);return null;});
    }
    // La réouverture n’attend pas une recherche réseau de mise à jour du worker.
    window.MARIO_RUN_SW_REG_PROMISE=registration;
    let responses=await readCached();
    if(!responses){
      const reg=await bounded(registration);
      if(reg){
        msg.textContent='Préparation de Mario Run…';
        await waitForInstall(reg);
        responses=await readCached();
      }
    }
    // Une installation refusée/incomplète ne bloque pas l’accès en ligne.
    if(!responses)responses=await Promise.all(names.map(async name=>{
      const response=await fetch(name,{cache:'no-store',redirect:'error',credentials:'same-origin'});
      if(!await validPart(response,name))throw new Error('Fichier indisponible ou connexion privée nécessaire : '+name.split('?')[0]);
      return response;
    }));
    const chunks=await Promise.all(responses.map(async response=>new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())));
    const total=chunks.reduce((n,c)=>n+c.length,0),merged=new Uint8Array(total);
    let off=0;for(const chunk of chunks){merged.set(chunk,off);off+=chunk.length;}
    const html=new TextDecoder('utf-8').decode(merged);
    document.open();document.write(html);document.close();
  }catch(error){
    console.error(error);msg.className='err';msg.textContent='Impossible de charger Mario Run : '+(error?.message||error);
  }
})();
