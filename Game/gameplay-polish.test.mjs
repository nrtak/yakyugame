import test from 'node:test';
import assert from 'node:assert/strict';
import {GroundDefense,runnerDisplayPoint,runnerStrideTime,BASE_POINTS} from './defense-play.mjs';
import {FlightDefense} from './flight-defense.mjs';
import {highlightRate,playCallFrame,stadiumAudio} from './game-effects.mjs';
import {sideRailDistance,limitFoulGround} from './defense-play.mjs';
import {fieldPointAtTouch} from './defense-controls.mjs';
import {fieldProject,liveBallPoint,liveFieldPose} from './live-field-art.mjs';
import {createDefensiveCameraTracker,sidelineCameraX} from './scene-render.mjs';
import {FIELD_THROW_SETUP} from './field-throw-art.mjs';
import {TEAMS} from './rosters.mjs';

function actorAt(id,x,y){
 const player=TEAMS.flatMap(t=>t.players).find(p=>p.id===id);
 assert.ok(player);
 return {...player,point:{x,y},moving:false,motionEndAt:0};
}
function trackedBall(s,p){
 const pose=liveFieldPose(s,p);
 assert.ok(pose);
 return liveBallPoint(s,new Map([[p.id,pose]]));
}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

test('Emma and Clara keep one left-handed throw through off-center releases to first',()=>{
 for(const [teamId,id,x,y] of [['coral-club','coral-club-emma',12.75,55.39],['navy-stars','navy-stars-mia',6.42,200.04]]){
  const p=actorAt(id,x,y);
  const s={teamId,players:[p],fielderId:id,throwFromId:id,throwToId:'first',target:'1B',
   throwStart:p.point,throwEnd:{x:59.14,y:63.64},ball:{...p.point,z:5},transferStartAt:1,
   transferEndAt:1+FIELD_THROW_SETUP,throwReleaseAt:1+FIELD_THROW_SETUP};
  const load={...s,phase:'transfer',clock:s.throwReleaseAt-.027,ballOwnerId:id,possession:'throwing-hand'};
  const release={...s,phase:'throw',clock:s.throwReleaseAt,throwProgress:0,possession:'free'};
  for(const state of [load,release]){
   const f=liveFieldPose(state,p);
   assert.equal(f.source,'shared-3d-field-throw');
   assert.equal(f.throws,'L');assert.equal(f.gloveHand,'R');
  }
  assert.ok(gap(trackedBall(load,p),trackedBall(release,p))<20);
 }
});

test('a completed tag lifts the glove smoothly into the secure hold at third',()=>{
 const p={...actorAt('navy-stars-noah',-59,64),covering:'3B',bagContact:BASE_POINTS['3B']};
 const s={teamId:'navy-stars',players:[p],target:'3B',throwToId:p.id,throwFromId:'outfielder',
  throwStart:{x:55,y:200},throwCatchAt:2,ballOwnerId:p.id,ball:{...p.point,z:3}};
 for(const outcome of ['out','safe']){
  const tagMotion={holderId:p.id,startedAt:2.2,readyAt:2.4,contactAt:outcome==='out'?2.7:null,missAt:2.7,outcome};
  let prev;
  for(let i=0;i<=15;i++){
   const clock=2.7+i/30,active=i<(outcome==='out'?14:12);
   const state={...s,clock,phase:active?'tag':'received',possession:active?'fielding-glove':'receiving-glove',tagMotion:active?tagMotion:null};
   const ball=trackedBall(state,p);
   if(prev)assert.ok(gap(prev,ball)<25);
   prev=ball;
  }
 }
});

test('a nearby running defender cannot pull a missed liner sideways at first ground contact',()=>{
 const p={...actorAt('coral-club-emi',-51.25,240.36),moving:true,motion:{x:-.003,y:-.002},motionStartAt:0};
 const s={teamId:'coral-club',players:[p],fielderId:p.id,clock:2.47,fieldingOrigin:BASE_POINTS.HOME,moveEnabled:true,phase:'approach',
  ball:{x:-57,y:237,z:0},possession:'free',flightType:'Line drive',battedFlight:{landingTime:2.47,angle:18.2}};
 const at=liveBallPoint(s,new Map());
 assert.deepEqual(at,fieldProject(s.ball));
 assert.ok(gap(at,liveBallPoint({...s,clock:s.clock+.08},new Map()))>10);
});

test('a carry starts close to the pickup and keeps the feet moving to first',()=>{
 const p=actorAt('coral-club-mia',57.52,72.97);
 const s={teamId:'coral-club',clock:1.4,players:[p],fielderId:p.id,ballOwnerId:p.id,phase:'secured',
  possession:'fielding-glove',ball:{...p.point,z:3},fieldingTouchAt:1.12,fieldingCollectAt:1.30};
 const carry={...s,clock:1.433,phase:'carry',throwFromId:p.id,throwToId:p.id,target:'1B'};
 const step={...p,moving:true,motionStartAt:1.4,motionEndAt:1.87,motion:{x:1.62,y:-9.33}};
 assert.ok(gap(trackedBall(s,p),trackedBall(carry,step))<45);
 assert.notEqual(liveFieldPose(carry,step).frameIndex,liveFieldPose({...carry,clock:1.63},step).frameIndex);
});

test('a relay after a deep return to second begins in the receiving glove',()=>{
 const p={...actorAt('navy-stars-emma',0,123),covering:'2B',bagContact:BASE_POINTS['2B']};
 const prior={base:'2B',receiverId:p.id,holderId:'left',bag:p.bagContact,start:{x:-118,y:183},releaseAt:2.81,catchAt:3.87,controlAt:3.87};
 const s={teamId:'navy-stars',players:[p],clock:4.10,phase:'transfer',ballOwnerId:p.id,throwFromId:p.id,
  throwToId:'first',throwStart:p.point,throwEnd:{x:59,y:64},target:'1B',transferStartAt:4.07,transferEndAt:4.93,
  throwReleaseAt:4.93,previousThrow:prior,ball:{...p.point,z:3},possession:'throwing-hand'};
 assert.equal(liveFieldPose(s,p).ballLandmark,'glove');
 assert.notEqual(liveFieldPose({...s,clock:4.32},p).ballLandmark,'glove');
});

test('foul territory stays playable up to the rail on both sides',()=>{
 const camera={x:-400,y:0,width:2400,surfaceHeight:1100,viewHeight:960};
 const rect={left:0,top:0,width:874,height:402};
 for(const sign of [-1,1]){
  const point=d=>({x:sign*(64+d),y:64});
  const tap=d=>{
   const p=fieldProject(point(d));
   return fieldPointAtTouch(camera,rect,(p.x-camera.x)/camera.width*874,p.y/1100*402);
  };
  const offset=sideRailDistance(sign,64)-64;
  assert.equal(offset,sign>0?37.5:28);
  assert.ok(tap(offset-2));assert.equal(tap(offset+1),null);
  const play=new GroundDefense({target:point(0),ballTravel:5}).enableManualFielding();
  play.manual.point=point(offset-5);
  assert.ok(play.moveFielderTo(point(50)));
  assert.deepEqual(play.manual.waypoint,limitFoulGround(point(50)));
  play.setFielderInput(sign,-1);play.performFieldAction();play.step(.5);
  assert.ok(Math.abs(play.manual.point.x)<=sideRailDistance(sign,play.manual.point.y)-4+1e-8);
  assert.deepEqual(limitFoulGround(point(0)),point(0));
 }
});

test('right-field grass widens toward the corner while left field and the catcher stay fixed',()=>{
 for(const depth of [-12,0,64,150,200]){
  assert.equal(sideRailDistance(-1,depth),depth+28);
  assert.equal(sideRailDistance(1,depth)-sideRailDistance(-1,depth),(depth+12)/8);
 }
 const grass={x:199,y:155};
 assert.deepEqual(limitFoulGround(grass),grass);
 const edge=limitFoulGround({x:226,y:155});
 assert.ok(Math.abs(edge.x-sideRailDistance(1,edge.y)+4)<1e-8);
});

test('wide shots leave less empty foul ground without losing the glove or bag',()=>{
 for(const sign of [-1,1]){
  const base=fieldProject(BASE_POINTS[sign>0?'1B':'3B']);
  const ball={x:base.x-sign*32,y:base.y-71};
  const view={x:base.x-500,y:base.y-270,width:1000,height:390};
  const x=sidelineCameraX(view,ball,[base,ball]);
  assert.ok(sign*(view.x-x)>80);
  for(const p of [base,ball])assert.ok(p.x>x+180&&p.x<x+view.width-180);
 }
});

test('switching fielders does not teleport a rolling ball across the screen',()=>{
 const play=new FlightDefense({batterId:'coral-club-ken',teamId:'navy-stars',
  contact:{direction:.56,quality:.72,launchAngle:-7}}).enableManualFielding();
 const tracker=createDefensiveCameraTracker();
 function sample(){
  const s={...play.state,followAction:true,throwTargets:true};
  const ball=liveBallPoint(s,new Map(s.players.map(p=>[p.id,liveFieldPose(s,p)])));
  const v=tracker.sample(s,ball);
  return [(ball.x-v.x)/v.width,(ball.y-v.y)/v.height];
 }
 for(let i=0;i<22;i++){play.step(1/30);sample();}
 let last=sample();
 assert.ok(play.selectFielder('navy-stars-lily'));
 assert.deepEqual(sample(),last);
 for(let i=0;i<30;i++){
  play.step(1/60);const next=sample();
  assert.ok(next.every(n=>n>0&&n<1));
  assert.ok(Math.hypot(next[0]-last[0],next[1]-last[1])<.09);last=next;
 }
});

test('a short assisted slide ends at the target and an in-place reach stays put',()=>{
 for(const dx of [0,2.5,7]){
  const play=new GroundDefense().enableManualFielding();
  const from={...play.manual.point};
  play.manual.target={x:from.x+dx,y:from.y};
  assert.ok(play.performFieldAction());
  assert.equal(play.performFieldAction(),false);
  play.step(.4);
  assert.ok(Math.abs(play.manual.point.x-from.x-dx)<1e-7);
  assert.equal(play.manual.point.y,from.y);
 }
});
test('air catches survive slow frames without crediting a bounce',()=>{
 for(const angle of [15,57]){
  const outcomes=[20,30,60,120].map(hz=>{
   const p=new FlightDefense({teamId:'navy-stars',batterId:'coral-club-emma',contact:{quality:angle===15?.54:.2,launchAngle:angle,direction:.15}}).enableManualFielding();
   p.trackFieldingTarget();
   for(let i=0;i<hz*10&&!Number.isFinite(p.touchAt);i++)p.step(1/hz);
   assert.ok(Number.isFinite(p.touchAt));
   assert.equal(p.plan.airCatch,p.touchAt<p.flight.landingTime);
   return p.plan.airCatch;
  });
  assert.ok(outcomes.every(v=>v===outcomes[0]));
 }
});
test('the stride eases into second, rounds it on an extra leg and preserves every bag clock',()=>{
 const second={from:1,to:2,arriveAt:4,point:BASE_POINTS['2B']};
 assert.ok(runnerStrideTime(second,.05)<.05);assert.ok(runnerStrideTime(second,3.95)>3.95);
 assert.equal(runnerDisplayPoint(second,4),second.point);
 const extra={...second,from:2,to:3,legStartAt:4,arriveAt:8,rounding:true};
 assert.equal(runnerDisplayPoint(extra,4),second.point);
 assert.notDeepEqual(runnerDisplayPoint(extra,4.2),second.point);
 assert.equal(runnerDisplayPoint(extra,4.5).x,second.point.x);
 assert.equal(runnerStrideTime({...second,from:0,to:1},3.95),3.95);
});
test('slow highlights never take time from a live decision or reduced motion',()=>{
 const play={phase:'received',clock:4.05,throwControlAt:4,target:'1B',call:'out',runners:[{to:1,arriveAt:4.1}]};
 assert.ok(highlightRate(play)<1);
 for(const key of ['canThrow','canTag','moveEnabled','sendHomeAvailable','tagUpRunnerId','tagPending'])assert.equal(highlightRate({...play,[key]:true}),1);
 assert.equal(highlightRate(play,true),1);
 assert.equal(highlightRate({...play,clock:4.23}),1);
 assert.equal(highlightRate({...play,target:'2B'}),1);
 assert.ok(highlightRate({phase:'caught',pickupAction:'dive',clock:2.1,fieldingTouchAt:2})<1);
 assert.equal(playCallFrame({kind:'single',walkOff:true},.25).title,'WALK-OFF!');
});
test('audio is lazy, mute cancels active cues and a missing audio device is harmless',()=>{
 let starts=0,stops=0,opens=0;
 class Context{
  constructor(){opens++;this.state='running';this.currentTime=0;this.sampleRate=8000;}
  createBuffer(){return {getChannelData:()=>new Float32Array(16000)};}
  createBufferSource(){return {connect(){},start(){starts++;},stop(t){if(t===undefined)stops++;}};}
  createBiquadFilter(){return {frequency:{},connect(){}};}
  createOscillator(){return {...this.createBufferSource(),frequency:{}};}
  createGain(){return {connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}}};}
 }
 const audio=stadiumAudio({AudioContext:Context});
 audio.play('bat');assert.equal(opens,0);audio.unlock();
 for(const cue of ['bat','glove','strikeout','doubleplay','walkoff','victory'])audio.play(cue);
 assert.ok(starts>10);audio.setEnabled(false);assert.equal(starts,stops);
 audio.play('bat');assert.equal(starts,stops);assert.equal(opens,1);
 const silent=stadiumAudio({});silent.unlock();silent.play('glove');
});
