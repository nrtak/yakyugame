import {DEFENSE_SPOTS,STANDING_CATCH_HEIGHT} from './defense-play.mjs';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const PARK_FENCE={distance:330,height:8};
// Distances are feet, time seconds. Outcomes come from flight and interception.
export function createBattedBall(contact,batter){
 const q=clamp(contact.quality??.5,0,1),direction=clamp(contact.direction??(contact.timingMs??0)/140*(batter.bats==='L'?-1:1),-.85,.85);
 const angle=clamp(contact.launchAngle??14-(contact.verticalOffset??0)*50,-12,65),r=angle*Math.PI/180;
 const speed=(48+q*98)*(1+((batter.power??75)-75)*.003),vx=speed*Math.cos(r),vz=speed*Math.sin(r),g=32.174;
 const landingTime=(vz+Math.sqrt(vz*vz+2*g*3))/g,ground=angle<8,rollTime=Math.sqrt((65+q*190)/18);
 const f={quality:q,direction,angle,speed,vx,vz,landingTime,ground,rollTime,rollRange:65+q*190,fence:{...PARK_FENCE},cpuRead:clamp(contact.cpuRead??0,0,1.3)};
 // Descending through glove height, or the apex for a low line drive.
 f.catchReachAt=(vz+Math.sqrt(Math.max(0,vz*vz-2*g*(STANDING_CATCH_HEIGHT-3))))/g;
 const wallTime=ground?Infinity:(-Math.log(1-f.fence.distance*.14/vx)/.14);
 f.wallTime=Number.isFinite(wallTime)&&wallTime>0&&wallTime<landingTime?wallTime:null;
 f.homeRun=f.wallTime!==null&&3+vz*f.wallTime-.5*g*f.wallTime**2>f.fence.height;
 // A low drive can skip past an outfielder after landing. Carry its remaining
 // horizontal speed into the roll, decelerating on grass until it stops.
 f.bounceSpeed=vx*Math.exp(-.14*landingTime)*(angle<25?.68:.43);
 f.stopTime=ground?rollTime:f.wallTime!==null?f.wallTime+1.5:landingTime+f.bounceSpeed/19;
 return f;
}
// Contact to turf first, followed by three progressively shorter skips.
const groundImpacts=[.18,.52,.76,.92];
export function groundImpactAge(time){
 let last=-Infinity;
 for(const impact of groundImpacts)if(time>=impact)last=impact;
 return time-last;
}
function groundHeight(time){
 if(time<groundImpacts[0])return 3*(1-(time/.18)**2);
 for(let i=1;i<groundImpacts.length;i++){
  if(time<groundImpacts[i]){
   const q=(time-groundImpacts[i-1])/(groundImpacts[i]-groundImpacts[i-1]);
   return 4*q*(1-q)*[1.3,.65,.25][i-1];
  }
 }
 return 0;
}
export function battedBallAt(f,time){
 const t=Math.max(0,time);let distance,z;
 if(f.ground){const q=clamp(t/f.rollTime,0,1);distance=f.rollRange*(2*q-q*q);z=groundHeight(t);}
 else{const air=Math.min(t,f.landingTime,f.homeRun?Infinity:f.wallTime??Infinity);distance=f.vx/.14*(1-Math.exp(-.14*air));z=Math.max(0,3+f.vz*air-.5*32.174*air**2);
  if(!f.homeRun&&f.wallTime!==null&&t>=f.wallTime){distance=f.fence.distance-Math.min(12,(t-f.wallTime)*8);z=Math.max(0,z-(t-f.wallTime)*12);}
  else if(t>f.landingTime){
   const elapsed=t-f.landingTime,roll=Math.min(elapsed,f.bounceSpeed/19);
   distance+=f.bounceSpeed*roll-9.5*roll*roll;
   z=Math.abs(Math.sin(elapsed*7))*.4*Math.max(0,1-elapsed/1.5);
  }
 }
 distance=Math.min(f.homeRun?450:f.fence.distance,distance);const a=f.direction*Math.PI/4;
 return{x:Math.sin(a)*distance,y:Math.cos(a)*distance,z};
}
export function planInterception(f,players,{manual=false}={}){
 if(f.homeRun)return {homeRun:true,time:f.wallTime,point:battedBallAt(f,f.wallTime)};
 for(let t=.2;t<f.stopTime+20;t+=.02){const point=battedBallAt(f,t);if(point.z>8)continue;
  const eligible=players.map(p=>{
   const start=DEFENSE_SPOTS[p.position],d=Math.hypot(start.x-point.x,start.y-point.y);
   // Read contact, plant and accelerate. A defender changing direction
   // cannot cover the first 20 feet at full sprint or backpedal at run speed.
   const turn=clamp((point.y-start.y)/Math.max(1,d),0,1);
   // CPU defenders need a first step on driven balls and time to turn
   // toward the wall. Leave stick movement and practice routes unchanged.
   const read=manual?0:(f.cpuRead??0)*clamp((f.quality-.25)/.5,0,1);
   const reaction=.24+.18*turn+.085*read;
   const elapsed=Math.max(0,t-reaction);
   const speed=24-4*turn-2.5*read;
   const ramp=.48;
   // A high fly gives time to read the ball. A manual ground-ball target
   // must reflect the movement available to the stick from the first tick.
   const retreat=['LF','CF','RF'].includes(p.position)&&point.y>start.y+10;
   const reach=manual||f.angle>=25
    ?Math.max(0,t-(retreat?.4:.16)-read*.22)*((retreat?21:24)-read*3)
    :speed*(elapsed<ramp?elapsed*elapsed/(2*ramp):elapsed-ramp/2);
   return {p,d,reach};
  }).filter(x=>x.d<=x.reach);
  if(eligible.length){eligible.sort((a,b)=>a.d-b.d);return{fielderId:eligible[0].p.id,time:t,point,airCatch:!f.ground&&t<f.landingTime&&(f.wallTime===null||t<f.wallTime)};}
 }
 throw Error('Unable to field batted ball');
}
