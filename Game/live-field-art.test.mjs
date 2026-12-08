import {suspendApprovedFieldRegistries} from './test-rig-isolation.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {GroundDefense} from './defense-play.mjs';
import {liveFieldPose,fieldProject,poseLandmark,liveBallPoint,LIVE_FIELD_SCALE,poseGround} from './live-field-art.mjs';
import {FlightDefense} from './flight-defense.mjs';
import {APPROVED_FIELD_CAST,approvedFieldPose} from './field-atlas.mjs';
import {rigDefenseSettings} from './rig-defense-settings.mjs';

test('the flight targets the final glove whether a receiver plants before or after the catch',()=>{
 for(const [teamId,batterId,target,base,movingAtCatch] of [
  ['coral-club','navy-stars-ryan',{x:-61,y:65},'2B',false],
  ['navy-stars','coral-club-emma',{x:-30,y:90},'3B',true]
 ]){
  const play=new GroundDefense({teamId,batterId,target,ballTravel:.36,runnerTime:8,...rigDefenseSettings(teamId)});
  play.step(play.collectAt+.01);assert.equal(play.throwTo(base),true);
  const arrival=play.throw.catchAt;play.step(play.throw.releaseAt+.00001-play.clock);
  const poses=s=>new Map(s.players.map(p=>[p.id,liveFieldPose(s,p)]).filter(([,v])=>v));
  const s=play.state;assert.equal(s.players.find(p=>p.id===s.throwToId).moving,true);
  const targetPoint=liveBallPoint({...s,throwProgress:1},poses(s));
  while(play.clock<arrival-.015){
   play.step(.01);const step=play.state;
   assert.deepEqual(liveBallPoint({...step,throwProgress:1},poses(step)),targetPoint);
  }
  play.step(arrival+.00001-play.clock);const caught=play.state;
  const p=caught.players.find(p=>p.id===caught.ballOwnerId),pose=liveFieldPose(caught,p);
  assert.equal(p.moving,movingAtCatch);assert.equal(pose.action,movingAtCatch?'runA':'receive');
  const atGlove=liveBallPoint(caught,poses(caught));assert.ok(Math.hypot(atGlove.x-targetPoint.x,atGlove.y-targetPoint.y)<.01);
 }
});

test('Ryan and Dylan chase diagonally away with their own alternating rear strides',()=>{
 for(const [id,teamId] of [['navy-stars-ryan','navy-stars'],['coral-club-dylan','coral-club']]){
  const p={id,throws:'R',gloveHand:'L',point:{x:5,y:70},moving:true,motionStartAt:1,motion:{x:4,y:5}};
  const s={phase:'approach',teamId,players:[p],clock:1.05,ball:p.point};
  const a=liveFieldPose(s,p),b=liveFieldPose({...s,clock:1.2},p);
  assert.equal(a.action,'runRearRightA');assert.equal(b.action,'runRearRightB');
  assert.equal(a.asset,b.asset);assert.notDeepEqual(a.rect,b.rect);assert.equal(b.gloveHand,'L');
  for(const motion of [{x:-4,y:5},{x:0,y:5},{x:4,y:0}])assert.equal(liveFieldPose(s,{...p,motion}),null);
 }
});

test('both teams recover after a supported throw without moving its release point',()=>{
 let checked=0;
 for(const id of Object.keys(APPROVED_FIELD_CAST)){
  const release=approvedFieldPose(id,'R','throw');
  if(!release||!approvedFieldPose(id,'R','recovery'))continue;
  const teamId=id.slice(0,id.lastIndexOf('-')),p={id,throws:'R',gloveHand:'L',position:'SS',point:{x:0,y:80}};
  const s={teamId,players:[p],throwFromId:id,throwToId:'receiver',throwStart:p.point,throwEnd:{x:64,y:64},ball:p.point,phase:'throw',possession:'free',throwReleaseAt:1,throwProgress:0};
  const before=liveFieldPose({...s,clock:1},p),after=liveFieldPose({...s,clock:1.25},p);
  assert.equal(before.action,'throw');assert.equal(after.action,'recovery');assert.equal(after.asset,before.asset);
  assert.deepEqual(liveBallPoint(s,new Map([[id,after]])),poseLandmark(release,fieldProject(p.point),'hand'));
  checked++;
 }
 assert.equal(checked,12);
});

test('a fielder carrying to a base keeps running and keeps possession on the glove',()=>{
 for(const [id,teamId,hand] of [['coral-club-emma','coral-club','L'],['navy-stars-ken','navy-stars','R']]){
  const p={id,position:'SS',throws:hand,gloveHand:hand==='L'?'R':'L',point:{x:0,y:40},moving:true,motion:{x:1,y:-8},motionStartAt:1,motionEndAt:2};
  const s={teamId,phase:'carry',players:[p],clock:1.05,ball:p.point,ballOwnerId:id,throwFromId:id,throwToId:id,possession:'fielding-glove'};
  const first=liveFieldPose(s,p),next=liveFieldPose({...s,clock:1.19},p);
  assert.match(first.action,/^run/);assert.notDeepEqual(first.rect,next.rect);
  assert.deepEqual(liveBallPoint(s,new Map([[id,first]])),poseLandmark(first,fieldProject(p.point),'glove'));
 }
});

test('Clara gathers, transfers and throws with her own right glove and left bare release',(t)=>{suspendApprovedFieldRegistries(t);
 const context={teamId:'navy-stars',batterId:'coral-club-emma'},id='navy-stars-mia';
 const target=new GroundDefense(context).state.players.find(p=>p.id===id).point;
 const play=new GroundDefense({...context,target});
 for(let n=0;n<3000&&play.state.phase!=='gather';n++)play.step(.01);
 const s=play.state,actor=s.players.find(p=>p.id===id),pose=liveFieldPose(s,actor);
 assert.equal(s.phase,'gather');assert.equal(s.fielderId,id);assert.equal(pose.asset,'navyClaraGather');
 assert.equal(pose.throws,'L');assert.equal(pose.gloveHand,'R');
 assert.deepEqual(liveBallPoint(s,new Map([[id,pose]])),poseLandmark(pose,poseGround(pose,actor)));
 assert.equal(liveFieldPose(s,{...actor,throws:'R'}),null);
 for(let n=0;n<3000&&!play.canThrow;n++)play.step(.01);
 assert.equal(play.canThrow,true);play.throwTo('1B');
 assert.equal(liveFieldPose(play.state,play.state.players.find(p=>p.id===id)).asset,'navyClaraTransfer');
 for(let n=0;n<3000&&play.state.phase!=='throw';n++)play.step(.01);
 assert.equal(liveFieldPose(play.state,play.state.players.find(p=>p.id===id)).asset,'navyClaraThrow');
});

test('Coral Sora transfers and throws to first with her own right-handed catcher art and release point',(t)=>{suspendApprovedFieldRegistries(t);
 const play=new GroundDefense({teamId:'coral-club',batterId:'navy-stars-ryan',target:{x:0,y:4},ballTravel:.6});
 for(let n=0;n<3000&&!play.canThrow;n++)play.step(.01);
 assert.equal(play.canThrow,true);let s=play.state,actor=s.players.find(p=>p.id==='coral-club-sora');
 assert.equal(s.fielderId,actor.id);assert.equal(liveFieldPose(s,actor).asset,'coralCatcherTransfer');
 play.throwTo('1B');for(let n=0;n<3000&&play.state.phase!=='throw';n++)play.step(.01);
 s=play.state;assert.equal(s.phase,'throw');actor=s.players.find(p=>p.id==='coral-club-sora');const pose=liveFieldPose(s,actor);
 assert.equal(pose.asset,'coralCatcherThrow');assert.equal(pose.throws,'R');assert.equal(pose.gloveHand,'L');
 assert.deepEqual(liveBallPoint({...s,throwProgress:0},new Map([[actor.id,pose]])),poseLandmark(pose,poseGround(pose,actor),'hand'));
 assert.equal(liveFieldPose(s,{...actor,throws:'L'}),null);
 const receiver=s.players.find(p=>p.id===s.throwToId);
 assert.equal(liveFieldPose({...s,throwEnd:{x:s.throwStart.x-10,y:s.throwEnd.y},players:s.players.map(p=>p.id===receiver.id?{...p,point:{x:actor.point.x-10,y:actor.point.y}}:p)},actor),null);
});

test('Clara and Emi catches retain right gloves and visible ball possession',(t)=>{suspendApprovedFieldRegistries(t);
 for(const [teamId,batterId,id]of [['navy-stars','coral-club-emma','navy-stars-mia'],['coral-club','navy-stars-ryan','coral-club-emi']]){
  const play=new FlightDefense({teamId,batterId,contact:{quality:.6,launchAngle:40,direction:0}});
  for(let n=0;n<3000&&!play.finished;n++)play.step(.01);
  assert.equal(play.finished,true);
  const s=play.state,p=s.players.find(p=>p.id===id),pose=liveFieldPose(s,p);
  assert.equal(s.fielderId,id);assert.equal(s.airCatch,true);assert.equal(pose.action,'catch');assert.equal(pose.throws,'L');assert.equal(pose.gloveHand,'R');
  assert.deepEqual(liveBallPoint(s,new Map([[id,pose]])),poseLandmark(pose,poseGround(pose,p)));
  assert.equal(liveFieldPose(s,{...p,throws:'R'}),null);
 }
});
test('base landmarks align to the illustrated park without reflecting the field',(t)=>{suspendApprovedFieldRegistries(t);const d=90/Math.sqrt(2),a=fieldProject({x:d,y:d}),b=fieldProject({x:-d,y:d}),home=fieldProject({x:0,y:0});assert.ok(Math.abs(a.x-1238)<1);assert.ok(Math.abs(a.y-495)<1);assert.ok(Math.abs(b.x-298)<1);assert.deepEqual(home,{x:768,y:870});assert.ok(LIVE_FIELD_SCALE>0);});
test('approved Jasper fields, transfers and throws while possession stays at the authored hand and glove',(t)=>{suspendApprovedFieldRegistries(t);
 const p=new GroundDefense();while(!p.canThrow)p.step(.01);let s=p.state,ken=s.players.find(x=>x.id==='navy-stars-ken'),pose=liveFieldPose(s,ken);assert.equal(ken.name,'Jasper');assert.equal(pose.asset,'navyKenField');assert.equal(pose.action,'transfer');assert.equal(pose.throws,'R');assert.equal(pose.gloveHand,'L');let poses=new Map(s.players.map(x=>[x.id,liveFieldPose(s,x)]).filter(([,pose])=>pose));assert.deepEqual(liveBallPoint(s,poses),poseLandmark(pose,fieldProject(ken.point)));
 p.throwTo('1B');s=p.state;assert.equal(liveFieldPose(s,ken).action,'transfer');while(p.state.phase!=='throw')p.step(.01);pose=liveFieldPose(p.state,ken);assert.equal(pose.action,'throw');assert.equal(pose.asset,'navyKenField');while(!p.finished)p.step(.01);s=p.state;const sora=s.players.find(x=>x.id==='navy-stars-sora'),receive=liveFieldPose(s,sora);assert.equal(receive.asset,'fieldnavystarssora');assert.equal(receive.action,'receive');poses=new Map(s.players.map(x=>[x.id,liveFieldPose(s,x)]).filter(([,pose])=>pose));assert.deepEqual(poseGround(receive,sora),fieldProject(sora.bagContact));assert.deepEqual(liveBallPoint(s,poses),poseLandmark(receive,fieldProject(sora.bagContact)));
});
test('another identity or unsupported throwing direction never borrows the inspected throw art',(t)=>{suspendApprovedFieldRegistries(t);const p=new GroundDefense({bases:['coral-club-mia',null,null]});while(!p.canThrow)p.step(.01);p.throwTo('2B');const s=p.state,ken=s.players.find(x=>x.id==='navy-stars-ken');assert.notEqual(liveFieldPose(s,ken),'kenLoad');assert.equal(liveFieldPose({...s,teamId:'coral-club'},ken),null);assert.equal(liveFieldPose(s,{...ken,id:'unregistered-fielder'}),null);});
test('approved Dylan art preserves R throw and L glove and rejects an unsupported rear-running view',(t)=>{suspendApprovedFieldRegistries(t);
 const p=new GroundDefense({target:{x:-120,y:210}});while(!p.canThrow)p.step(.01);let s=p.state,dylan=s.players.find(x=>x.id==='navy-stars-dylan');assert.equal(s.fielderId,dylan.id);let pose=liveFieldPose(s,dylan);assert.equal(pose.asset,'navyDylanField');assert.equal(pose.throws,'R');assert.equal(pose.gloveHand,'L');assert.deepEqual(liveBallPoint(s,new Map([[dylan.id,pose]])),poseLandmark(pose,poseGround(pose,dylan)));
 assert.equal(liveFieldPose({...s,phase:'approach',ballOwnerId:null},{...dylan,moving:true,motion:{x:0,y:10}}),null);p.throwTo('1B');s=p.state;pose=liveFieldPose(s,s.players.find(x=>x.id===dylan.id));assert.equal(pose.action,'transfer');while(p.state.phase!=='throw')p.step(.01);pose=liveFieldPose(p.state,p.state.players.find(x=>x.id===dylan.id));assert.equal(pose.action,'throw');
});
test('Coral Ken and Noah use only their exact approved fielding sheets with visible possession',(t)=>{suspendApprovedFieldRegistries(t);
 for(const [target,id,asset]of [[{x:-40,y:115},'coral-club-ken','coralKenField'],[{x:120,y:210},'coral-club-noah','coralNoahField']]){
  const p=new GroundDefense({teamId:'coral-club',batterId:'navy-stars-ryan',target});while(!p.canThrow)p.step(.01);const s=p.state,actor=s.players.find(x=>x.id===id),pose=liveFieldPose(s,actor);assert.equal(s.fielderId,id);assert.equal(pose.asset,asset);assert.equal(pose.throws,'R');assert.equal(pose.gloveHand,'L');assert.deepEqual(liveBallPoint(s,new Map([[id,pose]])),poseLandmark(pose,poseGround(pose,actor)));assert.equal(liveFieldPose(s,{...actor,throws:'L'}),null);assert.equal(liveFieldPose({...s,teamId:'navy-stars'},actor),null);
 }
});
