import test from 'node:test';import assert from 'node:assert/strict';
import {DEFENSE_BATTING_ASSETS,defenseBatterPose,defenseBatterKeys,defensiveBatterFrame,pitchingViewSwingFit} from './defense-batting-art.mjs';
import {firstPairCoverage} from './artwork-coverage.mjs';
import {PITCHING_GEOMETRY,pitchingActorPose} from './scene-render.mjs';
import {opposingBatterPose} from './opposing-art.mjs';
test('all 18 hitters have their own mound-facing stance in the box for their batting hand',()=>{
 const roster=firstPairCoverage();
 assert.equal(roster.length,18);
 const assets=new Set();
 for(const player of roster){
  const hand=player.bats;
  const pose=defenseBatterPose(player.id,hand,0);
  assert.ok(pose,player.id);
  assert.equal(pose.camera,'MOUND+THIRD');
  assert.equal(pose.hand,hand);
  assert.ok(hand==='L'?pose.world[0]<PITCHING_GEOMETRY.plate.x:pose.world[0]>PITCHING_GEOMETRY.plate.x);
  assert.ok(pose.scale>0);
  assert.equal(defenseBatterPose(player.id,hand==='R'?'L':'R',0),null);
  assert.equal(pitchingActorPose(opposingBatterPose(player.id,hand,0)),null);
  assets.add(DEFENSE_BATTING_ASSETS[pose.asset]);
 }
 assert.equal(assets.size,18);
});
test('both lineups load each hitter’s own mound-view swing',()=>{
 for(const {id,bats} of firstPairCoverage()){
  const phases=[0,2,3].map(frame=>defenseBatterPose(id,bats,frame));
  assert.deepEqual(phases.map(p=>p.phase),['ready','contact','follow']);
  assert.deepEqual(defenseBatterKeys(id),phases.map(p=>p.asset));
  assert.ok(phases.every(p=>p.camera==='MOUND+THIRD'&&p.scale>0));
  assert.equal(defenseBatterPose(id,bats==='R'?'L':'R',2),null);
 }
});
test('source-camera coverage stays separate from the new camera',()=>{
 const c=firstPairCoverage();assert.equal(c.flatMap(p=>p.opposingBatting).filter(p=>p.exact).length,54);
 assert.equal(c.flatMap(p=>p.defensiveBatting).filter(p=>p.pose).length,54);
 assert.equal(c.flatMap(p=>p.defensivePitching).filter(p=>p.pose).length,10);
});

test('new-camera impact and finish follow the scoring instant without using contact as a loading pose',()=>{
 const s={phase:'flight',elapsed:1,swingAt:1,clock:0};
 for(const [elapsed,frame]of [[1,0],[1.045,0],[1.139,0],[1.14,2],[1.239,2],[1.24,3],[1.639,3],[1.64,0]])assert.equal(defensiveBatterFrame({...s,elapsed}),frame);
 assert.equal(defensiveBatterFrame({...s,swingAt:null}),0);
 assert.equal(defensiveBatterFrame({...s,phase:'hit',elapsed:1.14,clock:.12}),3);
});

test('mound-view batters cover three pitch heights and can swing past a middle strike',()=>{
 for(const id of ['coral-club-mia','coral-club-ken','navy-stars-ryan','navy-stars-ken']){
  const state={batterId:id,batterHand:'R',elapsed:1,swingAt:.86,clock:0,phase:'hit',pitchOutcome:{kind:'single'}};
  const impact=defenseBatterPose(id,'R',2), finish=defenseBatterPose(id,'R',3);
  const fit=(y,s=state,pose=impact)=>pitchingViewSwingFit(s,pose,{x:1085,y});
  const high=fit(315), middle=fit(395), low=fit(465);
  assert.ok(high.angle>middle.angle && middle.angle>low.angle);
  assert.ok(Math.abs(fit(395,{...state,pitchOutcome:{kind:'miss'}}).angle-middle.angle)>.10);
  assert.equal(fit(395,state,defenseBatterPose(id,'R',0)),null);
  assert.equal(Math.abs(fit(395,{...state,phase:'result',clock:.45},finish).angle),0);
  assert.ok(Number.isFinite(fit(620).angle));
 }
});
