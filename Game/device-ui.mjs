import {DeviceGame,gameFormatLabel} from './device-game.mjs';
import {newMatchSeed} from './match-engine.mjs';
import {PITCH_TYPES,projectPitch} from './pitch-types.mjs';
import {createSceneRenderer,pitchPosition,STADIUM_ART,SCENE_ASSETS,characterBatterPose} from './scene-render.mjs';
import {TEAMS,playerById,venueName} from './rosters.mjs';
import {createProfileStore,completedMatchRecord,newGameId} from './player-profiles.mjs';
import {gameControls} from './game-controls.mjs';
import {PLAY_TIPS,controlGuide,defenseFeedback} from './game-help.mjs';
import {createMatchSaveStore,resumeMatchCheckpoint} from './match-save.mjs';
import {seriesFixture} from './tournament-progress.mjs';
import {cupFixture} from './club-cup.mjs';
import {createStorySpotlightUI} from './story-spotlight-ui.mjs';
import {createStoryUI} from './story-ui.mjs';
import {storyChapter,storyMatchSeed,storyFocusProgress,storyGameSummary,chapterReaction} from './rivalry-story.mjs';
import {createCompetitionUI} from './competition-ui.mjs';
import {createFieldingPracticeUI} from './fielding-practice-ui.mjs';
import {GamePacing,automaticPitchDelay} from './game-pacing.mjs';
import {createDefenseControls,fieldTargetPosition,fieldPointAtTouch,fieldPlayerAtTouch,fieldDirectionFromScreen} from './defense-controls.mjs';
import {renderMatchCount,renderLineScore} from './scoreboard.mjs';
import {CaptainBattingPractice,PRACTICE_CAPTAINS} from './batting-practice.mjs';
import {GameEffects,stadiumAudio,highlightRate,effectForEvent,isExceptionalFastball,drawPitchSpeedTrail,playCallFrame,drawPlayCall} from './game-effects.mjs';
const $=id=>document.getElementById(id),canvas=$('field'),ctx=canvas.getContext('2d'),renderer=createSceneRenderer(canvas,$('position-map'),$('panorama'),$('stadium-top'));
const pacing=new GamePacing(),defenseControls=createDefenseControls({document,onTrack:()=>{clearFieldMovement();(activity()??game).trackFieldingTarget?.();}});
for(const option of $('innings').options){
 option.textContent=gameFormatLabel(Number(option.value));
 const label=document.createElement('label'),radio=document.createElement('input'),face=document.createElement('span');
 radio.type='radio';radio.name='match-innings';radio.value=option.value;
 radio.setAttribute('aria-label',option.textContent);
 face.textContent=option.value;label.append(radio,face);$('inning-choices').append(label);
}
const profiles=createProfileStore({getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)});
const matchSaves=createMatchSaveStore({getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)});
const crowd=stadiumAudio(window),soundMenu=$('stadium-sound');
try{if(localStorage.getItem('stadium-sound')==='off')soundMenu.value='off';}catch{}
crowd.setEnabled(soundMenu.value!=='off');
soundMenu.addEventListener('change',()=>{
 crowd.setEnabled(soundMenu.value==='on');
 try{localStorage.setItem('stadium-sound',soundMenu.value);}catch{}
 if(soundMenu.value==='on')crowd.unlock();
});
document.addEventListener('pointerdown',()=>crowd.unlock(),{passive:true});
document.addEventListener('keydown',()=>crowd.unlock());
document.addEventListener('visibilitychange',()=>{if(document.hidden)crowd.stop();});
const effects=new GameEffects(),motionPreference=matchMedia('(prefers-reduced-motion: reduce)');let lastPresentedEvent=null,announcedEffect='',reduceEffects=false;
// Practice and Derby run their own frame loops. Clear the live region here
// so an old match announcement cannot keep hiding their instructions.
function clearPlayEffects(){
 effects.clear();
 $('effects-layer').getContext('2d').clearRect(0,0,1600,960);
 announcedEffect='';
 $('effect-announcement').textContent='';
}
let game=new DeviceGame({manualFielding:true}),loaded=false,last=performance.now(),drag=null,lastField=null,shown='',uiSignature='',preparing=false,loadEpoch=0,loadError='',menuPage='home',settingsReturn='home',matchProfileId=null,matchRunId=null,matchSeries=false,matchCup=false,activeTip=null;
let practice=null,practiceProfileId=null,practiceRunId=null;
let matchStory=false,showcaseId=null,chapterNumber=1,storyLine=null,recordedMatch=null;
let fieldPointer=null,fieldStick={x:0,y:0};const fieldKeys=new Set();
const competitions=createCompetitionUI({profiles,renderer,overlay,showMenu,home,update});
const fieldingPractice=createFieldingPracticeUI({renderer,defenseControls,overlay,showMenu,home,update,reducedMotion:()=>reduceEffects||motionPreference.matches,onStart(){pacing.clear();$('game-start').hidden=true;clearPlayEffects();$('effects-layer').getContext('2d').clearRect(0,0,1600,960);drag=null;last=performance.now();}});
const storySpotlight=createStorySpotlightUI({profiles,renderer,defenseControls,overlay,update,reducedMotion:()=>reduceEffects||motionPreference.matches,onStart(){pacing.clear();$('game-start').hidden=true;clearPlayEffects();activeTip=null;drag=null;last=performance.now();},onReturn(){home();storyUI.open();}});
const activity=()=>fieldingPractice.activity??storySpotlight.activity??competitions.activity??practice;
const storyUI=createStoryUI({profiles,showMenu,showProfiles,startSpotlight:()=>storySpotlight.start(),portraits:Object.fromEntries(TEAMS.flatMap(t=>t.players.map(p=>p.id)).map(id=>[playerById(id).name,SCENE_ASSETS[characterBatterPose(id,playerById(id).bats,0).asset]])),launchShowcase:beginShowcase,showcaseSaved:()=>savedMatch('showcase'),savedGame:()=>savedMatch('series'),continueSaved:()=>resumeSavedGame('series'),continueSeries(){ $('play-mode').value='series';showMenu('menu');},async launch(){$('play-mode').value='series';refreshProfile();await begin();if(loadError)throw Error(loadError);}});
for(const p of PRACTICE_CAPTAINS){const o=document.createElement('option');o.value=p.id;o.textContent=p.team+' · '+p.name+' · '+p.bats+' BAT';$('practice-captain').append(o);}
function overlay(which){
 if(which==='paused'&&$('paused').hidden){
  const mode=$('game').dataset.playMode;
  let guide='Drag Aim to place your swing. Tap Swing as the pitch reaches the plate.';
  if(mode==='pitch')guide='Choose a pitch, drag Aim, then tap Pitch.';
  if(mode==='field'){
   const cue=['play-call','control-hint','message'].map($).find(el=>!el.hidden&&el.textContent);
   guide=cue?.textContent??'Follow the ball into the field.';
  }
  $('pause-guide').textContent=guide;
 }
 const card=document.querySelector('.card'),changed=card.dataset.screen!==(which??'game');
 $('overlay').hidden=!which;card.dataset.screen=which??'game';
 for(const id of ['spotlight-results','story-hub','home','drills','profiles','settings-page','records-page','menu','paused','results','tutorial','practice-menu','practice-results','fielding-menu','fielding-results','competitions','derby-menu','derby-results','collection','cup-bracket'])$(id).hidden=id!==which;
 if(changed&&which){
  card.scrollTop=0;$(which).scrollTop=0;
  for(const pane of $(which).querySelectorAll('.chapter-scroll,.result-body,.fixture-notes'))pane.scrollTop=0;
 }
}
function savedMatch(mode){
 const profile=profiles.current,save=matchSaves.read(profile.id,mode);
 if(!save||mode==='single')return save;
 if(mode==='showcase'){
  const series=profile.progression.activeSeries,options=save.checkpoint.settings;
  return series?.story&&series.status==='complete'&&!series.story.showcase&&series.id===save.showcase&&options.teamId===series.userTeamId&&options.homeTeamId===series.winnerId&&options.innings===1?save:null;
 }
 const competition=mode==='series'?profile.progression.activeSeries:profile.progression.activeCup;
 return competition?.pendingMatchId===save.runId?save:null;
}
function refreshProfile(){
 const p=profiles.current,prefs=p.preferences;

 const series=p.progression.activeSeries,seriesMode=$('play-mode').value==='series',activeSeries=seriesMode&&series?.status==='active',cupMode=$('play-mode').value==='cup',cup=p.progression.activeCup,activeCup=cupMode&&cup&&!cup.over;
 if(activeSeries){const fixture=seriesFixture(series);prefs.teamId=fixture.teamId;prefs.homeTeamId=fixture.homeTeamId;prefs.innings=fixture.innings;}
 if((seriesMode&&!activeSeries)||(cupMode&&!activeCup))prefs.homeTeamId=TEAMS[1].id;
 if(activeCup){const f=cupFixture(cup);prefs.teamId=f.teamId;prefs.homeTeamId=f.homeTeamId;prefs.innings=f.innings;}
 for(const id of ['team','innings'])$(id).disabled=!!(activeSeries||activeCup);$('home-team').disabled=seriesMode||cupMode;
 $('series-summary').hidden=!seriesMode&&!cupMode;
 if(!p.id)$('series-summary').textContent='Choose a player to save your progress.';
 else if(cupMode)$('series-summary').textContent=activeCup?cupFixture(cup).roundLabel+' · '+cupFixture(cup).teamIds.map(id=>TEAMS.find(t=>t.id===id)?.name??id).join(' vs. '):'Win the final to lift the Cup. Ties replay.';
 else if(activeSeries){
  const fixture=seriesFixture(series);
  $('series-summary').textContent='Game '+fixture.gameNumber+' · '+series.teamIds.map((id,i)=>TEAMS.find(t=>t.id===id).short+' '+fixture.wins[i]).join(' · ');
 }else $('series-summary').textContent='First to two wins. Home fields alternate. Ties replay.';
 reduceEffects=prefs.reducedMotion;
 $('active-player').textContent=p.name;$('open-profiles').setAttribute('aria-label','Player profiles, playing as '+p.name);
 $('settings-player').textContent=p.name+' · PREFERENCES';$('settings-save-note').textContent=p.id?'Changes save automatically for this player.':'Guest changes last for this session.';
 $('difficulty').value=prefs.difficulty;$('sensitivity').value=prefs.sensitivity;$('assistance').value=prefs.assisted?'on':'off';$('menu-motion').value=prefs.reducedMotion?'off':'on';$('team').value=prefs.teamId;
 $('innings').value=String(prefs.innings);$('home-team').value=prefs.homeTeamId;for(const radio of $('inning-choices').querySelectorAll('input')){radio.checked=radio.value===$('innings').value;radio.disabled=$('innings').disabled;}
 const home=TEAMS.find(t=>t.id===prefs.homeTeamId);
 $('venue').textContent=venueName(home);$('menu').dataset.homeTeam=home.id;
 for(const button of $('team-choices').children){
  const selected=button.dataset.team===prefs.teamId;
  button.querySelector('.team-role').textContent=selected?'Your team':'Opponent';
  button.setAttribute('aria-pressed',String(selected));button.disabled=$('team').disabled;
 }
 for(const button of $('side-choices').children){button.setAttribute('aria-pressed',String((button.dataset.side==='home')===(home.id===prefs.teamId)));button.disabled=$('home-team').disabled;}
 $('matchup-title').textContent=seriesMode?'Rivalry Series':cupMode?'Club Cup':'Single Game';
 $('game').classList.toggle('reduced-motion',prefs.reducedMotion);
 $('game').style.setProperty('--venue-image','url("'+SCENE_ASSETS[STADIUM_ART[prefs.homeTeamId]]+'")');
 const saved=menuPage==='menu'?savedMatch($('play-mode').value):null;
 $('resume-saved').hidden=!saved||seriesMode||cupMode;
 $('menu').dataset.hasSave=String(!!saved);
 $('saved-summary').hidden=!saved;
 if(saved){
  const m=saved.checkpoint.match;
  const score=m.teamIds.map((id,i)=>TEAMS.find(t=>t.id===id).short+' '+m.score[i]).join(' · ');
  $('saved-summary').textContent=(m.half===0?'Top ':'Bottom ')+m.inning+' · '+score;
 }
 $('storage-notice').textContent=profiles.notice||matchSaves.notice;$('storage-notice').hidden=!$('storage-notice').textContent;
}
const setupParents={'menu':'home','practice-menu':'home'};
function showMenu(page){if(game.phase!=='menu'||preparing)return;
 if(page!=='menu'&&page!=='profiles')$('play-mode').value='single';
 loadError='';
 if(Object.hasOwn(setupParents,page)&&['home','drills','competitions','cup-bracket','collection','story-hub'].includes(menuPage))setupParents[page]=menuPage;
 menuPage=page;refreshProfile();uiSignature='';update();}
let profileReturn='home';
function leaveProfiles(){
 if(profileReturn==='story-hub'){storyUI.open();return;}
 showMenu(profileReturn);
}
function showProfiles(){
 profileReturn=menuPage;
 $('use-guest').hidden=profileReturn!=='home';
 const list=$('profile-list');list.replaceChildren();
 if(!profiles.players.length){const empty=document.createElement('p');empty.className='hint';empty.textContent='No saved players yet.';list.append(empty);}
 for(const p of profiles.players){const button=document.createElement('button');button.type='button';button.textContent=p.name;button.setAttribute('aria-pressed',String(profiles.current.id===p.id));button.addEventListener('click',()=>{profiles.select(p.id);refreshProfile();leaveProfiles();});list.append(button);}
 $('profile-error').textContent='';$('profile-name').value='';showMenu('profiles');
}
function settings(from){settingsReturn=from;const a=renderer.metrics;$('art-metrics').textContent=a.loadedKeys.length+' images loaded · '+(a.decodedBytes/1048576).toFixed(1)+' MB estimated image memory · '+(a.peakDecodedBytes/1048576).toFixed(1)+' MB peak · '+a.failures+' load failures.';showMenu('settings-page');}
function statCell(label,value){
 const cell=document.createElement('div'),number=document.createElement('b'),caption=document.createElement('span');
 cell.className='record-cell';number.textContent=value;caption.textContent=label;cell.append(number,caption);
 return cell;
}
function showRecords(){
 const p=profiles.current,r=p.records,list=$('record-values');$('records-player').textContent=p.name+' · RECORDS';list.replaceChildren();
 for(const [label,value]of [['Games',r.games],['Wins',r.wins],['Losses',r.losses],['Draws',r.draws],['Runs',r.runs],['Hits',r.hits],['Pitching strikeouts',r.strikeouts],['Series titles',p.progression.seriesHistory.filter(s=>s.winnerId===s.userTeamId).length],['Cup titles',p.progression.cupHistory.filter(c=>c.winnerId===c.config.userTeamId).length],['Derbies',r.derbies],['Derby titles',r.derbyTitles],['Derby home runs',r.derbyHomeRuns],['Longest Derby HR',r.longestHomeRun+' ft'],['Batting best',r.practice.batting]])list.append(statCell(label,value));
 $('records-note').textContent=p.id?'Your completed game totals are saved on this device.':'Create a player profile to keep your records. Guest games are not saved.';showMenu('records-page');
}
function home(){crowd.stop();$('effects-layer').getContext('2d').clearRect(0,0,1600,960);clearFieldMovement();$('play-mode').value='single';matchStory=false;showcaseId=null;storyLine=null;pacing.clear();$('game-start').hidden=true;defenseControls.reset();storySpotlight.stop();fieldingPractice.stop();competitions.stop();loadEpoch++;practice=null;preparing=false;loadError='';clearPlayEffects();lastPresentedEvent=null;activeTip=null;game.reset();lastField=null;drag=null;menuPage='home';refreshProfile();uiSignature='';update();}
refreshProfile();
function dot(x,y,r,color){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();}
function label(text,x,y,size=22,color='#173747'){ctx.font=`bold ${size}px system-ui`;ctx.fillStyle=color;ctx.textAlign='center';ctx.fillText(text,x,y);ctx.textAlign='start';}
function plateView(session){return {...session.sceneState(),reducedMotion:reduceEffects||motionPreference.matches};}
function pitching(){renderer.drawPitching(plateView(game));}
function renderSteals(){const panel=$('steals'),choices=game.stealOptions,active=game.steal&&['windup','flight'].includes(game.phase);panel.hidden=!!activity()||game.paused||!game.userBatting||!choices.length&&!active;if(panel.hidden)return;
 const rows=active?[game.steal]:choices;panel.replaceChildren(...rows.map(o=>{const button=document.createElement('button'),title=document.createElement('b'),hint=document.createElement('small'),queued=game.stealIntent===o.runnerId;button.dataset.runner=o.runnerId;button.disabled=!!active;button.setAttribute('aria-pressed',String(queued||!!active));button.setAttribute('aria-label',(active?'Stealing ':queued?'Cancel steal of ':'Steal ')+(o.to===2?'second':'third')+' with '+o.name);title.textContent=(active?'STEALING ':queued?'QUEUED ':'STEAL ')+(o.to===2?'2ND':'3RD');hint.textContent=o.name+(queued?' · Tap to cancel':'');button.append(title,hint);return button;}));if(!active){const hold=document.createElement('button'),title=document.createElement('b'),hint=document.createElement('small');hold.dataset.hold='true';hold.setAttribute('aria-pressed',String(!game.stealIntent));title.textContent='HOLD';hint.textContent='Stay on base';hold.append(title,hint);panel.append(hold);}}
function draw(){
 if(preparing||activity()?.phase==='summary'||(!activity()&&['menu','final'].includes(game.phase)))return;
 if(fieldingPractice.activity){fieldingPractice.draw();return;}
 if(storySpotlight.activity){storySpotlight.draw();return;}
 if(competitions.activity){
  if(competitions.readyToDraw)renderer.draw(plateView(competitions.activity));
  return;
 }
 if(practice){renderer.draw(plateView(practice));return;}
 if(['field','steal'].includes(game.phase)||(game.phase==='review'&&lastField)){const s=game.defense??lastField;renderer.drawDefense({...s,controlRail:true,reducedMotion:reduceEffects||motionPreference.matches,showCall:false,showReviewNotice:false,followAction:Boolean(s.flightType||s.stealRunnerId),throwTargets:!game.viewingBatting,runnerNames:Object.fromEntries(s.runners.map(r=>[r.id,playerById(r.id).name]))});defenseControls.position(renderer.metrics.defenseCamera,s);return;}
 if(!game.viewingBatting){pitching();return;}
 renderer.draw(plateView(game));
}
function results(){
 $('story-result').hidden=true;$('player-stats').open=false;
 $('results').dataset.verdict=game.match.winner===null?'draw':'win';
 const m=game.match,teams=game.teams;$('winner').textContent=m.winner===null?'A friendly draw':teams[m.winner].name+' wins';$('final-score').replaceChildren(...teams.map((team,i)=>{
  const row=document.createElement('div'),name=document.createElement('span'),runs=document.createElement('strong');
  row.className='score-club';row.dataset.team=team.id;row.dataset.won=String(i===m.winner);name.textContent=team.name;runs.textContent=m.score[i];row.append(name,runs);return row;
 }));$('final-length').textContent='FINAL · '+m.innings+(m.innings===1?' INNING':' INNINGS');
 profiles.recordMatch(matchProfileId,matchRunId,completedMatchRecord(m,game.teamId));
 renderLineScore($('line-score'),m);
 $('series-result').hidden=!matchSeries;
 if(matchSeries){const progress=profiles.recordSeriesMatch(matchProfileId,{matchId:matchRunId,teamIds:m.teamIds,score:m.score,over:m.over,...(matchStory?{storyMatch:m}:{})}),s=progress.activeSeries,fixture=seriesFixture(s);
  $('series-result').textContent=s.status==='complete'?TEAMS.find(t=>t.id===s.winnerId).name+' wins the series!':s.teamIds.map((id,i)=>TEAMS.find(t=>t.id===id).short+' '+fixture.wins[i]).join(' · ')+(m.winner===null?' · Draw: replay this game.':' · Next game ready.');
  $('again').textContent=s.status==='complete'?'Start New Series':'Next Series Game';if(matchStory){storyUI.results(s);$('again').textContent=s.status==='complete'?'Return to Story':'Next Chapter';}
 }else if(showcaseId){
  const p=profiles.recordShowcase(matchProfileId,{seriesId:showcaseId,matchId:matchRunId,match:m});
  storyUI.showcaseResults(p.activeSeries,storyGameSummary(m,game.teamId,matchRunId));
  $('again').textContent='Return to Story';
 }else $('again').textContent='Play Again';
 if(matchCup){const progress=profiles.recordCupMatch(matchProfileId,{matchId:matchRunId,teamIds:m.teamIds,score:m.score,over:m.over}),c=progress.activeCup;$('series-result').hidden=false;$('series-result').textContent=c.over?(TEAMS.find(t=>t.id===c.winnerId).name+' wins the Cup!'+(c.winnerId===c.config.userTeamId?' Pennant Away and Control Lab earned.':'')):m.winner===null?'Draw · Replay this Cup round.':cupFixture(c).roundLabel+' is next!';$('again').textContent=c.over?'Start New Cup':'Next Cup Game';}
 const table=document.createElement('table'),head=document.createElement('tr');for(const t of ['Player','AB','H','R','RBI']){const th=document.createElement('th');th.textContent=t;head.append(th);}table.append(head);
 for(const team of teams)for(const p of team.players){const s=m.stats[p.id];if(!s.ab&&!s.bb&&!s.r&&!s.rbi)continue;const tr=document.createElement('tr');for(const v of [team.short+' · '+p.name,s.ab,s.h,s.r,s.rbi]){const td=document.createElement('td');td.textContent=v;tr.append(td);}table.append(tr);}$('stats').replaceChildren(table);
 matchSaves.clear(matchProfileId,matchRunId);
 recordedMatch=m;
 refreshProfile();
}
function openGuide({replay=false,resumed=false}={}){
 const roles=controlGuide(game,profiles.current.tutorials,{replay});
 if(!roles)return false;
 activeTip={roles,replay,resumed};
 $('tip-role').textContent=replay?'Paused':(resumed?'Resuming · ':'Up first · ')+PLAY_TIPS[roles[0]].title;
 $('tip-continue').textContent=replay?'Back to pause':resumed?'Resume game':'Play ball';
 $('tip-steps').replaceChildren(...roles.map(role=>{
  const help=PLAY_TIPS[role],item=document.createElement('li'),picture=document.createElement('span'),label=document.createElement('strong');
  picture.className='tip-picture tip-'+help.picture;
  picture.setAttribute('aria-hidden','true');
  label.textContent=help.title;
  item.append(picture,label);
  for(const caption of help.steps){
   const step=document.createElement('p');
   step.textContent=caption;
   item.append(step);
  }
  return item;
 }));
 return true;
}
function startPreparedGame(resumed){
 game.start();
 pacing.begin({resumed});
 last=performance.now();
}
function renderSwingCue(result,aim,pitch){
 const cue=$('swing-cue'),why=result?.missCue;
 cue.hidden=!why;
 if(!why)return;
 const dx=why==='Aim'?pitch.x-aim.x:0,dy=why==='Aim'?pitch.y-aim.y:0;
 const note=why==='Aim'?(Math.abs(dy)>=Math.abs(dx)?(dy>0?'Aim higher':'Aim lower'):(dx>0?'Aim right':'Aim left')):why;
 if(cue.lastElementChild.textContent!==note){
  cue.lastElementChild.textContent=note;
  cue.querySelector('use').setAttribute('href',why==='Aim'?'#gi-aim':'#gi-clock');
 }
}
$('send-home').addEventListener('click',()=>{if(game.sendHome())update();});
function update(){
 if(fieldingPractice.activity){fieldingPractice.update();return;}
 if(storySpotlight.activity){storySpotlight.update();return;}
 if(competitions.activity){competitions.update();return;}
 if(practice){updatePractice();return;}
 const m=game.match,field=['field','steal'].includes(game.phase),fieldView=field||game.phase==='review'&&!!lastField,s=game.defense;
 const signature=JSON.stringify([pacing.active,menuPage,preparing,loadError,activeTip,game.phase,game.stealIntent,game.steal?.runnerId,game.paused,game.userBatting,game.swingAt!==null,game.pitchKind,game.batter.id,game.pitcher.id,m.score,m.inning,m.half,m.balls,m.strikes,m.outs,m.over,s?.phase,s?.possession,s?.call,s?.ballOwnerId,s?.throwToId,s?.target,s?.canThrow,s?.activeFielderId,s?.moveEnabled,s?.trackingTarget,!!s?.moveTarget,s?.canFieldAction,s?.canTag,s?.tagPending,s?.recommendation,s?.playOuts,s?.flightType,s?.sendHomeAvailable,s?.tagUpRunnerId,s?.throwOptions?.map(o=>[o.base,o.force,o.out,o.tagRequired,o.available]),game.event?.title,game.event?.detail]);
 if(signature===uiSignature)return;uiSignature=signature;
 if(m.over&&recordedMatch!==m)results();
 if(!m.over&&!preparing&&matchRunId&&!['menu','final'].includes(game.phase))matchSaves.save(matchProfileId,{runId:matchRunId,series:matchSeries,cup:matchCup,showcase:showcaseId,game});
 $('resume-saved').disabled=!loaded||preparing;
 // The game has already captured these choices when its artwork begins loading.
 for(const id of ['team-choices','side-choices','inning-choices'])$(id).inert=preparing;
 if(game.phase!=='review')storyLine=null;
 if(game.event&&game.event!==lastPresentedEvent){
  storyLine=(matchStory||showcaseId)&&game.phase==='review'?chapterReaction(m,game.teamId,chapterNumber):null;
  if(storyLine&&game.event.halfEnded&&m.over&&game.event.runs===0&&m.winner!==null&&m.teamIds[m.winner]!==game.teamId)storyLine=null;
  lastPresentedEvent=game.event;const kind=effectForEvent(game.event),key='play-'+m.pitchNumber;
  crowd.play(game.event.walkOff?'walkoff':kind??game.event.kind);
  if(kind)effects.play(kind,{key});else if(game.event.atBatEnded&&!game.event.halfEnded&&(m.pitchNumber+game.seed)%5===0)effects.play('crowd',{key});
 }
 const teams=game.teams;
 for(const [side,team] of teams.entries()){
  const cell=$(side===0?'coral':'navy');
  const runs=document.createElement('strong');runs.className='club-runs';runs.textContent=m.score[side];
  cell.style.removeProperty('background');
  cell.replaceChildren(team.short+' ',runs);cell.style.setProperty('--club-stripe',team.color);
 }
 const displayInning=game.phase==='review'&&game.atBat?game.atBat:m;
 $('half').textContent=m.over?'FINAL':(displayInning.half===0?'TOP':'BOT')+' '+displayInning.inning;
 renderMatchCount($('count'),game);
 const storySeries=matchStory?profiles.current.progression.activeSeries:null;
 const goal=storySeries?storyFocusProgress(m,game.teamId,storySeries.story.focus??'contact',chapterNumber):null;
 $('story-pause').hidden=!storySeries;$('story-pause').textContent=storySeries?'Story: '+storyChapter(storySeries).title+' · '+storyChapter(storySeries).ownWins+'–'+storyChapter(storySeries).rivalWins+' · First to two wins · '+(()=>{const f=goal;return f.title+': '+Math.min(f.value,f.target)+'/'+f.target;})():'';
 const controls=gameControls(game,s),starting=pacing.active;
 $('send-home').hidden=!(game.phase==='field'&&game.userBatting&&s?.sendHomeAvailable&&!game.paused);
 renderSwingCue(game.phase==='review'&&game.atBat?.userBatting&&!game.paused?game.contact:null,game.aim,game.pitch);renderSteals();$('game-start').hidden=!starting||game.paused;$('game-start-title').textContent=pacing.resumed?'GAME RESUMED':pacing.changeSides?'CHANGE SIDES':showcaseId?'OPENING DAY':matchStory?'CHAPTER '+chapterNumber:'PLAY BALL!';$('game-start-matchup').textContent=teams[0].name+' vs. '+teams[1].name;$('game-start-role').textContent=goal&&!pacing.changeSides?goal.detail:showcaseId&&!pacing.changeSides?'One inning at '+venueName(teams[1]):game.userBatting?'Batting · Swing as the ball arrives':'Pitching · Choose a pitch, aim, then throw';$('pause').disabled=['menu','final'].includes(game.phase);$('pad').hidden=!controls.aimVisible;$('pad').setAttribute('aria-disabled',String(!controls.aimEnabled||starting||preparing));$('action').hidden=!controls.actionVisible;$('action').querySelector('b').textContent=controls.actionLabel;$('action').querySelector('small').textContent=controls.actionDetail;$('action').disabled=!controls.actionEnabled||starting||preparing;
 $('pitches').hidden=!controls.pitchesVisible;
 $('phase-label').hidden=['menu','final'].includes(game.phase);$('phase-label').textContent=controls.heading;$('control-hint').hidden=['menu','final','review'].includes(game.phase);$('control-hint').textContent=controls.hint;$('game').dataset.playMode=fieldView?'field':game.userBatting?'bat':'pitch';
 if(game.phase==='field'&&!game.userBatting&&!s?.tagUpRunnerId){
  const player=s?.players.find(p=>p.id===(s.moveEnabled?s.activeFielderId:s.ballOwnerId));
  if(player){
   const position=document.createElement('span');position.className='field-position';position.textContent=player.position;
   $('phase-label').replaceChildren(position,' '+player.name+(goal?.actorId===player.id&&!goal.complete?' ★':''));
  }
 }
 const pitchPanel=$('pitches');if(pitchPanel.dataset.pitcher!==game.pitcher.id){pitchPanel.dataset.pitcher=game.pitcher.id;pitchPanel.replaceChildren(...game.repertoire.map(kind=>{const b=document.createElement('button');b.dataset.pitch=kind;b.textContent=PITCH_TYPES[kind].name;b.title=PITCH_TYPES[kind].hint;return b;}));}
 if(matchStory&&!starting&&game.phase==='review'){const f=goal;$('control-hint').hidden=false;$('control-hint').textContent=(f.complete?'✓ Chapter goal earned · ':'Chapter goal · ')+f.short+' '+Math.min(f.value,f.target)+'/'+f.target;}
 for(const p of document.querySelectorAll('[data-pitch]')){p.setAttribute('aria-pressed',String(p.dataset.pitch===game.pitchKind));p.disabled=game.paused||starting||preparing;}
 defenseControls.render(controls,s,{active:field});$('move-pad').hidden=!controls.moveVisible;$('move-pad').setAttribute('aria-disabled',String(!controls.moveEnabled));if(!controls.moveEnabled)clearFieldMovement();
 $('next').disabled=preparing;$('start').disabled=!loaded||preparing;$('start').textContent=preparing?'Getting players ready…':loadError?'Try Again':$('play-mode').value!=='single'&&!profiles.current.id?'Choose player':$('play-mode').value==='cup'?(profiles.current.progression.activeCup&&!profiles.current.progression.activeCup.over?'Resume Club Cup':'Start Club Cup'):$('play-mode').value==='series'?(profiles.current.progression.activeSeries?.status==='active'?'Resume Series':'Start series'):$('menu').dataset.hasSave==='true'?'New game':'Play ball';$('next').hidden=game.phase!=='review'||automaticPitchDelay(game)!==null&&!loadError;$('next').textContent=loadError?'Retry next pitch':m.over?'See Results →':game.event?.halfEnded?'Change Sides →':'Next Pitch →';
 let message=game.batter.name+' · '+game.batter.bats+' BAT vs '+game.pitcher.name+' · '+game.pitcher.throws+'HP';
 if(!goal?.complete&&goal?.actorId===game.batter.id&&game.userBatting&&game.phase==='windup')message='★ '+goal.short+' · Reach base';
 if(game.phase==='pitch-ready'&&goal?.id==='featured'&&!goal.complete&&chapterNumber>=2&&m.strikes===2){
  $('control-hint').textContent='★ '+goal.short+' · One strike to go';
 }
 if(game.phase==='steal'){message=game.steal.name+' is stealing '+(game.steal.to===2?'second':'third')+' · Watch the catcher’s throw';}else if(game.phase==='field'){const owner=s?.players.find(p=>p.id===s.ballOwnerId),receiver=s?.players.find(p=>p.id===s.throwToId);message=s?.moveEnabled?controls.hint:s?.tagPending?'Ready to tag · Waiting for the runner':s?.canTag&&!game.userBatting?'Tap Tag Runner · A tag is needed for this out':s?.canThrow?(owner?.name??'Fielder')+' has the ball · '+(game.userBatting?'Defense choosing a throw':'Tap a base'+(s.playOuts?' for another out':'')):s?.phase==='airborne'?s.flightType+' · Tracking the ball':s?.phase==='caught'?owner.name+' makes the catch · Runners hold':s?.phase==='homerun'?'Over the fence · Home run':s?.phase==='approach'?'Ball in play · '+s.players.find(p=>p.id===s.fielderId)?.name+' is fielding':s?.phase==='carry'?'Touching the bag':s?.phase==='throw'?'Throw to '+s.target+' · '+receiver?.name+' receiving':(owner?.name??'Fielder')+' securing the ball';}
 else if(game.phase==='review'){
  const detail=m.over?'Final score':game.event.halfEnded?'Changing sides':game.event.runs?game.event.runs+(game.event.runs===1?' run scores':' runs score'):'';
  message=game.event.kind==='foul'?(m.strikes===2?'Two strikes':'Strike one'):game.event.title+(detail?' · '+detail:'');
 }
 else if(game.phase==='flight'&&!game.userBatting)message=PITCH_TYPES[game.pitch.kind].name+' · '+PITCH_TYPES[game.pitch.kind].hint;
 if(game.phase==='field'&&s?.sendHomeAvailable)message='Tag up? Your runner holds unless you send them.';
 if(game.phase==='field'&&s?.tagUpRunnerId)message=s.call==='safe'?'Safe at home':s.call==='out'?'Tagged out at home':s.throwFromId?'Play at the plate':game.userBatting?'Runner heading home':'Runner tagging up · Throw home';
 $('message').textContent=loadError||message;$('matchup-error').textContent=loadError;$('matchup-error').hidden=!loadError;
 const feedback=defenseFeedback(field?s:null);$('possession').hidden=!field;$('possession').textContent=feedback.possession;$('play-call').hidden=!feedback.call;$('play-call').textContent=feedback.call;$('play-call').dataset.tone=feedback.tone;
 $('hud').hidden=game.phase==='menu';$('pause').hidden=game.phase==='menu';$('message').hidden=game.phase==='menu';
 if(!field&&game.userBatting&&game.phase!=='review')$('control-hint').hidden=true;
 if(field&&!loadError){
  if(s?.moveEnabled&&s.trackingTarget&&!s.moveTarget&&s.canFieldAction!==false&&!game.userBatting)$('control-hint').textContent='Auto chase · Drag to take over';
  // The field header has room for one cue. Keep the call or instruction
  // ahead of play-by-play, and retain the latter for plays viewed on offense.
  $('possession').hidden=true;
  if(feedback.call&&!game.userBatting&&(s.canTag||s.canThrow||s.tagPending)){
   $('play-call').hidden=true;$('message').hidden=true;
  }else if(feedback.call){$('control-hint').hidden=true;$('message').hidden=true;}
  else if(game.userBatting||game.phase==='steal')$('control-hint').hidden=true;
  else $('message').hidden=true;
 }
 $('game').classList.toggle('menu-open',game.phase==='menu'||game.phase==='final'||game.paused);
 if(activeTip)overlay('tutorial');else if(game.paused)overlay('paused');else if(game.phase==='menu')overlay(menuPage);else if(game.phase==='final'){if(shown!=='final'){if(m.winner!==null)crowd.play('victory');effects.play('end',{key:'final',title:m.winner===null?'A FRIENDLY DRAW':teams[m.winner].short+' WINS!',subtitle:teams[0].short+' '+m.score[0]+' · '+teams[1].short+' '+m.score[1]});}overlay('results');}else overlay(null);shown=game.paused?'paused':game.phase;
}
async function prepareAndAdvance(start=false,{resumed=false}={}){
 if(preparing||game.paused)return;
 if(!start&&game.phase==='review'&&game.match.over){game.next();loadError='';update();return;}
 const current=game,token=++loadEpoch;preparing=true;loadError='';update();
 try{await Promise.all([renderer.prepareBatter(game.batter.id,game.batter.bats),renderer.prepareVenue(game.homeTeamId),renderer.prepareDefense(game.teams[1-game.match.half].id,{runnerIds:[game.batter.id,...game.match.bases.filter(Boolean)]}),renderer.prepareOpposing(game.batter.id,game.teams[1-game.match.half].players.find(p=>p.position=== 'C').id)]);
  if(token!==loadEpoch||current!==game||game.paused)return;
  const changeSides=game.event?.halfEnded;
  lastField=null;clearPlayEffects();
  if(start){
   if(!openGuide({resumed}))startPreparedGame(resumed);
   return;
  }
  game.next();
  if(changeSides&&!game.match.over)pacing.begin({changeSides:true});
  last=performance.now();}
 catch{if(token===loadEpoch)loadError='Character images could not load. Tap again to retry.';}
 finally{if(token===loadEpoch){preparing=false;uiSignature='';update();}}
}
async function beginShowcase(){
 if(!loaded||preparing)return;
 const s=profiles.current.progression.activeSeries;
 if(!s?.story||s.status!=='complete'||s.story.showcase)return;
 if(savedMatch('showcase'))return resumeSavedGame('showcase');
 lastPresentedEvent=null;lastField=null;storyLine=null;clearPlayEffects();
 matchProfileId=profiles.current.id;matchRunId=newGameId();
 matchSeries=matchCup=matchStory=false;showcaseId=s.id;chapterNumber=1;
 game=new DeviceGame({teamId:s.userTeamId,homeTeamId:s.winnerId,innings:1,seed:newMatchSeed(),manualFielding:true,assisted:$('assistance').value==='on',difficulty:$('difficulty').value});
 await prepareAndAdvance(true);
 if(loadError)throw Error(loadError);
}
async function begin(){if(!loaded||preparing)return;
 if($('play-mode').value!=='single'&&!profiles.current.id){showProfiles();return;}
 const mode=$('play-mode').value;
 if(mode!=='single'&&savedMatch(mode))return resumeSavedGame(mode);
 showcaseId=null;storyLine=null;lastPresentedEvent=null;clearPlayEffects();matchProfileId=profiles.current.id;matchRunId=newGameId();matchSeries=$('play-mode').value==='series';matchCup=$('play-mode').value==='cup';let options={teamId:$('team').value,homeTeamId:$('home-team').value,innings:Number($('innings').value),seed:newMatchSeed(),manualFielding:true,assisted:$('assistance').value==='on',difficulty:$('difficulty').value};
 if(matchSeries){try{if(profiles.current.progression.activeSeries?.status!=='active')profiles.startSeries(matchProfileId,{id:newGameId(),teamIds:TEAMS.map(t=>t.id),userTeamId:options.teamId,innings:options.innings});const fixture=profiles.prepareSeriesMatch(matchProfileId,matchRunId);matchRunId=fixture.matchId;options={...options,teamId:fixture.teamId,homeTeamId:fixture.homeTeamId,innings:fixture.innings};}catch(error){loadError=error.message;uiSignature='';update();return;}}
 if(matchCup){try{if(!profiles.current.progression.activeCup||profiles.current.progression.activeCup.over)profiles.startCup(matchProfileId,{id:newGameId(),teamIds:TEAMS.map(t=>t.id),userTeamId:options.teamId,innings:options.innings,seed:211});const fixture=profiles.prepareCupMatch(matchProfileId,matchRunId);matchRunId=fixture.matchId;options={...options,teamId:fixture.teamId,homeTeamId:fixture.homeTeamId,innings:fixture.innings};}catch(error){loadError=error.message;uiSignature='';update();return;}}
 matchStory=matchSeries&&!!profiles.current.progression.activeSeries?.story;if(matchStory){const series=profiles.current.progression.activeSeries;chapterNumber=storyChapter(series).number;options.seed=storyMatchSeed(series);}game=new DeviceGame(options);await prepareAndAdvance(true);}
async function resumeSavedGame(mode){if(!loaded||preparing)return;const saved=savedMatch(mode);if(!saved){refreshProfile();return;}game=resumeMatchCheckpoint(saved.checkpoint);game.manualFielding=true;matchProfileId=profiles.current.id;matchRunId=saved.runId;matchSeries=saved.series;matchCup=!!saved.cup;showcaseId=saved.showcase??null;storyLine=null;chapterNumber=matchSeries?storyChapter(profiles.current.progression.activeSeries).number:1;matchStory=matchSeries&&!!profiles.current.progression.activeSeries?.story&&profiles.current.progression.activeSeries.pendingMatchId===matchRunId;$('play-mode').value=matchCup?'cup':matchSeries?'series':'single';lastField=null;activeTip=null;lastPresentedEvent=null;clearPlayEffects();await prepareAndAdvance(true,{resumed:true});}
async function startPractice(){
 if(!loaded||preparing)return;
 const p=PRACTICE_CAPTAINS.find(p=>p.id===$('practice-captain').value),token=++loadEpoch;
 preparing=true;$('practice-start').disabled=true;$('practice-error').textContent='Getting the field ready…';
 try{
  await Promise.all([renderer.prepareVenue('navy-stars'),renderer.prepareBatter(p.id,p.bats)]);
  if(token!==loadEpoch)return;
  practice=new CaptainBattingPractice(p.id);practiceProfileId=profiles.current.id;practiceRunId=newGameId();
  clearPlayEffects();activeTip=null;practice.start();practice.paused=document.hidden;last=performance.now();$('practice-error').textContent='';
 }catch{if(token===loadEpoch)$('practice-error').textContent='Practice could not load. Tap Start practice to retry.';}
 finally{if(token===loadEpoch){preparing=false;$('practice-start').disabled=false;update();}}
}
let practiceSignature='';
function updatePractice(){
 const key=[practiceRunId,practice.index,practice.phase,practice.paused,practice.swingAt].join('|');
 if(key===practiceSignature)return;
 practiceSignature=key;
 renderSwingCue(practice.phase==='result'&&!practice.paused?practice.result:null,practice.aim,practice.pitch);
 const s=practice,summary=s.phase==='summary';$('hud').hidden=false;$('coral').textContent=s.player.name;$('navy').textContent=s.player.bats+' BAT';$('half').textContent='PITCH '+Math.min(10,s.index+1)+'/10';$('count').textContent=s.results.filter(r=>r.kind==='hit').length+' / 10 fair hits';
 $('pause').hidden=false;$('pause').disabled=summary;$('pitches').hidden=$('throws').hidden=$('tag-runner').hidden=$('next').hidden=$('possession').hidden=$('play-call').hidden=true;$('replay-tips').hidden=true;
 $('action').hidden=summary;$('action').disabled=s.paused||s.phase!=='flight'||s.swingAt!==null;$('action').querySelector('b').textContent='SWING';$('action').querySelector('small').textContent=s.swingAt!==null?'SWUNG':s.phase==='flight'?'':'GET READY';$('pad').hidden=summary;$('pad').setAttribute('aria-disabled',String(s.paused||s.swingAt!==null));
 $('phase-label').hidden=summary;$('phase-label').textContent='BATTING PRACTICE';$('game').dataset.playMode='bat';$('message').hidden=summary;$('message').textContent=s.phase==='result'?s.result.title:'Drag to aim · Tap Swing just before the ball arrives';$('control-hint').hidden=true;$('game').classList.toggle('menu-open',s.paused||summary);
 if(!summary){overlay(s.paused?'paused':null);return;}
 const totals=s.summary;
 profiles.recordPractice(practiceProfileId,practiceRunId,'batting',totals.score);
 $('practice-score').textContent=s.player.name+' · '+totals.score+(totals.score===1?' point':' points');
 $('batting-totals').replaceChildren(statCell('Pitches',totals.pitches),statCell('Fair hits',totals.fairHits),statCell('Contact',totals.contact),statCell('Balls taken',totals.goodTakes));
 overlay('practice-results');
}
function act(){if(fieldingPractice.activity||storySpotlight.activity||pacing.active||preparing)return;if(competitions.activity)competitions.activity.swing();else if(practice)practice.swing();else game.userBatting?game.swing():game.releasePitch();update();}
function pause(){
 crowd.stop();
 if(!loaded)return;
 clearFieldMovement();
 if(preparing&&game.phase==='menu'){
  loadEpoch++;preparing=false;$('practice-start').disabled=false;$('practice-error').textContent='';
  if(menuPage==='story-hub')storyUI.refresh();
 }
 if(activity())activity().paused=true;else game.pause();
 drag=null;last=performance.now();update();
}
window.GameLifecycle={pause};
function closeTip(){
 if(!activeTip)return;
 const {roles,replay,resumed}=activeTip;
 activeTip=null;
 if(!replay){
  profiles.finishTutorial(roles);
  startPreparedGame(resumed);
 }
 uiSignature='';update();
}
$('tip-continue').addEventListener('click',closeTip);
$('replay-tips').addEventListener('click',()=>{if(openGuide({replay:true}))update();});
$('resume-saved').addEventListener('click',()=>resumeSavedGame('single'));
$('practice-hub').addEventListener('click',()=>showMenu('drills'));
$('drill-back').addEventListener('click',()=>showMenu('home'));
$('open-practice').addEventListener('click',()=>{$('practice-error').textContent='';showMenu('practice-menu');});$('practice-back').addEventListener('click',()=>{
 if(preparing){loadEpoch++;preparing=false;$('practice-start').disabled=false;}
 $('practice-error').textContent='';showMenu(setupParents['practice-menu']);
});$('practice-start').addEventListener('click',startPractice);$('practice-again').addEventListener('click',()=>{practice=null;showMenu('practice-menu');startPractice();});$('practice-home').addEventListener('click',home);
$('start').addEventListener('click',begin);$('again').addEventListener('click',()=>{if(matchStory||showcaseId){home();storyUI.open();}else begin();});$('pause').addEventListener('click',pause);$('resume').addEventListener('click',()=>{if(activity())activity().paused=false;else game.resume();last=performance.now();update();});$('exit').addEventListener('click',home);$('results-home').addEventListener('click',home);$('next').addEventListener('click',()=>{if(fieldingPractice.activity)fieldingPractice.next();else if(competitions.activity)competitions.startTurn();else if(game.phase==='review')prepareAndAdvance();});
$('play-ball').addEventListener('click',()=>{$('play-mode').value='single';showMenu('menu');});
$('matchup-back').addEventListener('click',()=>{
 if(preparing&&game.phase==='menu'){
  // Invalidate any late artwork completion before returning to the parent.
  loadEpoch++;
  preparing=false;
  uiSignature='';
 }
 showMenu(setupParents.menu);
});
$('inning-choices').addEventListener('change',event=>{profiles.update({innings:Number(event.target.value)});refreshProfile();uiSignature='';update();});
$('open-series').addEventListener('click',()=>{$('play-mode').value='series';showMenu('menu');});
$('team-choices').addEventListener('click',event=>{
 const team=event.target.closest('[data-team]');if(!team||team.disabled)return;
 const home=$('team').value===$('home-team').value;
 const other=TEAMS.find(t=>t.id!==team.dataset.team);
 profiles.update({teamId:team.dataset.team,...($('home-team').disabled?{}:{homeTeamId:home?team.dataset.team:other.id})});refreshProfile();
});
$('side-choices').addEventListener('click',event=>{
 const side=event.target.closest('[data-side]');if(!side||side.disabled)return;
 const team=$('team').value;profiles.update({homeTeamId:side.dataset.side==='home'?team:TEAMS.find(t=>t.id!==team).id});refreshProfile();
});
$('open-profiles').addEventListener('click',showProfiles);$('profiles-back').addEventListener('click',leaveProfiles);
$('open-records').addEventListener('click',showRecords);$('records-back').addEventListener('click',()=>showMenu('home'));
$('open-settings').addEventListener('click',()=>settings('home'));$('settings-back').addEventListener('click',()=>showMenu(settingsReturn));
$('use-guest').addEventListener('click',()=>{profiles.useGuest();refreshProfile();leaveProfiles();});
$('create-profile').addEventListener('submit',e=>{e.preventDefault();try{profiles.create($('profile-name').value);refreshProfile();leaveProfiles();}catch(error){$('profile-error').textContent=error.message;}});
for(const id of ['sensitivity','assistance','difficulty','menu-motion','team','innings','home-team'])$(id).addEventListener('change',()=>{profiles.update({teamId:$('team').value,homeTeamId:$('home-team').value,innings:Number($('innings').value),sensitivity:$('sensitivity').value,assisted:$('assistance').value==='on',difficulty:$('difficulty').value,reducedMotion:$('menu-motion').value==='off'});refreshProfile();uiSignature='';update();});
$('pitches').addEventListener('click',event=>{
 const button=event.target.closest('[data-pitch]');
 if(button&&game.choosePitch(button.dataset.pitch))update();
});
for(const b of document.querySelectorAll('[data-base]')){const choose=()=>{if(b.disabled)return;if(fieldingPractice.activity)fieldingPractice.throwTo(b.dataset.base);else if(storySpotlight.activity)storySpotlight.activity.throwTo(b.dataset.base);else game.throwTo(b.dataset.base);update();};b.addEventListener('pointerdown',e=>{e.preventDefault();choose();});b.addEventListener('click',e=>{if(e.detail===0)choose();});}
$('tag-runner').addEventListener('click',()=>{if(fieldingPractice.activity)fieldingPractice.tagRunner();else if(storySpotlight.activity)storySpotlight.activity.tagRunner();else game.tagRunner();update();});
function fieldAction(){if($('field-action').disabled)return;(activity()??game).performFieldAction?.();uiSignature='';update();}
$('field-action').addEventListener('pointerdown',e=>{e.preventDefault();fieldAction();});$('field-action').addEventListener('click',e=>{if(e.detail===0)fieldAction();});
function chooseSteal(e){if(e.target.closest('[data-hold]')){game.stealIntent=null;uiSignature='';update();return;}const button=e.target.closest('[data-runner]');if(button&&!button.disabled){game.queueSteal(button.dataset.runner);uiSignature='';update();}}
$('steals').addEventListener('pointerdown',e=>{e.preventDefault();chooseSteal(e);});$('steals').addEventListener('click',e=>{if(e.detail===0)chooseSteal(e);});
function isTextEntry(target){const el=target?.closest?.('input,textarea,[contenteditable]');return !!el&&(el.isContentEditable||el.tagName==='TEXTAREA'||el.tagName==='INPUT'&&['text','search','email','url','tel','password','number'].includes(el.type));}
function clearFieldMovement(){
 const a=activity()??game;
 if((fieldPointer!==null||fieldKeys.size)&&!a.defense?.trackingTarget)a.setFielderInput?.(0,0);
 fieldPointer=null;fieldStick={x:0,y:0};fieldKeys.clear();$('move-pad').style.setProperty('--move-x','0px');$('move-pad').style.setProperty('--move-y','0px');
}
function sendFieldInput(){if(fieldPointer===null&&!fieldKeys.size)return;const a=activity()??game,s=a.defense;if(a.paused||a.phase!=='field'||a.userBatting||!s?.moveEnabled){clearFieldMovement();return;}
 const point=s.players.find(p=>p.id===s.activeFielderId)?.point,raw=fieldKeys.size?{x:Number(fieldKeys.has('ArrowRight')||fieldKeys.has('KeyD'))-Number(fieldKeys.has('ArrowLeft')||fieldKeys.has('KeyA')),y:Number(fieldKeys.has('ArrowDown')||fieldKeys.has('KeyS'))-Number(fieldKeys.has('ArrowUp')||fieldKeys.has('KeyW'))}:fieldStick;
 const vector=fieldDirectionFromScreen(raw.x,raw.y,point);a.setFielderInput(vector.x,vector.y);
}
function fieldMoveKey(e,pressed){if(['SELECT','INPUT','TEXTAREA'].includes(e.target.tagName)||isTextEntry(e.target)||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD'].includes(e.code))return false;const a=activity()??game;if(a.paused||a.phase!=='field'||a.userBatting||!a.defense?.moveEnabled)return false;e.preventDefault();if(pressed){fieldKeys.add(e.code);sendFieldInput();}else if(fieldKeys.delete(e.code)){if(fieldKeys.size||fieldPointer!==null)sendFieldInput();else a.setFielderInput(0,0);}return true;}
function steerFielder(e){if(fieldPointer!==e.pointerId)return;const r=$('move-pad').getBoundingClientRect(),radius=r.width*.32,dx=e.clientX-r.x-r.width/2,dy=e.clientY-r.y-r.height/2,d=Math.max(radius,Math.hypot(dx,dy));fieldStick={x:dx/d,y:dy/d};$('move-pad').style.setProperty('--move-x',fieldStick.x*radius+'px');$('move-pad').style.setProperty('--move-y',fieldStick.y*radius+'px');sendFieldInput();}
canvas.addEventListener('pointerdown',event=>{
 const active=activity()??game,state=active.defense;
 if(active.paused)return;
 if(state?.canThrow&&!$('field-targets').hidden){
  const rect=canvas.getBoundingClientRect(),camera=renderer.metrics.defenseCamera;
  const target=['1B','2B','3B','HOME'].map(base=>({base,at:fieldTargetPosition(base,camera)}))
   .filter(t=>t.at).map(t=>({base:t.base,d:Math.hypot(rect.left+t.at.x*rect.width-event.clientX,rect.top+t.at.y*rect.height-event.clientY)}))
   .sort((a,b)=>a.d-b.d)[0];
  if(target&&target.d<=24){const b=document.querySelector('#field-targets [data-base="'+target.base+'"]');if(b&&!b.disabled&&!b.hidden){b.click();return;}}
 }
 if(!active.moveFielderTo||!state?.moveEnabled)return;
 const camera=renderer.metrics.defenseCamera,rect=canvas.getBoundingClientRect();
 if(!camera||!rect.width||!rect.height)return;
 const tapped=fieldPlayerAtTouch(state.players,camera,rect,event.clientX,event.clientY);
 let moved;
 if(!tapped)moved=active.moveFielderTo(fieldPointAtTouch(camera,rect,event.clientX,event.clientY));
 else if(active.selectFielder)moved=active.selectFielder(tapped.id);
 else if(tapped.id===state.activeFielderId)moved=active.trackFieldingTarget();
 if(moved){clearFieldMovement();uiSignature='';update();}
});
$('move-pad').addEventListener('pointerdown',e=>{const a=activity()??game;if(fieldPointer!==null||a.paused||!a.defense?.moveEnabled)return;e.preventDefault();fieldPointer=e.pointerId;$('move-pad').setPointerCapture(e.pointerId);steerFielder(e);});$('move-pad').addEventListener('pointermove',steerFielder);for(const type of ['pointerup','pointercancel','lostpointercapture'])$('move-pad').addEventListener(type,e=>{if(e.pointerId===fieldPointer)clearFieldMovement();});
for(const type of ['contextmenu','selectstart','dragstart'])$('game').addEventListener(type,e=>{if(!isTextEntry(e.target))e.preventDefault();});
function beginDrag(e){if(fieldingPractice.activity||storySpotlight.activity||drag||pacing.active||preparing||(activity()?(activity().paused||activity().swingAt!==null||!['ready','windup','flight'].includes(activity().phase)):!gameControls(game).aimEnabled))return;const p=renderer.point(e);drag={id:e.pointerId,start:p,aim:{...(activity()??game).aim}};e.currentTarget.setPointerCapture(e.pointerId);}
function moveDrag(e){if(!drag||drag.id!==e.pointerId)return;const p=renderer.point(e),s=Number($('sensitivity').value);(activity()??game).setAim(drag.aim.x+(p.x-drag.start.x)/150*s*(activity()||game.userBatting?1:-1),drag.aim.y-(p.y-drag.start.y)/150*s);}
for(const id of ['field','pad']){$(id).addEventListener('pointerdown',e=>{e.preventDefault();beginDrag(e);});$(id).addEventListener('pointermove',moveDrag);for(const t of ['pointerup','pointercancel','lostpointercapture'])$(id).addEventListener(t,e=>{if(drag?.id===e.pointerId)drag=null;});}
 $('action').addEventListener('pointerdown',e=>{e.preventDefault();act();});$('action').addEventListener('click',e=>{if(e.detail===0)act();});
document.addEventListener('keydown',e=>{if(e.defaultPrevented||$('game').classList.contains('menu-open')||fieldMoveKey(e,true))return;if(isTextEntry(e.target)||['SELECT','INPUT','TEXTAREA','SUMMARY'].includes(e.target.tagName)||fieldingPractice.activity||storySpotlight.activity||pacing.active||preparing)return;if(e.code==='Space'&&!e.repeat&&e.target.tagName!=='BUTTON'){e.preventDefault();act();}if(e.code.startsWith('Arrow')){e.preventDefault();(activity()??game).setAim((activity()??game).aim.x+(e.code==='ArrowRight'?.1:e.code==='ArrowLeft'?-.1:0)*(activity()||game.userBatting?1:-1),(activity()??game).aim.y+(e.code==='ArrowUp'?.1:e.code==='ArrowDown'?-.1:0));}});
document.addEventListener('keyup',e=>fieldMoveKey(e,false));window.addEventListener('blur',clearFieldMovement);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();last=performance.now();});
function frame(now){
 const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
 const current=activity()??game;
 if(current.paused||['menu','summary','final'].includes(current.phase)){
  requestAnimationFrame(frame);return;
 }
 sendFieldInput();
 if(current!==game){
  current.step(dt);draw();update();
  if(current===practice||current===competitions.activity){
   const layer=$('effects-layer');
   layer.getContext('2d').clearRect(0,0,1600,960);
   if(current.phase==='result'){
    const kind=current.result?.strikeout?'strikeout':current.result?.homeRun?'homerun':current.contact?.kind;
    drawPlayCall(layer,playCallFrame({kind},current.clock),{reducedMotion:reduceEffects||motionPreference.matches,batting:true,leftBatter:current.sceneState().batterHand==='L'});
   }
  }
  requestAnimationFrame(frame);return;
 }
 $('replay-tips').hidden=false;
 if(['field','steal'].includes(game.phase))lastField=game.defense;
 if(pacing.step(dt,{paused:game.paused})&&!preparing){
  const before=game.phase,field=before==='field'?lastField:null;
  game.step(dt*highlightRate(field,reduceEffects||motionPreference.matches));
  if(before==='flight'&&game.phase==='contact')crowd.play('bat');
  if(field?.possession==='free'&&game.phase==='field'&&game.defense.ballOwnerId)crowd.play('glove');
 }
 if(game.phase==='flight'&&isExceptionalFastball(game.pitch))effects.play('fastball',{key:'fast-'+game.match.pitchNumber});
 const autoDelay=automaticPitchDelay(game);if(autoDelay!==null&&game.clock>=(storyLine?Math.max(1.95,autoDelay):autoDelay)&&!preparing&&!game.paused&&!loadError&&!pacing.active)prepareAndAdvance();
 // Set the active layout before reading canvas size on a camera cut.
 update();draw();effects.step(dt,{paused:game.paused});const effectFrame=effects.frame,reducedMotion=reduceEffects||motionPreference.matches;$('effects-layer').getContext('2d').clearRect(0,0,1600,960);
 if(!reducedMotion&&game.viewingBatting&&game.phase==='flight'&&isExceptionalFastball(game.pitch))drawPitchSpeedTrail($('effects-layer'),Array.from({length:6},(_,i)=>pitchPosition(game.pitch,Math.max(0,game.elapsed-(5-i)*.012),game.renderPitcher.id)));
 if(game.phase==='review')drawPlayCall($('effects-layer'),playCallFrame(game.event,game.clock),{reducedMotion,field:!!lastField,batting:game.viewingBatting,leftBatter:game.renderBatter.bats==='L'});
 // During review the status line already announces the scored result.
 const announcement=game.phase==='review'?(storyLine&&!loadError?storyLine:''):effectFrame?effectFrame.title+'. '+effectFrame.subtitle:'';
 if(announcement&&announcement!==announcedEffect){$('effect-announcement').textContent=announcement;announcedEffect=announcement;}
 else if(!announcement&&announcedEffect){$('effect-announcement').textContent='';announcedEffect='';}
 requestAnimationFrame(frame);}
renderer.ready.then(()=>{
 loaded=true;uiSignature='';update();requestAnimationFrame(frame);
},()=>{
 const error=document.createElement('p'),retry=document.createElement('button');
 error.textContent='The game artwork could not load.';error.setAttribute('role','alert');
 retry.textContent='Reload game';retry.addEventListener('click',()=>location.reload());
 const card=document.querySelector('.card');
 for(const child of card.children)child.hidden=true;
 card.dataset.screen='load-error';card.append(error,retry);$('overlay').hidden=false;
});
