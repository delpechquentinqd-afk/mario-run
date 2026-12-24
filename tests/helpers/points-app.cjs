const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const legacy=require('./validation-app.cjs'),{gunzipSync}=require('node:zlib');
const root=path.resolve(__dirname,'../..'),html=Buffer.concat([1,2,3].map(i=>gunzipSync(fs.readFileSync(path.join(root,`app-part-${i}.gz`))))).toString();
const source=f=>fs.readFileSync(path.join(root,'src',f),'utf8');
function cut(a,b){const x=html.indexOf(a),y=html.indexOf(b,x+a.length);if(x<0||y<=x)throw Error(a);return html.slice(x,y);}
function functionCode(name){const start=html.indexOf('function '+name+'('),end=html.indexOf('\nfunction ',start+10);if(start<0||end<=start)throw Error(name);return html.slice(start,end);}
function application(){
 const app=legacy.application(),c=app.context;let id=0;
 Object.assign(c,{uid:()=> 'fictif-'+(++id),document:{...c.document,addEventListener(type,fn){if(type==='input')c.pointsInputListener=fn;}},F:{courseDur(){},deviceParam(){}},A:{seanceValidateGroup:c.v157ValidateReading,cpTarget(){},cpStep(){},cpAll(){},cpWalk(){},cpReg(){},courseAllTargets(){},seanceMode(){}},ensureWarmupState:()=>({ratings:{}}),fmtDur:n=>n+' s',av:()=>'<span class="av">Mario</span>',charOf:()=>({e:'M'}),charPill:()=>'<span class="char-pill">M</span>',observationCharPill:()=>'<span class="char-pill">M</span>',roleChar:()=>({}),runnerLabel:()=> 'Mario',sheetHeader:title=>'<header>'+title+'</header>',WORK_HEADER_IMAGE:'',OBJECTIVE_HEADER_IMAGE:'',grandPrixObservationSummary:()=>'<div class="gp-observation-summary">Grand Prix</div>',objectiveRows:cls=>cls.players,v157DisclosureOpen:()=>false,refreshRow:()=>{},courseIntensityPct:co=>co.pct||100,num:(v,fallback)=>Number.isFinite(Number(v))?Number(v):fallback,sessionRacesFor:()=>[],gpResultForPlayer:()=>null});
 Object.assign(c,{byName:(a,b)=>a.name.localeCompare(b.name),roleMini:()=>'',seanceTimerPanel:()=>'<div id="seance-timer-value"></div>',seanceGroupSetup:()=>'',durOptions:()=>'<option value="180">180 s</option>'});
 const fields=['courseDur','deviceParam','cfgDevice'].map(name=>html.match(new RegExp('^  '+name+':[^\\n]+$','m'))?.[0]).join('\n');
 vm.runInContext(html.match(/^const DURS[^\n]+/m)[0]+'\n'+cut('function objectiveColumns(','function plotObjectivePreview(')+'\nF={'+fields+'};\n'+cut('function warmupGrade(','function raceUnitVma(')+'\n'+cut('function sessionGradeForPlayer(','function fmtGrade(')+'\n'+cut('function rotationChoices(','function sessionProgressBar(')+'\n'+cut('function courseWorkSec(','const ncp =')+'\n'+cut('function deviceParams(','/* ---------- Retours terrain')+'\n'+cut('function createSessionDraft(','function seanceSetup(')+'\n'+cut('function sessionSpeedAdjustment(','/* Compter les résultats réellement enregistrables')+'\n'+['missingRelevesForSegment','missingReleveText','seanceConfigPanel','deviceConfigPanel','observationSheet','observationSheetBlank','objectiveRowsPerPage','objectiveSheet','plotObjectivePreview'].map(functionCode).join('\n')+'\n'+source('session-entry-ui.js')+'\n'+source('session-view.js')+'\nglobalThis.pointsTestLegacy={target,calc,courseReps,sessionSpeedAdjustment};\n'+source('points-course.js')+'\n'+source('points-ui.js')+'\n'+source('points-integration.js'),c);
 return{...app,calc:(...args)=>c.calc(...args),context:c};
}
function fixture(options={}){
 const app=application(),f=legacy.fixture(app,{values:[10],courses:options.courses||1}),{c,state}=f;
 c.draft=null;if(options.pupils){const p=c.players[0];c.players=Array.from({length:options.pupils},(_,i)=>({...legacy.plain(p),id:'p'+(i+1),name:'Élève fictif '+(i+1),runnerRole:i<Math.ceil(options.pupils/2)?'mario':'luigi',log:[]}));}state.seanceCfg.device='points';state.seanceCfg.deviceCfg.points={widthM:20,lengthM:40,widthPts:1,lengthPts:2,diagPts:4,releveSec:90,...options.params};
 state.seanceCfg.courses=Array.from({length:options.courses||1},()=>({device:'points',mode:'continuous',dur:180,pct:80,releves:2,releveSec:90}));
 const d=app.context.createSessionDraft(c);app.ui.terrainReleve=0;
 return{app,...f,d,set(pid,key,value,i=0){return app.context.pointsSetCount(value,{draft:d.id,id:pid,i:String(i),key});}};
}
module.exports={application,fixture,source,html,cut};
