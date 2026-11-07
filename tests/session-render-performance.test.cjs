const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const source=name=>readFileSync(path.join(__dirname,'../src',name),'utf8');

function avatar(char='mario'){
 return {className:'av sm',innerHTML:char==='mario'?'🍄':'⭐',textContent:char==='mario'?'🍄':'⭐',querySelector:()=>null,attrs:{'data-char':char,style:'background:#fff'},getAttribute(name){return this.attrs[name]??null;},replaceWith(old){this.owner.avatar=old;old.owner=this.owner;}};
}
function row(id,char='mario'){const value={dataset:{player:id},avatar:avatar(char),querySelector(){return this.avatar;}};value.avatar.owner=value;return value;}
function sessionFixture(){
 const calls={full:0,view:0,undo:0,sheet:0,chrono:0,timer:0,warmup:0,replace:0,scroll:[]};
 const c={id:'class-1',name:'4e Test',players:[{id:'p1'},{id:'p2'}],draft:{id:'draft-1'}},oldRows=[row('p1'),row('p2','luigi')];
 let main={rows:oldRows,querySelector:()=>({}),querySelectorAll(){return this.rows;},replaceChildren(...nodes){calls.replace++;this.rows=nodes.flatMap(n=>n.rows);this.html=nodes.map(n=>n.html).join('');}},header={},nav={};
 const document={getElementById:()=>main,querySelector:selector=>selector==='#app>.top'?header:nav,createElement(){return {childNodes:[],rows:[],set innerHTML(value){this.rows=ctx.nextRows;this.childNodes=[{html:value,rows:this.rows}];},querySelectorAll(){return this.rows;}};}};
 const ctx=vm.createContext({ui:{classHome:false,tab:'lesson',lessonStage:'seance',sessionStage:'courses',sheet:null,k:0},S:{locked:false},cls:()=>ctx.c,c,document,
  window:{scrollY:123,scrollTo:(x,y)=>calls.scroll.push([x,y])},console,
  banners:()=>'<banner/>',VIEWS:{lesson:()=>{calls.view++;return `<view reading="${ctx.ui.k}" draft="${ctx.c.draft.id}"></view>`;}},
  updateUndoIndicators:()=>calls.undo++,renderSheet:()=>calls.sheet++,tickChrono:()=>calls.chrono++,tickSeanceTimer:()=>calls.timer++,tickWarmupTimer:()=>calls.warmup++,render:()=>calls.full++,nextRows:[row('p1'),row('p2','luigi')]});
 vm.runInContext(source('session-render.js'),ctx);
 return {ctx,c,calls,oldRows,main,header,nav,setMain:value=>main=value,setHeader:value=>header=value,setNav:value=>nav=value};
}

test('same-session navigation reuses the header, navigation and matching pupil avatars while rendering the original view',()=>{
 const f=sessionFixture();f.ctx.v158RememberSessionContext();f.ctx.ui.k=1;f.ctx.rerender();
 assert.equal(f.calls.full,0);assert.equal(f.calls.replace,1);assert.equal(f.calls.view,1);assert.match(f.main.html,/reading="1" draft="draft-1"/);
 assert.equal(f.main.rows[0].avatar,f.oldRows[0].avatar);assert.equal(f.main.rows[1].avatar,f.oldRows[1].avatar);
 assert.deepEqual([f.calls.undo,f.calls.sheet,f.calls.chrono,f.calls.timer,f.calls.warmup],[1,1,1,1,1]);
 assert.deepEqual(f.calls.scroll,[[0,123]]);
});

test('avatar reuse never serializes embedded images and detects a changed image source',()=>{
 const f=sessionFixture();f.ctx.v158RememberSessionContext();
 Object.defineProperty(f.oldRows[0].avatar,'innerHTML',{get(){throw new Error('Embedded image HTML must not be serialized');}});
 assert.equal(f.ctx.v158RenderSessionMain(),true);assert.equal(f.main.rows[0].avatar,f.oldRows[0].avatar);
 const g=sessionFixture();g.ctx.v158RememberSessionContext();g.oldRows[0].avatar.querySelector=()=>({getAttribute:name=>name==='src'?'data:image/png;base64,old':null});g.ctx.nextRows[0].avatar.querySelector=()=>({getAttribute:name=>name==='src'?'data:image/png;base64,new':null});
 assert.equal(g.ctx.v158RenderSessionMain(),true);assert.notEqual(g.main.rows[0].avatar,g.oldRows[0].avatar);
});

test('changing a pupil character replaces that avatar and keeps the other pupil avatar',()=>{
 const f=sessionFixture();f.ctx.v158RememberSessionContext();f.ctx.nextRows=[row('p1','peach'),row('p2','luigi')];const nextAvatar=f.ctx.nextRows[0].avatar;
 assert.equal(f.ctx.v158RenderSessionMain(),true);assert.equal(f.main.rows[0].avatar,nextAvatar);assert.notEqual(f.main.rows[0].avatar,f.oldRows[0].avatar);assert.equal(f.main.rows[1].avatar,f.oldRows[1].avatar);
});

for(const [label,mutate] of [
 ['class object',f=>{f.ctx.c={...f.c};}],['draft object, including restored data with the same id',f=>{f.c.draft={...f.c.draft};}],
 ['class name',f=>{f.c.name='Autre nom';}],['draft id',f=>{f.c.draft.id='other-draft';}],
 ['home screen',f=>{f.ctx.ui.classHome=true;}],['locked mode',f=>{f.ctx.S.locked=true;}],['open confirmation or sheet',f=>{f.ctx.ui.sheet={type:'confirm'};}],
 ['different tab',f=>{f.ctx.ui.tab='bilan';}],['preparation',f=>{f.ctx.ui.lessonStage='prepa';}],['Grand Prix',f=>{f.ctx.ui.sessionStage='gp';}],
 ['removed draft',f=>{f.c.draft=null;}],['removed pupils',f=>{f.c.players=[];}],['replaced main',f=>f.setMain({...f.main})],['replaced header',f=>f.setHeader({})],['replaced navigation',f=>f.setNav({})],
])test(`a ${label} uses the existing full-render fallback`,()=>{const f=sessionFixture();f.ctx.v158RememberSessionContext();mutate(f);f.ctx.rerender();assert.equal(f.calls.full,1);assert.equal(f.calls.replace,0);assert.equal(f.calls.view,0);assert.deepEqual(f.calls.scroll,[[0,123]]);});

test('a first render or an empty/non-session main is never partially patched',()=>{
 const f=sessionFixture();assert.equal(f.ctx.v158RenderSessionMain(),false);f.main.querySelector=()=>null;f.ctx.v158RememberSessionContext();assert.equal(f.ctx.v158RenderSessionMain(),false);assert.equal(f.calls.replace,0);
});

function headerFixture(observe=true,rejectBorderBox=false){
 const writes=[],frames=new Map(),listeners={},observers=[];let frameId=0,reads=0,header={isConnected:true,height:55.2,getBoundingClientRect(){reads++;return {height:this.height};}};
 class Observer{constructor(cb){this.callback=cb;observers.push(this);}observe(target,options){this.attempts=(this.attempts||0)+1;if(rejectBorderBox&&options)throw new TypeError('box option unavailable');this.target=target;this.options=options;}disconnect(){this.disconnected=true;}}
 const ctx=vm.createContext({document:{querySelector:()=>header,documentElement:{style:{setProperty:(key,value)=>writes.push([key,value])}}},ResizeObserver:observe?Observer:undefined,requestAnimationFrame:cb=>{frames.set(++frameId,cb);return frameId;},cancelAnimationFrame:id=>frames.delete(id),window:{addEventListener:(name,cb)=>listeners[name]=cb,visualViewport:{addEventListener:(name,cb)=>listeners['viewport-'+name]=cb}}});
 vm.runInContext(source('header-layout.js'),ctx);
 return {ctx,writes,frames,observers,listeners,get reads(){return reads;},get header(){return header;},setHeader:value=>header=value,flush(){const pending=[...frames.values()];frames.clear();pending.forEach(cb=>cb());}};
}

test('ResizeObserver updates the real header height only when it changes, without forced geometry reads',()=>{
 const f=headerFixture();f.ctx.mrSyncFixedHeader();f.ctx.mrSyncFixedHeader();assert.equal(f.observers.length,1);assert.equal(f.observers[0].options.box,'border-box');assert.equal(f.reads,0);
 const notify=height=>f.observers[0].callback([{target:f.header,borderBoxSize:[{blockSize:height}]}]);notify(55.2);notify(55.2);assert.deepEqual(f.writes,[['--mr-header-height','56px']]);assert.equal(f.reads,0);
 notify(0);assert.equal(f.writes.length,1);notify(71.4);assert.deepEqual(f.writes.at(-1),['--mr-header-height','72px']);
});

test('replacing or removing a header disconnects the previous observer and ignores its late notifications',()=>{
 const f=headerFixture();f.ctx.mrSyncFixedHeader();const old=f.header,observer=f.observers[0];f.setHeader({isConnected:true,height:80,getBoundingClientRect(){throw new Error('Observer border size should be used');}});f.ctx.mrSyncFixedHeader();assert.equal(observer.disconnected,true);observer.callback([{target:old,borderBoxSize:{blockSize:100}}]);assert.equal(f.writes.length,0);
 f.observers[1].callback([{target:f.header,borderBoxSize:{blockSize:80}}]);assert.deepEqual(f.writes,[['--mr-header-height','80px']]);f.setHeader(null);f.ctx.mrSyncFixedHeader();assert.equal(f.observers[1].disconnected,true);
});

test('older ResizeObserver entries and browsers without it batch fallback measurements into one frame',()=>{
 const f=headerFixture(false);f.ctx.mrSyncFixedHeader();f.ctx.mrSyncFixedHeader();f.listeners.resize();f.listeners['viewport-resize']();assert.equal(f.frames.size,1);assert.equal(f.reads,0);f.flush();assert.equal(f.reads,1);assert.deepEqual(f.writes,[['--mr-header-height','56px']]);
 f.header.height=79.1;f.listeners.resize();f.listeners['viewport-resize']();f.flush();assert.equal(f.reads,2);assert.deepEqual(f.writes.at(-1),['--mr-header-height','80px']);
 const old=headerFixture();old.ctx.mrSyncFixedHeader();old.observers[0].callback([{target:old.header,contentRect:{height:50}}]);assert.equal(old.frames.size,1);old.flush();assert.equal(old.reads,1);
});

test('orientation and safe-area padding changes are measured even when an older observer lacks border-box support',()=>{
 const f=headerFixture(true,true);f.ctx.mrSyncFixedHeader();assert.equal(f.observers[0].attempts,2);assert.equal(f.observers[0].target,f.header);
 f.header.height=82.4;f.listeners.resize();f.listeners['viewport-resize']();assert.equal(f.frames.size,1);f.flush();assert.equal(f.reads,1);assert.deepEqual(f.writes,[['--mr-header-height','83px']]);
});

test('the existing session totals pass is retained because it initializes saved entry/regularity state',()=>{
 assert.match(source('session-view.js'),/const d=c\.draft,t=seanceTotals\(d\),inf=seanceSegmentInfo\(d\)/);
});
