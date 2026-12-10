import test from 'node:test';
import assert from 'node:assert/strict';
import {DeviceGame} from './device-game.mjs';
import {gameControls} from './game-controls.mjs';
import {judgeSwing} from './engine.mjs';
import {FlightDefense} from './flight-defense.mjs';
import {BASE_POINTS} from './defense-play.mjs';

function situation({batting=true,outs=1,runner=true,quality=.54,walkOff=false}={}){
 const g=new DeviceGame({teamId:batting?'coral-club':'navy-stars',homeTeamId:walkOff?'coral-club':'navy-stars',manualFielding:true});
 if(walkOff)g.match.half=1;
 g.match.outs=outs;g.match.bases[2]=runner?'coral-club-emi':null;
 g.start();if(!batting)g.releasePitch();
 g.beginFair({kind:'hit',quality,direction:0,launchAngle:38});
 return g;
}
function play(g,{send=false,throwHome=false}={}){
 let offered=false,thrown=false,departed=false;
 for(let i=0;i<1500&&g.phase==='field';i++){
  const s=g.defense;
  if(s.sendHomeAvailable){offered=true;if(send){assert.ok(g.sendHome());assert.equal(g.sendHome(),false);}}
  if(s.tagUpRunnerId)departed=true;
  if(s.canThrow&&throwHome&&s.tagUpRunnerId){
   assert.deepEqual(gameControls(g,s).bases.filter(t=>t.enabled).map(t=>t.base),['HOME']);
   assert.equal(g.throwTo('1B'),false);thrown=g.throwTo('HOME');
  }
  g.step(1/60);
 }
 assert.equal(g.phase,'review');
 return {offered,departed,thrown};
}
test('a tag-up is optional, unavailable with two outs or an empty third, and never forces a runner',()=>{
 for(const options of [{},{runner:false},{outs:2}]){
  const g=situation(options),r=play(g);assert.equal(r.offered,!options.outs&&options.runner!==false);
  assert.equal(r.departed,false);assert.equal(g.event.runs,0);assert.equal(g.event.outsAfterPlay,(options.outs??1)+1);
  if(!options.outs&&options.runner!==false)assert.equal(g.match.bases[2],'coral-club-emi');
 }
});
test('the batting team can tag safely on a deep fly, or get doubled up on a shallow fly',()=>{
 for(const [quality,safe] of [[.4,false],[.67,true]]){
  const g=situation({quality}),id=g.batter.id;assert.equal(play(g,{send:true}).offered,true);
  assert.equal(g.event.tagUp.safe,safe);assert.equal(g.event.runs,Number(safe));assert.equal(g.event.outsAfterPlay,safe?2:3);
  assert.equal(g.match.stats[id].ab,Number(!safe));assert.equal(g.match.stats[id].rbi,Number(safe));
 }
 const walk=situation({quality:.67,walkOff:true});play(walk,{send:true});assert.ok(walk.event.walkOff);
});
test('on defense a prompt throw home completes a tag; holding the ball lets the runner score',()=>{
 for(const throwHome of [true,false]){
  const g=situation({batting:false}),result=play(g,{throwHome});
  assert.ok(result.departed);assert.equal(result.thrown,throwHome);assert.equal(g.event.tagUp.safe,!throwHome);
 }
});
test('a miss gives only the dominant timing or aim cue, adapted to the contact window',()=>{
 const p={x:0,y:0,duration:1};
 assert.equal(judgeSwing(p,{x:0,y:0},.78).missCue,'Early');
 assert.equal(judgeSwing(p,{x:0,y:0},1.22).missCue,'Late');
 assert.equal(judgeSwing(p,{x:1.6,y:.3},1.01).missCue,'Aim');
 assert.equal(judgeSwing(p,{x:0,y:0},1).missCue,undefined);
});

function loadedFly(){
 return new FlightDefense({teamId:'navy-stars',batterId:'coral-club-emma',outs:1,
  bases:['coral-club-mia','coral-club-ken','coral-club-emi'],tagUpSide:'cpu',
  contact:{quality:.54,launchAngle:38,direction:0}}).enableManualFielding();
}
test('loaded runners wait for the catch and start a dropped-ball force from the correct bag',()=>{
 for(const caught of [true,false]){
  const play=loadedFly();
  if(caught)play.trackFieldingTarget();else play.moveFielderTo({x:-200,y:10});
  play.step(play.flight.catchReachAt-.1);
  for(const [i,base] of ['1B','2B','3B'].entries()){
   const r=play.state.runners[i+1];assert.deepEqual(r.point,BASE_POINTS[base]);assert.equal(r.to,r.from);
  }
  play.step(play.flight.landingTime-play.clock+.1);
  const runner=play.state.runners.at(-1);
  assert.equal(runner.id,'coral-club-emi');assert.equal(runner.to,4);
  assert.ok(Math.hypot(runner.point.x-BASE_POINTS['3B'].x,runner.point.y-BASE_POINTS['3B'].y)<12);
  assert.equal(play.activeForces.HOME,caught?undefined:runner.id);
  assert.equal(Boolean(play.plateRunner),caught);
 }
});
test('late return reaches the catcher before review, while plate arrival fixes the score',()=>{
 const p=loadedFly();p.trackFieldingTarget();while(!p.plateRunner)p.step(.02);
 p.step(p.plateRunner.arriveAt-p.clock-.1);assert.ok(p.throwTo('HOME'));
 p.step(p.throw.releaseAt-p.clock+.02);assert.equal(p.state.call,'safe');assert.equal(p.state.possession,'free');
 p.step(10);assert.ok(p.finished);assert.ok(p.clock>=p.throw.controlAt);assert.equal(p.state.ballOwnerId,p.throw.receiverId);
 assert.equal(p.resolution.tagUp.safe,true);
});
test('a throw arriving ten milliseconds before the runner gets the same tag at different frame rates',()=>{
 for(const dt of [1/20,1/30,1/60,1/120]){
  const p=loadedFly();p.trackFieldingTarget();while(!p.plateRunner)p.step(.01);
  p.step(p.collectAt+.05-p.clock);
  const transferAndFlight=p.predictThrow('HOME').controlAt-p.clock;
  p.step(p.plateRunner.arriveAt-transferAndFlight-.01-p.clock);
  assert.ok(p.throwTo('HOME'));
  while(!p.finished){p.step(dt);if(p.state.tagPending)assert.equal(gameControls({phase:'field',userBatting:false},p.state).tagVisible,false);}
  assert.equal(p.resolution.tagUp.safe,false);
 }
});
