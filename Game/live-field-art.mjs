import {battedBallAt} from './batted-ball.mjs';
import {approvedFieldPose,APPROVED_FIELD_CAST,FIELD_STANDBY_CAST} from './field-atlas.mjs';
import {CATCHER_CAST,catcherFieldPose} from './opposing-art.mjs';
import {fieldLocomotionPose,fieldActionPose} from './field-motion.mjs';
import {fieldControlPose} from './field-control-art.mjs';
import {fieldThrowPose} from './field-throw-art.mjs';
import {fieldReceivePose} from './field-receive-art.mjs';
import {fieldRelayPose} from './field-relay-art.mjs';
import {secondBasePose} from './second-base-art.mjs';
import {secondPivotPose} from './second-pivot-art.mjs';
import {fieldProject} from './field-camera.mjs';
import {CATCH_CLIPS,CATCH_FRAME_SIZE} from './field-catch-data.mjs';
import {BASE_POINTS,STANDING_CATCH_HEIGHT} from './defense-play.mjs';
export {fieldProject};
// Source coordinates are registered to the feet; images are never mirrored.
export const LIVE_FIELD_POSES={
 kenRunA:{asset:'fielder',rect:[0,0,510,1024],anchor:[240,900],glove:[330,665]},
 kenRunB:{asset:'fielder',rect:[512,0,510,1024],anchor:[770,900],glove:[965,490]},
 kenGather:{asset:'fielder',rect:[1024,0,512,1024],anchor:[1275,800],glove:[1280,820]},
 kenLoad:{asset:'fieldThrow',rect:[0,0,520,1024],anchor:[470,920],glove:[320,455],hand:[130,235]},
 kenRelease:{asset:'fieldThrow',rect:[520,0,504,1024],anchor:[930,920],glove:[790,465],hand:[980,405],mask:[[520,0],[1024,0],[1024,1024],[565,1024],[565,800],[520,800]]},
 soraReceive:{asset:'fieldThrow',rect:[1024,0,512,1024],anchor:[1470,705],glove:[1115,370],bagFoot:true},
 miaCatch:{asset:'flyFielder',rect:[0,0,545,1024],anchor:[280,960],glove:[345,100]}
};
export const LIVE_FIELD_SCALE=.14;
export const fieldPoseDefinition=pose=>typeof pose==='string'?LIVE_FIELD_POSES[pose]:pose;
export function poseGround(pose,p){const f=fieldPoseDefinition(pose),bag=f?.originBagPoint??(f?.bagFoot&&p.bagContact);return fieldProject(bag?{x:bag.x+(f.bagGroundOffset?.x??0),y:bag.y+(f.bagGroundOffset?.y??0)}:p.point);}
// The receiver may still be running from the other side of the thrower.
// Select a directional drawing from the committed flight, not that moving body.
const throwsRight=(s,p,receiver)=>(s.throwEnd??receiver?.point)?.x>(s.throwStart??p.point).x;
function movingFieldPose(s,p,pose){
 const native=fieldLocomotionPose(s,p);
 if(native)return native;
 const elapsed=s.clock-(p.motionStartAt??0);
 const secondStride=Math.floor(Math.max(0,elapsed)*7)%2===1;
 const motion=p.motion;
 if(!motion)return null;
 if(motion.y>0&&motion.x>0&&Math.abs(motion.x-motion.y)<=(motion.x+motion.y)*Math.tan(Math.PI/8)){
  return pose(secondStride?'runRearRightB':'runRearRightA');
 }
 // A lateral chase can use the player's own forward steps while tracking the plate.
 if(motion.y<0||(motion.y===0&&motion.x&&p.position))return pose(secondStride?'runB':'runA');
 return null;
}
function fieldStandbyPose(s,p){
 const views=FIELD_STANDBY_CAST[p.id];
 if(!views||!p.id.startsWith(s.teamId+'-')||p.moving||p.tagging||p.fieldAction)return null;
 if(p.id===s.ballOwnerId||p.id===s.throwFromId||p.id===s.throwToId||p.id===s.fielderId)return null;
 const catcher=p.position==='C';
 if(p.throws!==(catcher?'R':'L'))return null;
 const dx=s.ball.x-p.point.x,dy=s.ball.y-p.point.y;
 if(Math.abs(dy)<1||Math.abs(dx)>Math.abs(dy))return null;
 return views[dy>0?'rear':'front']??null;
}

export function liveFieldPose(s,p){
 return fieldPlayPose(s,p)??fieldStandbyPose(s,p);
}
function driveGlove(s,id){
 if(s.flightType!=='Line drive'||!s.driveMeet||s.battedFlight?.wallTime!=null)return null;
 const actor=s.players?.find(player=>player.id===id);
 if(!actor)return null;
 const clip=CATCH_CLIPS[id];
 if(clip?.planted&&actor.throws==='L'&&actor.gloveHand==='R'){
  const [w,h]=CATCH_FRAME_SIZE,[gx,gy,hx,hy]=clip.frames[0];
  return {asset:clip.asset,sourceWidth:w*4,rect:[0,0,w,h],anchor:clip.anchor,glove:[gx,gy],hand:[hx,hy],
   throws:'L',gloveHand:'R',scale:clip.scale,source:'painted-line-catch',action:'catch',frameIndex:0};
 }
 if(actor.throws!=='R'||actor.gloveHand!=='L')return null;
 const receive=approvedFieldPose(id,actor.throws,'receive');
 return receive?{...receive,action:'catch',source:'painted-line-catch'}:null;
}
function frontBagCatch(s,p){
 if(!CATCH_CLIPS[p.id]?.planted||p.position!=='1B'||p.covering!=='1B'||!p.bagContact||
    p.moving||s.throwToId!==p.id||!s.throwStart||!Number.isFinite(s.throwCatchAt)||
    !['throw','received','secured','complete'].includes(s.phase))return null;
 const dx=s.throwStart.x-p.bagContact.x,dy=s.throwStart.y-p.bagContact.y;
 if(dx>=0||dy>=0||Math.abs(dx-dy)>Math.abs(dx+dy)*Math.tan(Math.PI/8))return null;
 const state={...s,flightType:null,moveEnabled:false,airCatch:s.phase!=='throw',catchAt:s.throwCatchAt};
 const pose=flyCatchPose(state,p);
 if(!pose)return null;
 const contact=flyCatchPose({...state,clock:s.throwCatchAt},p);
 const offset=poseLandmark(contact,{x:0,y:0});
 return {...pose,action:'receive',catchOffset:[offset.x,offset.y]};
}
function flyCatchPose(s,p){
 const clip=CATCH_CLIPS[p.id];
 if(!clip||p.throws!==clip.throws||p.gloveHand!==(clip.throws==='R'?'L':'R'))return null;
 const drive=driveGlove(s,p.id);if(drive)return drive;
 const held=s.airCatch&&s.ballOwnerId===p.id;
 const contact=held||!s.moveEnabled?s.catchAt:s.catchReachAt??s.landingAt;
 if(!Number.isFinite(contact))return null;
 // Hold the open glove until contact; recoil starts only on confirmed possession.
 const dt=s.clock-contact,progress=held?6+Math.max(0,dt)*16:6+Math.min(0,dt)*12;
 const index=Math.min(15,Math.max(0,Math.round(progress)));
 const [w,h]=CATCH_FRAME_SIZE,x=(index%4)*w,y=Math.floor(index/4)*h;
 const [gx,gy,hx,hy]=clip.frames[index];
 return {asset:clip.asset,sourceWidth:4*w,rect:[x,y,w,h],anchor:[x+clip.anchor[0],y+clip.anchor[1]],
  glove:[x+gx,y+gy],hand:[x+hx,y+hy],scale:clip.scale,action:'catch',frameIndex:index,
  throws:p.throws,gloveHand:p.gloveHand,source:'painted-fly-catch',containsBall:false};
}
function fieldPlayPose(s,p){
 if(p.fieldAction){
  if(!['dive','slide'].includes(p.fieldAction.kind))return null;
  const action=fieldActionPose(s,p);
  if(action)return action;
 }
 const pivot=secondPivotPose(s,p);if(pivot)return pivot;
 const second=secondBasePose(s,p);if(second)return second;
 if(p.tagging)return null;
 const relay=fieldRelayPose(s,p);if(relay)return relay;
 const receiving=fieldReceivePose(s,p);if(receiving)return receiving;
 const front=frontBagCatch(s,p);if(front)return front;
 if(CATCHER_CAST[p.id]&&p.id.startsWith(s.teamId+'-')&&p.throws==='R'){
  const receiver=s.players.find(x=>x.id===s.throwToId);
  if(s.throwFromId===p.id&&['transfer','throw'].includes(s.phase))return throwsRight(s,p,receiver)?catcherFieldPose(p.id,p.throws,s.phase==='throw'?'throw':'transfer'):null;
  return s.ballOwnerId===p.id&&s.ball.y<=p.point.y+3?catcherFieldPose(p.id,p.throws,'transfer'):null;
 }
 if(APPROVED_FIELD_CAST[p.id]&&p.id.startsWith(s.teamId+'-')){
  const pose=action=>approvedFieldPose(p.id,p.throws,action),receiver=s.players.find(x=>x.id===s.throwToId);
  if(s.airCatch&&p.id===s.fielderId&&(s.phase==='caught'||s.phase==='complete'||(!p.moving&&s.clock>=s.catchAt-.50)||s.clock>=s.catchAt-.09)){
   return flyCatchPose(s,p)??pose('catch');
  }
  // A user-controlled fielder can set the glove before the outcome is known.
  if(s.moveEnabled&&p.id===s.activeFielderId&&s.phase==='airborne'&&s.landingAt-s.clock<1.15&&
     (!p.moving||(s.driveMeet?.time??s.catchReachAt??s.landingAt)-s.clock<=.09)&&
     s.fieldingTarget&&Math.hypot(p.point.x-s.fieldingTarget.x,p.point.y-s.fieldingTarget.y)<6){
   const waiting=flyCatchPose(s,p)??pose('catch');
   if(waiting&&!waiting.containsBall)return waiting;
  }
  const steppedThrow=fieldThrowPose(s,p);if(steppedThrow)return steppedThrow;
  const control=fieldControlPose(s,p);if(control)return control;
  if(p.id===s.fielderId&&!p.moving&&s.phase==='approach'&&s.fieldingTouchAt>=s.clock&&s.fieldingTouchAt-s.clock<=.14){
   const low=pose('gather');
   if(low)return {...low,contactAt:s.fieldingTouchAt};
  }
  const holdingCatch=s.phase==='secured'&&s.possession==='receiving-glove'&&s.ballOwnerId===p.id;
  if(s.throwToId===p.id&&s.throwFromId!==p.id&&p.bagContact&&(['throw','received','complete'].includes(s.phase)||holdingCatch)){
   const from=s.players.find(x=>x.id===s.throwFromId),receive=pose('receive');
   const supportedBase=!receive?.bases||receive.bases.includes(p.covering??s.target);
   const supportedOrigin=!receive?.fromPositions||receive.fromPositions.includes(from?.position);
   return receive&&supportedBase&&supportedOrigin&&(s.throwStart??from?.point)?.x<p.point.x?{...receive,anchor:receive.bagAnchor??[350,1235],bagFoot:true}:null;
  }
  if(p.moving&&s.ballOwnerId===p.id&&(s.phase==='carry'||s.possession==='receiving-glove'))return movingFieldPose(s,p,pose);
  if(s.throwFromId===p.id&&s.throwToId!==p.id&&throwsRight(s,p,receiver)&&Number.isFinite(s.throwReleaseAt)&&!p.moving){
   const sinceRelease=s.clock-s.throwReleaseAt;
   if(sinceRelease>=.16&&(s.phase==='throw'||(sinceRelease<.75&&['received','secured','complete'].includes(s.phase)))){
    const recovery=pose('recovery'),release=pose('throw');
    if(recovery&&release){
     const offset=poseLandmark(release,{x:0,y:0},'hand');
     return {...recovery,releaseOffset:[offset.x,offset.y]};
    }
   }
  }
  if(s.throwFromId===p.id&&['transfer','throw'].includes(s.phase)){
   // Separate the hands before extension. The front view has the bare right
   // hand cocked by the shoulder and the left glove raised toward the target.
   const extend=throwsRight(s,p,receiver);
   if(s.phase==='transfer'&&s.throwReleaseAt>s.clock&&s.throwReleaseAt-s.clock<=.145){
    const high=pose('receive');
    if(high&&!high.bagFoot&&!high.bagAnchor)return {...high,action:'load',ballLandmark:'hand'};
   }
   // With no matching extension keep the ball at the raised bare hand.
   // Never aim the screen-right illustration back across the diamond.
   if(!extend){
    if(!Number.isFinite(s.throwReleaseAt)||!s.throwEnd||p.moving)return null;
    if(s.phase==='transfer')return pose('receive')?.bagAnchor?null:pose('transfer');
    const high=pose('receive');
    return high&&!high.bagAnchor?{...high,action:'load',ballLandmark:'hand'}:null;
   }
   return pose(s.phase==='transfer'?'transfer':'throw');
  }
  if(p.id===s.fielderId&&s.phase==='gather')return pose('gather');
  if(s.ballOwnerId===p.id)return pose('transfer');
  if(p.moving)return movingFieldPose(s,p,pose);
  return fieldLocomotionPose(s,p)??(s.ball.y<=p.point.y+3?pose('ready'):null);
 }
 if(s.teamId!=='navy-stars')return null;
 if(p.id==='navy-stars-mia'&&p.id===s.fielderId&&s.airCatch&&(s.phase==='caught'||s.phase==='complete'||(s.phase==='airborne'&&s.clock>=s.catchAt-.50)))return 'miaCatch';
 if(p.id==='navy-stars-ken'){
  if(p.id===s.fielderId){
   if(s.phase==='transfer')return s.target==='1B'&&s.throwFromId===p.id?'kenLoad':null;
   if(s.phase==='throw')return s.target==='1B'&&s.throwFromId===p.id?'kenRelease':null;
   if(s.phase==='carry')return null;
   if(s.phase==='gather'||s.ballOwnerId===p.id)return 'kenGather';
   if(s.phase==='approach'&&s.ball.y<=p.point.y+2)return Math.floor(s.clock*7)%2?'kenRunB':'kenRunA';
  }
  return null;
 }
 if(p.id==='navy-stars-sora'&&p.covering==='1B'&&p.bagContact&&(!s.throwFromId||s.players.find(x=>x.id===s.throwFromId)?.point.x<p.point.x))return 'soraReceive';
 return null;
}
export function poseLandmark(pose,point,landmark='glove'){
 const p=fieldPoseDefinition(pose),at=p[landmark]??p.glove,scale=p.scale??LIVE_FIELD_SCALE;
 return{x:point.x+(at[0]-p.anchor[0])*scale,y:point.y+(at[1]-p.anchor[1])*scale};
}
// Elevated field view. Give high flies enough screen height to read their apex;
 // keep drives direct and grass skips close to the projected turf.
export function battedHeightScale(flight){
 if(!flight)return 1.2;
 if(flight.ground)return 4;
 const arc=Math.max(0,Math.min(1,(flight.angle-20)/16));
 return 1.2+4.2*arc;
}
export function lineDrivePoint(s,time,ball){
 const f=s.battedFlight,ground=fieldProject(ball),origin=fieldProject({x:0,y:0});
 const endTime=Math.min(f.landingTime,f.wallTime??Infinity);
 if(time>=endTime)return {x:ground.x,y:ground.y-ball.z*battedHeightScale(f)};
 const meet=s.driveMeet,arrival=meet?.time??endTime;
 const end=fieldProject(meet?.point??battedBallAt(f,endTime));
 const clip=meet&&CATCH_CLIPS[s.fielderId],drive=meet&&driveGlove(s,s.fielderId);
 let pocketX=0,pocketY=meet?-74:0;
 if(drive){const pocket=poseLandmark(drive,{x:0,y:0});pocketX=pocket.x;pocketY=pocket.y;}
 else if(clip){const [gx,gy]=clip.frames[6];pocketX=(gx-clip.anchor[0])*clip.scale;pocketY=(gy-clip.anchor[1])*clip.scale;}
 // A liner travels from bat height to glove height on one screen-space line.
 // Never jump to the pocket when the catch drawing first enters the scene.
 const atMeet=fieldProject(battedBallAt(f,arrival));
 const progress=Math.min(1,Math.hypot(ground.x-origin.x,ground.y-origin.y)/Math.max(1,Math.hypot(atMeet.x-origin.x,atMeet.y-origin.y)));
 let incoming;
 if(time<=arrival)incoming={x:origin.x+(end.x+pocketX-origin.x)*progress,y:origin.y-55+(end.y+pocketY-origin.y+55)*progress};
 const landing=fieldProject(battedBallAt(f,endTime));
 if(!incoming){
  const q=Math.min(1,(time-arrival)/Math.max(.001,endTime-arrival));
  incoming={x:end.x+pocketX+(landing.x-end.x-pocketX)*q,y:end.y+pocketY+(landing.y-end.y-pocketY)*q};
 }
 if(!meet||meet.weight===undefined||meet.weight===1)return incoming;
 // An unreachable liner carries into the grass instead of aiming for an empty glove.
 const travel=Math.min(1,Math.hypot(ground.x-origin.x,ground.y-origin.y)/Math.max(1,Math.hypot(landing.x-origin.x,landing.y-origin.y)));
 const clear={x:ground.x,y:ground.y-55*(1-travel)};
 return{x:clear.x+(incoming.x-clear.x)*meet.weight,y:clear.y+(incoming.y-clear.y)*meet.weight};
}
export function liveBallPoint(s,poses){
 const ground=fieldProject(s.ball),heightScale=s.possession==='free'?battedHeightScale(s.battedFlight):1.2;
 if(s.possession==='free'&&s.flightType==='Line drive'&&s.phase==='airborne'&&s.battedFlight&&s.battedFlight.wallTime==null)return lineDrivePoint(s,s.clock,s.ball);
 const pickup=poses.get(s.fielderId);
 if(s.phase==='approach'&&pickup?.action==='gather'&&Number.isFinite(pickup.contactAt)){
  const actor=s.players.find(p=>p.id===s.fielderId),at=poseLandmark(pickup,poseGround(pickup,actor));
  const q=Math.max(0,Math.min(1,1-(pickup.contactAt-s.clock)/.12)),blend=q*q*(3-2*q);
  return{x:ground.x+(at.x-ground.x)*blend,y:ground.y-s.ball.z*heightScale+(at.y-ground.y+s.ball.z*heightScale)*blend};
 }
 if(s.phase==='tag'){const actor=s.players.find(p=>p.id===s.ballOwnerId),pose=poses.get(actor?.id);if(pose?.source==='shared-3d-second-base')return poseLandmark(pose,poseGround(pose,actor));return{x:ground.x,y:ground.y-s.ball.z*heightScale};}
 if(s.phase==='airborne'&&s.airCatch&&s.fielderId==='navy-stars-mia'&&poses.get(s.fielderId)==='miaCatch'){
  const q=Math.min(1,s.clock/s.catchAt),offset=poseLandmark('miaCatch',{x:0,y:0});
  return{x:ground.x+offset.x*q**4,y:ground.y-s.ball.z*heightScale+(offset.y+(s.catchHeight??6)*heightScale)*q**4};
 }
 const incoming=poses.get(s.fielderId);
 if(s.phase==='airborne'&&incoming?.source==='painted-fly-catch'){
  const contact=s.moveEnabled?s.catchReachAt??s.landingAt:s.catchAt;
  const t=Math.min(1,Math.max(0,1+(s.clock-contact)/.50)),blend=t*t*(3-2*t);
  const actor=s.players.find(p=>p.id===s.fielderId);
  const pocket=poseLandmark(incoming,poseGround(incoming,actor));
  const freeY=ground.y-s.ball.z*heightScale,height=s.moveEnabled?STANDING_CATCH_HEIGHT:s.catchHeight??6;
  return{x:ground.x+(pocket.x-ground.x)*blend,
   y:freeY+(pocket.y-Math.max(0,s.ball.z-height)*heightScale-freeY)*blend};
 }
 if(s.moveEnabled&&s.phase==='airborne'&&incoming?.action==='catch'){
  const fielder=s.players.find(p=>p.id===s.fielderId),foot=fieldProject(fielder.point),glove=poseLandmark(incoming,foot);
  const t=Math.max(0,Math.min(1,(1.15-(s.landingAt-s.clock))/.24)),blend=t*t*(3-2*t);
  const freeY=ground.y-s.ball.z*heightScale;
  const gloveY=glove.y-Math.max(0,s.ball.z-8)*heightScale;
  return{x:ground.x+(glove.x-foot.x)*blend,y:freeY+(gloveY-freeY)*blend};
 }
 if(s.phase==='airborne'&&s.airCatch&&typeof incoming==='object'&&incoming?.action==='catch'){
  const q=Math.min(1,s.clock/s.catchAt),fielder=s.players.find(p=>p.id===s.fielderId),at=poseLandmark(incoming,fieldProject(fielder.point));
  return{x:ground.x+(at.x-ground.x)*q**8,y:ground.y-s.ball.z*heightScale+(at.y-ground.y+s.ball.z*heightScale)*q**8};
 }
 if(s.possession!=='free'&&s.ballOwnerId&&poses.has(s.ballOwnerId)){
  const p=s.players.find(p=>p.id===s.ballOwnerId),pose=poses.get(p.id);
  return poseLandmark(pose,poseGround(pose,p),pose.ballLandmark??(pose.containsBall||s.possession==='throwing-hand'?'hand':'glove'));
 }
 if(s.phase==='throw'){
  const q=s.throwProgress,from=s.players.find(p=>p.id===s.throwFromId),to=s.players.find(p=>p.id===s.throwToId);
  const launch=poses.get(from?.id),frozen=launch?.releaseOffset&&s.throwStart?(launch.originBagPoint?poseGround(launch,from):fieldProject(s.throwStart)):null;
  const a=frozen?{x:frozen.x+launch.releaseOffset[0],y:frozen.y+launch.releaseOffset[1]}:launch?poseLandmark(launch,poseGround(launch,from),'hand'):fieldProject(s.throwStart??from?.point??s.ball);
  if(!launch)a.y-=from?.position==='C'?60:93;
  let receiving=poses.get(to?.id),receiver=to;
  if(to?.moving&&s.throwEnd&&Number.isFinite(s.throwCatchAt)){
   // Target the glove at the interception point, even if the fielder will
   // still be running when the ball arrives.
   const moving=s.throwCatchAt<to.motionEndAt;
   receiver={...to,point:s.throwEnd,moving,bagContact:moving?null:BASE_POINTS[to.covering]};
   const caught={...s,clock:s.throwCatchAt,phase:'received',possession:'receiving-glove',ballOwnerId:to.id};
   receiving=liveFieldPose(caught,receiver);
  }
  const foot=receiving?poseGround(receiving,receiver):fieldProject(s.throwEnd??to?.point??s.ball);
  const b=receiving?.catchOffset?{x:foot.x+receiving.catchOffset[0],y:foot.y+receiving.catchOffset[1]}:receiving?poseLandmark(receiving,foot):foot;
  if(!receiving)b.y-=to?.position==='C'?49:70;
  const lift=Math.min(38,Math.hypot(b.x-a.x,b.y-a.y)*.085);
  return{x:a.x+(b.x-a.x)*q,y:a.y+(b.y-a.y)*q-Math.sin(Math.PI*q)*lift};
 }
 return{x:ground.x,y:ground.y-s.ball.z*heightScale};
}
// The tracking ball needs extra contrast in flight. Ease it down to the
// size of the pocket only at a registered glove, in the same field units.
export function fieldBallRadius(s,poses,ball,trackingRadius){
 const id=s.phase==='throw'?s.throwToId:s.ballOwnerId??s.fielderId;
 const pose=fieldPoseDefinition(poses.get(id));
 if(!pose?.glove||!['catch','receive','secure'].includes(pose.action))return trackingRadius;
 const player=s.players.find(p=>p.id===id);
 if(!player)return trackingRadius;
 const pocket=poseLandmark(pose,poseGround(pose,player));
 const distance=Math.hypot(ball.x-pocket.x,ball.y-pocket.y);
 const t=Math.min(1,distance/32);
 const seated=Math.min(2.85,trackingRadius);
 return seated+(trackingRadius-seated)*t*t*(3-2*t);
}
// Some approved transfers contain their one held baseball. Free-flight and tag
// states always use the live ball; never draw a second ball on a held cutout.
export function fieldBallIsPainted(s,poses){return s.phase!=='tag'&&s.possession!=='free'&&!!s.ballOwnerId&&!!fieldPoseDefinition(poses.get(s.ballOwnerId))?.containsBall;}
