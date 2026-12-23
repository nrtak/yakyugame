import {APPROVED_RIG_CLIPS,APPROVED_RIG_ASSETS} from './approved-rig-data.mjs';
import {fieldMotionDirection} from './field-motion.mjs';
import {DEFENSE_STEPS} from './defense-steps.mjs';
// Exact reviewed surfaces and motion approved for this release.
export const RIG_FIELD_CONTROL_CAST={...APPROVED_RIG_CLIPS.control};
// Mia fields a ball coming from home with her right glove. Reuse the
// same motion clock and landmark registration as the other lefties.
for(const clip of Object.values(DEFENSE_STEPS.pickup)){
 const {id,asset,teamId}=clip;
 const direction='second-third';
 const frames=clip.frames.map(([action,index,ax,ay,gx,gy,hx,hy],i)=>({
  action,index,direction,cell:[128*(i%8),160*Math.floor(i/8),128,160],glove:[gx,gy],hand:[hx,hy]
 }));
 RIG_FIELD_CONTROL_CAST[id]={id,asset,teamId,path:clip.path,throws:'L',gloveHand:'R',scale:.96,
  prepLead:.36,settleDuration:.4,atlasSize:[1024,800],frames,directions:{[direction]:{root:clip.frames[0].slice(2,4)}}};
}
export const FIELD_CONTROL_ASSETS=Object.fromEntries(Object.values(RIG_FIELD_CONTROL_CAST).map(c=>[c.asset,c.path??APPROVED_RIG_ASSETS[c.asset]]));
const clampControl=q=>Math.max(0,Math.min(1,q));
export function sampleFieldControl(clip,s,p){
 if(clip.id!==p.id||clip.teamId!==s.teamId||clip.throws!==p.throws||clip.gloveHand!==p.gloveHand||!(clip.scale>0)||p.tagging||p.moving||s.airCatch||p.id!==s.fielderId)return null;
 const touch=s.fieldingTouchAt,collect=s.fieldingCollectAt,start=touch-clip.prepLead;
 if(!Number.isFinite(touch)||!Number.isFinite(collect)||collect<=touch)return null;
 const origin=s.fieldingOrigin??{x:0,y:0},incoming={x:origin.x-p.point.x,y:origin.y-p.point.y},key=fieldMotionDirection(incoming);if(!key||!clip.directions[key])return null;
 const traveled=Math.hypot(p.motion?.x??0,p.motion?.y??0)>1e-7;
 // A late arrival cannot play the preparation squat. After both feet
 // stop, use the lift if facing the play or already settled into the turn.
 const approach=(p.motion?.x*incoming.x+p.motion?.y*incoming.y)/
  (Math.hypot(p.motion?.x,p.motion?.y)*Math.hypot(incoming.x,incoming.y));
 // At actual glove contact the live renderer can enter the pickup at
 // the low point, even when there was no time for the windup squat.
 const committed=s.possession==='fielding-glove'&&s.fieldingOrigin&&s.clock>=touch&&s.clock<=collect&&
  Number.isFinite(p.motionStartAt)&&p.motionStartAt<=p.motionEndAt;
 const shuffle=Math.hypot(p.motion?.x,p.motion?.y)<1;
 const lifting=s.phase==='gather'&&(committed||s.clock>=touch+.04)&&p.motionEndAt<=touch&&!p.fieldAction&&
  (shuffle||approach>=.5||s.clock-p.motionEndAt>=clip.settleDuration||
   (committed&&approach>=-.1&&touch-p.motionEndAt>=.32));
 const planted=p.motionEndAt<=s.clock&&s.ballOwnerId===p.id&&(lifting||['secured','transfer'].includes(s.phase));
 if(traveled&&!planted&&(p.motionEndAt+clip.settleDuration>start+1e-8||fieldMotionDirection(p.motion)!==key))return null;
 let action='gather',q;
 if(s.phase==='transfer'&&s.throwFromId===p.id){
  if(s.ballOwnerId!==p.id||!Number.isFinite(s.transferStartAt)||!(s.transferEndAt>s.transferStartAt))return null;
  action='transfer';q=clampControl((s.clock-s.transferStartAt)/(s.transferEndAt-s.transferStartAt));
 }else if(s.phase==='approach'&&s.clock>=start&&s.clock<=touch){q=clampControl((s.clock-start)/(collect-start));}
 else if(s.phase==='gather'&&s.ballOwnerId===p.id){q=clampControl((s.clock-start)/(collect-start));}
 else if(['secured','complete'].includes(s.phase)&&s.ballOwnerId===p.id&&s.possession==='fielding-glove'){q=1;}
 else return null;
 const count=action==='gather'?19:17,index=Math.min(count-1,Math.round(q*(count-1))),f=clip.frames.find(f=>f.direction===key&&f.action===action&&f.index===index);if(!f)return null;
 const [x,y,w,h]=f.cell,absolute=at=>[x+at[0],y+at[1]];
 return{asset:clip.asset,sourceWidth:clip.atlasSize[0],rect:[x,y,w,h],anchor:absolute(clip.directions[key].root),glove:absolute(f.glove),hand:absolute(f.hand),scale:clip.scale,throws:clip.throws,gloveHand:clip.gloveHand,action,frameIndex:index,camera:key,source:'shared-3d-field-control',containsBall:false,contactAt:touch};
}
export function fieldControlPose(s,p){const c=RIG_FIELD_CONTROL_CAST[p.id];return c?sampleFieldControl(c,s,p):null;}
export function fieldControlArtKeys(teamId){return Object.values(RIG_FIELD_CONTROL_CAST).filter(c=>c.teamId===teamId).map(c=>c.asset);}
export function fieldControlFrameDefinitions(id){const c=RIG_FIELD_CONTROL_CAST[id];return c?c.frames.map(f=>({rect:f.cell,anchor:[f.cell[0]+c.directions[f.direction].root[0],f.cell[1]+c.directions[f.direction].root[1]],scale:c.scale})):[];}
