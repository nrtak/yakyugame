import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,applyOutcome} from './match-engine.mjs';
import {InningController} from './inning-controller.mjs';
import {startSeries,chooseStoryFocus,prepareSeriesMatch,recordSeriesMatch,recordShowcase,normalizeProgression} from './tournament-progress.mjs';
import {chapterReaction,featuredGoal,storyChapter,storyFocusProgress,storyAfterword,storyGameSummary} from './rivalry-story.mjs';
import {createMatchSaveStore,resumeMatchCheckpoint} from './match-save.mjs';
import {DeviceGame} from './device-game.mjs';
const coral='coral-club',navy='navy-stars';
function start(userTeamId=coral){
 const p=startSeries(null,{id:'season',teamIds:[coral,navy],userTeamId,innings:3,story:true});
 return chooseStoryFocus(p,{seriesId:'season',focusId:'featured'});
}
function game(homeTeamId,winner,innings=3){
 let m=createMatch({homeTeamId,innings});
 while(!m.over){
  const own=m.teamIds[m.half]===winner;
  m=applyOutcome(m,{kind:own&&m.order[m.half]===1?'homerun':'groundout'}).match;
 }
 return m;
}
function play(p,winner){
 const matchId='g'+p.activeSeries.games.length;
 const {progress,fixture}=prepareSeriesMatch(p,matchId),m=game(fixture.homeTeamId,winner);
 return recordSeriesMatch(progress,{matchId,over:true,teamIds:m.teamIds,score:m.score,storyMatch:m});
}
test('Mia earns her chapter on a real first-base force and never on a late throw',()=>{
 for(const late of [false,true]){
  const g=new InningController(31,{innings:3,homeTeamId:coral});
  g.beginDefense({runnerTime:late?2:6});
  g.step(g.pending.collectAt+.01);
  assert.ok(g.throwTo('1B'));
  const e=g.step(12);
  assert.equal(storyFocusProgress(g.match,coral,'featured').complete,!late);
  if(!late){
   assert.deepEqual(e.putouts,['coral-club-mia']);
   assert.match(chapterReaction(g.match,coral,1),/Mia/);
  }
 }
});
test('Clara gets credit for her center-field catch, never another fielder’s catch',()=>{
 for(const center of [true,false]){
  const g=new InningController(40,{innings:3,homeTeamId:navy});
  g.beginFlight(center?{quality:.54,direction:0,launchAngle:38}:{quality:.25,direction:.92,launchAngle:55});
  for(let i=0;i<800&&g.pending;i++)g.step(1/60);
  assert.equal(g.match.log[0].kind,'flyout');
  assert.equal(storyFocusProgress(g.match,navy,'featured').complete,center);
  assert.match(chapterReaction(g.match,navy,1),center?/Clara/:/Celeste/);
  assert.equal(storyFocusProgress(g.match,coral,'featured').complete,false);
 }
});
test('a featured hitter can earn the goal with a walk and both batteries can earn it with strike three',()=>{
 for(const club of [coral,navy]){
  let m=createMatch({homeTeamId:club===coral?navy:coral});
  m=applyOutcome(m,{kind:'groundout'}).match;
  for(let i=0;i<4;i++)m=applyOutcome(m,{kind:'ball'}).match;
  assert.ok(storyFocusProgress(m,club,'featured').complete);
  m=createMatch({homeTeamId:club});
  for(let i=0;i<3;i++)m=applyOutcome(m,{kind:'strike'}).match;
  for(const n of [2,3]){
   assert.ok(storyFocusProgress(m,club,'featured',n).complete);
   assert.ok(chapterReaction(m,club,n).startsWith(featuredGoal(club,n).short));
  }
 }
});
test('draws keep the same player, switches of venue retain the correct hitter and memory',()=>{
 let p=play(start(),null);
 assert.equal(storyChapter(p.activeSeries).number,1);
 p=play(p,coral);
 const r=p.activeSeries.story.recaps.at(-1);
 assert.equal(r.memory.actorId,'coral-club-mia');
 assert.equal(r.focus.complete,true);
 assert.ok(p.awards.includes('story-focus-featured'));
 assert.match(storyChapter(p.activeSeries).lines[0][1],/homer/);
 p=play(p,navy);
 assert.equal(storyChapter(p.activeSeries).number,3);
 p=play(p,navy);
 assert.equal(p.activeSeries.story.recaps.at(-1).focus.short,'Sora');
 assert.equal(normalizeProgression(p).activeSeries.winnerId,navy);
 const bad=structuredClone(p);bad.activeSeries.story.recaps[1].memory.actorId='navy-stars-mia';
 assert.throws(()=>normalizeProgression(bad));
});
test('Opening Day uses the winning venue and cannot alter the series or award twice',()=>{
 for(const club of [navy,coral]){
  const p=play(play(start(club),navy),navy);
  const result={seriesId:'season',matchId:'exhibition',match:game(navy,coral,1)};
  assert.throws(()=>recordShowcase(p,{...result,match:game(coral,coral,1)}));
  assert.throws(()=>recordShowcase(start(club),result));
  const final=recordShowcase(p,result);
  assert.deepEqual(final.activeSeries.games,p.activeSeries.games);
  assert.equal(final.activeSeries.winnerId,navy);
  assert.deepEqual(final.activeSeries.story.showcase.score,club===coral?[1,0]:[0,1]);
  assert.deepEqual(final.seriesHistory[0],final.activeSeries);
  assert.ok(final.awards.includes('story-showcase-played'));
  assert.deepEqual(recordShowcase(final,result),final);
  assert.equal(storyAfterword(final.activeSeries).title,'The next nine');
 }
});
test('Opening Day resumes independently of a saved single game and series',()=>{
 let data=null;const storage={getItem:()=>data,setItem:(_,s)=>{data=s}};
 const saves=createMatchSaveStore(storage);
 const game=new DeviceGame({teamId:navy,homeTeamId:coral,innings:1,seed:47});
 game.start();
 for(const options of [{runId:'single'},{runId:'series',series:true},{runId:'day',showcase:'season'}])saves.save('p',{...options,game});
 const copy=createMatchSaveStore(storage),day=copy.read('p','showcase');
 assert.equal(day.showcase,'season');
 assert.equal(resumeMatchCheckpoint(day.checkpoint).homeTeamId,coral);
 assert.equal(copy.clear('p','day'),true);
 assert.equal(copy.read('p','single').runId,'single');
 assert.equal(copy.read('p','series').runId,'series');
 assert.equal(copy.read('p','showcase'),null);
});
test('older recap saves still open without fabricated player credit',()=>{
 const p=play(startSeries(null,{id:'old',teamIds:[coral,navy],userTeamId:navy,innings:3,story:true}),navy);
 delete p.activeSeries.story.recaps[0].memory;
 assert.equal(normalizeProgression(p).activeSeries.story.recaps[0].memory,undefined);
 const m=game(navy,null);
 assert.equal(storyGameSummary(m,coral,'original').memory,undefined);
});
