// A fly catch has one foot registration through anticipation, contact and recovery.
import test from 'node:test';
import assert from 'node:assert/strict';
import {CATCH_CLIPS} from './field-catch-data.mjs';
import {liveFieldPose,liveBallPoint,poseGround,poseLandmark} from './live-field-art.mjs';
import {TEAMS} from './rosters.mjs';
import {createBattedBall,battedBallAt} from './batted-ball.mjs';

test('a moving manual defender can catch before the landing spot without a ball jump',()=>{
 for(const team of TEAMS)for(const angle of [18,34]){
  const actor=team.players.find(p=>p.position==='SS');
  const flight=createBattedBall({quality:.7,launchAngle:angle,direction:0},actor);
  const clock=flight.catchReachAt,point=battedBallAt(flight,clock),landing=battedBallAt(flight,flight.landingTime);
  const player={...actor,point,moving:true,motion:{x:0,y:1},motionStartAt:0,motionEndAt:clock+.1};
  const s={teamId:team.id,fielderId:actor.id,activeFielderId:actor.id,players:[player],ball:point,
   clock,catchReachAt:clock,landingAt:flight.landingTime,fieldingTarget:landing,moveEnabled:true,
   phase:'airborne',possession:'free',flightType:angle<25?'Line drive':'Fly ball',battedFlight:flight,
   driveMeet:angle<25?{time:flight.landingTime-.05,point:landing,weight:0}:null};
  const incoming=liveBallPoint(s,new Map([[actor.id,liveFieldPose(s,player)]]));
  const caught={...s,phase:'caught',possession:'fielding-glove',ballOwnerId:actor.id,moveEnabled:false,catchAt:clock,airCatch:true};
  const held=liveBallPoint(caught,new Map([[actor.id,liveFieldPose(caught,{...player,moving:false})]]));
  assert.ok(Math.hypot(incoming.x-held.x,incoming.y-held.y)<2,s.flightType);
 }
});

test('both rosters keep the same feet and glove through every illustrated catch frame',()=>{
 let checked=0;
 for(const team of TEAMS)for(const player of team.players){
  if(!CATCH_CLIPS[player.id])continue;
  checked++;
  const actor={...player,point:{x:0,y:210},moving:false};
  const state={teamId:team.id,fielderId:actor.id,activeFielderId:actor.id,players:[actor],
   ball:{x:0,y:210,z:8},phase:'airborne',possession:'free',ballOwnerId:null,
   catchAt:2,catchReachAt:2,landingAt:2.14,fieldingTarget:actor.point,moveEnabled:true};
  let foot;
  for(let i=0;i<16;i++){
   const held=i>=6,clock=held?2+(i-6)/16:2+(i-6)/12;
   const s={...state,clock,moveEnabled:!held,airCatch:held,phase:held?'caught':'airborne',
    ballOwnerId:held?actor.id:null,possession:held?'fielding-glove':'free'};
   const p=liveFieldPose(s,actor);
   assert.equal(p.source,'painted-fly-catch');assert.equal(p.frameIndex,i);
   assert.equal(p.gloveHand,actor.gloveHand);
   const ground=p.anchor.map((v,j)=>v-p.rect[j]);
   if(!foot)foot=ground;
   assert.ok(Math.hypot(ground[0]-foot[0],ground[1]-foot[1])<1e-8);
   if(held)assert.deepEqual(liveBallPoint(s,new Map([[actor.id,p]])),poseLandmark(p,poseGround(p,actor)));
  }
  const late={...state,clock:2.1,airCatch:false};
  assert.equal(liveFieldPose(late,actor).frameIndex,6);
  assert.notEqual(liveFieldPose({...late,fieldingTarget:{x:18,y:210}},actor)?.source,'painted-fly-catch');
 }
 assert.equal(checked,16);
});
