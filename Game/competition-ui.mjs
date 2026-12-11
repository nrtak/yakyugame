import {newGameId} from './player-profiles.mjs';
import {DerbySession,DERBY_HITTERS,createDerbySaveStore} from './derby-session.mjs';
import {rewardCollection,collectionSelection,rewardNames} from './reward-collection.mjs';
import {TEAMS} from './rosters.mjs';
export function createCompetitionUI({profiles,renderer,overlay,showMenu,home,update}){
 const $=id=>document.getElementById(id),store=createDerbySaveStore({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)});
 let session=null,profileId=null,runId=null,epoch=0,preparing=false,savedLength=-1,summaryShown=false,turnError='',preparedHitter=null,refreshKey='';
 const club=id=>TEAMS.find(t=>t.id===id)?.name??id;
 for(const p of DERBY_HITTERS)for(const id of ['derby-hitter','derby-rival']){const o=document.createElement('option');o.value=p.id;o.textContent=p.name+' · '+p.bats+' BAT · '+p.team;$(id).append(o);}$('derby-rival').selectedIndex=1;
 function derbyMenu(){const save=store.read(profiles.current.id);$('derby-resume').hidden=!save;$('derby-resume').textContent=save?.state.over?'View Last Derby':'Resume Derby';$('derby-error').textContent=store.notice;showMenu('derby-menu');}
 async function start(resume=false){if(preparing)return;const save=resume?store.read(profiles.current.id):null,ids=[$('derby-hitter').value,$('derby-rival').value];if(!resume&&ids[0]===ids[1]){$('derby-error').textContent='Choose two different hitters.';return;}
  const token=++epoch;preparing=true;$('derby-start').disabled=$('derby-resume').disabled=true;$('derby-error').textContent='Getting hitters ready…';
  try{const next=new DerbySession(save?{state:save.state}:{ids});await Promise.all([renderer.prepareVenue('navy-stars'),renderer.prepareBatter(next.player.id,next.player.bats)]);if(token!==epoch)return;session=next;preparedHitter=next.player.id;refreshKey='';session.paused=document.hidden;turnError='';profileId=profiles.current.id;runId=save?.runId??newGameId();savedLength=-1;summaryShown=false;update();}catch(error){if(token===epoch)$('derby-error').textContent=error.message.startsWith('Unknown')?error.message:'Hitter images could not load. Tap Start Derby to retry.';}finally{if(token===epoch){preparing=false;$('derby-start').disabled=$('derby-resume').disabled=false;}}
 }
 async function startTurn(){if(!session||preparing||session.paused||session.phase!=='turn-ready')return;turnError='';const current=session,token=++epoch;preparing=true;$('next').disabled=true;
  try{await renderer.prepareBatter(current.player.id,current.player.bats);if(token===epoch&&current===session&&!current.paused){preparedHitter=current.player.id;current.startTurn();$('message').textContent='Drag to aim · Swing as the ball arrives';}}catch{if(token===epoch)turnError='Hitter artwork could not load. Tap Start Turn to retry.';}finally{if(token===epoch){preparing=false;update();}}
 }
 function renderStandings(state){
  const table=document.createElement('table'),head=table.createTHead().insertRow(),body=table.createTBody();
  const lastRound=state.rounds.at(-1);
  for(const label of ['Hitter',lastRound.stage==='tiebreak'?'Tiebreak':'Final','Total HR','Longest']){
   const cell=document.createElement('th');cell.scope='col';cell.textContent=label;head.append(cell);
  }
  for(const p of state.config.players){
   const row=body.insertRow(),name=document.createElement('th');
   name.scope='row';name.textContent=p.name;row.append(name);
   const total=state.log.filter(e=>e.batterId===p.id&&e.homeRun).length;
   for(const value of [lastRound.scores[p.id]??'—',total,state.longest[p.id]?state.longest[p.id]+' ft':'—']){
    row.insertCell().textContent=value;
   }
  }
  $('derby-scores').replaceChildren(table);
 }
 function refresh(){if(!session)return;const s=session,summary=s.phase==='summary',turn=s.phase==='turn-ready';
  const key=[s.phase,s.state.log.length,s.paused,s.swingAt,preparing,turnError].join('|');
  if(key===refreshKey)return;
  refreshKey=key;
  if(turn&&!preparing&&preparedHitter!==s.player.id&&!turnError){
   const player=s.player,token=epoch;
   renderer.prepareBatter(player.id,player.bats).then(()=>{
    if(token===epoch&&session===s)preparedHitter=player.id;
   }).catch(()=>{
    if(token===epoch&&session===s){turnError='Hitter artwork could not load. Tap Start Turn to retry.';update();}
   });
  }
  if(savedLength!==s.state.log.length){store.save(profileId,runId,s.state);savedLength=s.state.log.length;}
  const view=s.presentation;$('hud').hidden=false;$('coral').textContent=view.player.name;$('navy').textContent=view.homeRuns+' HR';$('half').textContent=view.stage==='qualifying'?'QUALIFYING':view.stage==='final'?'FINAL':'TIE BREAK';$('count').textContent='Pitch '+Math.min(view.attempt,view.limit)+' of '+view.limit;
  $('pause').hidden=summary;$('pause').disabled=summary;$('pitches').hidden=$('throws').hidden=$('possession').hidden=$('play-call').hidden=$('replay-tips').hidden=true;$('phase-label').hidden=summary;$('phase-label').textContent='HOME RUN DERBY';$('game').dataset.playMode='bat';$('control-hint').hidden=true;
  $('action').hidden=summary||turn;$('action').disabled=s.paused||s.phase!=='flight'||s.swingAt!==null;$('action').querySelector('b').textContent='SWING';$('action').querySelector('small').textContent=s.swingAt!==null?'SWUNG':s.phase==='flight'?'TAP NOW':'GET READY';$('pad').hidden=summary||turn;$('pad').setAttribute('aria-disabled',String(s.paused||s.swingAt!==null));$('next').hidden=summary||!turn;$('next').disabled=preparing||s.paused;$('next').textContent='Start '+s.player.name+'’s Turn';$('message').hidden=summary;
  if(preparing)$('message').textContent='Getting the hitter ready…';
  else $('message').textContent=turn?(turnError||'Pass the device to '+s.player.name+' · Tap Start Turn'):s.phase==='result'?(s.result.homeRun?'Home run! '+s.result.distance+' ft':s.result.kind==='take'?'Pitch taken':s.result.kind==='hit'?'In play · Short of the fence':'No home run'):'Drag to aim · Swing as the ball arrives';
  $('game').classList.toggle('menu-open',summary||s.paused);
  if(summary){if(!summaryShown){profiles.recordDerby(profileId,runId,s.state);$('derby-winners').textContent=s.state.winners.map(id=>DERBY_HITTERS.find(p=>p.id===id).name).join(' & ')+(s.state.winners.length===1?' wins!':' share the title!');renderStandings(s.state);summaryShown=true;}overlay('derby-results');}else overlay(s.paused?'paused':null);
  $('storage-notice').textContent=store.notice||profiles.notice;$('storage-notice').hidden=!$('storage-notice').textContent;
 }
 function collection(){const kind=$('collection-kind').value,list=$('collection-items');list.replaceChildren();$('award-list').textContent=rewardNames(profiles.current.progression).join(' · ')||'Your first trophy is waiting. Win a Series, Cup or Derby.';
  for(const item of rewardCollection(profiles.current.progression).filter(x=>x.kind===kind)){const box=document.createElement('article'),title=document.createElement('h2'),detail=document.createElement('p'),button=document.createElement('button');title.textContent=item.name;detail.textContent=item.detail;button.textContent=item.ready?(item.action==='venue'?'Play Here':item.action==='practice'?'Batting Practice':'Choose Club'):item.owned?'Earned · Coming Soon':'Locked';button.disabled=!item.owned||!item.ready;button.addEventListener('click',()=>{const use=collectionSelection(profiles.current.progression,item.kind,item.id);if(use.action==='practice'){$('practice-captain').value=use.id;showMenu('practice-menu');}else{profiles.update(use.action==='venue'?{homeTeamId:use.id}:{teamId:use.teamId});$('play-mode').value='single';showMenu('menu');}});box.append(title,detail,button);list.append(box);}showMenu('collection');
 }
 function cup(){const c=profiles.current.progression.activeCup,list=$('cup-rounds');list.replaceChildren();if(!c){
  const title=document.createElement('h2'),pair=document.createElement('p');
  title.textContent='Cup final';pair.textContent=TEAMS.map(t=>t.name).join(' vs. ');list.append(title,pair);
 }if(c)for(const round of c.rounds){const title=document.createElement('h2');title.textContent=round.label;list.append(title);for(const m of round.matches){const row=document.createElement('p');row.textContent=m.teamIds.map(club).join(' vs ')+(m.score?' · '+m.score.join('–')+' · '+club(m.winnerId)+' advances':' · Ready to play');list.append(row);}}$('cup-note').textContent=c?.over?(club(c.winnerId)+' wins the Cup!'):'Win the final to lift the Cup. A tie means a rematch.';$('cup-play').textContent=!c||c.over?'Set Up Club Cup':'Continue Cup';showMenu('cup-bracket');}
 $('open-competitions').addEventListener('click',()=>showMenu('competitions'));$('competitions-back').addEventListener('click',()=>showMenu('home'));$('open-derby').addEventListener('click',derbyMenu);$('derby-back').addEventListener('click',()=>{epoch++;preparing=false;$('derby-start').disabled=$('derby-resume').disabled=false;showMenu('competitions');});$('derby-start').addEventListener('click',()=>start());$('derby-resume').addEventListener('click',()=>start(true));$('derby-home').addEventListener('click',home);$('derby-again').addEventListener('click',()=>{home();derbyMenu();});$('open-collection').addEventListener('click',collection);$('collection-kind').addEventListener('change',collection);$('collection-back').addEventListener('click',()=>showMenu('competitions'));$('open-cup').addEventListener('click',cup);$('cup-back').addEventListener('click',()=>showMenu('competitions'));$('cup-play').addEventListener('click',()=>{$('play-mode').value='cup';showMenu('menu');});
 return{get activity(){return session;},get readyToDraw(){return session?.presentation.player.id===preparedHitter;},update:refresh,startTurn,stop(){epoch++;session=null;preparing=false;},collection,cup};
}
