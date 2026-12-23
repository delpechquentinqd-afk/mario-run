// Whitelist the reviewed timer-only changes before comparing immutable legacy
// blocks. Any other difference (including a changed scoring formula) still fails.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=name=>fs.readFileSync(path.join(__dirname,'../../src',name),'utf8');
const cut=(text,a,b)=>{const x=text.indexOf(a),y=text.indexOf(b,x+a.length);assert.ok(x>=0&&y>x);return text.slice(x,y);};
function restoreTimers(text,baseline){
 // The only new path in legacy commit loops is preserving partial rectangle
 // counters. Every pre-existing cp-only condition must remain byte-identical.
 const oldData="(e.cp||[]).some(row=>(row||[]).some(v=>v!=null))";
 const nextData="("+oldData+"||(d.courses||[]).some((co,i)=>co.device==='points'&&co.pointsVersion===1&&Object.values(e.pointsCounts?.[i]||{}).some(v=>v!=null)))";
 text=text.split(nextData).join(oldData);
 for(const [a,b,file] of [['function freezeTimerAfterLoad(','function migrate(','timer-freeze.js'],['function pauseActiveTimers()','function autoSave()','timer-pause.js']]){
  if(!text.includes(a))continue;
  const reviewed=src(file).trimEnd()+'\n';assert.ok(text.includes(reviewed),'Delivered timer block must exactly match reviewed '+file);
  text=text.replace(reviewed,cut(baseline,a,b));
 }
 const a='function pauseTimersInState(',b='function classBackupState(';
 if(text.includes(a)){const reviewed=cut(src('backup-codec.js'),a,b);assert.ok(text.includes(reviewed));text=text.replace(reviewed,cut(baseline,a,b));}
 return text;
}
module.exports={restoreTimers};
