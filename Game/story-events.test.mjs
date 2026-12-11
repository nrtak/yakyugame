import test from 'node:test';import assert from 'node:assert/strict';
import {StorySpotlight,spotlightFor} from './story-spotlight.mjs';
import {createStorySpotlightUI} from './story-spotlight-ui.mjs';
import {storyFocusProgress,storyGameSummary,storyChapter} from './rivalry-story.mjs';
import {startSeries,prepareSeriesMatch,recordSeriesMatch,chooseStoryFocus,recordStorySpotlight,normalizeProgression} from './tournament-progress.mjs';
import {createMatch,applyOutcome} from './match-engine.mjs';
import {createProfileStore} from './player-profiles.mjs';
const start=(team='coral-club')=>startSeries(null,{id:'arc',teamIds:['coral-club','navy-stars'],userTeamId:team,innings:3,story:true});
test('each fielding episode loads its actual runner and gives the right instruction after pickup',async()=>{
 const nodes=new Map(),previous=globalThis.document;
 globalThis.document={hidden:false,getElementById(id){
  if(!nodes.has(id))nodes.set(id,{addEventListener(){},classList:{toggle(){}},style:{},dataset:{}});
  return nodes.get(id);
 }};
 try{
  for(const teamId of ['navy-stars','coral-club']){
   let loaded,venue;
   const ui=createStorySpotlightUI({
    profiles:{current:{id:'tester',progression:{activeSeries:{id:'series',userTeamId:teamId,story:true,games:[{}]}}}},
    renderer:{prepareVenue:id=>{venue=id;},prepareDefense:(team,options)=>{loaded={team,ids:options.runnerIds};}},
    defenseControls:{render(){}},onStart(){},update(){},overlay(){}
   });
   await ui.start();
   const session=ui.activity;
   assert.equal(venue,teamId);
   assert.deepEqual(loaded,{team:teamId,ids:[session.offense.players[0].id]});
   if(teamId==='navy-stars')session.play.step(session.play.flight.landingTime+.1);
   session.trackFieldingTarget();
   for(let tick=0;tick<600&&!session.defense.canThrow&&!session.play.finished;tick++)session.step(1/30);
   assert.equal(session.defense.canThrow,true);
   ui.update();
   assert.match(nodes.get('message').textContent,teamId==='navy-stars'?/Tap a base to throw/:/Tap FIRST/);
  }
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
function completed(f){let m=createMatch({innings:3,homeTeamId:f.homeTeamId});while(!m.over)m=applyOutcome(m,{kind:'groundout'}).match;return m;}
function afterGame(team='coral-club',focusId='contact'){let p=chooseStoryFocus(start(team),{seriesId:'arc',focusId}),next=prepareSeriesMatch(p,'first'),m=completed(next.fixture);return recordSeriesMatch(next.progress,{matchId:'first',teamIds:m.teamIds,score:m.score,over:true,storyMatch:m});}
function playSpotlight(team,move=true,throwBall=true){const p=new StorySpotlight(team);p.start();let n=0;while(p.phase==='field'&&n++<1600){const s=p.defense;if(move&&s.moveEnabled){const a=s.players.find(p=>p.id===s.activeFielderId),x=s.fieldingTarget.x-a.point.x,y=s.fieldingTarget.y-a.point.y,d=Math.hypot(x,y);p.setFielderInput(d>1?x/d:0,d>1?y/d:0);}if(throwBall&&s.canThrow)p.throwTo('1B');p.step(.02);}assert.ok(n<1600);return p;}

test('a runner tagged out after a catch earns a second defensive out in the story and recap',()=>{
 let m=createMatch();
 m=applyOutcome(m,{kind:'groundout'}).match;
 m=applyOutcome(m,{kind:'triple'}).match;
 m=applyOutcome(m,{kind:'flyout',tagUp:{id:m.bases[2],safe:false}}).match;
 const progress=storyFocusProgress(m,'navy-stars','defense');
 assert.equal(progress.value,3);
 assert.equal(progress.complete,true);
 while(!m.over)m=applyOutcome(m,{kind:'groundout'}).match;
 const recap=storyGameSummary(m,'navy-stars','tag-play','defense');
 assert.equal(recap.fieldOuts,m.innings*3);
 assert.equal(recap.focus.value,recap.fieldOuts);
});
test('chapter focus counts actual fair contacts, different hitters and defensive outs',()=>{let m=createMatch();m=applyOutcome(m,{kind:'foul'}).match;assert.equal(storyFocusProgress(m,'coral-club','contact').value,0);m=applyOutcome(m,{kind:'single'}).match;m=applyOutcome(m,{kind:'single'}).match;assert.equal(storyFocusProgress(m,'coral-club','teamwork').value,2);assert.equal(storyFocusProgress(m,'coral-club','teamwork').complete,true);const copy=structuredClone(m);storyFocusProgress(m,'coral-club','contact');assert.deepEqual(m,copy);assert.equal(storyFocusProgress(m,'navy-stars','defense').value,0);assert.throws(()=>storyFocusProgress(m,'coral-club','fake'));});
test('focus selection locks to a prepared chapter and cannot change an already saved goal',()=>{let p=chooseStoryFocus(start(),{seriesId:'arc',focusId:'defense'});assert.equal(p.activeSeries.story.focus,'defense');p=prepareSeriesMatch(p,'one').progress;assert.throws(()=>chooseStoryFocus(p,{seriesId:'arc',focusId:'contact'}),/before starting/);assert.throws(()=>chooseStoryFocus(p,{seriesId:'wrong',focusId:'defense'}));});
test('finished focus credits once and preserves score, chapter and legacy saves',()=>{const p=afterGame('coral-club','defense'),r=p.activeSeries.story.recaps[0];assert.equal(r.focus.complete,true);assert.equal(r.focus.value,9);assert.ok(p.awards.includes('story-focus-defense'));assert.equal(p.activeSeries.games[0].score[0],0);const old=structuredClone(p);delete old.activeSeries.story.focus;delete old.activeSeries.story.recaps[0].focus;assert.doesNotThrow(()=>normalizeProgression(old));const forged=structuredClone(p);forged.activeSeries.story.recaps[0].focus.value=100;assert.throws(()=>normalizeProgression(forged),/goal/);});
test('each teammate episode uses the exact intended roster identity and can succeed through real controls',()=>{for(const team of['coral-club','navy-stars']){const p=playSpotlight(team);assert.equal(p.result.success,true);assert.equal(p.defense.fielderId,spotlightFor(team).actorId);assert.equal(p.defense.players.find(a=>a.id===p.defense.fielderId).throws,'L');assert.equal(p.defense.players.find(a=>a.id===p.defense.fielderId).gloveHand,'R');assert.equal(p.throwTo('1B'),false);assert.equal(p.setFielderInput(1,1),false);}});
test('idle or late fielding cannot award a free teammate challenge victory',()=>{assert.equal(playSpotlight('coral-club',false,false).result.success,false);assert.equal(playSpotlight('navy-stars',false,false).result.success,false);assert.equal(playSpotlight('coral-club',true,false).result.success,false);});
test('a grass tap moves the featured teammate and the landing target can finish the story play',()=>{
 for(const team of ['coral-club','navy-stars']){
  const p=new StorySpotlight(team);assert.equal(p.moveFielderTo({x:0,y:0}),false);p.start();
  const id=p.definition.actorId,start=p.defense.players.find(f=>f.id===id).point;
  const nearby={x:start.x+3,y:start.y};
  p.paused=true;assert.equal(p.moveFielderTo(nearby),false);p.paused=false;
  assert.ok(p.moveFielderTo(nearby));p.step(.05);
  assert.ok(p.defense.players.find(f=>f.id===id).point.x>start.x);
  assert.ok(p.moveFielderTo(p.defense.fieldingTarget));
  for(let i=0;i<900&&p.phase==='field';i++){
   if(p.defense.canThrow)p.throwTo('1B');
   p.step(.025);
  }
  assert.equal(p.result?.success,true);
 }
});
test('teammate episodes freeze on pause and reject illegal control and clock input',()=>{const p=new StorySpotlight('navy-stars');assert.equal(p.performFieldAction(),false);assert.equal(p.start(),true);p.setFielderInput(1,0);p.paused=true;const before=p.defense;p.step(1);assert.deepEqual(p.defense,before);assert.equal(p.setFielderInput(-1,0),false);assert.equal(p.performFieldAction(),false);assert.throws(()=>p.step(NaN));assert.throws(()=>p.step(-1));assert.throws(()=>new StorySpotlight('fake'));});
test('failed and successful episodes save separately without changing games, goals or pending fixtures',()=>{let p=afterGame(),next=prepareSeriesMatch(p,'next');p=next.progress;const games=structuredClone(p.activeSeries.games),recaps=structuredClone(p.activeSeries.story.recaps),before=storyChapter(p.activeSeries);p=recordStorySpotlight(p,{seriesId:'arc',attemptId:'miss',challengeId:'mia-corner',success:false});assert.ok(!p.awards.includes('story-spotlight-mia'));const request={seriesId:'arc',attemptId:'catch',challengeId:'mia-corner',success:true};p=recordStorySpotlight(p,request);assert.ok(p.awards.includes('story-spotlight-mia'));assert.deepEqual(recordStorySpotlight(p,request),p);assert.deepEqual(p.activeSeries.games,games);assert.deepEqual(p.activeSeries.story.recaps,recaps);assert.equal(p.activeSeries.pendingMatchId,'next');assert.equal(storyChapter(p.activeSeries).title,before.title);assert.equal(storyChapter(p.activeSeries).ownWins,before.ownWins);assert.match(storyChapter(p.activeSeries).lines.at(-1)[1],/trusted me/);assert.equal(p.activeSeries.story.spotlights.length,2);});
test('spotlight receipts reject wrong teams, mismatched stories, duplicate IDs and locked chapters',()=>{const request={seriesId:'arc',attemptId:'a',challengeId:'clara-read',success:true};assert.throws(()=>recordStorySpotlight(start('navy-stars'),request));const p=afterGame('navy-stars');assert.throws(()=>recordStorySpotlight(p,{...request,challengeId:'mia-corner'}));assert.throws(()=>recordStorySpotlight(p,{...request,seriesId:'old'}));const q=recordStorySpotlight(p,request),bad=structuredClone(q);bad.activeSeries.story.spotlights.push(bad.activeSeries.story.spotlights[0]);assert.throws(()=>normalizeProgression(bad),/spotlight/);});
test('a spotlight reward belongs to its originating profile and never inflates ordinary match records',()=>{const rows=new Map(),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v)};let id=0,store=createProfileStore(storage,()=> 'p'+(++id)),a=store.create('One');store.startSeries(a.id,{id:'arc',teamIds:['coral-club','navy-stars'],userTeamId:'coral-club',innings:3,story:true});const f=store.prepareSeriesMatch(a.id,'first'),m=completed(f);store.recordSeriesMatch(a.id,{matchId:f.matchId,teamIds:m.teamIds,score:m.score,over:true,storyMatch:m});const b=store.create('Two');store.recordStorySpotlight(a.id,{seriesId:'arc',attemptId:'one',challengeId:'mia-corner',success:true});assert.ok(!store.current.progression.awards.includes('story-spotlight-mia'));store=createProfileStore(storage);store.select(a.id);assert.ok(store.current.progression.awards.includes('story-spotlight-mia'));assert.equal(store.current.records.games,0);assert.equal(store.current.progression.activeSeries.games.length,1);store.select(b.id);assert.equal(store.current.progression.activeSeries,null);});
