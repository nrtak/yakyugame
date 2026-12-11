import test from'node:test';import assert from'node:assert/strict';
import{GroundDefense}from'./defense-play.mjs';import{FlightDefense}from'./flight-defense.mjs';import{DeviceGame}from'./device-game.mjs';import{fieldDirectionFromScreen,fieldTargetPosition}from'./defense-controls.mjs';import{fieldProject}from'./field-camera.mjs';import{captureMatchCheckpoint,resumeMatchCheckpoint}from'./match-save.mjs';
import{fieldLocomotionPose}from'./field-motion.mjs';
import {fieldPointAtTouch,fieldPlayerAtTouch} from './defense-controls.mjs';
const options={teamId:'navy-stars',batterId:'coral-club-emma',target:{x:-40,y:115}};
test('a steering turn carries momentum and travels the same curve at 30 and 60 Hz',()=>{
 const endpoints=[];
 for(const hz of [30,60]){
  const play=new GroundDefense(options).enableManualFielding();
  play.setFielderInput(1,0);play.step(.1);
  const start={...play.manual.point};
  play.setFielderInput(0,1);play.step(1/hz);
  assert.ok(play.manual.point.x>start.x&&play.manual.point.y>start.y);
  for(let i=1;i<hz/2;i++)play.step(1/hz);
  endpoints.push({...play.manual.point});
 }
 assert.ok(Math.hypot(endpoints[0].x-endpoints[1].x,endpoints[0].y-endpoints[1].y)<1e-7);
});
test('a covering defender eases into the route and brakes at the scheduled bag arrival',()=>{
 const play=new GroundDefense(options).enableManualFielding();
 const p=play.players.find(x=>x.role==='cover'&&x.arriveAt>1);
 const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const first=gap(play.playerPoint(p,.01),play.playerPoint(p,.04));
 const middle=gap(play.playerPoint(p,.5),play.playerPoint(p,.53));
 const last=gap(play.playerPoint(p,p.arriveAt-.03),play.playerPoint(p,p.arriveAt));
 assert.ok(first<middle/2&&last<middle/2);
 assert.ok(gap(play.playerPoint(p,p.arriveAt),p.destination)<1e-8);
});
test('a grass tap through a zoomed field camera moves the fielder to that point and stops',()=>{
 const play=new GroundDefense(options).enableManualFielding();
 const start={...play.manual.point},dest={x:start.x+3,y:start.y};
 const q=fieldProject(dest),camera={x:q.x-120,y:q.y-80,width:480,viewHeight:760};
 const rect={left:47,top:12,width:672,height:402};
 const x=rect.left+(q.x-camera.x)/camera.width*rect.width;
 const y=rect.top+(q.y-camera.y)/camera.width*1600/960*rect.height;
 const point=fieldPointAtTouch(camera,rect,x,y);
 assert.ok(Math.hypot(point.x-dest.x,point.y-dest.y)<1e-7);
 assert.equal(fieldPointAtTouch(camera,rect,x,rect.top+rect.height),null);
 assert.equal(play.moveFielderTo(point),true);
 assert.deepEqual(play.state.moveTarget,point);
 play.step(.15);assert.ok(Math.hypot(play.manual.point.x-dest.x,play.manual.point.y-dest.y)<1e-7);
 assert.equal(play.state.moveTarget,null);assert.equal(play.state.trackingTarget,false);
 play.step(.2);assert.deepEqual(play.manual.point,point);
 play.moveFielderTo({x:start.x-4,y:start.y});play.trackFieldingTarget();
 assert.equal(play.state.moveTarget,null);assert.equal(play.state.trackingTarget,true);
});
test('a match starts the chase and switching a defender preserves positions and base coverage',()=>{
 for(const teamId of ['navy-stars','coral-club']){
  const game=new DeviceGame({teamId,homeTeamId:teamId,manualFielding:true});
  game.start();game.beginFair({quality:.6,launchAngle:40,direction:0});
  const play=game.inning.pending,original=play.fielder,receiver=play.coverage['2B'];
  assert.equal(game.defense.trackingTarget,true);
  game.step(.2);
  const before=play.playerPoint(original),receiverPoint=play.playerPoint(receiver);
  assert.equal(game.selectFielder(receiver.id),true);
  assert.deepEqual(play.playerPoint(receiver),receiverPoint);
  assert.deepEqual(play.playerPoint(original),before);
  assert.equal(play.coverage['2B'].id,original.id);
  assert.equal(game.defense.activeFielderId,receiver.id);
  game.pause();assert.equal(game.selectFielder(original.id),false);game.resume();
  game.step(.05);assert.ok(Math.hypot(play.manual.point.x-receiverPoint.x,play.manual.point.y-receiverPoint.y)<=1.21);
  game.setFielderInput(1,0);assert.equal(game.defense.trackingTarget,false);
  assert.equal(game.selectFielder('missing'),false);
  play.manualTouch(play.clock,play.manual.point);
  assert.equal(game.selectFielder(original.id),false);
 }
});
test('pause freezes a tapped chase and resume continues toward the same target',()=>{
 const game=new DeviceGame({teamId:'navy-stars',homeTeamId:'navy-stars',manualFielding:true});
 game.start();game.beginFair({quality:.5,launchAngle:40,direction:0});
 assert.equal(game.trackFieldingTarget(),true);game.step(.05);
 const location=()=>game.defense.players.find(p=>p.id===game.defense.activeFielderId).point;
 const before=location();game.pause();game.step(1);assert.deepEqual(location(),before);
 game.resume();assert.equal(game.defense.trackingTarget,true);
 game.step(.05);assert.notDeepEqual(location(),before);
});
test('a tap guides the chosen defender to the intercept at running speed; steering takes over immediately',()=>{
 for(const teamId of ['coral-club','navy-stars']){
  const batterId=teamId==='coral-club'?'navy-stars-ryan':'coral-club-emma';
  for(const [direction,angle,position] of [[-.65,0,'3B'],[0,40,'CF']]){
   const play=new FlightDefense({teamId,batterId,contact:{quality:.65,launchAngle:angle,direction}}).enableManualFielding();
   assert.equal(play.fielder.position,position);
   assert.equal(play.state.trackingTarget,false);assert.equal(play.trackFieldingTarget(),true);
   const start={...play.manual.point};play.step(.05);
   assert.ok(Math.abs(Math.hypot(start.x-play.manual.point.x,start.y-play.manual.point.y)-1.2)<1e-6);
   play.setFielderInput(0,0);const hold={...play.manual.point};play.step(.05);
   assert.deepEqual(play.manual.point,hold);assert.equal(play.state.trackingTarget,false);
   play.trackFieldingTarget();
   for(let tick=0;tick<600&&play.state.moveEnabled;tick++)play.step(.02);
   assert.ok(Number.isFinite(play.touchAt));assert.equal(play.state.trackingTarget,false);
   assert.equal(play.trackFieldingTarget(),false);
   if(angle){assert.ok(play.state.airCatch);}
   else{play.step(.2);assert.ok(play.throwTo('1B'));}
  }
 }
});
function chase(play){const s=play.state,p=s.players.find(p=>p.id===s.activeFielderId),target=s.fieldingTarget;if(s.moveEnabled){const x=target.x-p.point.x,y=target.y-p.point.y,length=Math.hypot(x,y);play.setFielderInput(length>1?x/length:0,length>1?y/length:0);}play.step(.02);}
test('manual fielding does not move the selected player or award possession without reaching the ball',()=>{
 const p=new GroundDefense(options).enableManualFielding(),initial=p.playerPoint(p.fielder);p.step(4);
 assert.deepEqual(p.playerPoint(p.fielder),initial);assert.equal(p.state.ballOwnerId,null);assert.equal(p.canThrow,false);assert.ok(p.players.filter(x=>x.role==='cover').some(x=>Math.hypot(p.playerPoint(x).x-x.start.x,p.playerPoint(x).y-x.start.y)>1));
 p.step(20);assert.equal(p.finished,true);assert.equal(p.resolution.retired.length,0);assert.match(p.resolution.detail,/not secured/);
});
test('steering reaches a grounder, gathers it, then allows a legal base throw',()=>{
 const p=new GroundDefense(options).enableManualFielding();let ticks=0;while(!p.canThrow&&ticks++<600)chase(p);
 assert.ok(ticks<600);assert.equal(p.state.ballOwnerId,p.fielder.id);assert.equal(p.state.moveEnabled,false);assert.equal(p.setFielderInput(1,0),false);assert.equal(p.throwTo('1B'),true);assert.equal(p.canThrow,false);
 while(!p.finished)p.step(.02);assert.ok(p.resolution.retired.length===1);assert.equal(p.state.throwToId,p.coverage['1B'].id);
});
test('center-field fly selects CF, shows landing area and catches only after user positioning',()=>{
 const o={...options,contact:{quality:.5,launchAngle:40,direction:0}},p=new FlightDefense(o).enableManualFielding();assert.equal(p.fielder.position,'CF');assert.ok(p.state.fieldingTarget.y>200);let ticks=0;
 while(!p.finished&&ticks++<900)chase(p);assert.ok(ticks<900);assert.equal(p.resolution.kind,'flyout');assert.ok(p.touchAt<p.flight.landingTime);
 const miss=new FlightDefense(o).enableManualFielding();miss.setFielderInput(0,1);while(!miss.finished)miss.step(.02);assert.notEqual(miss.resolution.kind,'flyout');assert.equal(miss.state.airCatch,false);assert.equal(miss.resolution.retired.length,0);
});
test('movement stays bounded, analog speed cannot be boosted and invalid input is rejected',()=>{
 const p=new GroundDefense(options).enableManualFielding(),before=p.playerPoint(p.fielder);assert.equal(p.setFielderInput(NaN,1),false);p.setFielderInput(100,100);p.step(1);const after=p.playerPoint(p.fielder);assert.ok(Math.abs(Math.hypot(after.x-before.x,after.y-before.y)-24)<1e-6);p.step(50);assert.ok(Math.hypot(p.manual.point.x,p.manual.point.y)<=330.001);
});
test('manual input is user-defense only, pauses safely, and persists in pitch checkpoints',()=>{
 const g=new DeviceGame({teamId:'navy-stars',homeTeamId:'navy-stars',manualFielding:true});g.start();g.beginFair({quality:.5,launchAngle:40,direction:0});assert.equal(g.defense.manualFielding,true);g.setFielderInput(1,0);const before=g.defense.players.find(p=>p.id===g.defense.activeFielderId).point;g.pause();assert.equal(g.setFielderInput(1,0),false);g.step(.05);g.resume();g.step(.05);assert.deepEqual(g.defense.players.find(p=>p.id===g.defense.activeFielderId).point,before);
 assert.equal(resumeMatchCheckpoint(captureMatchCheckpoint(g)).manualFielding,true);
 const batting=new DeviceGame({teamId:'coral-club',homeTeamId:'navy-stars',manualFielding:true});batting.start();batting.beginFair({quality:.5,launchAngle:40,direction:0});assert.equal(batting.defense.manualFielding,false);assert.equal(batting.setFielderInput(1,0),false);
});
test('base markers use the rendered camera and movement directions follow its perspective',()=>{
 const camera={x:100,y:200,width:1200},home=fieldProject({x:0,y:0}),p=fieldTargetPosition('HOME',camera);assert.equal(p.x,(home.x-100)/1200);assert.equal(p.y,(home.y-200)/1200*1600/960);assert.equal(fieldTargetPosition('NO',camera),null);
 for(const point of[{x:0,y:60},{x:100,y:240}]){const v=fieldDirectionFromScreen(0,-1,point),a=fieldProject(point),b=fieldProject({x:point.x+v.x*.001,y:point.y+v.y*.001});assert.ok(b.y<a.y);assert.ok(Math.abs(b.x-a.x)<1e-6);}
});
test('manual native locomotion animates without an automatic arrival time',()=>{const p=new FlightDefense({...options,contact:{quality:.5,launchAngle:40,direction:0}}).enableManualFielding();p.setFielderInput(0,-1);p.step(.05);let s=p.state,f=s.players.find(f=>f.id===s.activeFielderId);assert.equal(f.controlled,true);assert.ok(fieldLocomotionPose(s,f));const first=fieldLocomotionPose(s,f).frameIndex;p.step(.2);s=p.state;f=s.players.find(f=>f.id===s.activeFielderId);assert.notEqual(fieldLocomotionPose(s,f).frameIndex,first);});
test('slide/dive has a bounded burst, cannot repeat during recovery, and cannot catch a high ball',()=>{const p=new GroundDefense({...options,target:{x:120,y:210}}).enableManualFielding(),before=p.playerPoint(p.fielder);p.setFielderInput(1,0);assert.equal(p.performFieldAction(),true);assert.equal(p.performFieldAction(),false);p.step(.4);assert.ok(Math.abs(p.playerPoint(p.fielder).x-before.x-12.16)<.01);const held=p.playerPoint(p.fielder);p.step(.3);assert.deepEqual(p.playerPoint(p.fielder),held);p.step(.4);assert.equal(p.performFieldAction(),true);const high=new GroundDefense(options).enableManualFielding();high.fieldBallAt=()=>({...high.manual.point,z:20});high.performFieldAction();high.step(.4);assert.equal(high.state.ballOwnerId,null);});

test('base, fielder and grass taps use the visible wide or tall field',()=>{
 const first={x:90/Math.sqrt(2),y:90/Math.sqrt(2)},foot=fieldProject(first);
 for(const [width,height] of [[874,342],[394,659]]){
  const rect={left:12,top:8,width,height};
  const camera={x:foot.x-width*.6,y:foot.y-height*.4,width,surfaceHeight:height,viewHeight:960};
  const at=fieldTargetPosition('1B',camera);
  assert.ok(Math.abs(at.x-.6)<1e-6&&Math.abs(at.y-.4)<1e-6);
  const x=rect.left+at.x*width,y=rect.top+at.y*height;
  const point=fieldPointAtTouch(camera,rect,x,y);
  assert.ok(Math.hypot(point.x-first.x,point.y-first.y)<1e-6);
  assert.equal(fieldPlayerAtTouch([{id:'first',point:first}],camera,rect,x,y-35).id,'first');
 }
});
