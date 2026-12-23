import test from'node:test';import assert from'node:assert/strict';
import{GroundDefense}from'./defense-play.mjs';
import{FlightDefense}from'./flight-defense.mjs';
import{DeviceGame}from'./device-game.mjs';
import{createDefensiveCameraTracker,defensiveFieldCamera}from'./scene-render.mjs';
import{fieldProject,liveFieldPose,liveBallPoint}from'./live-field-art.mjs';
import{rigDefenseSettings}from'./rig-defense-settings.mjs';
const ballFor=s=>liveBallPoint(s,new Map(s.players.map(p=>[p.id,liveFieldPose(s,p)]).filter(([,pose])=>pose)));
const inside=(p,c)=>p.x>=c.x&&p.x<=c.x+c.width&&p.y>=c.y&&p.y<=c.y+c.height;

test('third out at first keeps the catch close and shows full backups when the play settles',()=>{
 for(const teamId of ['coral-club','navy-stars'])for(const throwTargets of [true,false]){
  const batterId=teamId==='coral-club'?'navy-stars-ken':'coral-club-ken';
  const play=new GroundDefense({teamId,batterId,...rigDefenseSettings(teamId),outs:2,
   runnerTime:4.45,target:{x:0,y:60.5},ballTravel:1.1});
  const tracker=createDefensiveCameraTracker();
  let catchWidth,settled=false;
  for(let i=0;i<260&&!play.finished;i++){
   play.step(1/60);
   const s={...play.state,followAction:true,throwTargets};
   if(play.canThrow&&!play.throw)play.throwTo('1B');
   const b=ballFor(s),c=tracker.sample(s,b);
   if(s.phase!=='received')continue;
   assert.equal(s.call,'out');
   assert.ok(inside(b,c));
   catchWidth??=c.width;
   if(s.clock-s.throwControlAt<.30)continue;
   for(const pos of ['1B','2B','RF']){
    const p=s.players.find(p=>p.position===pos),foot=fieldProject(p.point);
    assert.ok(inside(foot,c)&&inside({...foot,y:foot.y-110},c),teamId+' '+pos);
   }
   assert.ok(c.width>catchWidth);
   settled=true;
  }
  assert.ok(settled);
 }
});

test('raised camera freezes on the play clock and resets for the next delivery',()=>{
 const play=new GroundDefense(),tracker=createDefensiveCameraTracker();tracker.sample(play.state,ballFor(play.state));
 play.step(.1);const first=tracker.sample(play.state,ballFor(play.state));
 for(let i=0;i<60;i++)assert.deepEqual(tracker.sample(play.state,ballFor(play.state)),first);
 play.step(.1);assert.notDeepEqual(tracker.sample(play.state,ballFor(play.state)),first);
 const fresh=new GroundDefense().state;assert.deepEqual(tracker.sample(fresh,ballFor(fresh)),createDefensiveCameraTracker().sample(fresh,ballFor(fresh)));
 tracker.reset();assert.deepEqual(tracker.sample(play.state,ballFor(play.state)),createDefensiveCameraTracker().sample(play.state,ballFor(play.state)));
});

test('smooth tracking keeps ball, receiving fielder and live runners inside the view through handoffs',()=>{
 for(const kind of['ground','fly']){
  const play=kind==='ground'?new GroundDefense({bases:['coral-club-mia',null,null]}):new FlightDefense({teamId:'navy-stars',batterId:'coral-club-emma',contact:{quality:.6,launchAngle:40,direction:.55}}),tracker=createDefensiveCameraTracker();let previous;
  while(!play.finished){
   const s=play.state,b=ballFor(s),camera=tracker.sample(s,b),ids=new Set([s.fielderId,s.ballOwnerId,s.throwFromId,s.throwToId]);
   for(const p of[b,...s.players.filter(p=>ids.has(p.id)).map(p=>fieldProject(p.point)),...s.runners.filter(r=>!r.out).map(r=>fieldProject(r.point))])assert.ok(inside(p,camera),JSON.stringify({kind,phase:s.phase,p,camera}));
   if(previous)assert.ok(Math.hypot(camera.x-previous.x,camera.y-previous.y)<25,'No camera jump at pickup or throw');
   previous=camera;if(play.canThrow)play.throwTo(play.recommendation);play.step(1/60);
  }
 }
});

test('reduced motion uses immediate framing without pull-up or camera easing',()=>{
 const play=new GroundDefense(),tracker=createDefensiveCameraTracker();tracker.sample(play.state,ballFor(play.state));play.step(.2);
 const s={...play.state,reducedMotion:true},b=ballFor(s);assert.deepEqual(tracker.sample(s,b),defensiveFieldCamera(s,b));
});

test('playing defense closes in on the catch and follows the ball through a throw',()=>{
 for(const play of [new GroundDefense({target:{x:-40,y:115}}),new FlightDefense({teamId:'navy-stars',batterId:'coral-club-emma',contact:{quality:.5,launchAngle:40,direction:0}})]){
  play.enableManualFielding();play.trackFieldingTarget();
  const tracker=createDefensiveCameraTracker();let close=false,threw=false,received=false;
  for(let tick=0;tick<900&&!play.finished;tick++){
   const s={...play.state,throwTargets:true,controlRail:true},b=ballFor(s),c=tracker.sample(s,b);
   assert.ok(inside(b,c),s.phase);
   if(s.moveEnabled){
    assert.ok(inside(fieldProject(s.fieldingTarget),c));
    assert.ok(inside(fieldProject(s.players.find(p=>p.id===s.activeFielderId).point),c));
    if(c.width<900)close=true;
   }
   if(s.phase==='throw')threw=true;
   if(s.possession==='receiving-glove')received=true;
   if(play.canThrow&&!threw)play.throwTo('1B');
   play.step(1/60);
  }
  assert.ok(close);
  if(play instanceof FlightDefense)assert.equal(play.resolution.kind,'flyout');
  else assert.ok(threw&&received);
 }
});

test('tracking is consistent at30 and60 frames per second',()=>{
 function follow(dt){const play=new GroundDefense(),tracker=createDefensiveCameraTracker();let camera;for(let i=0;i<=2/dt;i++){camera=tracker.sample(play.state,ballFor(play.state));play.step(dt);}return camera;}
 const a=follow(1/30),b=follow(1/60);for(const key of['x','y','width','height'])assert.ok(Math.abs(a[key]-b[key])<5,JSON.stringify({key,a:a[key],b:b[key]}));
});

test('fair contact opens close for either team and tightens on the fly catch',()=>{
 for(const throwTargets of [false,true]){
  const play=new FlightDefense({teamId:'navy-stars',batterId:'coral-club-emma',contact:{quality:.58,launchAngle:35,direction:.22}});
  if(throwTargets){play.enableManualFielding();play.trackFieldingTarget();}
  const tracker=createDefensiveCameraTracker();let first,last;
  for(let i=0;i<600&&!play.finished;i++){
   play.step(1/60);
   const s={...play.state,controlRail:true,followAction:true,throwTargets},ball=ballFor(s);
   last=tracker.sample(s,ball);first??=last;
   assert.ok(inside(ball,last));
  }
  assert.equal(play.resolution.kind,'flyout');
  assert.ok(first.width<1050&&last.width<first.width);
 }
});

test('manual defense frames the glove and the incoming fly before recording the out',()=>{
 const play=new FlightDefense({teamId:'coral-club',batterId:'navy-stars-ryan',contact:{quality:.58,direction:.22,launchAngle:35}});
 play.enableManualFielding();
 play.trackFieldingTarget();
 const tracker=createDefensiveCameraTracker(),frames=[];
 for(let tick=0;tick<600&&!play.finished;tick++){
  const s={...play.state,controlRail:true,throwTargets:true,followAction:true};
  const player=s.players.find(p=>p.id===s.activeFielderId);
  const ball=ballFor(s),camera=tracker.sample(s,ball);
  frames.push({s,camera,ball,feet:fieldProject(player.point),pose:liveFieldPose(s,player)});
  if(s.phase==='caught')break;
  play.step(1/60);
 }
 const before=frames.at(-13),caught=frames.at(-1);
 assert.equal(before.s.phase,'airborne');
 assert.equal(before.s.possession,'free');
 assert.equal(before.s.playOuts,0);
 assert.equal(before.pose?.action,'catch');
 assert.ok(before.camera.width<470,'Close enough to see the catch a fifth of a second before contact');
 assert.equal(caught.s.phase,'caught');
 assert.equal(caught.s.playOuts,1);
 assert.ok(caught.camera.width<440);
 for(const frame of [before,caught]){
  assert.ok(inside(frame.ball,frame.camera));
  assert.ok(inside(frame.feet,frame.camera));
 }
});

test('the fielding camera stays on the thrower while the ball is still in hand',()=>{
 const play=new GroundDefense({teamId:'coral-club',batterId:'navy-stars-ryan',target:{x:-40,y:115},runnerTime:9});
 play.enableManualFielding();play.trackFieldingTarget();
 const tracker=createDefensiveCameraTracker();let beforeThrow,frames=0;
 for(let i=0;i<300;i++){
  const s={...play.state,followAction:true,throwTargets:true,controlRail:true};
  const b=ballFor(s),camera=tracker.sample(s,b);
  if(s.phase==='throw')break;
  if(s.phase==='transfer'){
   assert.equal(s.possession,'throwing-hand');
   assert.ok(inside(b,camera));
   assert.ok(camera.width<beforeThrow*1.2,'The view widened before the throw left the hand');
   frames++;
  }
  if(play.canThrow&&!play.throw&&play.clock>2.8){beforeThrow=camera.width;assert.ok(play.throwTo('1B'));}
  play.step(1/60);
 }
 assert.ok(frames>=10);
});

test('steal camera picks up the moving runner and covers the play at the bag',()=>{
 const game=new DeviceGame();
 game.start();game.match.bases[0]='coral-club-emi';
 assert.ok(game.queueSteal(game.match.bases[0]));
 const at=clock=>{
  game.steal.clock=clock;
  const s={...game.stealScene(),followAction:true,controlRail:true};
  const b=ballFor(s),c=defensiveFieldCamera(s,b);
  const runner=s.runners.find(r=>r.id===s.stealRunnerId);
  return{c,runner:fieldProject(runner.point),b};
 };
 const start=at(game.steal.releaseAt-.01),finish=at(game.steal.tagAt);
 assert.ok(inside(start.runner,start.c));assert.ok(start.c.width<900);
 assert.ok(inside(finish.runner,finish.c)&&inside(finish.b,finish.c));
});
