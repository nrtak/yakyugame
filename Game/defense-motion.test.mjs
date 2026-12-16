import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TEAMS} from './rosters.mjs';
import {liveFieldPose,liveBallPoint,fieldBallRadius,poseGround,poseLandmark} from './live-field-art.mjs';
import {INFIELD_STEPS} from './infield-steps.mjs';
import {CATCH_CLIPS,CATCH_FRAME_SIZE} from './field-catch-data.mjs';
import {GroundDefense} from './defense-play.mjs';

test('both infields use their own stride, brake and catch tracks',()=>{
 for(const team of TEAMS)for(const p of team.players.filter(p=>['1B','2B'].includes(p.position))){
  const clip=INFIELD_STEPS[p.id];
  assert.equal(clip.throws,p.throws);
  assert.equal(clip.gloveHand,p.gloveHand);
  for(const motion of [{x:4,y:7},{x:-4,y:7},{x:4,y:-7},{x:-4,y:-7}]){
   const player={...p,motion,point:{x:5,y:80},motionStartAt:0,motionEndAt:1,moving:true};
   const s={teamId:team.id,players:[player],ball:player.point,clock:.1,phase:'approach'};
   const run=liveFieldPose(s,player);
   assert.equal(run.action,'run');
   assert.equal(run.asset,clip.asset);
   assert.notDeepEqual(run.rect,liveFieldPose({...s,clock:.42},player).rect);
   assert.equal(liveFieldPose({...s,clock:1.1},{...player,moving:false}).action,'settle');
  }
 }
});
test('close catch artwork preserves the frame aspect ratio and uses double density for planted catches',()=>{
 const [w,h]=CATCH_FRAME_SIZE;
 for(const [id,clip] of Object.entries(CATCH_CLIPS)){
  const png=readFileSync(new URL(clip.file,import.meta.url));
  const density=png.readUInt32BE(16)/(4*w);
  assert.equal(png.readUInt32BE(20)/(4*h),density,id);
  assert.ok(density>=(clip.planted?2:1),id);
  assert.equal(clip.frames.length,16,id);
 }
});
test('the four right-glove fielders use the planted stance and lower pocket for liners',()=>{
 let checked=0;
 for(const team of TEAMS)for(const p of team.players.filter(p=>p.throws==='L')){
  const actor={...p,point:{x:20,y:70}},s={teamId:team.id,players:[actor],phase:'airborne',clock:2,catchAt:2,
   ball:{...actor.point,z:6},airCatch:true,fielderId:p.id};
  assert.equal(CATCH_CLIPS[p.id].planted,true);
  const high=liveFieldPose(s,actor);
  const low=liveFieldPose({...s,flightType:'Line drive',driveMeet:{time:2,point:actor.point}},actor);
  assert.equal(low.gloveHand,'R');
  assert.ok(poseLandmark(low,poseGround(low,actor)).y>poseLandmark(high,poseGround(high,actor)).y+12);
  checked++;
 }
 assert.equal(checked,4);
});
test('a moving defender finishes the approach before opening the glove',()=>{
 const p={...TEAMS[0].players.find(p=>p.position==='1B'),point:{x:40,y:55},motion:{x:5,y:0},moving:true,motionStartAt:.3,motionEndAt:2};
 const s={teamId:TEAMS[0].id,phase:'airborne',clock:1.69,players:[p],ball:{...p.point,z:11},airCatch:true,catchAt:2,fielderId:p.id};
 assert.equal(liveFieldPose(s,p).action,'run');
 assert.equal(liveFieldPose({...s,clock:2},{...p,moving:false}).action,'catch');
});
test('the tracking ball settles inside the glove without obscuring the leather',()=>{
 for(const team of TEAMS)for(const p of team.players.filter(p=>CATCH_CLIPS[p.id]?.planted)){
  const f={...p,point:{x:35,y:70},moving:false};
  const s={teamId:team.id,players:[f],clock:2,catchAt:2,airCatch:true,phase:'caught',
   ballOwnerId:p.id,fielderId:p.id,ball:{...f.point,z:6},possession:'fielding-glove'};
  const pose=liveFieldPose(s,f),poses=new Map([[p.id,pose]]);
  const ball=liveBallPoint(s,poses),pocket=poseLandmark(pose,poseGround(pose,f));
  assert.deepEqual(ball,pocket);
  const radius=fieldBallRadius(s,poses,ball,4.5);
  assert.ok(radius>2&&radius<=3);
  const approach={...s,phase:'airborne',ballOwnerId:null,possession:'free'};
  const halfway=fieldBallRadius(approach,poses,{...ball,y:ball.y-16},4.5);
  assert.ok(halfway>radius&&halfway<4.5);
  assert.equal(fieldBallRadius(approach,poses,{...ball,y:ball.y-50},4.5),4.5);
  assert.equal(fieldBallRadius({...approach,phase:'throw',throwToId:p.id},poses,ball,4.5),radius);
  assert.equal(fieldBallRadius(s,new Map(),ball,4.5),4.5);
 }
});
test('an infield throw loads at the shoulder and leaves the bare hand',()=>{
 const d=new GroundDefense();
 d.step(d.collectAt+.01);assert.ok(d.throwTo('1B'));
 d.step(d.throw.releaseAt-.09-d.clock);
 for(const action of ['load','throw']){
  const s=d.state,actor=s.players.find(p=>p.id===s.throwFromId),pose=liveFieldPose(s,actor);
  assert.equal(pose.action,action);
  const hand=poseLandmark(pose,poseGround(pose,actor),'hand');
  assert.ok(hand.y<poseGround(pose,actor).y-68);
  assert.deepEqual(liveBallPoint({...s,throwProgress:0},new Map([[actor.id,pose]])),hand);
  d.step(.10);
 }
});
