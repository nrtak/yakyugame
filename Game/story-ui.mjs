import {newGameId} from './player-profiles.mjs';
import {TEAMS} from './rosters.mjs';
import {STORY_TITLE,STORY_FOCUSES,storyChapter,storyAfterword,storyGoals} from './rivalry-story.mjs';
import {spotlightFor} from './story-spotlight.mjs';
export function createStoryUI({profiles,showMenu,showProfiles,savedGame,launch,continueSaved,continueSeries,startSpotlight,portraits={}}){
 const $=id=>document.getElementById(id);let busy=false,sceneLines=[],sceneIndex=0,allLines=false;
 function dialogue(node,lines){node.replaceChildren(...lines.map(([speaker,line])=>{const item=document.createElement('li'),name=document.createElement('strong'),text=document.createElement('span');name.textContent=speaker;text.textContent=line;item.append(name,text);return item;}));}
 function scene(){const line=sceneLines[sceneIndex];if(!line)return;dialogue($('story-dialogue'),allLines?sceneLines:[line]);const image=$('story-portrait'),src=portraits[line[0]];image.hidden=allLines||!src;if(src){image.src=src;image.alt=line[0];}$('story-scene-count').textContent=allLines?'All lines':(sceneIndex+1)+' / '+sceneLines.length;$('story-scene-next').disabled=allLines||sceneIndex===sceneLines.length-1;$('story-scene-skip').textContent=allLines?'One line at a time':'Show all';}
 function goals(node,s){node.replaceChildren(...storyGoals(s).map(g=>{const box=document.createElement('article'),title=document.createElement('h3'),detail=document.createElement('p'),meter=document.createElement('progress'),count=document.createElement('small');box.className='story-goal';box.dataset.complete=String(g.complete);title.textContent=(g.complete?'✓ ':'')+g.title;detail.textContent=g.detail;meter.max=g.target;meter.value=Math.min(g.target,g.value);meter.setAttribute('aria-label',g.title);count.textContent=Math.min(g.target,g.value)+' / '+g.target+(g.complete?' · Badge earned':'');box.append(title,detail,meter,count);return box;}));}
 function refresh(){
  const profile=profiles.current,series=profile.progression.activeSeries,s=series?.story?series:null,active=s?.status==='active',saved=savedGame();
  if(active)$('story-team').value=s.userTeamId;const chapter=storyChapter(s,$('story-team').value),view=s?.status==='complete'?storyAfterword(s):chapter;
  document.querySelector('.story-briefing .eyebrow').textContent=s?.status==='complete'?'STORY COMPLETE':'NEXT CHAPTER';
  $('story-title-label').textContent=STORY_TITLE;$('story-team').disabled=!!active;$('story-chapter-title').textContent=view.title;$('story-theme').textContent=view.theme;sceneLines=view.lines;sceneIndex=Math.min(sceneIndex,sceneLines.length-1);scene();goals($('story-goals'),s);
  document.querySelector('#story-hub .story-intro').hidden=!!s?.games.length;
  const archive=profile.progression.seriesHistory.filter(h=>h.story);$('story-archive').replaceChildren(...(archive.length?archive.map(h=>{const p=document.createElement('p');p.textContent=TEAMS.find(t=>t.id===h.userTeamId).name+' · '+(h.winnerId===h.userTeamId?'Showcase host':'Opening Day together')+' · '+h.games.length+' games';return p;}):[Object.assign(document.createElement('p'),{textContent:'Your completed story endings will stay here.'})]));
  const decisive=chapter.ownWins+chapter.rivalWins;$('story-route').replaceChildren(...['First meeting','Return fixture','Decider if needed'].map((title,i)=>{const card=document.createElement('div');card.dataset.state=i<decisive?'complete':s?.status==='complete'?'unused':i===decisive?'current':'locked';card.textContent=(i<decisive?'✓ ':s?.status==='complete'?'— ':String(i+1)+' · ')+title;if(s?.status!=='complete'&&i===decisive)card.setAttribute('aria-current','step');return card;}));
  if(active)$('story-focus').value=s.story.focus??'contact';$('story-focus').disabled=!!s?.pendingMatchId;$('story-focus-note').textContent=s?.status==='complete'?'Choose a club and goal for your next story. Your badges stay saved.':s?.pendingMatchId?'This game’s goal is saved. You can choose another after the game.':STORY_FOCUSES[$('story-focus').value].detail+' Optional: the goal never changes the score.';
  $('story-standing').textContent=s?.status==='complete'?(TEAMS.find(t=>t.id===s.winnerId).name+' hosts the showcase · Story complete'):s?'Your club '+chapter.ownWins+' · Rival '+chapter.rivalWins+' · First to two wins':'First club to two wins hosts Opening Day.';
  $('story-reward').textContent=s?.status==='complete'?(s.winnerId===s.userTeamId?'Earned: Showcase Host Pennant and Opening Day Together.':'Earned: Opening Day Together. Your team badges stay earned.'):'Finish the story to earn Opening Day Together. Win the series to earn the Showcase Host Pennant.';
  const log=$('story-chapters');log.replaceChildren(...(s?.story.recaps??[]).map((r,i)=>{const item=document.createElement('li');item.textContent='Game '+(i+1)+' · '+(r.score[0]===r.score[1]?'Draw':r.score[0]>r.score[1]?'Win':'Loss')+' · '+r.score.join('–')+' · '+r.highlight;return item;}));log.hidden=!s?.story.recaps.length;
  const episode=spotlightFor(s?.userTeamId??$('story-team').value),cleared=s?.story.spotlights?.some(r=>r.success);$('story-spotlight').hidden=!s?.games.length;$('story-spotlight').textContent=(cleared?'Replay ':'Teammate Episode · ')+episode.title;$('story-spotlight-note').textContent=s?.games.length?(cleared?'Episode cleared · Your badge is saved. Replay any time.':episode.intro+' · Optional one-play challenge. It does not change the series score.'):'A teammate episode opens after your first story game.';
  const existing=series?.status==='active'&&!series.story,otherSave=saved&&(!active||saved.runId!==s.pendingMatchId);
  $('story-save-note').textContent=!profile.id?'Choose or create a player profile to save chapters and badges.':otherSave?'You have an unfinished game. Resume it before starting another story game.':existing?'You have a Rivalry Series in progress. Finish it before opening this story.':'Three innings per game. Chapters and badges save with '+profile.name+'. Draws replay the chapter. Goals are optional; they never change the score.';
  $('story-play').textContent=!profile.id?'Choose Player':otherSave?'Resume Saved Game':existing?'Continue Current Series':active?(saved?'Resume Chapter ':'Play Chapter ')+chapter.number:s?'Play Story Again':'Start Chapter 1';$('story-play').disabled=busy;$('story-error').textContent='';
 }
 function open(){const profile=profiles.current,series=profile.progression.activeSeries;$('story-team').value=series?.story?series.userTeamId:profile.preferences.teamId;$('story-focus').value=series?.story?.focus??'contact';sceneIndex=0;allLines=false;refresh();showMenu('story-hub');document.querySelector('.card').scrollTop=0;}
 async function play(){if(busy)return;const p=profiles.current,s=p.progression.activeSeries,saved=savedGame();if(!p.id){showProfiles();return;}if(saved&&(!s?.story||s.status!=='active'||saved.runId!==s.pendingMatchId)){continueSaved();return;}if(s?.status==='active'&&!s.story){continueSeries();return;}
  busy=true;
  const controls=['story-play','story-back','story-team','story-focus','story-spotlight'].map($);
  for(const control of controls)control.disabled=true;
  try{
   if(!s?.story||s.status!=='active'){
    profiles.startSeries(p.id,{id:newGameId(),teamIds:TEAMS.map(t=>t.id),userTeamId:$('story-team').value,innings:3,story:true});
    profiles.chooseStoryFocus(p.id,{seriesId:profiles.current.progression.activeSeries.id,focusId:$('story-focus').value});
   }
   await launch();
  }catch(error){
   refresh();$('story-error').textContent=error.message;
  }finally{
   busy=false;
   const current=profiles.current.progression.activeSeries;
   $('story-play').disabled=$('story-back').disabled=$('story-spotlight').disabled=false;
   $('story-team').disabled=current?.status==='active'&&!!current.story;
   $('story-focus').disabled=!!current?.pendingMatchId;
  }
 }
 function results(series){const view=storyAfterword(series),box=$('story-result');box.hidden=false;$('story-result-title').textContent=view.title;$('story-result-theme').textContent=view.theme;$('story-highlight').textContent=view.highlight;dialogue($('story-result-dialogue'),view.lines);goals($('story-result-goals'),series);const f=series.story.recaps.at(-1).focus;$('story-focus-result').hidden=!f;if(f)$('story-focus-result').textContent=(f.complete?'✓ Chapter goal earned · ':'Chapter goal · ')+f.title+' '+Math.min(f.value,f.target)+'/'+f.target;$('story-result-reward').textContent=series.status==='complete'?(series.winnerId===series.userTeamId?'Showcase Host Pennant · Opening Day Together':'Opening Day Together · Your earned badges stay with your profile'):'Next: '+storyChapter(series).title;}
 $('open-story').addEventListener('click',open);$('story-back').addEventListener('click',()=>showMenu('home'));$('story-team').addEventListener('change',refresh);$('story-play').addEventListener('click',play);
 $('story-spotlight').addEventListener('click',startSpotlight);$('story-focus').addEventListener('change',()=>{const p=profiles.current,s=p.progression.activeSeries;if(s?.story&&s.status==='active')profiles.chooseStoryFocus(p.id,{seriesId:s.id,focusId:$('story-focus').value});refresh();});
 $('story-scene-next').addEventListener('click',()=>{sceneIndex=Math.min(sceneLines.length-1,sceneIndex+1);scene();});$('story-scene-skip').addEventListener('click',()=>{allLines=!allLines;scene();});
 return{open,refresh,results};
}
