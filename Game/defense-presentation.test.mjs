import test from 'node:test';import assert from 'node:assert/strict';
import {createSceneRenderer,SCENE_ASSETS,pitchingPosition,pitchingContactBall,defensiveHomePlate,PITCHING_GEOMETRY} from './scene-render.mjs';
import {DeviceGame} from './device-game.mjs';
import {PITCH_WINDUP_SECONDS} from './engine.mjs';
import {nativePitcherPose,defensivePitcherPose,defensivePitcherFrame} from './pitching-art.mjs';
import {approvedFieldPose,FIELD_STANDBY_CAST} from './field-atlas.mjs';
import {catcherFieldPose} from './opposing-art.mjs';
import {TEAMS} from './rosters.mjs';
import {DEFENSE_SPOTS} from './defense-play.mjs';

test('batting panorama follows the venue while handedness and aim stay on the live canvas',async()=>{
 const previous=globalThis.Image;
 globalThis.Image=class {constructor(){this.naturalWidth=1536;this.naturalHeight=1024;}set src(url){this.url=url;queueMicrotask(()=>this.onload());}};
 try{
  let builds=0;
  const context=props=>new Proxy(props,{get:(o,k)=>o[k]??(()=>{})});
  const ctx=context({}),bg=context({clearRect(){builds++;}});
  const field={dataset:{},getContext:()=>ctx,getBoundingClientRect:()=>({left:80,top:50,width:600,height:360})};
  const renderer=createSceneRenderer(field,null,{getContext:()=>bg});
  await renderer.ready;
  const game=new DeviceGame();game.start();
  const s=game.sceneState();
  await renderer.prepareVenue('navy-stars');
  renderer.draw({...s,homeTeamId:'navy-stars',batterHand:'R'});
  assert.equal(field.dataset.bats,'R');
  await renderer.prepareBatter('navy-stars-dylan','L');
  renderer.draw({...s,homeTeamId:'navy-stars',batterId:'navy-stars-dylan',batterHand:'L'});
  assert.equal(field.dataset.bats,'L');
  assert.equal(builds,1);
  assert.deepEqual(renderer.point({clientX:380,clientY:230}),{x:800,y:480});
  await renderer.prepareVenue('coral-club');
  renderer.draw({...s,homeTeamId:'coral-club'});
  assert.equal(builds,2);
 }finally{globalThis.Image=previous;}
});

test('both teams keep nine field locations and their own figures through pitch and field cameras',async()=>{
 const previous=globalThis.Image,images=[],dots=[];
 globalThis.Image=class {constructor(){this.naturalWidth=1536;this.naturalHeight=1024;}set src(url){this.url=url;queueMicrotask(()=>this.onload());}};
 try{
  const ctx=new Proxy({drawImage(img){images.push(img.url);},ellipse(x,y,rx,ry){if(rx===ry&&(rx===3.4||rx===5))dots.push([x,y]);}},{get:(o,k)=>o[k]??(()=>{})});
  const renderer=createSceneRenderer({clientWidth:670,getContext:()=>ctx});await renderer.ready;
  for(const team of TEAMS){
   const game=new DeviceGame({teamId:team.id,homeTeamId:team.id,manualFielding:true});game.start();
   await renderer.prepareDefense(team.id);
   const state=game.sceneState();
   for(const draw of ['draw','drawPitching']){
    dots.length=0;images.length=0;renderer[draw](state);
    assert.equal(new Set(dots.map(String)).size,9,team.id+' '+draw);
    if(draw==='draw')for(const p of team.players.filter(p=>!['P','C'].includes(p.position))){
     const ready=FIELD_STANDBY_CAST[p.id]?.front??approvedFieldPose(p.id,p.throws,'ready');
     assert.ok(images.includes(SCENE_ASSETS[ready.asset]),p.name+' missing in batting view');
    }
   }
   game.beginFair({quality:.58,launchAngle:35,direction:.22});
   const s=game.defense;
   // Force an unsupported action and check the identity figure for every position.
   const players=s.players.map(p=>({...p,point:DEFENSE_SPOTS[p.position],fieldAction:{kind:'unknown',direction:{x:0,y:0},progress:0}}));
   dots.length=0;images.length=0;
   renderer.drawDefense({...s,players,ball:{x:0,y:-8,z:1},throwTargets:true,followAction:true,controlRail:true});
   assert.equal(dots.length,9);
   for(const p of players){
    const pose=p.position==='C'?catcherFieldPose(p.id,p.throws,'receive'):FIELD_STANDBY_CAST[p.id]?.front??approvedFieldPose(p.id,p.throws,'ready');
    assert.ok(images.includes(SCENE_ASSETS[pose.asset]),p.name+' missing during play');
   }
  }
 }finally{globalThis.Image=previous;}
});

test('the pitching target spans home plate and a fair ball keeps moving through the camera change',()=>{
 const plate=defensiveHomePlate(),zone=PITCHING_GEOMETRY.zone;
 assert.deepEqual([zone.x-zone.rx,zone.x+zone.rx],[plate[0][0],plate[1][0]]);
 for(const teamId of ['coral-club','navy-stars']){
  const game=new DeviceGame({teamId,homeTeamId:teamId,manualFielding:true});game.start();game.releasePitch();
  for(let i=0;i<300&&game.phase!=='contact';i++)game.step(.01);
  assert.equal(game.phase,'contact');
  const start=game.sceneState(),at=pitchingPosition(start.pitch,start.elapsed,start.pitcherHand);
  assert.deepEqual(pitchingContactBall(start),{x:at.x,y:at.y,r:at.r});
  const play=game.inning.pending;game.step(.04);
  assert.notDeepEqual(pitchingContactBall(game.sceneState()),{x:at.x,y:at.y,r:at.r});
  game.pause();const frozen=game.sceneState().battedPoint;game.step(.05);assert.deepEqual(game.sceneState().battedPoint,frozen);game.resume();
  while(game.phase==='contact')game.step(.02);
  assert.equal(game.phase,'field');assert.equal(game.inning.pending,play);
  assert.ok(game.defense.clock>=.16);assert.ok(game.defense.ball.y>frozen.y);
 }
});

test('receding pitches are occluded by the foreground pitcher in either defensive delivery',async()=>{
 const previous=globalThis.Image,calls=[];
 class ImageStub{constructor(){this.naturalWidth=1600;this.naturalHeight=960;}set src(url){this.url=url;queueMicrotask(()=>this.onload?.());}}
 globalThis.Image=ImageStub;
 try{
  const ctx=new Proxy({drawImage:(image)=>calls.push({kind:'image',url:image.url}),ellipse:(x,y,r)=>calls.push({kind:'ellipse',x,y,r})},{get:(o,k)=>k in o?o[k]:()=>{}});
  const canvas={getContext:()=>ctx};const renderer=createSceneRenderer(canvas);await renderer.ready;
  for(const teamId of ['coral-club','navy-stars']){
   const g=new DeviceGame({teamId,homeTeamId:teamId});g.start();g.releasePitch();
   await renderer.prepareDefense(teamId,{runnerIds:[]});await renderer.prepareOpposing(g.batter.id,g.sceneState().catcherId);
   const s={...g.sceneState(),phase:'flight',elapsed:0};calls.length=0;renderer.drawPitching(s);
   const pose=nativePitcherPose(s)??defensivePitcherPose(s.pitcherId,s.pitcherHand,defensivePitcherFrame(s));
   assert.ok(renderer.metrics.loadedKeys.includes('defensePitchPark'),'The rear park remains loaded when unused old pitching drawings are excluded.');
   assert.ok(renderer.metrics.loadedKeys.includes(pose.asset),'The selected captain delivery remains retained.');
   assert.ok(!renderer.metrics.loadedKeys.includes('defenseRyanNative')&&!renderer.metrics.loadedKeys.includes('ryanPitchNative'),'Ryan held native skin must not load in ordinary gameplay.');
   const ball=calls.findIndex(c=>c.kind==='ellipse'&&Math.abs(c.r-13)<1e-8),pitcher=calls.findIndex(c=>c.kind==='image'&&c.url===SCENE_ASSETS[pose.asset]);
   assert.ok(ball>=0&&pitcher>ball,`Near pitcher must occlude the ball as it leaves an obscured throwing hand: ${teamId}, ball ${ball}, pitcher ${pitcher}, ${pose.asset}.`);
   if(g.batter.id==='coral-club-emma'){
    calls.length=0;
    renderer.drawPitching({...s,phase:'hit',elapsed:1,swingAt:.86,clock:0});
    assert.ok(calls.some(call=>call.url===SCENE_ASSETS.defenseBatemmacontact));
   }
  }
 }finally{globalThis.Image=previous;}
});

test('both defensive deliveries complete the windup before their unchanged pitch flight begins',()=>{
 for(const teamId of ['coral-club','navy-stars']){
  const g=new DeviceGame({teamId,homeTeamId:teamId});g.start();g.releasePitch();const duration=g.pitch.duration;let elapsed=0;
  while(g.phase==='windup'&&elapsed<2){g.step(.01);elapsed+=.01;}
  assert.equal(g.phase,'flight');assert.ok(Math.abs(elapsed-PITCH_WINDUP_SECONDS)<.02);assert.equal(g.elapsed,0);assert.equal(g.pitch.duration,duration);
 }
});

test('missing pitcher artwork labels the actual throwing hand in either view',async()=>{
 const previous=globalThis.Image,text=[];
 class ImageStub{constructor(){this.naturalWidth=1600;this.naturalHeight=960;}set src(url){this.url=url;queueMicrotask(()=>this.onload?.());}}
 globalThis.Image=ImageStub;
 try{
  const ctx=new Proxy({fillText:value=>text.push(value)},{get:(o,k)=>k in o?o[k]:()=>{}});
  const renderer=createSceneRenderer({getContext:()=>ctx});await renderer.ready;
  const g=new DeviceGame({teamId:'coral-club'});g.start();
  for(const hand of ['R','L']){
   const state={...g.sceneState(),pitcherId:'missing-art',pitcherName:'Guest pitcher',pitcherHand:hand};
   for(const view of ['draw','drawPitching']){text.length=0;renderer[view](state);assert.ok(text.includes('Guest pitcher · '+hand+'HP'),JSON.stringify({view,hand,text}));}
  }
 }finally{globalThis.Image=previous;}
});
