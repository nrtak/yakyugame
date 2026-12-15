import{FieldingPractice,FIELDING_DRILLS}from'./fielding-practice.mjs';
import{TEAMS,playerById}from'./rosters.mjs';
import{gameControls}from'./game-controls.mjs';
import{defenseFeedback}from'./game-help.mjs';

export function createFieldingPracticeUI({renderer,defenseControls,overlay,showMenu,home,update,reducedMotion,onStart}){
 const $=id=>document.getElementById(id);let session=null,epoch=0,signature='',summaryShown=false;
 for(const t of TEAMS){const o=document.createElement('option');o.value=t.id;o.textContent=t.name;$('fielding-team').append(o);}
 function stop(){epoch++;session=null;signature='';summaryShown=false;$('fielding-start').disabled=false;}
 async function start(){const token=++epoch,teamId=$('fielding-team').value;$('fielding-start').disabled=true;$('fielding-error').textContent='';
  try{await renderer.ready;if(token!==epoch)return;
   await Promise.all([renderer.prepareVenue(teamId),renderer.prepareDefense(teamId,{runnerIds:TEAMS.find(t=>t.id!==teamId).players.slice(0,2).map(p=>p.id)})]);if(token!==epoch)return;
   onStart();session=new FieldingPractice({teamId,manualFielding:true});session.start();session.paused=document.hidden;signature='';summaryShown=false;update();
  }catch{if(token===epoch)$('fielding-error').textContent='The field images could not load. Tap Start to try again.';}
  finally{if(token===epoch)$('fielding-start').disabled=false;}
 }
 function draw(){if(!session?.defense)return;const s=session.defense;renderer.drawDefense({...s,controlRail:true,reducedMotion:reducedMotion(),showCall:false,showReviewNotice:false,throwTargets:true,runnerNames:Object.fromEntries(s.runners.map(r=>[r.id,playerById(r.id).name]))});defenseControls.position(renderer.metrics.defenseCamera,s);}
 function refresh(){if(!session)return;const p=session,s=p.defense,summary=p.phase==='summary',controls=gameControls(p,s),feedback=defenseFeedback(s);
  const key=JSON.stringify([p.phase,p.paused,p.index,s.phase,s.ballOwnerId,s.call,s.canThrow,s.activeFielderId,s.trackingTarget,s.canFieldAction,s.canTag,s.tagPending,s.recommendation,s.playOuts,s.throwOptions.map(o=>[o.base,o.force,o.out,o.tagRequired,o.available])]);if(key===signature)return;signature=key;
  $('game').dataset.playMode='field';$('game').classList.toggle('menu-open',p.paused||summary);
  $('hud').hidden=summary;$('coral').textContent=p.team.short;$('coral').style.background=p.team.color;$('half').textContent='DRILL '+(p.index+1)+'/'+FIELDING_DRILLS.length;$('navy').textContent='OUTS '+(p.summary.outs+(p.phase==='field'?(s.playOuts??0):0));$('navy').style.background='#254e6b';$('count').textContent=p.drill.title;
  $('pause').hidden=summary;$('pause').disabled=summary;$('phase-label').hidden=summary;$('phase-label').textContent=s.moveEnabled?controls.heading:'FIELDING PRACTICE';$('replay-tips').hidden=true;
  for(const id of['action','pad','pitches','control-hint'])$(id).hidden=true;
  defenseControls.render(controls,s,{active:!summary&&p.phase==='field'});$('move-pad').hidden=!controls.moveVisible;$('move-pad').setAttribute('aria-disabled',String(!controls.moveEnabled));
  $('possession').hidden=true;$('play-call').hidden=summary||!feedback.call||s.canThrow||s.canTag||s.tagPending;$('play-call').textContent=feedback.call;$('play-call').dataset.tone=feedback.tone;
  $('message').hidden=summary||p.phase==='field'&&!$('play-call').hidden;$('message').textContent=p.phase==='review'?p.results.at(-1).detail:s.moveEnabled?controls.hint:s.tagPending?'Ready to tag · Waiting for the runner':s.canTag?'Tap Tag Runner · An out needs a tag':s.canThrow?'Ball secured · Tap a base to throw':s.phase==='throw'?'Throw to '+({'1B':'first base','2B':'second base','3B':'third base',HOME:'home plate'}[s.target]??'the receiver'):s.phase==='caught'?'Caught · Batter out':p.drill.hint;
  $('next').hidden=p.phase!=='review';$('next').disabled=p.paused;$('next').textContent=p.index===FIELDING_DRILLS.length-1?'See Practice Results →':'Next Drill →';
  if(summary){
   if(!summaryShown){
    const totals=p.summary;
    const count=(n,word)=>n+' '+word+(n===1?'':'s');
    $('fielding-score').textContent=[count(totals.drills,'drill'),count(totals.outs,'out'),count(totals.throws,'throw')].join(' · ');
    $('fielding-drill-results').replaceChildren(...p.results.map(r=>{
     const row=document.createElement('li'),name=document.createElement('strong'),outs=document.createElement('b'),route=document.createElement('small');
     name.textContent=r.title;outs.textContent=count(r.outs,'out');
     route.textContent=r.throws.length?'Threw to '+r.throws.join(' → '):'No throw';
     row.append(name,outs,route);return row;
    }));
    summaryShown=true;
   }
   overlay('fielding-results');
  }
  else overlay(p.paused?'paused':null);
 }
 $('open-fielding').addEventListener('click',()=>{$('fielding-error').textContent='';showMenu('fielding-menu');});$('fielding-back').addEventListener('click',()=>{stop();showMenu('drills');});$('fielding-start').addEventListener('click',start);$('fielding-again').addEventListener('click',()=>{stop();showMenu('fielding-menu');start();});$('fielding-home').addEventListener('click',home);
 return{get activity(){return session;},draw,update:refresh,start,stop,next(){if(session?.next()){signature='';update();}},throwTo(base){if(session?.throwTo(base)){signature='';update();}},tagRunner(){if(session?.tagRunner()){signature='';update();}}};
}
