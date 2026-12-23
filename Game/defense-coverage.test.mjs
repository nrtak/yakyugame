import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,cpuBat,TEAMS} from './match-engine.mjs';
import {createBattedBall,planInterception} from './batted-ball.mjs';
import {DEFENSE_STEPS} from './defense-steps.mjs';
import {rearFieldRun,fieldMotionArtKeys} from './field-motion.mjs';
import {liveFieldPose,liveBallPoint,poseLandmark,poseGround} from './live-field-art.mjs';
import {fieldControlPose} from './field-control-art.mjs';
import {RIG_SECOND_BASE_CAST} from './second-base-art.mjs';

test('two strikes protect the plate and mixing locations and pitches still earns misses',()=>{
 const m=createMatch();
 function misses(strikes,last,x,difficulty='standard'){
  m.strikes=strikes;
  const pitch={kind:'fast',inZone:true,x,y:.2,releaseError:0};
  m.lastPitchByPitcher['navy-stars-ryan']=last;
  let misses=0;
  for(let i=1;i<=2500;i++){
   m.seed=i*7919;
   if(cpuBat(m,pitch,{difficulty}).kind==='miss')misses++;
  }
  return misses;
 }
 const repeated=misses(2,'fast',.2),changed=misses(2,'curve',.2);
 assert.ok(repeated>0&&repeated<misses(0,'fast',.2));
 assert.ok(repeated<changed&&changed<misses(2,'curve',.96));
 assert.ok(misses(2,'curve',.2,'relaxed')>changed);
 assert.ok(misses(2,'curve',.2,'challenging')<changed);
});

test('extra reaction time opens gaps on solid contact without slowing manual fielding or weak taps',()=>{
 const team=TEAMS[0],players=team.players;
 const route=(cpuRead,manual=false,quality=.75)=>planInterception(
  createBattedBall({quality,launchAngle:10,direction:.44,cpuRead},players[0]),players,{manual});
 assert.ok(route(1.3).time>route(1).time&&route(1).time>route(.45).time);
 assert.deepEqual(route(1.3,true),route(0,true));
 assert.deepEqual(route(1,false,.2),route(0,false,.2));
});

test('every rear chase cycles through its own 16 frames with the correct roster and glove',()=>{
 assert.equal(Object.keys(DEFENSE_STEPS.run).length,11);
 for(const c of Object.values(DEFENSE_STEPS.run)){
  const team=TEAMS.find(t=>t.id===c.teamId);
  const p={...team.players.find(a=>a.id===c.id),moving:true,motionStartAt:0};
  const s={clock:0,teamId:team.id};
  assert.ok(fieldMotionArtKeys(team.id).includes(c.asset));
  for(const x of p.position==='C'?[0]:[-1,0,1]){
   p.motion={x,y:1};
   const frames=new Set();
   for(let i=0;i<16;i++){
    const pose=rearFieldRun({...s,clock:i*.04},p);
    assert.equal(pose.asset,c.asset);assert.equal(pose.gloveHand,p.gloveHand);
    frames.add(pose.rect.join());
   }
   assert.equal(frames.size,16);
  }
  assert.equal(rearFieldRun(s,{...p,gloveHand:'R'}),null);
  assert.equal(rearFieldRun(s,{...p,motion:{x:0,y:-1}}),null);
 }
});

test('Mia fields with the right glove and transfers to the left hand',()=>{
 const team=TEAMS[0],p={...team.players.find(a=>a.name==='Mia'),point:{x:54,y:75},motionEndAt:1};
 const s={teamId:team.id,fielderId:p.id,players:[p],fieldingTouchAt:2,fieldingCollectAt:2.18,
  ballOwnerId:p.id,possession:'fielding-glove',clock:2,phase:'gather',ball:p.point};
 const pose=fieldControlPose(s,p);
 assert.equal(pose.frameIndex,12);assert.equal(pose.gloveHand,'R');
 assert.deepEqual(liveBallPoint(s,new Map([[p.id,pose]])),poseLandmark(pose,poseGround(pose,p)));
 const hand=fieldControlPose({...s,phase:'transfer',throwFromId:p.id,transferStartAt:2.18,transferEndAt:2.46,clock:2.46},p);
 assert.equal(hand.frameIndex,16);assert.equal(hand.throws,'L');
 assert.equal(fieldControlPose({...s,fieldingOrigin:{x:100,y:130}},p),null);
});

test('a short throw from Mia to the covering pitcher starts on her left hand and stays fixed through follow-through',()=>{
 const team=TEAMS[0],p={...team.players.find(a=>a.name==='Mia'),point:{x:44,y:96},motionEndAt:1};
 const receiver={...team.players.find(a=>a.name==='Emma'),point:{x:56,y:63},motionEndAt:3};
 const s={teamId:team.id,players:[p,receiver],throwFromId:p.id,fielderId:p.id,throwStart:p.point,throwEnd:receiver.point,
  transferStartAt:2,transferEndAt:2.8648,throwReleaseAt:2.8648,throwCatchAt:3.3,throwToId:receiver.id,
  phase:'throw',clock:2.8648,throwProgress:0,ball:p.point,possession:'free',target:'1B'};
 const release=liveFieldPose(s,p);
 assert.equal(release.branch,'short');assert.equal(release.throws,'L');
 assert.equal(release.action,'throw');assert.equal(release.frameIndex,8);
 const hand=poseLandmark(release,poseGround(release,p),'hand');
 for(const clock of [s.clock,s.clock+.2]){
  const pose=liveFieldPose({...s,clock},p);
  const ball=liveBallPoint({...s,clock},new Map([[p.id,pose]]));
  assert.ok(Math.hypot(ball.x-hand.x,ball.y-hand.y)<.001);
 }
});

test('deep throws to second turn into tags for either team and keep the ball in the pocket',()=>{
 for(const team of TEAMS){
  const p={...team.players.find(a=>a.position==='2B'),point:{x:0,y:123},covering:'2B',bagContact:{x:0,y:127},motionEndAt:1};
  const from=team.players.find(a=>a.position==='CF');
  const s={teamId:team.id,phase:'received',target:'2B',players:[p,from],ballOwnerId:p.id,
   throwFromId:from.id,throwToId:p.id,throwStart:{x:0,y:250},throwEnd:p.point,throwReleaseAt:2,
   clock:3,throwCatchAt:3,ball:p.point,possession:'receiving-glove'};
  const receive=liveFieldPose(s,p);
  assert.equal(receive.asset,DEFENSE_STEPS.deep[p.id].asset);
  assert.equal(receive.action,'secure');
  const force=liveFieldPose({...s,throwForceRunnerId:'runner'},p);
  assert.equal(force.asset,receive.asset);
  const motion={holderId:p.id,zone:RIG_SECOND_BASE_CAST[p.id].tagRule,startedAt:3.3};
  for(const clock of [3.32,3.4,3.54]){
   const tag={...s,clock,phase:'tag',tagMotion:motion};
   const pose=liveFieldPose(tag,{...p,tagging:true});
   assert.equal(pose.action,'tag');
   assert.equal(pose.asset,clock<3.5?receive.asset:RIG_SECOND_BASE_CAST[p.id].asset);
   assert.deepEqual(liveBallPoint(tag,new Map([[p.id,pose]])),poseLandmark(pose,poseGround(pose,p)));
  }
 }
});
