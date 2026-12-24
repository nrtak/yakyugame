import test from 'node:test';
import assert from 'node:assert/strict';
import {GroundDefense} from './defense-play.mjs';
import {FlightDefense} from './flight-defense.mjs';
import {TEAMS} from './rosters.mjs';
import {liveFieldPose,liveBallPoint,poseGround,poseLandmark,fieldBallRadius,fieldIdentityPose,identityHeight} from './live-field-art.mjs';
import {gameControls} from './game-controls.mjs';
import {BASE_POINTS} from './defense-play.mjs';
import {approvedFieldPose} from './field-atlas.mjs';
import {rigDefenseSettings} from './rig-defense-settings.mjs';
const clubs=TEAMS.map(t=>({teamId:t.id,batterId:TEAMS.find(o=>o!==t).players[0].id,...rigDefenseSettings(t.id)}));
const poses=s=>new Map(s.players.map(p=>[p.id,liveFieldPose(s,p)]).filter(([,f])=>f));
test('outfield wall projection stops at pickup for both the return throw and relay',()=>{
 for(const club of clubs){
  const runner=TEAMS.find(t=>t.id!==club.teamId).players[2].id;
  const play=new FlightDefense({...club,runnerTime:10,bases:[runner,null,null],runnerTimes:{[runner]:11},
   contact:{quality:1,launchAngle:18.2,direction:0}});
  assert.ok(play.flight.wallTime>0&&!play.plan.homeRun&&!play.plan.airCatch);
  play.step(play.collectAt+.01);
  for(const base of ['1B','2B']){
   assert.ok(play.throwTo(base));
   for(const q of [.002,.5,.999]){
    const s=play.step(play.throw.releaseAt+q*play.throw.flight-play.clock),frames=poses(s);
    assert.equal(s.phase,'throw');
    assert.deepEqual(liveBallPoint(s,frames),liveBallPoint({...s,battedFlight:null},frames));
   }
   play.step(play.throw.controlAt+.24-play.clock);
  }
 }
});
test('early relay selections finish the catch and reach release on the committed clock',()=>{
 for(const club of clubs)for(const pivot of [false,true]){
  const runner=TEAMS.find(t=>t.id!==club.teamId).players[2].id;
  const play=new GroundDefense({...club,runnerTime:10,bases:[runner,null,null],runnerTimes:{[runner]:11},
   target:pivot?{x:60,y:78}:{x:-32,y:109},ballTravel:pivot?2.3:1.1});
  play.step(play.collectAt+.01);
  assert.ok(play.throwTo(pivot?'2B':'1B'));
  const held=play.step(play.throw.controlAt+.085-play.clock);
  const id=held.ballOwnerId,atCatch=liveBallPoint(held,poses(held));
  assert.ok(play.throwTo(pivot?'1B':'2B'));
  const queued=play.state,frames=poses(queued);
  assert.equal(frames.get(id).action,'secure');
  assert.deepEqual(liveBallPoint(queued,frames),atCatch);
  const release=play.throw.releaseAt;
  for(const [remaining,action] of [[.68,'extract'],[.45,'turn'],[.001,'throw'],[-.2,'follow']]){
   const s=play.step(release-remaining-play.clock),pose=poses(s).get(id);
   assert.equal(pose.source,pivot?'shared-3d-second-pivot':'shared-3d-field-relay');
   assert.equal(pose.action,action);
   assert.equal(s.phase,remaining>0?'transfer':'throw');
   assert.equal(s.throwReleaseAt,release);
  }
  play.step(12);
  assert.equal(play.retired.length,pivot?2:1);
 }
});
test('forced runners wait for a manual catch without jumping back from the next base',()=>{
 for(const club of clubs)for(const occupied of [1,2])for(const caught of [true,false]){
  const lineup=TEAMS.find(t=>t.id!==club.teamId).players;
  const bases=[lineup[1].id,occupied===2?lineup[2].id:null,null];
  const p=new FlightDefense({...club,bases,outs:1,tagUpSide:'cpu',contact:{quality:.54,direction:0,launchAngle:38}}).enableManualFielding();
  if(caught)p.trackFieldingTarget();
  else p.moveFielderTo({x:-200,y:10});
  p.step(p.flight.catchReachAt-.05);
  const offense={phase:'field',userBatting:true};
  assert.equal(gameControls(offense,p.state).heading,'BALL IN PLAY');
  for(const r of p.state.runners.slice(1)){
   assert.deepEqual(r.point,BASE_POINTS[r.from+'B']);
   assert.equal(r.from,r.to);
  }
  p.step(p.flight.landingTime-p.clock+.02);
  for(const r of p.state.runners.slice(1)){
   const start=BASE_POINTS[r.from+'B'];
   const distance=Math.hypot(r.point.x-start.x,r.point.y-start.y);
   if(caught)assert.equal(distance,0);
   else{
    assert.ok(distance>0&&distance<1);
    assert.equal(p.activeForces[r.to+'B'],r.id);
   }
  }
  if(caught)assert.equal(gameControls(offense,p.state).heading,'BALL CAUGHT');
  p.step(30);
  assert.equal(p.resolution.kind,caught?'flyout':'defensiveplay');
 }
});
test('two outs, a steal in progress and ground balls keep the runner moving on contact',()=>{
 for(const club of clubs)for(const kind of ['two outs','steal','grounder']){
  const id=TEAMS.find(t=>t.id!==club.teamId).players[1].id;
  const p=new FlightDefense({...club,bases:[id,null,null],outs:kind==='two outs'?2:0,
   ...(kind==='steal'?{runnerAdvances:{[id]:2},runnerStarts:{[id]:.4}}:{}),
   contact:{quality:.54,direction:0,launchAngle:kind==='grounder'?0:38}}).enableManualFielding();
  p.step(.25);
  const runner=p.state.runners[1];
  assert.equal(runner.to,2);
  assert.ok(runner.point.y>BASE_POINTS['1B'].y);
 }
});
test('deep throws to every base reach the same glove on both sides of the catch',()=>{
 for(const club of clubs)for(const base of ['1B','2B','3B','HOME']){
  const p=new GroundDefense({...club,target:{x:60,y:197},runnerTime:9,ballTravel:3});
  p.step(p.collectAt+.01);assert.ok(p.throwTo(base));
  p.step(p.throw.catchAt-p.clock-.0001);
  const before=p.state,arrival=liveBallPoint({...before,throwProgress:1},poses(before));
  p.step(.0002);
  const after=p.state,frames=poses(after),held=liveBallPoint(after,frames);
  assert.ok(Math.hypot(held.x-arrival.x,held.y-arrival.y)<.01,club.teamId+' '+base);
  const receiver=after.players.find(player=>player.id===after.ballOwnerId);
  const neutral=fieldIdentityPose(receiver);
  const pose=frames.get(receiver.id)??{...neutral,scale:identityHeight(receiver)/neutral.rect[3]};
  assert.deepEqual(held,poseLandmark(pose,poseGround(pose,receiver)));
 }
});
test('a fast grounder can split the infield while a manual chase keeps the near-side intercept and coverage',()=>{
 for(const club of clubs){
  const play=new FlightDefense({...club,contact:{quality:.65,direction:-.65,launchAngle:0}});
  assert.equal(play.fielder.id,play.plan.fielderId);
  assert.equal(play.fielder.position,'LF');
  play.enableManualFielding();
  assert.equal(play.fielder.position,'3B');
  assert.equal(play.coverage['3B'].position,'SS');
  assert.equal(new Set([play.fielder,...Object.values(play.coverage)]).size,5);
  assert.equal(play.players.find(p=>p.position==='LF').role,'backup');
  play.trackFieldingTarget();play.step(play.plan.time+.25);
  assert.ok(Number.isFinite(play.touchAt));
 }
});
test('both shortstops raise the ball in their glove between pickup and transfer',()=>{
 for(const club of clubs){
  const play=new GroundDefense({...club,target:{x:-35,y:117},ballTravel:1.7});
  const points=[];
  for(const t of [play.touchAt+.01,play.touchAt+.11,play.collectAt+.01]){
   play.step(t-play.clock);const s=play.state,map=poses(s),f=map.get(s.fielderId);
   const p=s.players.find(a=>a.id===s.fielderId);
   assert.equal(p.position,'SS');assert.equal(f.action,['gather','secure','transfer'][points.length]);
   const b=liveBallPoint(s,map);
   assert.deepEqual(b,poseLandmark(f,poseGround(f,p)));
   if(points.length<2)assert.ok(fieldBallRadius(s,map,b,4.5)<3);
   points.push(b.y);
  }
  assert.ok(points[0]>points[1]&&points[1]>points[2]);
  assert.ok(Math.max(points[0]-points[1],points[1]-points[2])<50);
 }
});
test('returns from both outfield gaps end at the correct first baseman’s pocket and stay there',()=>{
 for(const club of clubs)for(const x of [15,95]){
  const play=new GroundDefense({...club,target:{x,y:201},ballTravel:3,runnerTime:7});
  play.step(play.collectAt+.01);assert.ok(play.throwTo('1B'));
  play.step(play.throw.catchAt-play.clock-.01);
  const s=play.state,flight=poses(s),arrive=liveBallPoint({...s,throwProgress:1},flight);
  const receiver=s.players.find(p=>p.id===s.throwToId),f=flight.get(receiver.id);
  assert.equal(f.source,'outfield-return-ready');assert.ok(f.pocketBehindBody);
  assert.equal(f.gloveHand,receiver.gloveHand);
  assert.equal(f.camera,x>60?'home-first':'first-second');
  assert.equal(liveFieldPose(s,{...receiver,throws:'wrong'}),null);
  play.step(.02);const after=play.state;
  const caught=liveBallPoint(after,poses(after));
  assert.ok(Math.hypot(arrive.x-caught.x,arrive.y-caught.y)<.001);
  assert.ok(fieldBallRadius(after,poses(after),caught,4.5)<3);
 }
});
test('late fly-ball approaches keep the ball on a continuous path when the glove opens',()=>{
 for(const club of clubs){
  const p=TEAMS.find(t=>t.id===club.teamId).players.find(p=>p.position==='SS');
  const at=t=>{
   const player={...p,point:{x:-30,y:110},motion:{x:1,y:-1},moving:true,motionStartAt:0,motionEndAt:2};
   const s={teamId:club.teamId,phase:'airborne',possession:'free',airCatch:true,clock:t,catchAt:2,catchHeight:7,
    flightType:'Fly ball',battedFlight:{angle:36},players:[player],fielderId:p.id,ball:{...player.point,z:7+20*(2-t)}};
   return liveBallPoint(s,poses(s));
  };
  const a=at(1.909),b=at(1.911);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<2);
 }
});
test('the wide front sheets retain the edge cleats and mask the next row',()=>{
 for(const id of ['navy-stars-emma','coral-club-lily']){
  const ready=approvedFieldPose(id,'R','ready'),gather=approvedFieldPose(id,'R','gather');
  assert.ok(ready.rect[0]+ready.rect[2]>=431&&gather.rect[0]+gather.rect[2]>=433);
  for(const action of ['transfer','throw']){
   const {rect,mask}=approvedFieldPose(id,'R',action);
   assert.ok(rect[1]>410&&rect[1]+rect[3]>832);
   assert.ok(mask.some(([x,y])=>x>530&&y===rect[1]+rect[3]));
  }
 }
});

import {InningController} from './inning-controller.mjs';
import {storyMoment} from './rivalry-story.mjs';
import {effectForEvent} from './game-effects.mjs';
import {defenseFeedback} from './game-help.mjs';
test('a live line out has one identity across the field, scoring and Story Mode',()=>{
 const game=new InningController();
 game.beginFlight({quality:.84,launchAngle:16,direction:0});
 game.step(game.pending.plan.time+.02);
 assert.equal(defenseFeedback(game.defenseState).call,'LINE OUT');
 const event=game.step(10);
 assert.equal(event.title,'Emma lines out');
 const saved=game.match.log.at(-1);
 assert.equal(saved.flightType,'Line drive');
 assert.equal(effectForEvent(event),null);
 assert.equal(storyMoment(saved,'navy-stars',1).play,'Line drive caught');
});
test('a timed dive by Clara earns the catch effect and a personal highlight',()=>{
 const game=new InningController();
 game.beginFlight({quality:.5,direction:.1,launchAngle:28},{manualFielding:true});
 const {target,point}=game.pending.manual;
 game.step((Math.hypot(target.x-point.x,target.y-point.y)-11)/24);
 assert.ok(game.performFieldAction());
 const event=game.step(20);
 assert.equal(effectForEvent(event),'divingCatch');
 const moment=storyMoment(game.match.log.at(-1),'navy-stars',1);
 assert.equal(moment.play,'Diving catch');assert.equal(moment.actorId,'navy-stars-mia');
 assert.equal(effectForEvent({kind:'single',pickupAction:'dive'}),'single');
});
test('a catch and tag at the plate credit both players and name the catcher in the recap',()=>{
 const game=new InningController();game.match.bases[2]='coral-club-emi';
 game.beginFlight({quality:.4,direction:0,launchAngle:38},{tagUpSide:'user'});
 game.step(game.pending.plan.time+.03);
 assert.ok(game.pending.sendHome());
 game.step(.56);assert.ok(game.throwTo('HOME'));
 const e=game.step(10);
 assert.equal(e.playType,'doubleplay');
 assert.equal(e.putouts.length,2);assert.equal(e.putouts[1],'navy-stars-lily');
 const moment=storyMoment(game.match.log.at(-1),'navy-stars',1);
 assert.equal(moment.actorId,'navy-stars-lily');
 assert.equal(moment.play,'Double play at home');
});
