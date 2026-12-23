import test from 'node:test';
import assert from 'node:assert/strict';
import {DeviceGame} from './device-game.mjs';
import {SWING_LEAD} from './engine.mjs';
import {CaptainBattingPractice} from './batting-practice.mjs';
import {playCallFrame} from './game-effects.mjs';
import {automaticPitchDelay} from './game-pacing.mjs';
import {plateContactPoint,pitchPosition,pitchingPosition} from './scene-render.mjs';

function stepUntil(game,condition){
 for(let i=0;i<2000&&!condition();i++)game.step(.003);
 assert.ok(condition(),'Unexpected phase '+game.phase);
}
function contact(defending,foul){
 const game=new DeviceGame({teamId:defending?'navy-stars':'coral-club',seed:foul?446:211,manualFielding:true});
 game.start();
 if(defending)game.releasePitch();
 stepUntil(game,()=>game.phase==='flight');
 if(foul)game.match.strikes=2;
 if(!defending){
  game.setAim(game.pitch.x-(foul?1.1:0),game.pitch.y);
  stepUntil(game,()=>game.elapsed>=game.pitch.duration-SWING_LEAD-.003);
  assert.ok(game.swing());
 }
 stepUntil(game,()=>game.phase!=='flight');
 assert.equal(game.elapsed,defending?game.pitch.duration:game.swingAt+SWING_LEAD);
 const s=game.sceneState(),p=plateContactPoint(s,defending);
 const at=defending?pitchingPosition(s.pitch,s.elapsed,s.pitcherHand):pitchPosition(s.pitch,s.elapsed,s.pitcherId);
 for(const key of ['x','y','r'])assert.equal(p[key],at[key]);
 return game;
}

for(const defending of [false,true]){
 const role=defending?'pitching':'batting';
 test(role+' foul travels out of view, preserves two strikes and resolves once',()=>{
  const game=contact(defending,true);
  assert.equal(game.phase,'review');
  const event=game.event;
  assert.equal(event.kind,'foul');
  assert.equal(game.inning.pending,null);
  assert.equal(game.match.strikes,2);
  assert.equal(game.match.outs,0);
  const point=()=>plateContactPoint(game.sceneState(),defending);
  const start=point();
  game.paused=true;game.step(.05);assert.deepEqual(point(),start);game.paused=false;
  let prev=start;
  for(let i=0;i<16;i++){
   game.step(.05);
   const p=point();
   assert.ok(p.y<prev.y);
   assert.ok(Math.abs(p.x-start.x)>Math.abs(prev.x-start.x));
   prev=p;
  }
  assert.ok(prev.y+prev.r<0);
  assert.equal(game.event,event);
  assert.ok(game.clock<automaticPitchDelay(game));
  assert.equal(playCallFrame(event,game.clock).title,'FOUL BALL');
  assert.equal(playCallFrame(event,automaticPitchDelay(game)),null);
  game.next();
  assert.equal(plateContactPoint(game.sceneState(),defending),null);
 });
 test(role+' fair contact follows the simulated ball straight into the field camera',()=>{
  const game=contact(defending,false);
  assert.equal(game.phase,'contact');
  const play=game.inning.pending;
  while(game.phase==='contact'){
   const s=game.sceneState(),b=plateContactPoint(s,defending);
   assert.deepEqual(s.battedPoint,play.fieldBallAt(play.clock));
   assert.ok(b.x>b.r&&b.x<1600-b.r&&b.y>b.r&&b.y<960-b.r);
   game.step(.01);
  }
  assert.equal(game.phase,'field');
  assert.equal(game.inning.pending,play);
  assert.deepEqual(game.defense.ball,play.fieldBallAt(play.clock));
 });
}

test('third strike gets its own big call even when changing sides',()=>{
 const game=new DeviceGame();game.start();
 game.match.strikes=2;game.match.outs=2;game.finishPitch({kind:'miss'});
 assert.ok(game.event.halfEnded);
 assert.equal(automaticPitchDelay(game),2.2);
 assert.equal(playCallFrame(game.event,.4).title,'STRIKEOUT!');
 assert.ok(playCallFrame(game.event,.4).big);
 assert.equal(playCallFrame(game.event,1.3),null);
 game.next();assert.equal(playCallFrame(game.event,.4),null);
 const practice=new CaptainBattingPractice('forest-foxes-oliver');
 practice.finish({kind:'strike'});practice.finish({kind:'miss'});
 practice.finish({kind:'foul'});assert.ok(!practice.result.strikeout);
 practice.finish({kind:'strike'});assert.ok(practice.result.strikeout);
});

test('big call reflects the resolved play and clears before control returns',()=>{
 for(const [event,title] of [
  [{kind:'walk'},'WALK'],[{kind:'single'},'SINGLE!'],[{kind:'double'},'DOUBLE!'],
  [{kind:'double',groundRule:true},'GROUND-RULE DOUBLE'],[{kind:'triple'},'TRIPLE!'],
  [{kind:'homerun'},'HOME RUN!'],[{kind:'strikeout'},'STRIKEOUT!'],
  [{kind:'groundout'},'OUT!'],[{kind:'flyout'},'CAUGHT!'],
  [{kind:'flyout',pickupAction:'dive'},'DIVING CATCH!'],
  [{kind:'flyout',tagUp:{safe:true}},'SAC FLY!'],
  [{kind:'ball',steal:{safe:true}},'STOLEN BASE!'],
  [{kind:'miss',steal:{safe:false}},'CAUGHT STEALING!'],
  [{kind:'strikeout',steal:{safe:true}},'STRIKEOUT!'],
  [{kind:'groundout',playType:'doubleplay'},'DOUBLE PLAY!'],
  [{kind:'flyout',playType:'tripleplay'},'TRIPLE PLAY!']
 ]){
  assert.equal(playCallFrame(event,.4).title,title);
  for(const userBatting of [false,true]){
   const delay=automaticPitchDelay({phase:'review',match:{},atBat:{userBatting},event:{...event,atBatEnded:true}});
   assert.equal(playCallFrame(event,delay),null);
  }
 }
 for(const kind of ['ball','miss','strike'])assert.equal(playCallFrame({kind},.4),null);
});
