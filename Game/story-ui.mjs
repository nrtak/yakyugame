import {newGameId} from './player-profiles.mjs';
import {TEAMS,playerById,venueName} from './rosters.mjs';
import {STORY_TITLE,STORY_FOCUSES,featuredGoal,storyChapter,storyAfterword,storyGoals} from './rivalry-story.mjs';
import {spotlightFor} from './story-spotlight.mjs';
export function createStoryUI({profiles,showMenu,showProfiles,savedGame,launch,continueSaved,continueSeries,startSpotlight,showcaseSaved,launchShowcase,portraits={}}){
 const $=id=>document.getElementById(id);let newSeason=false,busy=false,sceneLines=[],sceneIndex=0,allLines=false;
 function dialogue(node,lines){node.replaceChildren(...lines.map(([speaker,line])=>{const item=document.createElement('li'),name=document.createElement('strong'),text=document.createElement('span');name.textContent=speaker;text.textContent=line;item.append(name,text);return item;}));}
 function scene(){const line=sceneLines[sceneIndex];if(!line)return;dialogue($('story-dialogue'),allLines?sceneLines:[line]);const image=$('story-portrait'),src=portraits[line[0]];image.hidden=allLines||!src;if(src){image.src=src;image.alt=line[0];}$('story-scene-count').textContent=allLines?'All lines':(sceneIndex+1)+' / '+sceneLines.length;$('story-scene-next').disabled=allLines||sceneIndex===sceneLines.length-1;$('story-scene-skip').textContent=allLines?'One line at a time':'Show all';}
 function goals(node,s){node.replaceChildren(...storyGoals(s).map(g=>{const box=document.createElement('article'),title=document.createElement('h3'),detail=document.createElement('p'),meter=document.createElement('progress'),count=document.createElement('small');box.className='story-goal';box.dataset.complete=String(g.complete);title.textContent=(g.complete?'✓ ':'')+g.title;detail.textContent=g.detail;meter.max=g.target;meter.value=Math.min(g.target,g.value);meter.setAttribute('aria-label',g.title);count.textContent=Math.min(g.target,g.value)+' / '+g.target+(g.complete?' · Badge earned':'');box.append(title,detail,meter,count);return box;}));}
 function highlights(recaps){
  return recaps.map((r,i)=>{
   const item=document.createElement('li'),body=document.createElement('div'),label=document.createElement('small'),title=document.createElement('strong');
   const player=r.memory&&playerById(r.memory.actorId);
   if(player&&portraits[player.name]){
    const portrait=document.createElement('img');portrait.alt='';portrait.loading='lazy';portrait.src=portraits[player.name];item.append(portrait);
   }
   label.textContent='Game '+(i+1)+' · '+(r.score[0]===r.score[1]?'Draw':r.score[0]>r.score[1]?'Win':'Loss')+' '+r.score.join('–');
   title.textContent=r.highlight;
   body.append(label,title);
   if(r.memory)body.append('“'+r.memory.line+'”');
   if(r.focus?.complete){const badge=document.createElement('small');badge.textContent='✓ '+r.focus.title;body.append(badge);}
   item.append(body);
   return item;
  });
 }
 function refresh(){
  const profile=profiles.current,series=profile.progression.activeSeries,s=!newSeason&&series?.story?series:null,active=s?.status==='active',saved=savedGame();
  if(s)$('story-team').value=s.userTeamId;const chapter=storyChapter(s,$('story-team').value),view=s?.status==='complete'?storyAfterword(s):chapter;
  document.querySelector('.story-briefing .eyebrow').textContent=s?.status==='complete'?'STORY COMPLETE':'CHAPTER '+chapter.number;
  $('story-title-label').textContent=STORY_TITLE;$('story-team').disabled=!!active;$('story-chapter-title').textContent=view.title;$('story-theme').textContent=view.theme;sceneLines=view.lines;sceneIndex=Math.min(sceneIndex,sceneLines.length-1);scene();goals($('story-goals'),s);
  document.querySelector('#story-hub .story-intro').hidden=!!s?.games.length;
  const archive=profile.progression.seriesHistory.filter(h=>h.story);$('story-archive').replaceChildren(...(archive.length?archive.slice().reverse().map(h=>{const entry=document.createElement('details'),p=document.createElement('summary'),list=document.createElement('ol');list.className='season-highlights';list.replaceChildren(...highlights(h.story.recaps));entry.append(p,list);p.textContent=TEAMS.find(t=>t.id===h.userTeamId).name+' · '+(h.winnerId===h.userTeamId?'Showcase host':'Opening Day together')+' · '+h.games.length+' games'+(h.story.showcase?' · Opening Day '+h.story.showcase.score.join('–'):'');return entry;}):[Object.assign(document.createElement('p'),{textContent:'Your completed story endings will stay here.'})]));
  const decisive=chapter.ownWins+chapter.rivalWins,finished=s?.status==='complete';
  const unlocked=finished&&!s.story.showcase;
  const resume=unlocked&&showcaseSaved();
  $('story-showcase').hidden=!unlocked;
  $('story-showcase').textContent=resume?'Resume Opening Day':'Play Opening Day';
  $('story-showcase').disabled=busy;
  $('story-play').hidden=!!resume;
  $('story-play').classList.toggle('secondary-story',unlocked);
  $('story-team').closest('label').hidden=!!s;
  $('story-focus').closest('label').hidden=finished;
  const star=featuredGoal(chapter.teamId,chapter.number);
  $('story-focus').querySelector('[value=featured]').textContent=star.title;
  $('story-route').replaceChildren(...['First pitch','Rematch','Decider','Opening Day'].map((title,i)=>{const card=document.createElement('div');card.dataset.state=i===3?(finished?(unlocked?'current':'complete'):'locked'):i<decisive?'complete':finished?'unused':i===decisive?'current':'locked';card.textContent=(card.dataset.state==='complete'?'✓ ':card.dataset.state==='unused'?'— ':'')+title;if(card.dataset.state==='current')card.setAttribute('aria-current','step');return card;}));
  if(active)$('story-focus').value=s.story.focus??'contact';$('story-focus').disabled=!!s?.pendingMatchId;$('story-focus-note').textContent=finished?(unlocked?'One bonus inning at '+venueName(TEAMS.find(t=>t.id===s.winnerId))+'. The series result is final.':'Opening Day · '+s.story.showcase.score.join('–')+' · '+s.story.showcase.highlight):($('story-focus').value==='featured'?star:STORY_FOCUSES[$('story-focus').value]).detail;
  $('story-standing').textContent=s?.status==='complete'?(TEAMS.find(t=>t.id===s.winnerId).name+' hosts Opening Day'):s?TEAMS.find(t=>t.id===chapter.teamId).short+' '+chapter.ownWins+' – '+chapter.rivalWins+' '+TEAMS.find(t=>t.id===chapter.rivalId).short:'First club to two wins hosts Opening Day.';
  $('story-reward').textContent=s?.status==='complete'?(s.winnerId===s.userTeamId?'Earned: Showcase Host Pennant and Opening Day Together.':'Earned: Opening Day Together. Your team badges stay earned.'):'Finish the story to earn Opening Day Together. Win the series to earn the Showcase Host Pennant.';
  if(finished)document.querySelector('.story-briefing .eyebrow').textContent=unlocked?'OPENING DAY · BONUS INNING':'SEASON COMPLETE';
  const log=$('story-chapters');log.className='season-highlights';log.replaceChildren(...highlights(s?.story.recaps??[]));log.hidden=!s?.story.recaps.length;
  const episode=spotlightFor(s?.userTeamId??$('story-team').value),cleared=s?.story.spotlights?.some(r=>r.success);$('story-spotlight').hidden=!s?.games.length;$('story-spotlight').textContent=(cleared?'Replay ':'Teammate Episode · ')+episode.title;$('story-spotlight-note').textContent=s?.games.length?(cleared?'Episode cleared · Your badge is saved. Replay any time.':episode.intro+' · Optional one-play challenge. It does not change the series score.'):'A teammate episode opens after your first story game.';
  const existing=series?.status==='active'&&!series.story,otherSave=saved&&(!active||saved.runId!==s.pendingMatchId);
  $('story-save-note').textContent=!profile.id?'Choose or create a player profile to save chapters and badges.':otherSave?'You have an unfinished game. Resume it before starting another story game.':existing?'You have a Rivalry Series in progress. Finish it before opening this story.':finished?(unlocked?(resume?'Your inning is saved.':'Play before starting a new season.'):'Season saved for '+profile.name+'.'):'3 innings  ·  First to two wins  ·  Goals are optional';
  $('story-play').textContent=!profile.id?'Choose Player':otherSave?'Resume Saved Game':existing?'Continue Current Series':active?(saved?'Resume Chapter ':'Play Chapter ')+chapter.number:s?'New season':'Start Chapter 1';$('story-play').disabled=busy;$('story-error').textContent='';
 }
 function open(){newSeason=false;const profile=profiles.current,series=profile.progression.activeSeries;$('story-team').value=series?.story?series.userTeamId:profile.preferences.teamId;$('story-focus').value=series?.story?.focus??'featured';sceneIndex=0;allLines=false;refresh();showMenu('story-hub');document.querySelector('.card').scrollTop=0;document.querySelector('.chapter-scroll').scrollTop=0;}
 async function play(){if(busy)return;const p=profiles.current,s=p.progression.activeSeries,saved=savedGame();if(!p.id){showProfiles();return;}
  if(!newSeason&&s?.story&&s.status==='complete'){
   newSeason=true;sceneIndex=0;allLines=false;$('story-focus').value='featured';refresh();
   document.querySelector('.chapter-scroll').scrollTop=0;
   return;
  }
  if(saved&&(!s?.story||s.status!=='active'||saved.runId!==s.pendingMatchId)){continueSaved();return;}if(s?.status==='active'&&!s.story){continueSeries();return;}
  busy=true;
  const controls=['story-play','story-back','story-team','story-focus','story-spotlight','story-showcase'].map($);
  for(const control of controls)control.disabled=true;
  try{
   if(!s?.story||s.status!=='active'){
    profiles.startSeries(p.id,{id:newGameId(),teamIds:TEAMS.map(t=>t.id),userTeamId:$('story-team').value,innings:3,story:true});
    newSeason=false;profiles.chooseStoryFocus(p.id,{seriesId:profiles.current.progression.activeSeries.id,focusId:$('story-focus').value});
   }
   await launch();
  }catch(error){
   refresh();$('story-error').textContent=error.message;
  }finally{
   busy=false;
   const current=profiles.current.progression.activeSeries;
   $('story-play').disabled=$('story-back').disabled=$('story-spotlight').disabled=$('story-showcase').disabled=false;
   $('story-team').disabled=current?.status==='active'&&!!current.story;
   $('story-focus').disabled=!!current?.pendingMatchId;
  }
 }
 function memory(recap){
  const m=recap.memory,player=m&&playerById(m.actorId),image=$('memory-portrait');
  const src=player&&portraits[player.name];
  image.hidden=!src;
  if(src)image.src=src;
  $('memory-inning').textContent=m?(m.play==='Rival rally'?'FROM THE DUGOUT':'PLAY OF THE GAME')+'  ·  INNING '+m.inning:'GAME RECAP';
  $('story-highlight').textContent=recap.highlight;
  $('memory-quote').textContent=m?'“'+m.line+'”':'';
  $('story-milestones').open=false;
 }
 function showcaseResults(series,recap){
  $('story-result').hidden=false;
  $('story-result-title').textContent='Opening Day All-Stars';
  $('story-result-theme').textContent='The last out is in. The kids in the front row are already lining up for a turn.';
  memory(recap);
  const chapter=storyChapter(series);
  dialogue($('story-result-dialogue'),[[chapter.support,'I promised the first kid through the gate a swing. Who’s pitching?'],[chapter.captain,'I am. You’re up next, coach.']]);
  $('story-focus-result').hidden=true;
  $('story-milestones').hidden=true;
  $('story-result-reward').textContent='Opening Day All-Stars badge earned · Season complete';
 }
 function results(series){const view=storyAfterword(series),box=$('story-result');box.hidden=false;$('story-result-title').textContent=view.title;$('story-result-theme').textContent=view.theme;memory(series.story.recaps.at(-1));$('story-milestones').hidden=false;dialogue($('story-result-dialogue'),view.lines);goals($('story-result-goals'),series);const f=series.story.recaps.at(-1).focus;$('story-focus-result').hidden=!f;if(f)$('story-focus-result').textContent=(f.complete?'✓ Chapter goal earned · ':'Chapter goal · ')+f.title+' '+Math.min(f.value,f.target)+'/'+f.target;$('story-result-reward').textContent=series.status==='complete'?(series.winnerId===series.userTeamId?'Showcase Host Pennant · Opening Day Together':'Opening Day Together · Your earned badges stay with your profile'):'Next: '+storyChapter(series).title;}
 $('open-story').addEventListener('click',open);$('story-back').addEventListener('click',()=>showMenu('home'));$('story-team').addEventListener('change',()=>{sceneIndex=0;refresh();});$('story-play').addEventListener('click',play);
 $('story-spotlight').addEventListener('click',startSpotlight);$('story-focus').addEventListener('change',()=>{const p=profiles.current,s=p.progression.activeSeries;if(s?.story&&s.status==='active')profiles.chooseStoryFocus(p.id,{seriesId:s.id,focusId:$('story-focus').value});refresh();});
 $('story-scene-next').addEventListener('click',()=>{sceneIndex=Math.min(sceneLines.length-1,sceneIndex+1);scene();});$('story-scene-skip').addEventListener('click',()=>{allLines=!allLines;scene();});
 $('story-showcase').addEventListener('click',async()=>{
  if(busy)return;
  busy=true;refresh();
  $('story-back').disabled=$('story-spotlight').disabled=true;
  try{await launchShowcase();}
  catch(error){$('story-error').textContent=error.message;}
  finally{busy=false;for(const id of ['story-back','story-spotlight','story-showcase','story-play'])$(id).disabled=false;}
 });
 return{open,refresh,results,showcaseResults};
}
