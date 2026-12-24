import test from 'node:test';import assert from 'node:assert/strict';
import {createBattedBall,battedBallAt,groundImpactAge,planInterception} from './batted-ball.mjs';
import {FlightDefense} from './flight-defense.mjs';import {createMatch,applyOutcome,TEAMS} from './match-engine.mjs';
import {gameControls} from './game-controls.mjs';
import {defenseFeedback} from './game-help.mjs';
import {WALL_HEIGHT,liveBallPoint,liveFieldPose} from './live-field-art.mjs';
import {createDefensiveCameraTracker} from './scene-render.mjs';
import {fieldProject} from './field-camera.mjs';
import {liveRunnerPose} from './running-art.mjs';
const batter=TEAMS[0].players[0];
test('a runner can wait at first for a deep fly to drop, then take an extra base',()=>{
 for(const home of TEAMS){
  const match=createMatch({homeTeamId:home.id}),away=TEAMS.find(t=>t!==home);
  const p=new FlightDefense({teamId:home.id,batterId:away.players[0].id,contact:{quality:.75,launchAngle:48,direction:.7}}).enableManualFielding();
  p.step(p.runnerTime+.15);
  const atFirst=p.state.runners[0];
  assert.deepEqual(atFirst.point,{x:90/Math.sqrt(2),y:90/Math.sqrt(2)});
  assert.equal(liveRunnerPose(p.state,atFirst)?.action,'arrival');
  p.step(p.flight.landingTime-p.clock+.02);
  const rounding=p.state.runners[0];
  assert.equal(rounding.from,1);
  assert.ok(rounding.legStartAt>=p.flight.landingTime-1e-8);
  assert.ok(Math.hypot(rounding.point.x-atFirst.point.x,rounding.point.y-atFirst.point.y)<1);
  p.step(30);
  const {event}=applyOutcome(match,p.resolution);
  assert.ok(['double','triple'].includes(event.kind));
 }
});
test('a slide with the stick released follows the displayed target after a bounce',()=>{
 const p=new FlightDefense({teamId:'navy-stars',batterId:batter.id,contact:{quality:.75,launchAngle:28,direction:.35}}).enableManualFielding();
 p.step(p.flight.landingTime+.3);
 const {point}=p.manual,target=p.state.fieldingTarget;
 assert.ok(Math.hypot(target.x-p.manual.target.x,target.y-p.manual.target.y)>1);
 assert.ok(p.performFieldAction());
 const dx=target.x-point.x,dy=target.y-point.y,d=Math.hypot(dx,dy);
 assert.deepEqual(p.manual.action.direction,{x:dx/d,y:dy/d});
});
test('the leading runner gets the winning run when a deep hit brings two runners home',()=>{
 const match=createMatch({innings:1});match.half=1;
 const [hitter,first,second,third]=TEAMS[1].players;
 match.bases=[first.id,second.id,third.id];
 const p=new FlightDefense({teamId:TEAMS[0].id,batterId:hitter.id,bases:match.bases,contact:{quality:.8,launchAngle:28,direction:.35}});
 p.step(30);
 assert.deepEqual(p.resolution.runs,[third.id,second.id]);
 const result=applyOutcome(match,p.resolution);
 assert.equal(result.event.walkOff,true);assert.equal(result.event.runs,1);
 assert.equal(result.match.stats[third.id].r,1);assert.equal(result.match.stats[second.id].r,0);
});
test('a playable gap drive can become a double, a triple, or a single with a tag out',()=>{
 for(const home of TEAMS)for(const choice of ['hold','tag','late-pickup']){
  const away=TEAMS.find(t=>t!==home),id=away.players[0].id;
  const match=createMatch({homeTeamId:home.id});
  const p=new FlightDefense({teamId:home.id,batterId:id,contact:{quality:.8,launchAngle:28,direction:.35}});
  if(choice==='late-pickup')p.enableManualFielding();
  let last={x:0,y:0},tagged=false;
  while(!p.finished){
   const s=p.step(.025),r=s.runners[0];
   assert.ok(Math.hypot(r.point.x-last.x,r.point.y-last.y)<1,'continuous travel around the bag');
   assert.equal(r.to-r.from,1);last=r.point;
   if(choice==='tag'&&r.to===2&&p.canThrow&&!p.throw){assert.equal(s.throwOptions.find(o=>o.base==='2B').tagRequired,true);p.throwTo('2B');}
   if(choice==='tag'&&p.tagOptions.length)tagged=p.tagRunner();
  }
  const {match:result,event}=applyOutcome(match,p.resolution);
  assert.equal(result.hits[0],1);assert.equal(result.stats[id].h,1);
  if(choice==='tag'){assert.equal(tagged,true);assert.equal(result.outs,1);assert.equal(event.kind,'single');assert.equal(event.retired[0].force,false);}
  else{const base=choice==='hold'?2:3;assert.equal(result.bases[base-1],id);assert.equal(event.kind,base===2?'double':'triple');}
 }
});
const options=contact=>({teamId:'navy-stars',batterId:batter.id,bases:[null,null,null],outs:0,contact});
test('a home run follows the free ball past the fence through the final call',()=>{
 for(const direction of [-.6,0,.6]){
  const p=new FlightDefense(options({quality:1,launchAngle:35,direction}));
  const wall=p.flight.wallTime;
  for(const t of [wall-.02,wall,wall+.02,wall+.55,p.finishAt]){
   p.step(t-p.clock);
   const s=p.state,ground=fieldProject(s.ball);
   assert.equal(s.ballOwnerId,null);assert.equal(s.possession,'free');
   assert.deepEqual(s.ball,battedBallAt(p.flight,p.clock));
   const visible=liveBallPoint(s,new Map());
   assert.equal(visible.x,ground.x);
   assert.ok(visible.y<ground.y-WALL_HEIGHT,'The home run clears the painted rail and stays in the seats');
   assert.equal(s.canTag,false);assert.equal(s.canThrow,false);
   assert.equal(defenseFeedback(s).possession,p.clock>=wall?'Over the fence':'Ball in play');
  }
 }
});
test('a ball below the top of the wall changes from a diving catch to a playable rebound',()=>{
 const p=new FlightDefense(options({quality:1,launchAngle:18.2,direction:0})).enableManualFielding();
 const wall=p.flight.wallTime;assert.ok(wall>0&&wall<p.flight.landingTime&&!p.plan.homeRun);
 p.step(wall-.01);assert.equal(p.state.fieldActionLabel,'DIVE');
 p.step(.011);const s=p.state;assert.equal(s.phase,'approach');assert.equal(s.airCatch,false);
 const point=liveBallPoint(s,new Map()),base=fieldProject(s.ball);
 assert.ok(point.y>base.y-WALL_HEIGHT&&point.y<base.y,'A rebound hits the face of the wall');
 assert.equal(gameControls({phase:'field',userBatting:false,defense:s}).fieldActionLabel,'SLIDE');
 assert.equal(p.performFieldAction(),true);assert.equal(p.manual.action.kind,'slide');
});
test('contact angle and quality affect flight without a random hit-type assignment',()=>{
 const ground=createBattedBall({quality:.7,verticalOffset:.5},batter),fly=createBattedBall({quality:.7,verticalOffset:-.5},batter),weak=createBattedBall({quality:.2,verticalOffset:-.5},batter);
 assert.ok(ground.ground);assert.ok(!fly.ground);assert.ok(fly.speed>weak.speed);assert.ok(fly.landingTime>ground.landingTime);assert.ok(battedBallAt(fly,1).z>8);
 assert.deepEqual(createBattedBall({quality:.7,verticalOffset:-.5},batter),fly);
});
test('opposite batting hands pull in opposite directions and wall clearance requires height',()=>{
 const r=createBattedBall({quality:1,timingMs:-60,launchAngle:35},batter),l=createBattedBall({quality:1,timingMs:-60,launchAngle:35},{...batter,bats:'L'});
 assert.equal(r.direction,-l.direction);assert.ok(battedBallAt(r,1).x<0);assert.ok(battedBallAt(l,1).x>0);assert.ok(r.homeRun);assert.ok(battedBallAt(r,r.wallTime).z>8);
 const low=createBattedBall({quality:1,launchAngle:8},batter);assert.equal(low.homeRun,false);
});
test('fielders intercept ground balls along the path rather than waiting at their final roll distance',()=>{
 const f=createBattedBall({quality:.8,launchAngle:-4},batter),p=planInterception(f,TEAMS[1].players);
 assert.ok(p.time<f.rollTime);assert.ok(Math.hypot(p.point.x,p.point.y)<f.rollRange);assert.equal(p.airCatch,false);
});
test('a reachable fly retires the batter once and holds occupied bases',()=>{
 const m=createMatch({innings:1});m.bases[0]=TEAMS[0].players[1].id;const p=new FlightDefense({...options({quality:.6,launchAngle:40,direction:0}),bases:m.bases});
 assert.equal(p.plan.airCatch,true);const before=p.state;assert.deepEqual(before.runners.find(r=>r.from===1).point,{x:90/Math.sqrt(2),y:90/Math.sqrt(2)});
 const held=before.runners.find(r=>r.from===1);
 assert.equal(held.to,held.from);assert.deepEqual(liveRunnerPose(before,held),liveRunnerPose({...before,clock:.25},held));
 assert.ok(liveRunnerPose(before,held),'held runner has a planted figure');
 while(!p.finished)p.step(.01);assert.equal(p.state.possession,'fielding-glove');assert.equal(p.state.ballOwnerId,p.fielder.id);assert.equal(p.state.playOuts,1);assert.equal(p.throwTo('1B'),false);
 const result=applyOutcome(m,p.resolution);assert.equal(result.match.outs,1);assert.deepEqual(result.match.bases,m.bases);assert.equal(result.event.kind,'flyout');
});
test('a caught third out ends the half without awarding runs; home runs score all occupied bases',()=>{
 const m=createMatch({innings:1});m.outs=2;m.bases=[TEAMS[0].players[1].id,TEAMS[0].players[2].id,TEAMS[0].players[3].id];
 const caught=new FlightDefense({...options({quality:.6,launchAngle:40,direction:0}),bases:m.bases,outs:2});while(!caught.finished)caught.step(.03);const a=applyOutcome(m,caught.resolution);assert.equal(a.match.half,1);assert.deepEqual(a.match.score,[0,0]);
 const hr=new FlightDefense({...options({quality:1,launchAngle:35,direction:0}),bases:m.bases,outs:2});assert.equal(hr.plan.homeRun,true);assert.equal(hr.state.call,null);while(!hr.finished)hr.step(.03);assert.equal(hr.state.call,'homerun');const b=applyOutcome(m,hr.resolution);assert.equal(b.match.score[0],4);assert.equal(b.match.outs,2);assert.equal(b.match.stats[batter.id].rbi,4);
});
test('a low line drive can fall safely and still resolve through manual defensive throws',()=>{
 let found;for(const direction of [-.7,-.4,0,.4,.7])for(const quality of [.4,.6,.8]){const p=new FlightDefense(options({quality,launchAngle:16,direction}));if(!p.plan.airCatch&&!p.plan.homeRun)found=p;}
 assert.ok(found);while(!found.finished){if(found.canThrow)found.throwTo(found.recommendation);found.step(.02);}assert.equal(found.resolution.kind,'defensiveplay');assert.ok(found.state.ballOwnerId);
});

test('a grounder leaves the bat, contacts the turf, skips lower each time and rolls',()=>{
 const flight=createBattedBall({quality:.6,launchAngle:-5},batter);
 assert.equal(battedBallAt(flight,0).z,3);
 for(const time of [.18,.52,.76,.92]){
  assert.equal(battedBallAt(flight,time).z,0);
  assert.equal(groundImpactAge(time),0);
 }
 const heights=[.35,.64,.84,1.1].map(t=>battedBallAt(flight,t).z);
 assert.ok(heights.every((h,i)=>!i||h<heights[i-1]));
});
test('a fly has a visible apex above the landing spot and a liner tracks close to its ground path',()=>{
 for(const direction of [-.45,0,.45]){
  for(const angle of [14,42]){
   const flight=createBattedBall({quality:.5,launchAngle:angle,direction},batter);
   const time=flight.vz/32.174,ball=battedBallAt(flight,time);
   const point=liveBallPoint({ball,battedFlight:flight,possession:'free'},new Map());
   const shadow=fieldProject(ball),landing=fieldProject(battedBallAt(flight,flight.landingTime));
   assert.equal(point.x,shadow.x);
   if(angle===42)assert.ok(point.y<landing.y-100);
   else assert.ok(shadow.y-point.y<25);
  }
 }
});

test('low liners stay off the turf until a late catch and missed liners meet the grass',()=>{
 for(const [angle,quality] of [[9,.55],[12,.77]]){
  const play=new FlightDefense(options({quality,launchAngle:angle,direction:.15})).enableManualFielding();
  play.trackFieldingTarget();
  let previous;
  for(let i=0;i<200;i++){
   const s=play.step(1/60),actor=s.players.find(p=>p.id===s.fielderId);
   const ball=liveBallPoint(s,new Map([[actor.id,liveFieldPose(s,actor)]]));
   if(s.phase==='caught'){
    assert.ok(Math.abs(ball.y-previous.y)<25,'No last-frame hop up from the grass');
    break;
   }
   assert.equal(s.phase,'airborne');
   assert.ok(fieldProject(s.ball).y-ball.y>20,'Maintain visible clearance until possession');
   previous=ball;
  }
  assert.equal(play.state.phase,'caught');
 }
 const miss=new FlightDefense(options({quality:.55,launchAngle:9,direction:.15})).enableManualFielding();
 miss.moveFielderTo({x:-150,y:15});
 miss.step(miss.flight.landingTime+1e-6);
 const s=miss.state;
 assert.equal(s.phase,'approach');
 assert.ok(Math.abs(liveBallPoint(s,new Map()).y-fieldProject(s.ball).y)<.01);
});
test('popup tracking has one apex through the last zoom on both sides of the ball',()=>{
 for(const manual of [true,false])for(const [launchAngle,quality] of [[25,.5],[57,.2],[65,.12]]){
  const play=new FlightDefense(options({quality,launchAngle,direction:.15}));
  if(manual){play.enableManualFielding();play.trackFieldingTarget();}
  const tracker=createDefensiveCameraTracker(),ys=[];
  play.step(.16);
  while(play.state.phase==='airborne'){
   const s={...play.state,followAction:true,throwTargets:manual};
   const actor=s.players.find(p=>p.id===s.fielderId);
   const b=liveBallPoint(s,new Map([[actor.id,liveFieldPose(s,actor)]])),camera=tracker.sample(s,b);
   assert.ok(b.y<fieldProject(s.ball).y-20);
   ys.push((b.y-camera.y)/camera.height);
   play.step(1/60);
  }
  assert.equal(play.state.phase,'caught');
  const peak=ys.indexOf(Math.min(...ys));
  assert.ok(peak>0&&peak<ys.length-1);
  for(let i=1;i<ys.length;i++)assert.ok(i<=peak?ys[i]<=ys[i-1]+1e-8:ys[i]>=ys[i-1]-1e-8);
 }
});
test('a tracked liner travels straight from the bat into the glove in both camera settings',()=>{
 for(const reducedMotion of [false,true]){
  const play=new FlightDefense({teamId:'navy-stars',batterId:'coral-club-emma',runnerTime:4.5,
   contact:{quality:.54,launchAngle:15,direction:.15}}).enableManualFielding();
  play.trackFieldingTarget();
  const tracker=createDefensiveCameraTracker(),points=[];
  let lastScreenY=Infinity;
  while(play.clock<play.flight.landingTime){
   const state={...play.state,followAction:true,throwTargets:true,reducedMotion};
   const actor=state.players.find(p=>p.id===state.fielderId);
   const ball=liveBallPoint(state,new Map([[actor.id,liveFieldPose(state,actor)]]));
   if(state.possession!=='free'){
    assert.equal(state.airCatch,true);
    assert.ok(Math.hypot(ball.x-points.at(-1).x,ball.y-points.at(-1).y)<5,'ball enters glove continuously');
    break;
   }
   const camera=tracker.sample(state,ball),screenY=(ball.y-camera.y)/camera.height;
   assert.ok(screenY<=lastScreenY+1e-6,'camera cannot reverse the airborne liner on screen');
   lastScreenY=screenY;points.push(ball);play.step(1/60);
  }
  assert.ok(play.state.airCatch);assert.ok(points.length>60);
  const first=points[0],last=points.at(-1),dx=last.x-first.x,dy=last.y-first.y;
  for(const p of points)assert.ok(Math.abs(dx*(p.y-first.y)-dy*(p.x-first.x))/Math.hypot(dx,dy)<.01);
 }
});
