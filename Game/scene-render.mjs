import {battedBallAt,groundImpactAge,PARK_FENCE} from './batted-ball.mjs';
import {swingFrame,pitcherFrame} from './scene-engine.mjs';
import {PRACTICE_CAPTAINS} from './batting-practice.mjs';
import {playerById,TEAMS} from './rosters.mjs';
import {projectPitch} from './pitch-types.mjs';
import {lowPitchingCatcher,plateUmpirePose} from './plate-crew.mjs';
import {BASE_POINTS,DEFENSE_SPOTS,runnerDisplayPoint,sideRailDistance} from './defense-play.mjs';
import {APPROVED_FIELD_ASSETS,APPROVED_FIELD_CAST,approvedFieldPose,FIELD_STANDBY_CAST} from './field-atlas.mjs';
import {CATCH_CLIPS} from './field-catch-data.mjs';
import {OPPOSING_ASSETS,CATCHER_CAST,opposingBatterPose,catcherPose,opposingArtKeys,catcherAction,catcherFieldPose} from './opposing-art.mjs';
import {RUNNING_ASSETS,liveRunnerPose,runningArtKeysForDefense,runningArtKeysForPlayers,runningFrameDefinitions} from './running-art.mjs';
import {DEFENSIVE_PITCH_ASSETS,DEFENSIVE_PITCH_CAST,defensivePitcherPose,defensivePitcherFrame,defensivePitcherIdle,defensivePitcherPoint,defensiveRelease,NATIVE_PITCH_ASSETS,pitchFollowThroughTime,PITCH_FINISH_SECONDS} from './pitching-art.mjs';
import {DEFENSE_BATTING_ASSETS,defenseBatterPose,defenseBatterKeys,defensiveBatterFrame,pitchingViewSwingFit} from './defense-batting-art.mjs';
import {usesFieldView,fieldPlay} from './field-camera.mjs';
import {LIVE_FIELD_POSES,LIVE_FIELD_SCALE,lineDrivePoint,flyBallPoint,battedHeightScale,fieldProject,liveFieldPose,liveBallPoint,fieldBallIsPainted,fieldBallRadius,poseGround,fieldPoseDefinition,fieldIdentityPose,identityHeight,WALL_HEIGHT,wallFlightPoint} from './live-field-art.mjs';
import {FIELD_MOTION_ASSETS,fieldMotionArtKeys,fieldMotionFrameDefinitions} from './field-motion.mjs';
import {FIELD_CONTROL_ASSETS,fieldControlArtKeys,fieldControlFrameDefinitions} from './field-control-art.mjs';
import {FIELD_THROW_ASSETS,fieldThrowArtKeys,fieldThrowFrameDefinitions} from './field-throw-art.mjs';
import {FIELD_RECEIVE_ASSETS,fieldReceiveArtKeys,fieldReceiveFrameDefinitions} from './field-receive-art.mjs';
import {FIELD_RELAY_ASSETS,fieldRelayArtKeys,fieldRelayFrameDefinitions} from './field-relay-art.mjs';
import {SECOND_BASE_ASSETS,secondBaseArtKeys,secondBaseFrameDefinitions} from './second-base-art.mjs';
import {SECOND_PIVOT_ASSETS,secondPivotArtKeys,secondPivotFrameDefinitions} from './second-pivot-art.mjs';
export const SCENE_ASSETS={flyFielder:'assets/scene-mia-fly-return-v1.png',fieldThrow:'assets/scene-ken-sora-throw-v1.png',fieldPark:'assets/scene-field-elevated-v1.png',fielder:'assets/scene-ken-field-v1.png',park:'assets/scene-ballpark-v3.png',batterReady:'assets/scene-emma-ready-v8.png',batterMotion:'assets/scene-emma-motion-v8.png',pitcherSet:'assets/scene-ryan-set-v3.png',pitcherLift:'assets/scene-ryan-lift-v3.png',pitcherStride:'assets/scene-ryan-stride-v3.png',pitcherRelease:'assets/scene-ryan-release-v3.png',pitcherRecovery:'assets/scene-ryan-recovery-v3.png'};
// Whole-body v7 drawings share a planted front-foot anchor. These are local
// review assets, not a fully validated anatomical animation or final art.
export const BATTER_POSES=[
 {asset:'batterReady',sourceWidth:1024,rect:[0,0,1024,1536],anchor:[672,1338],world:[580,843],scale:.6},
 {asset:'batterMotion',sourceWidth:1774,rect:[130,0,960,887],anchor:[573,837],world:[580,843],scale:.9},
 {asset:'batterMotion',sourceWidth:1774,rect:[130,0,960,887],anchor:[573,837],world:[580,843],scale:.9},
 {asset:'batterMotion',sourceWidth:1774,rect:[1095,0,679,887],anchor:[1595,838],world:[580,843],scale:.9}
];
// Explicit team-qualified identity mapping: unsupported players never borrow art.
export const BATTER_CAST={
 'coral-club-emma':{ready:'batterReady',motion:'batterMotion'},
 'coral-club-mia':{ready:'miaReady',motion:'miaMotion'},
 'coral-club-ken':{ready:'kenReady',motion:'kenMotion'},
 'coral-club-lily':{ready:'lilyReady',motion:'lilyMotion'},
 'coral-club-dylan':{ready:'dylanReady',motion:'dylanMotion'}
};
Object.assign(SCENE_ASSETS,{miaReady:'assets/scene-coral-mia-ready-v2.png',miaMotion:'assets/scene-coral-mia-motion-v2.png',kenReady:'assets/scene-coral-ken-ready-v2.png',kenMotion:'assets/scene-coral-ken-motion-v2.png',lilyReady:'assets/scene-coral-lily-ready-v2.png',lilyMotion:'assets/scene-coral-lily-motion-v2.png',dylanReady:'assets/scene-coral-dylan-ready-v2.png',dylanMotion:'assets/scene-coral-dylan-motion-v2.png'});
for(const name of ['noah','emi','sora']){const id='coral-club-'+name,key='coral'+name;SCENE_ASSETS[key+'Ready']='assets/scene-coral-'+name+'-ready-v1.png';SCENE_ASSETS[key+'Motion']='assets/scene-coral-'+name+'-motion-v1.png';BATTER_CAST[id]={ready:key+'Ready',motion:key+'Motion'};}
SCENE_ASSETS.coralemiReady='assets/scene-coral-emi-ready-v4.png';SCENE_ASSETS.coralemiMotion='assets/scene-coral-emi-motion-v4.png';
for(const name of ['noah','sora'])for(const phase of ['Ready','Motion'])SCENE_ASSETS['coral'+name+phase]='assets/scene-coral-'+name+'-'+phase.toLowerCase()+'-v2.png';
SCENE_ASSETS.coralsoraReady='assets/scene-coral-club-sora-batting-home-ready-v3.png';
SCENE_ASSETS.coralsoraMotion='assets/scene-coral-club-sora-batting-home-motion-v3.png';
for(const name of ['ryan','mia','ken','lily','noah','emma','sora','theo']){
 const ready='navy'+name+'Ready',motion='navy'+name+'Motion';
 SCENE_ASSETS[ready]='assets/scene-navy-'+name+'-ready-v2.png';SCENE_ASSETS[motion]='assets/scene-navy-'+name+'-motion-v2.png';
 BATTER_CAST['navy-stars-'+name]={ready,motion,hand:'R'};
}
// Exact shorter-hair ready drawings approved on October30. Motion sheets retain
// their own versions until corresponding appearance revisions are reviewed.
for(const [id,key]of [['coral-club-emma','batterReady'],['coral-club-mia','miaReady'],['coral-club-emi','coralemiReady'],['navy-stars-mia','navymiaReady'],['navy-stars-sora','navysoraReady']])SCENE_ASSETS[key]='assets/scene-'+id+'-ready-short-hair-v1.png';
// Left-handed drawings are authored independently, never reflected at runtime.
export const LEFT_BATTER_POSES=[
 {sourceWidth:1024,rect:[0,0,1024,1536],anchor:[400,1345],world:[1140,843],scale:.6},
 {sourceWidth:1774,rect:[0,0,1090,887],anchor:[495,838],world:[1140,843],scale:.9},
 {sourceWidth:1774,rect:[0,0,1090,887],anchor:[495,838],world:[1140,843],scale:.9},
 {sourceWidth:1774,rect:[1095,0,679,887],anchor:[1260,838],world:[1140,843],scale:.9}
];
SCENE_ASSETS.coraltheoReady='assets/scene-coral-theo-ready-v3.png';SCENE_ASSETS.coraltheoMotion='assets/scene-coral-theo-motion-v4.png';
BATTER_CAST['coral-club-theo']={ready:'coraltheoReady',motion:'coraltheoMotion',hand:'L',poses:LEFT_BATTER_POSES};
SCENE_ASSETS.navydylanReady='assets/scene-navy-dylan-ready-v1.png';SCENE_ASSETS.navydylanMotion='assets/scene-navy-dylan-motion-v2.png';
BATTER_CAST['navy-stars-dylan']={ready:'navydylanReady',motion:'navydylanMotion',hand:'L',poses:LEFT_BATTER_POSES};
Object.assign(SCENE_ASSETS,{coralScenery:'assets/scene-coral-field-scenery-v1.png',navyScenery:'assets/scene-navy-stadium-scenery-v1.png'});
SCENE_ASSETS.navyDylanField='assets/scene-navy-dylan-field-atlas-v1.png';
SCENE_ASSETS.navyKenField='assets/scene-navy-ken-field-atlas-v3.png';
Object.assign(SCENE_ASSETS,APPROVED_FIELD_ASSETS);
for(const clip of Object.values(CATCH_CLIPS))SCENE_ASSETS[clip.asset]=clip.file;
Object.assign(SCENE_ASSETS,FIELD_MOTION_ASSETS);
Object.assign(SCENE_ASSETS,FIELD_CONTROL_ASSETS);
Object.assign(SCENE_ASSETS,FIELD_THROW_ASSETS);
Object.assign(SCENE_ASSETS,FIELD_RECEIVE_ASSETS);
Object.assign(SCENE_ASSETS,FIELD_RELAY_ASSETS);
Object.assign(SCENE_ASSETS,SECOND_BASE_ASSETS);
Object.assign(SCENE_ASSETS,SECOND_PIVOT_ASSETS);
Object.assign(SCENE_ASSETS,OPPOSING_ASSETS);
Object.assign(SCENE_ASSETS,RUNNING_ASSETS);
Object.assign(SCENE_ASSETS,DEFENSIVE_PITCH_ASSETS);
Object.assign(SCENE_ASSETS,NATIVE_PITCH_ASSETS);
Object.assign(SCENE_ASSETS,DEFENSE_BATTING_ASSETS);
SCENE_ASSETS.menuStory='assets/menu-story-park.png';SCENE_ASSETS.menuCompetition='assets/menu-competition-cup.png';
SCENE_ASSETS.menuSingleGame='assets/menu-single-game-ballpark.png';
SCENE_ASSETS.menuCaptains='assets/menu-a3-emma-ryan-v1.png';SCENE_ASSETS.menuBackground='assets/menu-sakura-league-background-v1.png';
SCENE_ASSETS.coralKenField='assets/scene-coral-ken-field-atlas-v4.png';SCENE_ASSETS.coralNoahField='assets/scene-coral-noah-field-atlas-v2.png';
for(const p of PRACTICE_CAPTAINS){const key=p.id.replaceAll('-','');SCENE_ASSETS[key+'Ready']='assets/scene-'+p.id+'-ready-v1.png';SCENE_ASSETS[key+'Motion']='assets/scene-'+p.id+'-motion-v1.png';BATTER_CAST[p.id]={ready:key+'Ready',motion:key+'Motion',hand:p.bats,...(p.bats==='L'?{poses:LEFT_BATTER_POSES}:{})};}
// Yui's contact barrel extends farther than the shared sheet's gutter. Her
// own crops retain that tip and exclude it from the neighboring follow frame.
BATTER_CAST['sakura-blossoms-yui'].poses=BATTER_POSES.map((p,i)=>({...p,rect:i===3?[1125,0,649,887]:i>0?[130,0,995,887]:p.rect}));
export const STADIUM_ART={'coral-club':'coralScenery','navy-stars':'navyScenery'};
// Venue variation is confined to scenery above the playing surface. The base
// image continues to supply every mound, rubber, base and batter-box landmark.
export const STADIUM_SCENERY_HEIGHT=480;
export function characterBatterPose(id,hand,frame){
 const cast=BATTER_CAST[id];if(!cast||hand!==(cast.hand??'R'))return null;
 const p=(cast.poses??BATTER_POSES)[frame];if(!p)return null;
 return {...p,asset:frame===0?cast.ready:cast.motion};
}
export function batterPoint(frame,point){const p=BATTER_POSES[frame];return{x:p.world[0]+(point[0]-p.anchor[0])*p.scale,y:p.world[1]+(point[1]-p.anchor[1])*p.scale};}
// Local whole-body review drawings: R throws, L wears glove. Never mirror.
// Register the R pivot sole for set/lift, then the L landing sole through recovery.
// Positive uniform scaling preserves the drawings; this is not final anatomy approval.
export const PITCHER_POSES=[
 {asset:'pitcherSet',sourceWidth:1145,sourceSize:[1145,1374],rect:[0,0,1145,1374],anchor:[720,1190],world:[957,546],support:'R'},
 {asset:'pitcherLift',sourceWidth:1224,sourceSize:[1224,1736],rect:[0,0,1224,1736],anchor:[760,1528],world:[957,546],support:'R'},
 {asset:'pitcherStride',sourceWidth:1128,sourceSize:[1128,1394],rect:[0,0,1128,1394],anchor:[275,1320],world:[870.75,564],support:'L',rearPivot:[850,1200]},
 {asset:'pitcherRelease',sourceWidth:1110,sourceSize:[1110,1417],rect:[0,0,1110,1417],anchor:[445,1290],world:[870.75,564],support:'L',releaseHand:[130,155]},
 {asset:'pitcherRecovery',sourceWidth:1342,sourceSize:[1342,1577],rect:[0,0,1342,1577],anchor:[720,1395],world:[870.75,564],support:'L'}
];
for(const phase of ['set','lift','stride','release','recovery'])SCENE_ASSETS['pitcher'+phase[0].toUpperCase()+phase.slice(1)]='assets/scene-navy-stars-ryan-pitch-home-'+phase+'-10-30-v1.png';
export const PITCHER_SCALE=.15;
SCENE_ASSETS.emmaPitchLift='assets/scene-coral-emma-pitch-home-lift-v7.png';
SCENE_ASSETS.emmaPitchSet='assets/scene-coral-emma-pitch-home-set-v6.png';
SCENE_ASSETS.emmaPitchRelease='assets/scene-coral-club-emma-pitch-home-release-10-30-v1.png';
SCENE_ASSETS.emmaPitchStride='assets/scene-coral-club-emma-pitch-home-stride-rebuilt-10-30-v1.png';
SCENE_ASSETS.emmaPitchRecovery='assets/scene-coral-club-emma-pitch-home-recovery-human-10-30-v1.png';
export function characterPitcherPose(id,frame){
 // Accepted own whole-character paintings in the batting camera.
 // Ryan's follow-through drawing has a raised rear leg. His own approved
 // front-facing field-ready drawing supplies the subsequent two-foot finish.
 // Keep the same LEFT landing sole fixed; no reflection or new artwork.
 if(id==='navy-stars-ryan'&&frame===5)return{asset:'fieldnavystarsryan',sourceWidth:1254,rect:[35,25,375,385],anchor:[372,395],world:[870.75,564],scale:.44,support:'L',throws:'R',gloveHand:'L',phase:'settled',feetGrounded:{L:true,R:true},containsBall:false};
 if(id==='navy-stars-ryan')return PITCHER_POSES[frame]??null;
 if(id==='coral-club-emma'&&frame===5)return{asset:'emmaPitchSet',sourceWidth:1024,rect:[0,0,1024,1536],anchor:[270,1440],world:[870.75,564],scale:PITCHER_SCALE,support:'R',throws:'L',gloveHand:'R',phase:'settled',feetGrounded:{L:true,R:true},containsBall:false};
 if(id==='coral-club-emma'&&(frame===0||frame===1))return{asset:frame===0?'emmaPitchSet':'emmaPitchLift',sourceWidth:1024,rect:[0,0,1024,1536],anchor:[750,1435],world:[957,546],support:'L'};
 if(id==='coral-club-emma'&&frame===2)return{asset:'emmaPitchStride',sourceWidth:1376,sourceSize:[1376,1538],rect:[0,0,1376,1538],anchor:[370,1410],world:[870.75,564],support:'R',rearPivot:[880,1265]};
 if(id==='coral-club-emma'&&frame===3)return{asset:'emmaPitchRelease',sourceWidth:1024,rect:[0,0,1024,1536],anchor:[310,1450],world:[870.75,564],support:'R',releaseHand:[100,150]};
 if(id==='coral-club-emma'&&frame===4)return{asset:'emmaPitchRecovery',sourceWidth:1255,sourceSize:[1255,1690],rect:[0,0,1255,1690],anchor:[790,1520],world:[870.75,564],support:'R'};
 return null;
}
export function pitcherFallbackLabel(s){
 const hand=s.pitcherHand??playerById(s.pitcherId)?.throws;
 return (s.pitcherName??'Pitcher')+' · '+(hand==='L'?'LHP':hand==='R'?'RHP':'P');
}
export function characterPitcherMotionPose(s){
 const id=s.pitcherId??'navy-stars-ryan',t=pitchFollowThroughTime(s);
 const player=playerById(id);if(s.pitcherHand&&s.pitcherHand!==player?.throws)return null;
 const p=characterPitcherPose(id,t!==null&&t>=PITCH_FINISH_SECONDS?5:pitcherFrame(s));
 return p?{...p,throws:player.throws,gloveHand:player.gloveHand}:null;
}
export function pitcherPoint(frame,point){const p=PITCHER_POSES[frame];return {x:p.world[0]+(point[0]-p.anchor[0])*PITCHER_SCALE,y:p.world[1]+(point[1]-p.anchor[1])*PITCHER_SCALE};}
export const PITCH_RELEASE_FRAME=3;
export const PITCH_RELEASE_HAND=[130,155];
export function characterPitchRelease(id){const p=characterPitcherPose(id,PITCH_RELEASE_FRAME);if(!p?.releaseHand)return null;return{x:p.world[0]+(p.releaseHand[0]-p.anchor[0])*PITCHER_SCALE,y:p.world[1]+(p.releaseHand[1]-p.anchor[1])*PITCHER_SCALE};}
// Preserve the existing hitting target while aligning the new barrel to it.
export const BAT_CONTACT_POINT=batterPoint(2,[573+320/.9,837-320/.9]);
export const SCENE_GEOMETRY={width:1600,height:960,zone:{...BAT_CONTACT_POINT,rx:65,ry:86},release:characterPitchRelease('navy-stars-ryan')};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function createArtLoader(paths,makeImage=()=>new Image()){
 const art={},pending=new Map(),measurements=new Map(),wanted=new Set();let peakDecodedBytes=0,loads=0,failures=0;
 const decodedBytes=()=>Object.values(art).reduce((n,img)=>n+(img.naturalWidth??0)*(img.naturalHeight??0)*4,0);
 function load(keys){return Promise.all([...new Set(keys)].map(key=>{
  wanted.add(key);if(art[key])return art[key];if(pending.has(key))return pending.get(key);
  if(!paths[key])return Promise.reject(new Error('Unknown artwork: '+key));
  const started=performance.now();loads++;
  const request=new Promise((resolve,reject)=>{const img=makeImage();img.onload=()=>{if(wanted.has(key))art[key]=img;pending.delete(key);measurements.set(key,{key,width:img.naturalWidth??0,height:img.naturalHeight??0,loadMs:performance.now()-started});peakDecodedBytes=Math.max(peakDecodedBytes,decodedBytes());resolve(img);};img.onerror=()=>{failures++;pending.delete(key);reject(new Error('Unable to load '+key));};img.src=paths[key];});pending.set(key,request);return request;
 }));}
 function retain(keys){wanted.clear();for(const key of keys)wanted.add(key);for(const key of Object.keys(art))if(!wanted.has(key))delete art[key];}
 return{art,load,retain,get metrics(){return{loadedKeys:Object.keys(art),pending:pending.size,loads,failures,decodedBytes:decodedBytes(),peakDecodedBytes,images:[...measurements.values()],note:'RGBA image estimate only; excludes browser, GPU, canvas and WebKit memory.'};}};
}
export function pitchPosition(p,t,pitcherId='navy-stars-ryan'){const b=projectPitch(p,t,p.release??characterPitchRelease(pitcherId)??SCENE_GEOMETRY.release,SCENE_GEOMETRY.zone);return {...b,r:6+8*b.progress};}
// Defensive camera: low behind the mound, looking toward the plate.
// The target reverses horizontally; character images never do.
export const PITCHING_GEOMETRY={pitcher:{x:400,y:900},plate:{x:1085,y:560},zone:{x:1085,y:395,rx:66,ry:95}};
// MLB Rule2.02: five edges, wide front toward the pitcher, rear point toward
// the catcher. The depth is foreshortened in this low rear pitching camera.
export function defensiveHomePlate(){const {x,y}=PITCHING_GEOMETRY.plate;return[[x-66,y+13],[x+66,y+13],[x+57,y-3],[x,y-19],[x-57,y-3]];}
export function pitchingRelease(hand){return defensiveRelease(hand)??{x:400,y:300};}
export function pitchingPosition(p,t,hand){const b=projectPitch(p,t,pitchingRelease(hand),PITCHING_GEOMETRY.zone,true);return{...b,r:13-7*b.progress};}
export function pitchingContactBall(s){
 const at=pitchingPosition(s.pitch,s.elapsed,s.pitcherHand),p=s.battedPoint;
 if(!p)return at;
 const {plate,pitcher}=PITCHING_GEOMETRY;
 const depth=p.y/60.5, pixelsPerFoot=24;
 const height=s.groundContact?(plate.y-at.y)*clamp(1-p.z/3,0,1):(3-p.z)*pixelsPerFoot;
 return {x:at.x+(pitcher.x-plate.x)*depth-p.x*pixelsPerFoot,
  y:at.y+(pitcher.y-plate.y)*depth+height,r:at.r*(1+depth)};
}
// Contact starts at the same projected point as the incoming pitch. Live
// fair balls use the play simulation. A foul stays in the plate camera
// until it clears the upper edge, even on a wide landscape display.
export function plateContactPoint(s,reverse=false){
 if(!s.pitch)return null;
 const at=reverse?pitchingPosition(s.pitch,s.elapsed,s.pitcherHand):pitchPosition(s.pitch,s.elapsed,s.pitcherId);
 const p=s.battedPoint;
 if(s.phase==='hit'&&p){
  if(reverse)return pitchingContactBall(s);
  const depth=p.y/(60.5+p.y);
  return {x:at.x+(957-at.x)*depth+p.x*8*(1-depth),
   y:at.y+(490-at.y)*depth-(p.z-3)*9*(1-depth),r:at.r*(1-depth)};
 }
 const result=s.result??s.pitchOutcome;
 if(s.phase!=='result'||!['foul','hit'].includes(result?.kind))return null;
 const foul=result.kind==='foul',hand=s.batterHand==='L'?-1:1;
 const timing=result.timingMs??0;
 const side=(Math.abs(timing)>45?Math.sign(timing)*hand:((s.pitch.x??0)>=0?1:-1))*(reverse?-1:1);
 const q=clamp(s.clock/(foul?.79:.93),0,1);
 const edge=foul?(side<0?94:1506):800+side*265;
 const travel=q*(1.58-.58*q);
 return {x:at.x+(edge-at.x)*travel,y:at.y-(at.y+64)*q*(1.30-.30*q),r:at.r+(6-at.r)*q};
}
export function pitchingActorPose(p,role='batter'){
 if(!p)return null;
 if(role==='catcher'){
  const low=lowPitchingCatcher(p,PITCHING_GEOMETRY.zone);if(low)return low;
  // Keep the receiver's feet fixed across receive/transfer. His/her receiving
  // mitt sits over home plate; no whole-body teleport to chase a pitch.
  const receiveScale=284/1322,world=[1085-(780-595)*receiveScale,360-(555-1289)*receiveScale];
  return{...p,world,scale:p.action==='transfer'?300/p.rect[3]:receiveScale};
 }
 // An opposite-side drawing cannot be converted by moving or reflecting it.
 return ['MOUND+THIRD','LOW-REAR'].includes(p.camera)?{...p}:null;
}
function bounds(pose,ground){
 const p=fieldPoseDefinition(pose);if(!p)return[];
 const [x,y,w,h]=p.rect,k=p.scale??LIVE_FIELD_SCALE;
 const left=ground.x+(x-p.anchor[0])*k,top=ground.y+(y-p.anchor[1])*k;
 return [{x:left,y:top},{x:left+w*k,y:top+h*k}];
}
function playerBounds(s,p,pose,ground){
 if(pose)return bounds(pose,poseGround(pose,p));
 const still=fieldIdentityPose(p,s.ball.y>p.point.y);
 return still?bounds({...still,scale:identityHeight(p)/still.rect[3]},ground):[];
}
function defensiveCameraFocus(s,ballPoint){
 const ids=new Set([s.fielderId,s.ballOwnerId,s.throwFromId,s.throwToId]);
 if(s.followAction||s.throwTargets){
  // Field controls project offscreen bases to the edge. Frame the play itself.
  const points=[fieldProject(s.ball),ballPoint];
  if(s.battedFlight?.homeRun){
   const f=s.battedFlight,wall=fieldProject(battedBallAt(f,f.wallTime));
   const q=clamp((s.clock-f.wallTime+1.3)/1.3,0,1);
   points.push({x:ballPoint.x,y:ballPoint.y+Math.min(0,wall.y-WALL_HEIGHT-130-ballPoint.y)*q*q*(3-2*q)});
  }
  const playerId=s.ballOwnerId??(s.phase==='throw'?s.throwToId:s.activeFielderId??s.fielderId);
  const player=s.players.find(p=>p.id===playerId);
  if(player){
   const ground=fieldProject(player.point),pose=liveFieldPose(s,player);
   const actor=[ground,...playerBounds(s,player,pose,ground)];
   // Lead a throw toward its receiver gradually as the ball crosses the field.
   const distance=Math.hypot(ground.x-points[0].x,ground.y-points[0].y);
   const reach=s.throwTargets?140+320*s.clock:140;
   // A tap changes the controlled player instantly. Reveal a distant
   // teammate over the next few steps without cutting away from the ball.
   const change=s.moveEnabled&&Number.isFinite(s.selectedAt)&&!s.reducedMotion?clamp((s.clock-s.selectedAt)/.32,0,1):1;
   const lead=s.phase==='throw'?clamp(s.throwProgress*1.3,0,1):s.followAction&&s.possession==='free'?Math.min(1,reach/Math.max(1,distance))*change*change*(3-2*change):1;
   for(const p of actor)points.push({x:points[0].x+(p.x-points[0].x)*lead,y:points[0].y+(p.y-points[0].y)*lead});
  }
  if(s.moveEnabled&&s.fieldingTarget){
   const target=fieldProject(s.fieldingTarget),origin=points[0];
   const distance=Math.hypot(target.x-origin.x,target.y-origin.y);
   const lead=s.followAction?Math.min(1,(140+320*s.clock)/Math.max(1,distance)):1;
   points.push({x:origin.x+(target.x-origin.x)*lead,y:origin.y+(target.y-origin.y)*lead});
  }
  if(s.tagPoint)points.push(fieldProject(s.tagPoint));
  const runnerId=s.stealRunnerId??s.tagMotion?.runnerId??(s.throwFromId||s.call==='safe'?s.tagUpRunnerId:null)??s.throwForceRunnerId;
  let runner=s.runners.find(r=>r.id===runnerId);
  if(!runner&&s.followAction&&!s.throwTargets&&s.phase==='secured'&&!s.airCatch&&!s.canThrow){
   runner=s.runners.filter(r=>!r.out&&r.to>r.from&&r.arriveAt>s.clock).sort((a,b)=>b.to-a.to)[0];
   if(runner){
    const ground=fieldProject(runner.point);
    return [ground,...bounds(liveRunnerPose(s,runner),ground)];
   }
  }
  if(runner){
   const ground=fieldProject(runner.point);
   const runnerBounds=[ground,...bounds(liveRunnerPose(s,runner),ground)];
   // On a steal the runner drives the shot. On a throw, pick up the runner
   // as the ball approaches the bag so distant runners cannot flatten the zoom.
   if(s.stealRunnerId&&s.phase==='transfer')return runnerBounds;
   if(s.tagUpRunnerId&&s.call==='safe'&&!s.throwFromId)return runnerBounds;
   const weight=s.tagUpRunnerId&&s.call?1:s.phase==='transfer'?0:s.phase==='throw'?clamp((s.throwProgress-.35)/.6,0,1):1;
   for(const p of runnerBounds)points.push({x:points[0].x+(p.x-points[0].x)*weight,y:points[0].y+(p.y-points[0].y)*weight});
   if(s.tagUpRunnerId&&weight===1){const plate=fieldProject(BASE_POINTS.HOME);points.push({x:plate.x,y:plate.y+24});}
  }
  // Once the force is settled, include the middle infielder and the
  // outfielder behind the bag. Keep the catch itself tightly framed.
  if(s.call==='out'&&s.possession==='receiving-glove'&&!s.canThrow&&!s.canTag&&!s.tagPending&&
     Number.isFinite(s.throwControlAt)&&!s.callKind){
   const side={ '1B':['2B','RF'], '3B':['SS','LF'], '2B':['CF'] }[s.target];
   const t=clamp((s.clock-s.throwControlAt)/.30,0,1),weight=t*t*(3-2*t);
   for(const p of s.players){
    if(!side?.includes(p.position)||p.id===s.ballOwnerId)continue;
    const foot=fieldProject(p.point),origin=points[0];
    for(const pt of playerBounds(s,p,liveFieldPose(s,p),foot)){
     points.push({x:origin.x+(pt.x-origin.x)*weight,y:origin.y+(pt.y-origin.y)*weight});
    }
   }
  }
  return points.filter(Boolean);
 }
 // Reserve each involved player's full authored range before a handoff, so a
 // taller transfer/catch does not suddenly expand the camera at the transition.
 const players=s.players.filter(p=>ids.has(p.id)||p.role==='cover'||!['LF','CF','RF'].includes(p.position));
 return[fieldProject(s.ball),ballPoint,...(s.manualFielding||s.throwTargets?Object.values(BASE_POINTS).map(fieldProject):[]),...(s.fieldingTarget?[fieldProject(s.fieldingTarget)]:[]),...players.flatMap(p=>{const ground=fieldProject(p.point),current=liveFieldPose(s,p),poses=['ready','runA','runB','gather','transfer','throw','receive','catch','recovery'].map(a=>approvedFieldPose(p.id,p.throws,a));if(CATCHER_CAST[p.id])poses.push(...['receive','transfer','throw'].map(a=>catcherFieldPose(p.id,p.throws,a)));return[ground,...fieldMotionFrameDefinitions(p.id).flatMap(pose=>bounds(pose,ground)),...fieldControlFrameDefinitions(p.id).flatMap(pose=>bounds(pose,ground)),...fieldThrowFrameDefinitions(p.id).flatMap(pose=>bounds(pose,ground)),...fieldReceiveFrameDefinitions(p.id).flatMap(pose=>bounds(pose,p.bagContact?fieldProject(p.bagContact):ground)),...fieldRelayFrameDefinitions(p.id).flatMap(pose=>bounds(pose,p.bagContact?fieldProject(p.bagContact):ground)),...secondBaseFrameDefinitions(p.id).flatMap(pose=>bounds(pose,ground)),...secondPivotFrameDefinitions(p.id).flatMap(pose=>bounds(pose,poseGround(pose,p))),...poses.flatMap(pose=>bounds(pose,ground)),...(current?bounds(current,poseGround(current,p)):[])];}),...s.runners.filter(r=>!r.out).flatMap(r=>{const ground=fieldProject(r.point);return[ground,...runningFrameDefinitions(r.id).flatMap(f=>bounds(f.pose,ground)),...bounds(liveRunnerPose(s,r),ground)];})].filter(Boolean);
}
// Keep the live ball, fielding action, receiver and runners in a raised overview.
export const FIELD_PLAY_HEIGHT=760;
// World-space scenery uses the same projection and fence distance as the ball.
function parkArc(distance){
 const points=[];
 for(let degrees=-80;degrees<=80;degrees+=2.5){
  const angle=degrees*Math.PI/180;
  points.push(fieldProject({x:distance*Math.sin(angle),y:distance*Math.cos(angle)}));
 }
 return points;
}
// Bias the crop toward fair ground as either base line approaches the middle
// of a wide shot. Leave enough room for the receiver, runner and the ball.
export function sidelineCameraX(view,ball,focus){
 const {x,y,width,height}=view,center=x+width/2-768;
 const nearLine=Math.max(0,870-y-height/2)*11.608/(1.447+870*.008982);
 const excess=Math.abs(center)+width*.34-nearLine;
 const bias=clamp(center/(width*.25),-1,1)*Math.min(width*.135,Math.max(0,excess*.58));
 const edge=width*.045;
 const low=Math.max(ball.x-width*.81,...focus.map(p=>p.x-width+edge));
 const high=Math.min(ball.x-width*.19,...focus.map(p=>p.x-edge));
 return clamp(x-bias,Math.min(x,low),Math.max(x,high));
}
const outfieldWall=parkArc(PARK_FENCE.distance),warningTrack=parkArc(PARK_FENCE.distance-13);
// Display-only figures. Only an actual play pose can own or release the ball.
const startingDefense=new Map();
for(const team of TEAMS){
 const lineup=team.players.map(p=>({...p,point:DEFENSE_SPOTS[p.position]})).sort((a,b)=>b.point.y-a.point.y);
 startingDefense.set(team.players.find(p=>p.position==='P').id,lineup);
}
export function defensiveFieldCamera(s,ballPoint){
 return cameraForFocus(defensiveCameraFocus(s,ballPoint),s);
}
function catchProximity(s){
 if(!s.throwTargets||s.stealRunnerId||s.tagMotion)return 0;
 const receiving=s.phase==='throw'||s.possession==='receiving-glove';
 const chasing=s.moveEnabled||s.phase==='airborne'||s.phase==='approach';
 const holding=Boolean(s.ballOwnerId);
 if(!receiving&&!chasing&&!holding)return 0;
 const id=receiving?s.throwToId:s.ballOwnerId??s.activeFielderId??s.fielderId;
 const fielder=s.players.find(p=>p.id===id);
 if(!fielder)return 0;
 // Feet on the diamond. Tighten during the approach, including while the
 // catch is still undecided. The focus bounds separately protect the high ball.
 const distance=Math.hypot(s.ball.x-fielder.point.x,s.ball.y-fielder.point.y,s.ball.z??0);
 const t=clamp((100-distance)/72,0,1);
 return t*t*(3-2*t);
}
function cameraForFocus(focus,s){
 const xs=focus.map(p=>p.x),ys=focus.map(p=>p.y),left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
 const aspect=(s.controlRail?FIELD_PLAY_HEIGHT:960)/1600;
 if(s.followAction||s.throwTargets){
  const contest=s.airCatch&&s.ballOwnerId||s.tagMotion||s.stealRunnerId||s.possession==='receiving-glove';
  const close=catchProximity(s),wide=contest?530:670;
  const padding=150-120*close;
  const width=Math.max(wide+(250-wide)*close,right-left+padding,(bottom-top+padding)/aspect),height=width*aspect;
  return{x:(left+right-width)/2,y:(top+bottom-height)/2-10*(1-close),width,height};
 }
 const width=Math.max(1150,right-left+200,(bottom-top+240)/aspect),height=width*aspect;
 const x=clamp((left+right-width)/2,Math.min(0,1536-width),Math.max(0,1536-width));
 const y=clamp((top+bottom-height)/2+20,Math.min(-240,top-110),Math.max(0,1024-height));
 return{x,y,width,height};
}
// Camera movement follows play time, so pause/review does not let it drift.
// The target may change at a pickup or throw; ease the view without hiding the
// current ball or any active receiver/runner outside its safe frame.
export function createDefensiveCameraTracker(){
 let previous=null;
 const reset=()=>{previous=null;};
 function sample(s,ballPoint){
  const aspect=(s.controlRail?FIELD_PLAY_HEIGHT:960)/1600,key=s.teamId+':'+(s.manualFielding?'manual':s.fielderId)+':'+aspect+':'+Boolean(s.followAction||s.throwTargets);
  const flight=s.battedFlight;
  if((s.followAction||s.throwTargets)&&s.flightType==='Line drive'&&s.phase==='airborne'&&s.possession==='free'&&flight&&flight.wallTime==null){
   // Track the liner along a single screen heading. Reframing around the
   // approaching fielder mid-flight can make a straight hit appear to skip.
   const arrival=flight.landingTime-((flight.landingTime-(s.driveMeet?.time??flight.landingTime))*(s.driveMeet?.weight??1));
   const q=clamp(s.clock/Math.max(.001,arrival),0,1);
   let camera;
   if(s.reducedMotion){
    const contact=lineDrivePoint(s,0,battedBallAt(flight,0));
    const destination=fieldProject(battedBallAt(flight,flight.landingTime));
    const width=Math.max(680,Math.abs(destination.x-contact.x)+200,(Math.abs(destination.y-contact.y)+260)/aspect);
    const height=width*aspect;
    camera={x:(destination.x+contact.x-width)/2,y:(destination.y+contact.y-height)/2-24,width,height};
   }else{
    const width=860-470*q*q*(3-2*q),height=width*aspect;
    camera={x:ballPoint.x-width*(.5+flight.direction*.25*q),y:ballPoint.y-height*(.78-.45*q),width,height};
   }
   previous={key,clock:s.clock,camera};return camera;
  }
  const focus=defensiveCameraFocus(s,ballPoint),target=cameraForFocus(focus,s);
  if(s.followAction&&s.phase==='airborne'&&s.possession==='free'&&s.flightType==='Fly ball'&&flight?.landingTime&&flight.wallTime==null){
   // Keep a single visible apex through the zoom. Fit the player and
   // landing spot by changing the frame size, never the ball's heading.
   const end=s.moveEnabled?s.catchReachAt:s.airCatch?s.catchAt:flight.landingTime;
   const q=clamp(s.clock/end,0,1);
   const rise=Math.max(0,1-q/.54),fall=Math.max(0,(q-.54)/.46);
   const low=clamp((36-flight.angle)/11,0,1),apex=.095+.19*low;
   const level=apex+(.715-apex)*rise*rise+(.125-.045*low)*fall*fall;
   let width=Math.max(target.width,s.reducedMotion?840:840-540*q*q*(3-2*q));
   for(const pt of focus){
    const dy=pt.y-ballPoint.y;
    width=Math.max(width,(Math.abs(dy)+10)/(aspect*(dy<0?level:1-level)));
   }
   if(previous?.key===key&&s.clock>=previous.clock&&!s.reducedMotion){
    width=Math.max(width,previous.camera.width*Math.exp(-1.8*(s.clock-previous.clock)));
   }
   const height=width*aspect;
   const camera={x:target.x+(target.width-width)/2,y:ballPoint.y-level*height,width,height};
   previous={key,clock:s.clock,camera};return camera;
  }
  if(s.reducedMotion){previous={key,clock:s.clock,camera:target};return target;}
  if(!previous||previous.key!==key||s.clock<previous.clock){
   const width=s.followAction||s.throwTargets?target.width:Math.max(1536,target.width),height=width*aspect;
   previous={key,clock:s.clock,camera:{x:target.x+(target.width-width)/2,y:target.y+(target.height-height)/2,width,height}};
  }
  if(s.clock===previous.clock)return{...previous.camera};
  const dt=Math.min(.1,s.clock-previous.clock),q=1-Math.exp(-dt/.18),old=previous.camera;
  const center={x:old.x+old.width/2+(target.x+target.width/2-old.x-old.width/2)*q,y:old.y+old.height/2+(target.y+target.height/2-old.y-old.height/2)*q};
  let width=old.width+(target.width-old.width)*q;
  // The desired frame already has broad actor margins. This smaller emergency
  // inset prevents a momentary hand/glove-anchor change from forcing a zoom jump.
  const inset=40-24*catchProximity(s);
  // Use spare space in the current frame before widening on a handoff.
  for(const axis of ['x','y']){
   const values=focus.map(p=>p[axis]),lo=Math.min(...values),hi=Math.max(...values);
   const ratio=axis==='x'?1:aspect;
   width=Math.max(width,(hi-lo+inset)/ratio);
   const margin=(width*ratio-inset)/2;
   center[axis]=clamp(center[axis],hi-margin,lo+margin);
  }
  const height=width*aspect,camera={x:center.x-width/2,y:center.y-height/2,width,height};
  previous={key,clock:s.clock,camera};return{...camera};
 }
 return{sample,reset};
}
export function createSceneRenderer(canvas,mapCanvas=null,panorama=null,skyline=null){const c=canvas.getContext('2d'),bank=createArtLoader(SCENE_ASSETS),art=bank.art;
 const sky=skyline?.getContext('2d');
 const fieldCameraTracker=createDefensiveCameraTracker();
 // Extend the empty stadium before any actors are drawn. Keeping this on a
 // separate canvas leaves touch, pitch, strike zone and effects in 1600 x 960.
 const battingEdges=[[490,695,440,360],[695,835,338,245],[835,960,196,120]];
 const pitchingEdges=[[430,650,405,52],[650,960,160,410]];
 let panoramaKey;
 function extendStadium(key,pitching){
  if(!panorama)return;
  const horizon=pitching?430:490;
  const edges=pitching?pitchingEdges:battingEdges;
  if(key!==panoramaKey){
   const bg=panorama.getContext('2d');
   bg.clearRect(0,0,3200,960);
   // Only empty scenery repeats. Never copy a live pitch, actor or HUD.
   bg.save();
   bg.translate(800,0);bg.scale(-1,1);
   bg.drawImage(canvas,0,0,800,horizon,0,0,800,horizon);
   bg.translate(-1600,0);
   bg.drawImage(canvas,800,0,800,horizon,-800,0,800,horizon);
   bg.restore();
   bg.drawImage(canvas,0,0,1600,horizon,800,0,1600,horizon);
   for(const [top,bottom,left,right] of edges){
    const h=bottom-top;
    // Feather the peripheral projection into the center at native scale.
    // Only rebuild on stadium or camera changes, never for a moving player.
    for(const [isLeft,width] of [[true,left],[false,right]]){
     const length=width+800,blend=width*.52;
     const slope=(width-blend/2)/(length-blend/2);
     const sample=d=>d<blend?d-(1-slope)*d*d/(2*blend):width-(length-d)*slope;
     for(let d=0;d<length;d+=12){
      const end=Math.min(length,d+12),inner=sample(d),outer=sample(end);
      const x=isLeft?width-outer:1600-width+inner;
      const u=isLeft?800+width-end:2400-width+d;
      bg.drawImage(canvas,x,top,outer-inner,h,u,top,end-d,h);
     }
    }
   }
   panoramaKey=key;
  }
  if(sky&&skyline.clientHeight){
   const w=Math.min(3200,960*skyline.clientWidth/Math.max(1,canvas.clientHeight));
   const h=Math.min(200,960*skyline.clientHeight/Math.max(1,canvas.clientHeight));
   sky.save();sky.translate(0,skyline.height);sky.scale(1,-1);
   sky.drawImage(panorama,1600-w/2,0,w,h,0,0,skyline.width,skyline.height);
   sky.restore();
  }
  // Register both edges with the same projections under the live actors.
  for(const [top,bottom,left,right] of edges){
   const h=bottom-top;
   c.drawImage(panorama,800,top,left,h,0,top,left,h);
   c.drawImage(panorama,2400-right,top,right,h,1600-right,top,right,h);
  }
 }
 let lastFieldCamera=null;
 const defenseSets={'coral-club':['fieldPark','coralKenField','coralNoahField'],'navy-stars':['fieldPark','fielder','fieldThrow','flyFielder','navyDylanField','navyKenField']};
 for(const team of Object.keys(defenseSets))for(const [id,views] of Object.entries(FIELD_STANDBY_CAST)){
  if(id.startsWith(team+"-"))defenseSets[team].push(...Object.values(views).map(p=>p.asset));
 }
 for(const [id,cast]of Object.entries(DEFENSIVE_PITCH_CAST))defenseSets[id.startsWith('coral-club')?'coral-club':'navy-stars'].push(...Object.keys(DEFENSIVE_PITCH_ASSETS).filter(key=>key.startsWith(cast.prefix)));
 for(const [id,cast]of Object.entries(APPROVED_FIELD_CAST)){const team=id.startsWith('coral-club-')?'coral-club':'navy-stars';for(const asset of [cast.asset,...Object.values(cast.poses??{}).map(p=>p.asset).filter(Boolean)])if(!defenseSets[team].includes(asset))defenseSets[team].push(asset);}
 for(const [id,cast]of Object.entries(CATCHER_CAST))defenseSets[id.startsWith('coral-club')?'coral-club':'navy-stars'].push(cast.receive,cast.transfer);
 for(const [id,clip] of Object.entries(CATCH_CLIPS))defenseSets[id.startsWith('coral-club')?'coral-club':'navy-stars'].push(clip.asset);
 defenseSets['coral-club'].push('coralCatcherThrow');
 defenseSets['navy-stars'].push('navyCatcherThrow');
 for(const team of Object.keys(defenseSets))defenseSets[team].push(...runningArtKeysForDefense(team),...fieldMotionArtKeys(team),...fieldControlArtKeys(team),...fieldThrowArtKeys(team),...fieldReceiveArtKeys(team),...fieldRelayArtKeys(team),...secondBaseArtKeys(team),...secondPivotArtKeys(team));
 const legacyHomeKeys=id=>Array.from({length:6},(_,i)=>characterPitcherPose(id,i)?.asset).filter(Boolean),homePitcherKeys=legacyHomeKeys,allHomePitcherKeys=new Set(['emmaPitchNative','ryanPitchNative',...legacyHomeKeys('coral-club-emma'),...legacyHomeKeys('navy-stars-ryan')]),allRunnerKeys=new Set(Object.keys(RUNNING_ASSETS));
 const batterKeys=new Set(Object.values(BATTER_CAST).flatMap(p=>[p.ready,p.motion])),venueKeys=new Set(Object.values(STADIUM_ART)),defenseKeys=new Set([...Object.values(defenseSets).flat(),...Object.keys(DEFENSIVE_PITCH_ASSETS).filter(k=>k!=='defensePitchPark'),...Object.keys(NATIVE_PITCH_ASSETS)]),opposingKeys=new Set([...Object.keys(OPPOSING_ASSETS),...Object.keys(DEFENSE_BATTING_ASSETS)]),pinned=Object.keys(SCENE_ASSETS).filter(key=>!key.startsWith('menu')&&!allRunnerKeys.has(key)&&!allHomePitcherKeys.has(key)&&!batterKeys.has(key)&&!venueKeys.has(key)&&!defenseKeys.has(key)&&!opposingKeys.has(key));
 let recent=['coral-club-emma'],currentVenue='navyScenery',currentDefense=[],currentOpposing=[],currentPitcherKeys=homePitcherKeys('navy-stars-ryan');const failedCharacters=new Set();const ready=bank.load([...pinned,'batterReady','batterMotion',currentVenue,...currentPitcherKeys]);
 function retainArt(){bank.retain([...pinned,currentVenue,...currentPitcherKeys,...currentDefense,...currentOpposing,...recent.flatMap(x=>[BATTER_CAST[x].ready,BATTER_CAST[x].motion])]);}
 async function prepareOpposing(batterId,catcherId){currentOpposing=[...opposingArtKeys(null,catcherId),...defenseBatterKeys(batterId)];retainArt();await bank.load(currentOpposing);retainArt();}
 async function prepareDefense(id,{runnerIds}={}){let keys=defenseSets[id];if(!keys)throw Error('Unknown defending team');if(Array.isArray(runnerIds)){const all=new Set(runningArtKeysForDefense(id));keys=[...keys.filter(k=>!all.has(k)),...runningArtKeysForPlayers(runnerIds.filter(r=>!r.startsWith(id+'-')))];}currentDefense=keys;retainArt();await bank.load(keys);retainArt();}
 async function prepareVenue(id){const key=STADIUM_ART[id];if(!key)return;currentVenue=key;retainArt();await bank.load([key]);retainArt();}
 async function prepareBatter(id,hand){const cast=BATTER_CAST[id];if(!cast||!characterBatterPose(id,hand,0))return;
  // Recency follows the requested lineup, not network completion order. An old
  // request finishing late must not evict the player currently on screen.
  recent=[...recent.filter(x=>x!==id),id].slice(-2);currentPitcherKeys=homePitcherKeys(id.startsWith('navy-stars-')?'coral-club-emma':'navy-stars-ryan');retainArt();
  try{await bank.load([cast.ready,cast.motion,...currentPitcherKeys]);failedCharacters.delete(id);retainArt();}
  catch(error){failedCharacters.add(id);throw error;}
 }
 function oval(x,y,rx,ry,color){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();}
 function paintFieldFigure(pose,foot,height){
  const img=pose&&art[pose.asset];if(!img)return false;
  const k=img.naturalWidth/pose.sourceWidth;
  sprite(img,pose.rect.map(n=>n*k),pose.anchor.map(n=>n*k),[foot.x,foot.y],height/(pose.rect[3]*k));
  return true;
 }
 function drawStartingFielders(lineup){
  for(const p of lineup){
   if(p.position==='P'||p.position==='C')continue;
   const depth=80.5/(20+p.point.y);
   const foot={x:870+(87+10*p.point.x)*depth,y:464+82*depth};
   paintFieldFigure(fieldIdentityPose(p),foot,125*depth);
  }
 }
 function drawPositionMap(players,activeId,ballOnScreen){
  if(mapCanvas)mapCanvas.hidden=!players?.length;
  if(!players?.length)return;
  const c=(mapCanvas??canvas).getContext('2d');
  const unit=1600/Math.max(360,Math.min(1024,canvas.clientWidth||800));
  const coversBall=ballOnScreen&&ballOnScreen.x<32+108*unit&&ballOnScreen.y>225&&ballOnScreen.y<265+81*unit;
  c.save();
  if(mapCanvas){c.clearRect(0,0,mapCanvas.width,mapCanvas.height);c.scale(mapCanvas.width/108,mapCanvas.height/81);}
  else{c.translate(coversBall?1584-108*unit:16,245);c.scale(unit,unit);}
  const smallFieldMap=ballOnScreen&&mapCanvas&&mapCanvas.clientWidth>0&&mapCanvas.clientWidth<82;
  c.fillStyle=smallFieldMap?'#dcebe4':'#102e38ec';c.beginPath();c.roundRect(0,0,108,81,9);c.fill();
  const mapScale=Math.min(.208,48/Math.max(1,...players.map(p=>Math.abs(p.point.x))),63/Math.max(1,...players.map(p=>p.point.y)));
  const point=p=>[54+p.x*mapScale,70-p.y*mapScale];
  const bases=['HOME','1B','2B','3B'].map(base=>point(BASE_POINTS[base]));
  c.strokeStyle=smallFieldMap?'#6c9789':'#a6d9bf';c.lineWidth=smallFieldMap?2:1;
  c.beginPath();bases.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.stroke();
  c.strokeStyle='#7db390';c.beginPath();c.moveTo(54,70);c.lineTo(8,24);c.quadraticCurveTo(54,-10,100,24);c.closePath();c.stroke();
  // Keep the selected fielder legible when a backup reaches the same ground.
  const drawDot=p=>{
   const [x,y]=point(p.point),selected=p.id===activeId;
   const radius=selected?(smallFieldMap?7:5):3.4;
   c.beginPath();c.ellipse(x,y,radius,radius,0,0,2*Math.PI);c.fillStyle=smallFieldMap?(selected?'#ffd059':'#275548'):(selected?'#ffe274':'#ecf5f1');c.fill();
   c.strokeStyle='#18394a';c.lineWidth=1;c.stroke();
  };
  for(const p of players)if(p.id!==activeId)drawDot(p);
  const active=players.find(p=>p.id===activeId);if(active)drawDot(active);
  if(smallFieldMap){c.restore();return;}
  const dots=players.map(p=>point(p.point)),labels=[];
  c.font='bold 8px system-ui';c.textAlign='center';c.textBaseline='middle';
  for(const p of active?[active,...players.filter(other=>other!==active)]:players){
   const [x,y]=point(p.point);
   for(const [dx,dy] of [[0,-8],[0,8],[-11,0],[11,0],[-9,-8],[9,-8],[-9,8],[9,8],[-17,0],[17,0],[0,-15],[0,15]]){
    const lx=x+dx,ly=y+dy;
    if(lx<8||lx>100||ly<6||ly>75||dots.some(([px,py])=>Math.abs(lx-px)<9&&Math.abs(ly-py)<6)||
       labels.some(([px,py])=>Math.abs(lx-px)<13&&Math.abs(ly-py)<8))continue;
    c.fillStyle=p===active?'#ffe274':'#e4f2ee';c.fillText(p.position,lx,ly);
    labels.push([lx,ly]);break;
   }
  }
  c.restore();
 }
 function sprite(image,rect,anchor,world,scale,mask=null){if(mask){c.save();c.beginPath();mask.forEach((p,i)=>c[i?'lineTo':'moveTo'](world[0]+(p[0]-anchor[0])*scale,world[1]+(p[1]-anchor[1])*scale));c.closePath();c.clip();}c.drawImage(image,...rect,world[0]+(rect[0]-anchor[0])*scale,world[1]+(rect[1]-anchor[1])*scale,rect[2]*scale,rect[3]*scale);if(mask)c.restore();}
 function pitcher(frame,id='navy-stars-ryan',s={}){const p=characterPitcherMotionPose({...s,pitcherId:id}),img=p&&art[p.asset];if(!img)return false;const k=img.naturalWidth/p.sourceWidth;oval(p.world[0],p.world[1],24,4,'#173b3e30');sprite(img,p.rect.map(v=>v*k),p.anchor.map(v=>v*k),p.world,(p.scale??PITCHER_SCALE)/k);return true;}
 function batter(frame,id='coral-club-emma',hand='R'){const p=characterBatterPose(id,hand,frame),img=art[p.asset],k=img.naturalWidth/p.sourceWidth;
  sprite(img,p.rect.map(v=>v*k),p.anchor.map(v=>v*k),p.world,p.scale/k);
 }
 function ball(x,y,r){
  // At field scale the ball is only a few pixels wide. Keep its center clear.
  const edge=Math.min(1.25,r*.16);
  oval(x,y+edge,r+edge,r+edge,'#102d485c');
  oval(x,y,r,r,'#fff');
 }
 function contactGraphics(s,reverse=false){
  const point=plateContactPoint(s,reverse);if(!point)return;
  const at=reverse?pitchingPosition(s.pitch,s.elapsed,s.pitcherHand):pitchPosition(s.pitch,s.elapsed,s.pitcherId);
  const result=s.result??s.pitchOutcome,foul=result?.kind==='foul',strong=(result?.quality??0)>.75;
  const accent=foul?'#ffac48':strong?'#ffdc49':'#65f5eb';
  const t=s.clock,age=clamp(t/.21,0,1);
  c.save();
  if(!s.reducedMotion){
   // The tail ends at the ball. Sample the curved path on fouls.
   const stretch=Math.min(t,foul?.115:.085);
   c.lineCap='round';
   let prev;
   for(let i=0;i<=9;i++){
    const q=i/9,v=t?1-stretch*(1-q)/t:1;
    const a=s.battedPoint?{x:at.x+(point.x-at.x)*v,y:at.y+(point.y-at.y)*v}:plateContactPoint({...s,clock:t*v},reverse);
    if(prev){
     c.globalAlpha=q*.82;c.strokeStyle=accent;c.lineWidth=q*point.r*1.65;
     c.beginPath();c.moveTo(prev.x,prev.y);c.lineTo(a.x,a.y);c.stroke();
     c.strokeStyle='#fff';c.lineWidth=q*point.r*.72;c.stroke();
    }
    prev=a;
   }
   if(age<1){
    const power=strong?1.28:foul?.81:1;
    c.globalAlpha=(1-age)*.93;
    c.strokeStyle=accent;c.lineWidth=5*(1-age)+1;
    c.beginPath();c.arc(at.x,at.y,(20+60*age)*power,0,Math.PI*2);c.stroke();
    for(let i=0;i<12;i++){
     const a=i*Math.PI/6+.22,dx=Math.cos(a),dy=Math.sin(a);
     const inner=power*(18+63*age),outer=inner+power*(i%3===0?56:26)*(1-age*.6);
     c.fillStyle=i%2?'#fff':accent;
     c.beginPath();c.moveTo(at.x+dx*inner-dy*4,at.y+dy*inner+dx*4);
     c.lineTo(at.x+dx*outer,at.y+dy*outer);
     c.lineTo(at.x+dx*inner+dy*4,at.y+dy*inner-dx*4);c.closePath();c.fill();
    }
   }
  }
  c.globalAlpha=1;
  if(point.y+point.r>=0){
   const r=Math.max(8,point.r);
   oval(point.x,point.y,r+2,r+2,'#102940c9');ball(point.x,point.y,r);
  }
  c.restore();
 }
 // The side stands meet the outfield wall behind each foul pole. Project
 // both ends through the same ground transform used for fielders and taps.
 let bleachers;
 function seatingPattern(c){
  if(!canvas.ownerDocument)return null;
  if(!bleachers){
   // Cache one section. A long pan across both sides should take a single
   // patterned fill per stand instead of redrawing hundreds of individual seats.
   const tile=canvas.ownerDocument.createElement('canvas');tile.width=216;tile.height=24;
   const g=tile.getContext('2d');
   g.fillStyle='#16334b';g.fillRect(0,0,216,24);
   g.fillStyle='#70848e';g.fillRect(0,0,25,24);
   g.fillStyle='#9aadae';g.fillRect(0,0,25,3);
   g.fillStyle='#405966';g.fillRect(0,16,25,7);
   for(let i=0;i<9;i++){
    const seat=30+i*20;
    g.fillStyle='#10283e';g.fillRect(seat,3,18,18);
    g.fillStyle=i%3?'#2a4d6d':'#275574';g.fillRect(seat,4,17,11);
    g.fillStyle='#507591';g.fillRect(seat+1,4,15,2);
   }
   bleachers=c.createPattern(tile,'repeat');
  }
  return bleachers;
 }
 function paintSidelines(c,left,right,top,bottom){
  for(const side of [-1,1]){
   const start=fieldProject({x:sideRailDistance(side,0),y:0});
   const end=fieldProject({x:sideRailDistance(side,200),y:200});
   const angle=Math.atan2(start.y-end.y,end.x-start.x),cos=Math.cos(angle),sin=Math.sin(angle);
   const a=side>0?left-768:768-right,b=side>0?right-768:768-left;
   const cross=(b-start.x+768)*sin+(bottom-start.y)*cos;
   if(cross< -50)continue;
   const from=(a-start.x+768)*cos-(bottom-start.y)*sin;
   const to=(b-start.x+768)*cos-(top-start.y)*sin;
   c.save();c.translate(768+side*(start.x-768),start.y);
   c.transform(side*cos,-sin,side*sin,cos,0,0);
   const band=(y,h,color)=>{c.fillStyle=color;c.fillRect(from-1,y,to-from+2,h);};
   // Narrow clay apron, blue padded rail and a shaded aisle.
   band(-30,31,'#b87c46');band(-28,27,'#db9d60');band(-13,14,'#59392f55');
   band(0,cross+2,'#102e48');band(1,15,'#1d6171');band(2,3,'#43a4ac');
   band(15,4,'#f7cd64');band(19,4,'#102837');band(23,24,'#677e87');
   band(24,7,'#2a4859');band(44,3,'#aac2c5');
   const first=Math.floor(from/216)*216;
   for(let x=first;x<=to;x+=216){
    for(let i=0;i<4;i++){
     c.fillStyle='#0b3646';c.fillRect(x+i*54,2,1.5,13);
    }
   }
   if(cross>47)band(47,cross-45,seatingPattern(c)??'#16334b');
   c.restore();
  }
 }
 function paintFieldPark(view,c=canvas.getContext('2d')){
  const turf=art.fieldPark,left=view.x,right=left+view.width,top=view.y,bottom=top+view.height;
  // Continue a clean patch of the park's own grass into foul territory.
  // Draw only tiles outside the original painting; the diamond stays registered.
  const tile=384,k=turf.naturalWidth/1536;
  for(let y=Math.floor(top/tile)*tile;y<bottom;y+=tile){
   for(let x=Math.floor(left/tile)*tile;x<right;x+=tile){
    if(x>=0&&x+tile<=1536&&y>=0&&y+tile<=1024)continue;
    // Alternate scenery edges so the same blades meet at each join.
    const flipX=(x/tile)&1,flipY=(y/tile)&1;
    c.save();c.translate(x+flipX*tile,y+flipY*tile);c.scale(flipX?-1:1,flipY?-1:1);
    c.drawImage(turf,576*k,12*k,192*k,192*k,-.5,-.5,tile+1,tile+1);
    c.restore();
   }
  }
  // Carry the painted chalk, dirt and grass through both corners. Reflect
  // only the empty park, sheared along the actual line to its foul pole.
  const poleDistance=PARK_FENCE.distance/Math.sqrt(2);
  for(const side of [-1,1]){
   const edge=side<0?0:1536;
   if(side<0?left>=0:right<=1536)continue;
   const pole=fieldProject({x:side*poleDistance,y:poleDistance});
   const slope=(870-pole.y)/(pole.x-768);
   const source=side<0?0:1536-256;
   c.save();c.translate(edge,0);c.transform(-1,2*slope,0,1,0,0);
   c.drawImage(turf,source*k,0,256*k,1024*k,source-edge,0,256,1024);
   c.restore();
   if(side>0){
    // Match the mowing stripes at their original scale across the wider
    // right-field corner. Blend the join along the chalk's projected slope.
    c.save();
    const span=144;
    for(let n=1;n<=2;n++){
     const start=edge+(n-1)*span;
     if(start>right)break;
     for(let x=0;x<24;x+=2){
      c.globalAlpha=(x+1)/24;
      c.drawImage(turf,(edge-span+x)*k,0,2*k,1024*k,start+x,-n*span*slope,2,1024);
     }
     c.globalAlpha=1;
     c.drawImage(turf,(edge-span+24)*k,0,(span-24)*k,1024*k,start+24,-n*span*slope,span-24,1024);
    }
    c.restore();
   }
  }
  c.drawImage(turf,0,0,1536,1024);
  paintSidelines(c,left,right,top,bottom);
  const arcPath=(arc,reverse=false)=>{
   for(let i=0;i<arc.length;i++){const p=arc[reverse?arc.length-1-i:i];c.lineTo(p.x,p.y);}
  };
  c.beginPath();c.moveTo(warningTrack[0].x,warningTrack[0].y);arcPath(warningTrack);arcPath(outfieldWall,true);
  c.closePath();c.fillStyle='#ba8250';c.fill();
  // Use a close crop of the painted grandstand, including its padded wall.
  // Sample by projected distance so fans stay the same size on either wing.
  const scenery=art[currentVenue]??art.park;
  if(scenery){
   const imageX=index=>{
    const u=.293+(outfieldWall[index].x-768)/(1616*2.08);
    return (u<0?-u:u>1?2-u:u)*scenery.naturalWidth;
   };
   const stripHeight=866;
   for(let i=1;i<outfieldWall.length;i++){
    const a=outfieldWall[i-1],b=outfieldWall[i],w=b.x-a.x;
    if(b.x<left||a.x>right||Math.max(a.y,b.y)<top)continue;
    const from=imageX(i-1),to=imageX(i),sourceX=Math.min(from,to),sourceWidth=Math.abs(to-from);
    c.save();c.transform(1,(b.y-a.y)/w,0,1,a.x,a.y);
    if(from>to){c.translate(w,0);c.scale(-1,1);}
    const h=scenery.naturalHeight;
    c.drawImage(scenery,sourceX,0,sourceWidth,h*.43,-.5,-stripHeight-WALL_HEIGHT,w+1,stripHeight+1);
    c.drawImage(scenery,sourceX,h*.443,sourceWidth,h*.051,-.5,-WALL_HEIGHT,w+1,WALL_HEIGHT);
    if(top<Math.max(a.y,b.y)-stripHeight-WALL_HEIGHT){
     const extra=Math.max(a.y,b.y)-stripHeight-WALL_HEIGHT-top+1;
     c.drawImage(scenery,sourceX,0,sourceWidth,1,-.5,-stripHeight-WALL_HEIGHT-extra,w+1,extra+.5);
    }
    c.restore();
   }
  }
  c.beginPath();c.moveTo(outfieldWall[0].x,outfieldWall[0].y);arcPath(outfieldWall);
  for(let i=outfieldWall.length-1;i>=0;i--){const p=outfieldWall[i];c.lineTo(p.x,p.y-WALL_HEIGHT);}
  c.closePath();c.fillStyle=scenery?'#06244118':'#21565a';c.fill();
  c.beginPath();outfieldWall.forEach((p,i)=>c[i?'lineTo':'moveTo'](p.x,p.y-WALL_HEIGHT));
  c.strokeStyle='#092643';c.lineWidth=9;c.stroke();
  c.strokeStyle='#ffd35f';c.lineWidth=5;c.stroke();
  for(const side of [-1,1]){
   const pole=fieldProject({x:side*poleDistance,y:poleDistance});
   c.beginPath();c.moveTo(pole.x,pole.y);c.lineTo(pole.x,pole.y-WALL_HEIGHT-216);
   c.strokeStyle='#ffd359';c.lineWidth=5;c.stroke();
  }
 }
 function fieldView(s){
  if(!art.fieldPark||!art.fielder||!art.fieldThrow||!art.flyFielder){prepareDefense('navy-stars').catch(()=>{});return;}
  const f=fieldPlay(s),v=f.camera,scale=1600/v.width;
  c.save();c.scale(scale,scale);c.translate(-v.x,-v.y);
  paintFieldPark(v);
  const pose=f.gathering?2:Math.floor(f.t*7)%2;
  const poses=[{rect:[0,0,510,1024],anchor:[240,900]},{rect:[512,0,510,1024],anchor:[770,900]},{rect:[1024,0,512,1024],anchor:[1275,800]}];
  const p=poses[pose],k=art.fielder.naturalWidth/1536;
  const throwPoses=[{rect:[0,0,520,1024],anchor:[470,920]},{rect:[520,0,504,1024],anchor:[930,920]},{rect:[1024,0,512,1024],anchor:[1470,705]}];
  const actionSprite=(n,where)=>{const p=throwPoses[n],k=art.fieldThrow.naturalWidth/1536;sprite(art.fieldThrow,p.rect.map(v=>v*k),p.anchor.map(v=>v*k),[where.x,where.y],.115/k,n===1?LIVE_FIELD_POSES.kenRelease.mask.map(p=>p.map(n=>n*k)):null);};
  // Receiver covers the bag before the throw; the bag is not the ball target.
  oval(f.receiver.x,f.receiver.y,19,5,'#193c4050');
  actionSprite(2,f.receiver);
  oval(f.fielder.x,f.fielder.y,19,5,'#193c4050');
  if(f.flyBall){const poses=[{rect:[0,0,545,1024],anchor:[280,960]},{rect:[550,0,500,1024],anchor:[810,970]},{rect:[1055,0,481,1024],anchor:[1305,980]}],p=poses[f.flyPose],k=art.flyFielder.naturalWidth/1536;sprite(art.flyFielder,p.rect.map(n=>n*k),p.anchor.map(n=>n*k),[f.fielder.x,f.fielder.y],.115/k);}else if(f.throwing)actionSprite(f.releasing?1:0,f.fielder);else sprite(art.fielder,p.rect.map(n=>n*k),p.anchor.map(n=>n*k),[f.fielder.x,f.fielder.y],.115/k);
  if(!f.collected)oval(f.ground.x,f.ground.y+1,5,2,'#17354070');
  // Possession changes the ball's anchor, never its visibility. Draw it over
  // the open glove pocket so the pickup remains readable on a phone.
  ball(f.ball.x,f.ball.y,4);
  c.restore();
  const actor=playerById(f.received?f.receiverId:f.fielderId);
  c.fillStyle='#183b54df';c.fillRect(40,810,410,76);c.fillStyle='#fff';c.font='bold 24px system-ui';c.fillText(actor.name+' · '+actor.position+' · '+f.stage,60,844);c.font='18px system-ui';c.fillText(f.flyBall?'Fly catch and return':'First-base timing · runner art pending',60,873);
  if(f.call){c.fillStyle=f.call==='out'?'#a83735ee':'#176b50ee';c.fillRect(630,110,340,65);c.fillStyle='white';c.font='bold 34px system-ui';c.textAlign='center';c.fillText(f.flyBall?'FLY OUT':f.call==='out'?'OUT AT FIRST':'SAFE AT FIRST',800,154);c.textAlign='start';}
 }
 function draw(s){if(mapCanvas)mapCanvas.hidden=true;fieldCameraTracker.reset();lastFieldCamera=null;c.clearRect(0,0,1600,960);if(!art.park)return;if(usesFieldView(s)){fieldView(s);return;}c.drawImage(art.park,0,0,1600,960);
  const scenery=art[STADIUM_ART[s.homeTeamId??'navy-stars']];if(scenery)c.drawImage(scenery,0,0,scenery.naturalWidth,scenery.naturalHeight/2,0,0,1600,STADIUM_SCENERY_HEIGHT);
  if(panorama&&canvas.dataset.bats!==s.batterHand)canvas.dataset.bats=s.batterHand??'R';
  extendStadium(scenery??art.park,false);
  const lineup=s.liveDefense&&s.phase!=='menu'&&startingDefense.get(s.pitcherId);
  if(lineup)drawStartingFielders(lineup);
  c.save();c.fillStyle='#f4f5df';c.textAlign='center';c.font='bold 25px system-ui';c.fillText(s.venue??'Navy Stadium',1097,244,244);c.restore();
  const id=s.batterId??'coral-club-emma',hand=s.batterHand??'R',pose=characterBatterPose(id,hand,swingFrame(s));
  if(pose&&!art[pose.asset]&&!failedCharacters.has(id))prepareBatter(id,hand).catch(()=>{});
  // No captain-clone placeholders: supporting players need their own reviewed art.
  if(!pitcher(pitcherFrame(s),s.pitcherId??'navy-stars-ryan',s)){oval(957,490,42,42,'#173d59');c.fillStyle='white';c.font='bold 21px system-ui';c.textAlign='center';c.fillText(pitcherFallbackLabel(s),957,498);c.font='16px system-ui';c.fillText('Pitching frames in progress',957,560);c.textAlign='start';}
  if(pose&&art[pose.asset]){
   oval(pose.world[0]+(hand==='L'?110:-110),925,87,12,'#173b3e25');
   batter(swingFrame(s),s.batterId,s.batterHand);
  }
  else{const left=s.batterHand!=='L',x=left?430:1220;c.fillStyle='#193d58e8';c.fillRect(x-150,715,300,115);c.fillStyle='#fff';c.font='bold 25px system-ui';c.textAlign='center';c.fillText(s.batterName+' · '+s.batterHand+' BAT',x,758);c.font='19px system-ui';c.fillText('Character artwork pending',x,795);c.textAlign='start';const t=s.swingAt===null?0:Math.max(0,s.elapsed-s.swingAt),a=t<.14?-1.1+t*9: .2+Math.min(t-.14,.4)*3;c.save();c.translate(left?680:1110,645);c.rotate(left?a:-a);c.strokeStyle='#d5a157';c.lineWidth=22;c.lineCap='round';c.beginPath();c.moveTo(0,0);c.lineTo(165,-100);c.stroke();c.restore();}
  const struck=s.phase==='hit'||s.phase==='result'&&['hit','foul'].includes(s.result?.kind);
  const z=SCENE_GEOMETRY.zone;
  if(!struck){c.strokeStyle='#fff9e3bb';c.lineWidth=3;c.strokeRect(z.x-z.rx,z.y-z.ry,z.rx*2,z.ry*2);}const x=z.x+s.aim.x*z.rx,y=z.y-s.aim.y*z.ry;
  if(!struck){c.strokeStyle='#fffef0';c.lineWidth=3;c.beginPath();c.arc(x,y,29,0,Math.PI*2);c.stroke();c.beginPath();c.moveTo(x-39,y);c.lineTo(x-18,y);c.moveTo(x+18,y);c.lineTo(x+39,y);c.moveTo(x,y-39);c.lineTo(x,y-18);c.moveTo(x,y+18);c.lineTo(x,y+39);c.stroke();}
  if(s.phase==='flight'){const b=pitchPosition(s.pitch,s.elapsed,s.pitcherId);ball(b.x,b.y,b.r);const remain=clamp(1-s.elapsed/s.pitch.duration,0,1);c.strokeStyle='#ffe8a9b0';c.lineWidth=2;c.beginPath();c.arc(x,y,29+remain*70,0,Math.PI*2);c.stroke();}
  else if(struck&&(s.battedPoint||s.phase==='result'))contactGraphics(s);
  else if(s.phase==='hit'){const q=clamp(s.clock/1.3,0,1),start=pitchPosition(s.pitch,Math.min(s.pitch.duration,s.swingAt+.14),s.pitcherId),dir=fieldPlay(s).direction;const end={x:900+dir*480,y:450};const bx=start.x+(end.x-start.x)*q,by=start.y+(end.y-start.y)*q-Math.sin(q*Math.PI)*200;ball(bx,by,Math.max(3,14*(1-q)));}
  if(lineup&&!struck)drawPositionMap(lineup,s.pitcherId);
  if(s.phase==='result'&&s.result?.missCue==='Aim'&&s.pitch){
   // Plot the barrel's crossing point and the actual pitch in the same strike-zone space.
   const bx=z.x+s.pitch.x*z.rx,by=z.y-s.pitch.y*z.ry,d=s.batterHand==='L'?-1:1;
   c.save();c.lineCap='round';c.beginPath();c.moveTo(x-d*38,y+8);c.quadraticCurveTo(x,y,x+d*29,y-5);
   c.strokeStyle='#102a40';c.lineWidth=17;c.stroke();c.strokeStyle='#ffc94d';c.lineWidth=9;c.stroke();
   c.beginPath();c.arc(bx,by,12,0,Math.PI*2);c.fillStyle='#fff';c.fill();c.strokeStyle='#173951';c.lineWidth=4;c.stroke();c.restore();
  }
 }
 function drawDefense(s){
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  if(mapCanvas&&s.controlRail)s={...s,controlRail:false};
  if(!art.fieldPark){c.clearRect(0,0,1600,960);return;}
  const poses=new Map(s.players.map(p=>[p.id,liveFieldPose(s,p)]).filter(([,pose])=>pose));
  const b=liveBallPoint(s,poses),tracked=fieldCameraTracker.sample(s,b),viewHeight=s.controlRail?FIELD_PLAY_HEIGHT:960;
  // Extend the camera's field of view to the available space. Keep the
  // tracked play centered and preserve one visual scale for both axes.
  const ratio=mapCanvas&&canvas.clientHeight&&canvas.clientWidth?canvas.clientWidth/canvas.clientHeight:1600/viewHeight;
  const height=Math.min(Math.max(tracked.height,tracked.width/ratio),Math.max(1024,tracked.height));
  const width=height*ratio;
  let x=width<tracked.width?b.x-(b.x-tracked.x)*width/tracked.width:tracked.x-(width-tracked.width)/2;
  const y=tracked.y-(height-tracked.height)/2;
  if(s.followAction&&ratio>1.7&&Math.abs(x+width/2-768)>1){
   // A fast drive has its own straight screen trajectory until contact.
   const drive=s.flightType==='Line drive'&&s.battedFlight?.wallTime==null;
   const at=drive?Math.min(s.fieldingTouchAt??Infinity,s.battedFlight?.landingTime??Infinity):0;
   const q=clamp((s.clock-at)/.28,0,1);
   if(q>0)x+=(sidelineCameraX({x,y,width,height},b,defensiveCameraFocus(s,b))-x)*q*q*(3-2*q);
  }
  // Keep the ball and nearby glove inside the two thumb zones. This changes
  // the camera itself, so the same projection still handles taps on the grass.
  if(mapCanvas&&s.throwTargets&&s.followAction&&canvas.clientWidth>canvas.clientHeight){
   const actor=s.players.find(p=>p.id===(s.ballOwnerId??s.activeFielderId??s.fielderId));
   const foot=actor&&fieldProject(actor.point);
   const nearby=foot&&Math.abs(foot.x-b.x)<width*.34&&Math.abs(foot.y-b.y)<height*.5;
   const low=clamp(((Math.max(b.y,nearby?foot.y:b.y)-y)/height-.35)*4,0,1);
   const l=Math.min(b.x,nearby?foot.x:b.x)-width*(.05+.14*low);
   const r=Math.max(b.x,nearby?foot.x:b.x)-width*(.95-.25*low);
   x=clamp(x,r,l);
  }
  const camera={x,y,width,height};
  const scale=1600/width,verticalScale=viewHeight/height;
  lastFieldCamera={...camera,clock:s.clock,viewHeight,surfaceHeight:960/verticalScale};
  if(sky&&skyline.clientHeight&&canvas.clientHeight){
   const extra=height*skyline.clientHeight/canvas.clientHeight;
   sky.save();sky.scale(skyline.width/width,skyline.height/extra);sky.translate(-x,extra-y);
   paintFieldPark({x,y:y-extra,width,height:extra},sky);sky.restore();
  }
  c.clearRect(0,0,1600,960);c.fillStyle='#122f43';c.fillRect(0,0,1600,960);c.save();c.beginPath();c.rect(0,0,1600,viewHeight);c.clip();c.scale(scale,verticalScale);c.translate(-camera.x,-camera.y);paintFieldPark(camera);
  // Keep guides readable in CSS pixels on a phone instead of shrinking them
  // with the 1600px drawing surface or the pulled-back field camera.
  const guideUnit=1600/Math.max(320,Math.min(1600,canvas.clientWidth||1600))/scale;
  // Keep a passing airborne ball from appearing to strike the target
  // rings at the player's feet. The selection arrow stays visible.
  c.save();
  if(s.phase==='airborne'&&s.fieldingTarget&&s.moveEnabled){
   const target=fieldProject(s.fieldingTarget);
   const gap=Math.hypot(b.x-target.x,b.y-target.y)/guideUnit;
   c.globalAlpha=.12+.88*clamp((gap-24)/42,0,1);
  }
  if(s.moveEnabled&&s.fieldingTarget){const target=fieldProject(s.fieldingTarget),r=32*guideUnit;c.save();c.strokeStyle=s.catchWindow?'#a7ffae':'#ffdc45';c.fillStyle=s.catchWindow?'#8cff9a55':'#ffdc4545';c.lineWidth=4*guideUnit;c.setLineDash([7*guideUnit,5*guideUnit]);c.beginPath();c.ellipse(target.x,target.y,r,r*.48,0,0,Math.PI*2);c.fill();c.stroke();c.setLineDash([]);c.beginPath();c.moveTo(target.x-11*guideUnit,target.y);c.lineTo(target.x+11*guideUnit,target.y);c.moveTo(target.x,target.y-7*guideUnit);c.lineTo(target.x,target.y+7*guideUnit);c.stroke();c.font='900 '+12*guideUnit+'px system-ui';c.textAlign='center';c.lineJoin='round';c.lineWidth=2.4*guideUnit;c.strokeStyle='#102f43';if(!s.trackingTarget){const targetLabel=s.catchWindow?(s.phase==='airborne'?'CATCH HERE':'FIELD HERE'):'BALL TARGET';c.strokeText(targetLabel,target.x,target.y-20*guideUnit);c.fillStyle='#fff3a5';c.fillText(targetLabel,target.x,target.y-20*guideUnit);}c.restore();}
  if(s.moveEnabled&&s.fieldingTarget&&s.phase==='airborne'&&!s.reducedMotion&&Number.isFinite(s.landingAt)&&s.clock<s.landingAt){
   const target=fieldProject(s.fieldingTarget),remaining=clamp((s.landingAt-s.clock)/1.4,0,1);
   const radius=(32+18*remaining)*guideUnit;
   c.save();c.strokeStyle='#fff8c9';c.lineWidth=2*guideUnit;c.beginPath();c.ellipse(target.x,target.y,radius,radius*.48,0,0,Math.PI*2);c.stroke();c.restore();
  }
  if(s.moveEnabled&&s.moveTarget){
   const goal=fieldProject(s.moveTarget);
   c.save();c.strokeStyle='#99f4ff';c.lineWidth=3*guideUnit;c.beginPath();
   c.ellipse(goal.x,goal.y,16*guideUnit,7*guideUnit,0,0,2*Math.PI);c.stroke();c.restore();
  }
  const selected=s.moveEnabled&&s.players.find(p=>p.id===s.activeFielderId);if(selected){const q=fieldProject(selected.point);c.save();c.strokeStyle='#b6f8ff';c.fillStyle='#22d6ff65';c.lineWidth=4*guideUnit;c.beginPath();c.ellipse(q.x,q.y,25*guideUnit,12*guideUnit,0,0,Math.PI*2);c.fill();c.stroke();c.restore();}
  c.restore();
  if(selected){
   const q=fieldProject(selected.point);c.save();c.translate(q.x-34*guideUnit,q.y);c.scale(guideUnit,guideUnit);
   c.beginPath();c.moveTo(-7,-6);c.lineTo(2,0);c.lineTo(-7,6);c.closePath();c.fillStyle='#b6f8ff';c.fill();c.strokeStyle='#12465a';c.lineWidth=2;c.stroke();c.restore();
  }
  const freeContact=s.battedFlight&&s.possession==='free'&&!s.throwFromId;
  if(freeContact&&!(s.battedFlight.homeRun&&s.clock>=s.battedFlight.wallTime)){
   const turf=fieldProject(s.ball),altitude=s.ball.z??0;
   const aloft=s.phase==='airborne'&&!s.battedFlight.ground;
   const high=aloft?clamp(altitude/45,0,1):0;
   oval(aloft?b.x:turf.x,turf.y,(5+high*3)*guideUnit,(2.3+high)*guideUnit,high>.4?'#112b3140':'#112b3180');
   const age=s.battedFlight.ground?groundImpactAge(s.clock):s.clock-s.battedFlight.landingTime;
   if(age>=0&&age<.16&&!s.reducedMotion){
    const impact=fieldProject(battedBallAt(s.battedFlight,s.clock-age));
    c.save();c.globalAlpha=1-age/.16;c.strokeStyle='#ffe7a4';c.lineWidth=1.7*guideUnit;
    c.beginPath();const r=(4+age*64)*guideUnit;c.ellipse(impact.x,impact.y,r,r*.42,0,0,2*Math.PI);c.stroke();c.restore();
   }
  }
  const actors=[...s.players.map(p=>({p,q:fieldProject(p.point)})),...s.runners.filter(r=>!r.out||Number.isFinite(r.taggedAt)&&s.clock-r.taggedAt<.45).map(r=>({p:r,q:fieldProject(s.tagMotion?r.point:runnerDisplayPoint(r,s.clock)),runner:true}))].sort((a,b)=>a.q.y-b.q.y);
  // The phone viewport can be wider than the tracked camera. Use the
  // actual drawn rectangle, including any offset to a foot on the bag.
  if(s.followAction||s.throwTargets){
   for(const actor of actors){
    const {p,q,runner}=actor;
    const [a,b]=runner?bounds(liveRunnerPose(s,p),q):playerBounds(s,p,poses.get(p.id),q);
    if(!a)continue;
    const gap=Math.min(a.x-camera.x,a.y-camera.y,camera.x+camera.width-b.x,camera.y+camera.height-b.y);
    actor.clipped=gap<0;
    actor.bottom=b.y;
    if(runner||p.fieldAction||p.tagging||p.id===s.ballOwnerId||p.id===selected?.id||
       (s.possession==='free'&&p.id===s.fielderId)||(s.phase==='throw'&&p.id===s.throwToId))continue;
    actor.visibility=clamp(gap/(14*guideUnit),0,1);
   }
  }
  // Put both names below the reach of the tag and its target ring.
  const tagPair=s.tagMotion&&actors.filter(a=>a.p.id===s.tagMotion.holderId||a.p.id===s.tagMotion.runnerId);
  const tagBaseline=tagPair?.length===2?Math.max(...tagPair.map(a=>Math.max(a.bottom??a.q.y,a.q.y+22*guideUnit)))+13*guideUnit:null;
  for(const {p,q,runner,visibility=1,clipped} of actors){
   if(visibility<.75||clipped)continue;
   const controlled=selected&&p.id===selected.id;
   const name=(controlled?'YOU · ':'')+(p.name??s.runnerNames?.[p.id]??'Runner');
   if(panorama&&!controlled&&!runner&&!s.canThrow&&s.moveEnabled)continue;
   const label=name+(p.fieldAction&&!poses.has(p.id)?' · '+p.fieldAction.kind.toUpperCase():'');
   const crowded=actors.some(other=>other.visibility!==0&&other.runner!==runner&&Math.abs(other.q.x-q.x)<26*guideUnit&&Math.abs(other.q.y-q.y)<34*guideUnit);
   const labelX=crowded?q.x+(runner?-16:16)*guideUnit:q.x;
   const labelY=crowded&&tagBaseline!==null&&tagPair.some(a=>a.p.id===p.id)?tagBaseline:q.y+(controlled?25:15)*guideUnit;
   if(labelY+5*guideUnit>camera.y+camera.height||labelY-14*guideUnit<camera.y)continue;
   c.font='bold '+(controlled?12:10)*guideUnit+'px system-ui';c.textAlign=crowded?(runner?'right':'left'):'center';
   c.lineJoin='round';c.lineWidth=2.4*guideUnit;c.strokeStyle='#102c40';c.strokeText(label,labelX,labelY);
   c.fillStyle=controlled?'#b6f8ff':'#fff';c.fillText(label,labelX,labelY);c.textAlign='start';
  }
  const trackingRadius=freeContact?Math.max(4.5,4.3*guideUnit):
   s.phase==='throw'?Math.max(4.5,3.8*guideUnit):4.5;
  const radius=fieldBallRadius(s,poses,b,trackingRadius);
  // The receiver's glove faces the outfield. As a deep return arrives,
  // the jersey and forearm must obscure the ball on the far side.
  // A queued throw changes the target while the old receiver still
  // holds the ball. Keep occlusion with that glove until the handoff.
  const pocketId=s.phase==='throw'&&s.throwProgress>.975?s.throwToId:s.ballOwnerId;
  const behindReceiver=pocketId&&poses.get(pocketId)?.pocketBehindBody;
  for(const {p,q,runner,visibility=1}of actors){
   if(!visibility)continue;
   if(visibility<1){c.save();c.globalAlpha*=visibility;}
   const pose=runner?liveRunnerPose(s,p):poses.get(p.id);
   const footPoint=pose&&!runner?poseGround(pose,p):q;
   const spread=p.moving||runner?14:19;
   oval(footPoint.x+2,footPoint.y,spread+5,5,'#143b3717');
   oval(footPoint.x,footPoint.y,spread,3.4,'#112c3240');
   if(behindReceiver&&p.id===pocketId)ball(b.x,b.y,radius);
   if(pose&&art[fieldPoseDefinition(pose).asset]){const a=fieldPoseDefinition(pose),k=art[a.asset].naturalWidth/(a.sourceWidth??1536),foot=runner?q:poseGround(pose,p);sprite(art[a.asset],a.rect.map(n=>n*k),a.anchor.map(n=>n*k),[foot.x,foot.y],(a.scale??LIVE_FIELD_SCALE)/k,a.mask?.map(p=>p.map(n=>n*k)));}
   // A neutral position figure can identify the fielder without owning the ball.
   else if(runner||!paintFieldFigure(fieldIdentityPose(p,s.ball.y>p.point.y),q,identityHeight(p))){
    const coral=p.id.startsWith('coral-club-');
    // Position markers normally have a minimum touch-screen reading size.
    // A defender at the ball should also grow with the close camera.
    const featured=s.throwTargets&&!runner&&(p.id===s.activeFielderId||p.id===s.ballOwnerId||p.id===s.throwToId||p.id===s.fielderId);
    const unit=featured?Math.max(guideUnit,1):guideUnit;
    c.save();c.translate(q.x,q.y-14*unit);c.scale(unit,unit);
    c.fillStyle=coral?'#a73132':'#193d69';c.strokeStyle='white';c.lineWidth=1.5;c.lineJoin='round';
    c.beginPath();
    if(runner){
     c.moveTo(0,-13);c.lineTo(13,0);c.lineTo(0,13);c.lineTo(-13,0);
    }else{
     c.moveTo(-5,-10);c.lineTo(-14,-6);c.lineTo(-11,0);c.lineTo(-8,-1);
     c.lineTo(-8,10);c.lineTo(8,10);c.lineTo(8,-1);c.lineTo(11,0);
     c.lineTo(14,-6);c.lineTo(5,-10);c.lineTo(0,-7);
    }
    c.closePath();c.fill();c.stroke();
    c.fillStyle='white';c.font='bold 10px system-ui';c.textAlign='center';
    c.fillText(runner?'R':p.position,0,4);c.restore();
   }
   if(visibility<1)c.restore();
  }
  if(freeContact&&!s.reducedMotion&&s.clock>0){
   // Sample elapsed flight in field coordinates so the streak stays on the
   // same path as the ball when the camera pans or zooms.
   const duration=s.battedFlight.ground?.13:s.flightType==='Fly ball'?.38:.18;
   const projection=battedHeightScale(s.battedFlight),turf=fieldProject(s.ball);
   const dx=b.x-turf.x,dy=b.y-(turf.y-s.ball.z*projection);
   c.save();c.lineCap='round';c.strokeStyle='#fff3b7';
   let from;
   for(let i=0;i<=8;i++){
    const q=i/8,at=battedBallAt(s.battedFlight,Math.max(0,s.clock-duration*(1-q)));
    const time=Math.max(0,s.clock-duration*(1-q));
    const straight=s.flightType==='Line drive'&&s.battedFlight.wallTime==null&&time<s.battedFlight.landingTime;
    const wall=s.battedFlight.wallTime!=null&&!s.airCatch;
    const fly=s.flightType==='Fly ball'&&s.battedFlight.wallTime==null&&time<s.battedFlight.landingTime;
    const to=straight?lineDrivePoint(s,time,at):wall?wallFlightPoint(s.battedFlight,time,at):fly?flyBallPoint(s,time,at):fieldProject(at);
    if(!straight&&!wall&&!fly){to.x+=dx*q*q;to.y+=dy*q*q-at.z*projection;}
    if(from){
     c.beginPath();c.moveTo(from.x,from.y);c.lineTo(to.x,to.y);
     c.globalAlpha=.42*q;c.strokeStyle='#f6a125';c.lineWidth=7*q*guideUnit;c.stroke();
     c.globalAlpha=.85*q;c.strokeStyle='#fffbe4';c.lineWidth=(.6+2.5*q)*guideUnit;c.stroke();
    }
    from=to;
   }
   c.restore();
  }
  if(!behindReceiver&&!fieldBallIsPainted(s,poses)){
   if(freeContact||s.phase==='throw')oval(b.x,b.y,radius*1.26,radius*1.26,'#142c47bd');
   ball(b.x,b.y,radius);
  }
  // Mark the exact pocket on arrival, including a catch behind the torso.
  // A ball stitched into a drawing must never get a second white center.
  const arrival=s.ballOwnerId===s.throwToId?s.throwCatchAt:s.airCatch?s.catchAt:s.fieldingTouchAt;
  const elapsed=s.clock-arrival;
  if(s.ballOwnerId&&Number.isFinite(arrival)&&elapsed>=0&&elapsed<.24&&!s.reducedMotion){
   const q=elapsed/.24;
   c.save();c.globalAlpha=1-q;c.lineWidth=2*guideUnit;c.strokeStyle='#fff3a0';
   c.beginPath();c.arc(b.x,b.y,(7+q*14)*guideUnit,0,Math.PI*2);c.stroke();c.restore();
  }
  // When the camera follows a runner after possession, point back to the
  // ball holder instead of drawing a second ball on the edge of the field.
  if(s.ballOwnerId&&(b.x<camera.x||b.y<camera.y||b.x>camera.x+width||b.y>camera.y+height)){
   const pad=20*guideUnit;
   const x=clamp(b.x,camera.x+pad,camera.x+width-pad),y=clamp(b.y,camera.y+pad,camera.y+height-pad);
   c.save();c.translate(x,y);c.rotate(Math.atan2(b.y-y,b.x-x));c.scale(guideUnit,guideUnit);
   oval(0,0,10,10,'#102940da');c.fillStyle='#ffdb68';
   c.beginPath();c.moveTo(17,0);c.lineTo(10,-5);c.lineTo(10,5);c.closePath();c.fill();
   oval(0,0,4,4,'#fff');c.restore();
  }
  if(s.tagPoint){const tag=fieldProject(s.tagPoint);c.strokeStyle='#ffd461';c.lineWidth=3;c.beginPath();c.arc(tag.x,tag.y,18,0,Math.PI*2);c.stroke();}c.restore();
  if(s.call&&s.showCall!==false){c.fillStyle='#153a4bed';c.fillRect(40,140,360,65);c.fillStyle='white';c.font='bold 30px system-ui';c.textAlign='center';c.fillText(s.call==='homerun'?'HOME RUN':s.airCatch?'CAUGHT · OUT':s.playType==='doubleplay'?'DOUBLE PLAY':s.playType==='tripleplay'?'TRIPLE PLAY':s.call==='out'?'OUT':s.call==='safe'?'SAFE':s.canTag?'TAG RUNNER':'NO FORCE',220,184);c.textAlign='start';}
  if(s.showReviewNotice!==false){c.fillStyle='#153a4bdc';c.fillRect(440,850,720,42);c.fillStyle='white';c.font='20px system-ui';c.textAlign='center';c.fillText('Character views still in progress use named markers',800,878);c.textAlign='start';}
  drawPositionMap(s.players,s.ballOwnerId??(s.phase==='throw'?s.throwToId:s.activeFielderId??s.fielderId),{x:(b.x-camera.x)*scale,y:(b.y-camera.y)*verticalScale});
 }
 function paintFittedSwing(img,p,fit){
  const [hip,belt]=fit.belt, [,,w,h]=p.rect, k=img.naturalWidth/p.sourceWidth;
  const thigh=Math.round(belt+w*.18), co=Math.cos(fit.angle), si=Math.sin(fit.angle);
  // Move the illustrated head, arms, hands and bat as one rigid piece.
  // The short region between the belt and thighs carries the weight shift.
  // Both shins and shoes retain their exact original pixels and registration.
  c.save();c.translate(p.world[0]-p.anchor[0]*p.scale,p.world[1]-p.anchor[1]*p.scale);c.scale(p.scale,p.scale);
  c.drawImage(img,0,thigh*k,w*k,(h-thigh)*k,0,thigh,w,h-thigh);
  c.save();c.translate(hip+fit.shift,belt);c.rotate(fit.angle);c.translate(-hip,-belt);
  if(fit.batPlane){
   const {handle,span,tilt}=fit.batPlane;
   // Split at the wooden handle on the original drawing. Only the barrel moves.
   const leftHitter=p.hand==='L',bodyX=leftHitter?0:handle,bodyWidth=leftHitter?handle:w-handle;
   const batX=leftHitter?handle:0,batWidth=w-bodyWidth;
   c.drawImage(img,bodyX*k,0,bodyWidth*k,belt*k,bodyX,0,bodyWidth,belt);
   c.save();c.translate(handle,0);c.transform(span,tilt,0,1,0,0);
   c.drawImage(img,batX*k,0,batWidth*k,belt*k,batX-handle,0,batWidth,belt);c.restore();
  }else c.drawImage(img,0,0,w*k,belt*k,0,0,w,belt);
  c.restore();
  function mapped(x,y){
   const weight=(thigh-y)/(thigh-belt), dx=x-hip,dy=y-belt;
   return [x+weight*(fit.shift+(co-1)*dx-si*dy),y+weight*(si*dx+(co-1)*dy)];
  }
  function triangle(x,y,x2,y2){
   const [ax,ay]=mapped(x,y),[bx,by]=mapped(x2,y),[cx,cy]=mapped(x,y2);
   c.save();c.translate(ax,ay);
   c.transform((bx-ax)/(x2-x),(by-ay)/(x2-x),(cx-ax)/(y2-y),(cy-ay)/(y2-y),0,0);
   const dx=x2-x,dy=y2-y,ex=Math.sign(dx)*1.1,ey=Math.sign(dy)*1.1;
   // Subpixel overlap prevents pale seams between the adjacent triangles.
   c.beginPath();c.moveTo(-ex,-ey);c.lineTo(dx+2*ex,-ey);c.lineTo(-ex,dy+2*ey);c.closePath();c.clip();
   const left=Math.min(x,x2)-2,top=Math.min(y,y2)-2,width=Math.abs(dx)+4,height=Math.abs(dy)+4;
   c.drawImage(img,left*k,top*k,width*k,height*k,left-x,top-y,width,height);c.restore();
  }
  const half=Math.round(w*.25), middle=Math.round((belt+thigh)/2);
  for(const x of [hip-half,hip])for(const [top,bottom] of [[belt,middle],[middle,thigh]]){
   triangle(x,top,x+half,bottom);triangle(x+half,bottom,x,top);
  }
  c.restore();return true;
 }
 function drawPitching(s){if(mapCanvas)mapCanvas.hidden=true;
  fieldCameraTracker.reset();lastFieldCamera=null;
  c.clearRect(0,0,1600,960);
  // Approved composition supplies scenery only; all actors/ball remain live.
  const park=s.pitcherId==='coral-club-emma'?art.defenseEmmaMoundPark:art.defensePitchPark;if(!park)return;
  const cover=Math.max(1600/park.naturalWidth,960/park.naturalHeight);
  c.drawImage(park,(1600-park.naturalWidth*cover)/2,(960-park.naturalHeight*cover)/2,park.naturalWidth*cover,park.naturalHeight*cover);
  // Replace the six-sided painted plate with registered five-sided geometry.
  // Use nearby scenery from this same locked background to cover only the old
  // plate footprint; character artwork, strike zone and field dimensions stay fixed.
  const parkLeft=(1600-park.naturalWidth*cover)/2,parkTop=(960-park.naturalHeight*cover)/2;
  c.save();c.beginPath();for(const [i,p]of [[1012,550],[1085,538],[1159,551],[1155,575],[1085,581],[1008,572]].entries())i?c.lineTo(...p):c.moveTo(...p);c.closePath();c.clip();c.drawImage(park,(1009-parkLeft)/cover,(600-parkTop)/cover,152/cover,46/cover,1009,535,152,46);c.restore();

  // Reproject each painted dirt strip around its box, leaving the plate locked.
  // The marks enclose the two cleats at the same game scale as the catcher.
  const boxBands=[[[550,735,930,996,1010],[550,656,975,1000,1010]],
                  [[1160,1184,1212,1400,1500,1600],[1160,1165,1178,1488,1555,1600]]];
  for(const [src,dst] of boxBands)for(let ix=1;ix<src.length;ix++){
   c.drawImage(park,(src[ix-1]-parkLeft)/cover,(520-parkTop)/cover,(src[ix]-src[ix-1])/cover,84/cover,
    dst[ix-1],509,dst[ix]-dst[ix-1],106);
  }
  extendStadium(park,true);
  const plate=defensiveHomePlate();c.beginPath();c.moveTo(...plate[0]);for(const p of plate.slice(1))c.lineTo(...p);c.closePath();c.fillStyle='#f2efe6';c.fill();c.strokeStyle='#91795e';c.lineWidth=2;c.stroke();
  const catcher=pitchingActorPose(catcherPose(s.catcherId,catcherAction(s)),'catcher'),frame=defensiveBatterFrame(s),batter=defenseBatterPose(s.batterId,s.batterHand,frame);
  const paint=p=>{const img=p&&art[p.asset];if(!img)return false;const k=img.naturalWidth/p.sourceWidth;sprite(img,p.rect.map(n=>n*k),p.anchor.map(n=>n*k),p.world,p.scale/k);return true;};
  const readyBatter=defenseBatterPose(s.batterId,s.batterHand,0);
  const batterBoxX=readyBatter?.world[0]??(s.batterHand==='L'?860:1270);
  paint(plateUmpirePose(catcher?.world[0]??PITCHING_GEOMETRY.plate.x,batterBoxX));
  const catcherDrawn=paint(catcher);
  const atPlate=s.pitch&&pitchingPosition(s.pitch,s.pitch.duration,s.pitcherHand);
  const fit=pitchingViewSwingFit(s,batter,atPlate);
  const batterDrawn=fit&&art[batter.asset]?paintFittedSwing(art[batter.asset],batter,fit):paint(batter)||paint(readyBatter);
  c.textAlign='center';c.font='bold 24px system-ui';c.fillStyle='#173747';
  if(!catcherDrawn)c.fillText(s.catcherName??'Catcher',1010,310);
  if(!batterDrawn){const x=batterBoxX;oval(x,420,38,38,'#cc625a');c.fillText(s.batterName+' · '+s.batterHand+' BAT',x,470);c.font='18px system-ui';c.fillText('New camera artwork pending',x,500);}
  // The pitch travels away from this camera. Paint it behind the foreground
  // pitcher so a hidden release hand cannot put a ball over the head/jersey.
  if(s.phase==='flight'&&s.pitch){const p=pitchingPosition(s.pitch,s.elapsed,s.pitcherHand);ball(p.x,p.y,p.r);}

  const delivery=(['pitch-ready','ready','intro'].includes(s.phase)?defensivePitcherIdle(s.pitcherId,s.pitcherHand):null)??defensivePitcherPose(s.pitcherId,s.pitcherHand,defensivePitcherFrame(s));
  if(delivery){
   oval(delivery.world[0],delivery.world[1]+3,48,9,'#173b3e26');
   const extra=delivery.otherFoot??delivery.landing;if(extra){const foot=defensivePitcherPoint(delivery,extra);oval(foot.x,foot.y+3,48,9,'#173b3e26');}
   paint(delivery);if(delivery.ballVisible&&s.phase==='windup'){const hand=defensivePitcherPoint(delivery,delivery.hand);ball(hand.x,hand.y,11);}
  }
  else c.fillText(s.pitcherName+' · '+s.pitcherHand+'HP',400,810);
  c.textAlign='start';
  const struck=s.phase==='hit'||s.phase==='result'&&s.pitchOutcome?.kind==='foul';
  if(struck)contactGraphics(s,true);
  else{
   const z=PITCHING_GEOMETRY.zone;c.strokeStyle='#fff9';c.lineWidth=3;c.strokeRect(z.x-z.rx,z.y-z.ry,z.rx*2,z.ry*2);
   const tx=z.x-s.aim.x*z.rx,ty=z.y-s.aim.y*z.ry;c.strokeStyle='white';c.beginPath();c.arc(tx,ty,28,0,Math.PI*2);c.stroke();
  }
  // A received/taken pitch is no longer in free flight. Do not teleport its
  // visible ball from the actual target to an unrelated fixed glove landmark.
  if(s.liveDefense&&!struck)drawPositionMap(startingDefense.get(s.pitcherId),s.pitcherId);
 }
 function point(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*1600/r.width,y:(e.clientY-r.top)*960/r.height};}
 return {ready,prepareBatter,prepareVenue,prepareDefense,prepareOpposing,draw,drawDefense,drawPitching,point,get metrics(){return{...bank.metrics,defenseCamera:lastFieldCamera};}};
}
