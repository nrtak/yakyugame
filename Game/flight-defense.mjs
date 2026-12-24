import {GroundDefense,BASE_POINTS} from './defense-play.mjs';
import {createBattedBall,battedBallAt,planInterception} from './batted-ball.mjs';
import {TEAMS,playerById} from './rosters.mjs';
export class FlightDefense extends GroundDefense {
 constructor(options){
  const batter=playerById(options.batterId),flight=createBattedBall(options.contact,batter),team=TEAMS.find(t=>t.id===options.teamId),plan=planInterception(flight,team.players);
  const radius=Math.hypot(plan.point.x,plan.point.y),k=Math.min(1,329.99/radius);
  super({...options,target:{x:plan.point.x*k,y:plan.point.y*k},ballTravel:plan.time});
  // The closest defender can be retreating while a teammate has a
  // shorter running time. Keep the player who actually won the race.
  if(plan.fielderId&&this.fielder.id!==plan.fielderId)this.assignFielders(team,this.target,plan.fielderId);
  this.flight=flight;this.plan=plan;
  this.driveMeet=plan.airCatch&&flight.angle<25?{time:plan.time,point:plan.point}:null;
  this.tagUpSide=options.tagUpSide;
  this.tagUp=null;
  const firstBounce=Math.min(flight.wallTime??Infinity,flight.landingTime);
  if(this.tagUpSide&&this.context.bases[2])this.waitForBounce();
  const landing=battedBallAt(flight,firstBounce);
  if(!flight.ground&&!flight.homeRun&&firstBounce>=this.runnerTime&&Math.hypot(landing.x,landing.y)>=160)this.runners[0].holdAtFirst=true;
  // A ball off the wall must drop and be gathered before the throw back in.
  if(flight.wallTime!==null&&!flight.homeRun&&!plan.airCatch){
   this.touchAt=Math.max(this.touchAt,flight.wallTime+.75);
   this.collectAt=this.touchAt+.55;
  }
 }
 waitForBounce(){
  if(this.context.outs===2||this.flight.ground||this.flight.homeRun)return;
  const bounce=Math.min(this.flight.wallTime??Infinity,this.flight.landingTime);
  // On a possible catch, hold forced runners at their bags until the ball
  // lands. A steal already in progress keeps its own lead and running clock.
  for(const r of this.runners){
   if(!r.from||r.to===r.from||this.context.runnerAdvances[r.id]||this.context.runnerDepartures?.[r.id]!=null)continue;
   r.legStartAt=bounce;r.arriveAt+=bounce;
   (this.context.runnerDepartures??={})[r.id]=bounce;
   this.context.runnerTimes[r.id]=r.arriveAt;
  }
 }
 enableManualFielding(){
  if(this.plan.homeRun)return this;
  this.waitForBounce();
  if(this.flight.ground)this.plan=planInterception(this.flight,this.players,{manual:true});
  const time=this.flight.ground?this.plan.time:Math.min(this.flight.landingTime,this.flight.wallTime??Infinity),target=battedBallAt(this.flight,time);
  // Pick the closest defender to the landing/pickup area, then keep the
  // selection stable throughout the approach instead of switching under a thumb.
  const nearest=this.flight.ground?this.players.find(p=>p.id===this.plan.fielderId):this.players.slice().sort((a,b)=>Math.hypot(a.start.x-target.x,a.start.y-target.y)-Math.hypot(b.start.x-target.x,b.start.y-target.y))[0];
  // Reassign coverage from the actual pickup. Swapping roles can otherwise
  // send an outfielder to cover third while an infielder runs to left field.
  if(nearest.id!==this.fielder.id||this.flight.ground){
   this.target={x:target.x,y:target.y};
   this.ballTravel=this.plan.time;
   this.assignFielders(TEAMS.find(t=>t.id===this.context.teamId),target,nearest.id);
  }
  if(!this.flight.ground&&this.flight.angle<25&&this.flight.wallTime==null){
   // The manually controlled defender plays the landing spot. Find where the
   // incoming ball first enters a standing glove's horizontal reach.
   let lo=Math.max(0,this.flight.catchReachAt),hi=time;
   for(let i=0;i<12&&lo<hi;i++){
    const mid=(lo+hi)/2,at=battedBallAt(this.flight,mid);
    if(Math.hypot(target.x-at.x,target.y-at.y)>5.5)lo=mid;else hi=mid;
   }
   this.driveMeet={time:hi,point:target};
  }
  super.enableManualFielding(target);this.plan={...this.plan,fielderId:this.fielder.id};this.manual.deadline=Math.max(12,this.flight.stopTime+6);return this;
 }
 fieldBallAt(time){return this.flight?battedBallAt(this.flight,time):super.fieldBallAt(time);}
 get fieldingTarget(){
  if(this.manual&&this.flight.ground&&this.clock>this.plan.time){
   const lead=Math.min(.3,this.clock-this.plan.time);
   return this.fieldBallAt(Math.min(this.flight.stopTime,this.clock+lead));
  }
  if(this.manual&&!this.flight.ground&&this.clock>=Math.min(this.flight.landingTime,this.flight.wallTime??Infinity))
   return this.fieldBallAt(Math.min(this.flight.stopTime,this.clock+.3));
  return super.fieldingTarget;
 }
 openTagUp(){
  if(this.tagUp||!this.tagUpSide||!this.plan.airCatch||!this.context.bases[2]||this.context.outs===2||
     this.clock<this.plan.time||this.manual&&!Number.isFinite(this.touchAt))return;
  const runner=this.runners.find(r=>r.from===3);
  const depth=Math.hypot(this.plan.point.x,this.plan.point.y);
  const duration=90/(23.5*(playerById(runner.id).speed/75)**.35);
  this.tagUp={id:runner.id,deadline:this.plan.time+1.8,duration,sent:false};
  if(this.tagUpSide==='cpu'&&depth>=205)this.sendHome();
 }
 sendHome(){
  const play=this.tagUp;
  if(!play||play.sent||this.clock>=play.deadline)return false;
  // The caught batter removes every force. Each other runner stays on their original bag.
  this.forces={};
  for(const r of this.runners){
   if(!r.from)continue;
   r.to=r.from;r.arriveAt=0;r.legStartAt=0;r.legStartProgress=0;
  }
  this.retired.push({id:this.context.batterId,base:null,force:false,at:this.plan.time});
  const runner=this.runners.find(r=>r.id===play.id);
  play.sent=true;runner.to=4;runner.legStartAt=this.clock;runner.arriveAt=this.clock+play.duration;
  this.collectAt=this.plan.time+.55;
  return true;
 }
 get plateRunner(){return this.tagUp?.sent?this.runners.find(r=>r.id===this.tagUp.id):null;}
 // A long outfield return loses speed over its flight. Short infield throws
 // retain their usual timing. This keeps the depth of the catch consequential.
 get throwSpeed(){
  if(!this.plateRunner)return super.throwSpeed;
  const depth=Math.hypot(this.plan.point.x,this.plan.point.y);
  return Math.max(91,125-Math.max(0,depth-125)*.21);
 }
 get recommendation(){return this.plateRunner?(this.canThrow?'HOME':null):super.recommendation;}
 throwTo(base){return (!this.plateRunner||base==='HOME')&&super.throwTo(base);}
 advanceOnDeepHit(){
  if(this.flight.homeRun||this.context.outs+this.retired.length>=3)return;
  const bounce=this.flight.ground?0:Math.min(this.flight.landingTime,this.flight.wallTime??Infinity);
  if(this.clock<bounce||this.plan.airCatch&&(!this.manual||Number.isFinite(this.touchAt)))return;
  const point=this.clock>=this.touchAt?this.target:this.fieldBallAt(this.clock);
  const depth=Math.hypot(point.x,point.y);
  if(depth<160||this.throw)return;
  // Front runners decide first so a trailing runner never enters an occupied bag.
  const alive=this.runners.filter(r=>!this.retired.some(out=>out.id===r.id));
  let changed=false;
  for(const runner of [...alive].sort((a,b)=>b.to-a.to)){
   if(runner.to===4||runner.id===this.context.batterId&&runner.to===3)continue;
   const held=runner.from===runner.to;
   if(!held&&this.clock<runner.arriveAt)continue;
   const waiting=this.clock-runner.arriveAt>.051;
   if(!held&&waiting&&runner.from===0&&!runner.holdAtFirst)continue;
   if(alive.some(other=>other!==runner&&other.to===runner.to+1&&other.to!==4))continue;
   const duration=this.context.runnerTime*(75/(playerById(runner.id).speed||75))**.35*.92;
   // An outfielder's distance to the next bag and time to secure the ball
   // determine whether the runner commits. A delayed pickup opens the third base lane.
   const next=BASE_POINTS[['HOME','1B','2B','3B','HOME'][runner.to+1]];
   const pickupDistance=this.manual?Math.hypot(this.manual.point.x-point.x,this.manual.point.y-point.y):0;
   const pickup=this.manual?this.clock+pickupDistance/24+(this.manual.moving?0:Math.min(2,pickupDistance/15)):this.collectAt;
   const secureAt=this.clock>=this.touchAt?this.collectAt:pickup;
   const returnTime=secureAt+(this.context.throwSetupById[this.fielder.id]??this.context.throwSetupSeconds)+Math.hypot(point.x-next.x,point.y-next.y)/125;
   // Commit aggressively to second on a gap hit. Third needs more daylight.
   const riskWindow=runner.to===1&&depth>=270?2.15:.65;
   if(!held&&returnTime<this.clock+duration-riskWindow)continue;
   const startAt=held||waiting?this.clock:runner.arriveAt;
   const leg={from:runner.to,to:runner.to+1,startAt,arriveAt:startAt+duration};
   this.context.extraLegs??={};
   (this.context.extraLegs[runner.id]??=[]).push(leg);
   Object.assign(runner,{from:leg.from,to:leg.to,rounding:!held&&!waiting,legStartAt:startAt,legStartProgress:0,arriveAt:leg.arriveAt});
   if(this.manual)this.manual.deadline=Math.max(this.manual.deadline,leg.arriveAt+.5);
   changed=true;
  }
  return changed;
 }
 step(dt){
  if(!Number.isFinite(dt)||dt<0)throw Error('Invalid elapsed time');
  // Stop at each bag even when a replay advances its clock in one large step.
  let state;
  while(dt>1e-9&&!this.finished){
   // Begin the catcher's automatic tag at possession even if a display tick
   // crosses both receipt and the runner's arrival.
   const receipt=this.plateRunner&&this.throw?.controlAt;
   // Sample the catch window before first contact even on a slow display.
   const tracking=this.manual&&!Number.isFinite(this.touchAt);
   const lastAir=Math.min(this.flight.landingTime,this.flight.wallTime??Infinity)-1e-6;
   const step=Math.min(tracking?1/120:.05,dt,receipt>this.clock?receipt-this.clock:Infinity,
    tracking&&lastAir>this.clock+1e-9?lastAir-this.clock:Infinity);state=super.step(step);dt-=step;
   this.openTagUp();
   // The throw command includes the catcher's tag attempt. The runner is
   // retired only if the glove reaches them before they touch the plate.
   if(this.plateRunner&&this.throw&&!this.tagAttempt&&!this.lastTag)this.tagRunner(this.tagUp.id);
   if(this.tagUp||this.advanceOnDeepHit())state=this.state;
  }
  return state??this.state;
 }
 manualTouch(time,ball){super.manualTouch(time,ball);this.plan={...this.plan,time,point:{...ball},airCatch:!this.flight.ground&&time<this.flight.landingTime&&(this.flight.wallTime===null||time<this.flight.wallTime)};}
 get canThrow(){if(this.plateRunner)return !this.throw&&this.clock<this.plateRunner.arriveAt&&this.clock>=this.collectAt&&(!this.manual?.action||this.clock>=this.manual.action.recoverUntil);if(this.plan?.airCatch||this.plan?.homeRun)return false;return super.canThrow;}
 get tagOptions(){return this.plateRunner?super.tagOptions:this.plan?.airCatch||this.plan?.homeRun?[]:super.tagOptions;}
 get fieldActionKind(){
  const firstContact=Math.min(this.flight.landingTime,this.flight.wallTime??Infinity);
  return !this.flight.ground&&this.clock<firstContact?'dive':'slide';
 }
 get finishAt(){
  if(this.plateRunner)return Math.max((this.lastTag?.at??this.plateRunner.arriveAt)+.75,(this.throw?.controlAt??0)+.25);
  if(this.tagUp&&this.tagUpSide==='user')return this.tagUp.deadline;
  if(this.manual&&!Number.isFinite(this.touchAt))return super.finishAt;
  if(this.plan?.airCatch||this.plan?.homeRun)return this.plan.time+1;return super.finishAt;
 }
 get state(){
  const s=super.state;if(!this.plan)return s;
  for(const r of s.runners){
   if(r.legStartAt>s.clock&&this.context.runnerDepartures?.[r.id]===r.legStartAt){r.to=r.from;r.arriveAt=0;}
  }
  s.driveMeet=this.driveMeet;
  if(this.driveMeet&&this.manual&&this.flight.angle<25){
   const {time,point}=this.driveMeet,remaining=Math.max(0,time-this.clock);
   const distance=Math.hypot(point.x-this.manual.point.x,point.y-this.manual.point.y);
   const reach=5.5+24*remaining;
   const weight=Math.max(0,Math.min(1,(reach+8-distance)/8));
   s.driveMeet={...this.driveMeet,weight:weight*weight*(3-2*weight)};
  }
  s.battedFlight=this.flight;s.flightType=this.flight.ground?'Ground ball':this.flight.angle<25?'Line drive':'Fly ball';s.launchAngle=this.flight.angle;s.airCatch=Boolean(this.plan.airCatch)&&(!this.manual||Number.isFinite(this.touchAt));s.catchAt=this.plan.time;s.catchHeight=this.plan.point.z;
  if(this.manual&&!Number.isFinite(this.touchAt)){s.ball=this.fieldBallAt(this.clock);s.phase=this.finished?'complete':this.fieldActionKind==='dive'?'airborne':'approach';s.possession='free';s.ballOwnerId=null;s.landingAt=this.flight.ground?this.flight.stopTime:Math.min(this.flight.landingTime,this.flight.wallTime??Infinity);s.fieldingTarget=this.fieldingTarget;s.catchReachAt=Math.min(s.landingAt,this.flight.catchReachAt);s.catchWindow=s.ball.z<=16&&Math.hypot(s.ball.x-this.manual.point.x,s.ball.y-this.manual.point.y)<=12;return s;}
  if(this.clock<this.plan.time){s.ball=battedBallAt(this.flight,this.clock);s.phase=this.fieldActionKind==='dive'?'airborne':'approach';s.possession='free';s.ballOwnerId=null;}
  if(this.tagUp){
   s.sendHomeAvailable=this.tagUpSide==='user'&&!this.tagUp.sent&&this.clock<this.tagUp.deadline;
   if(this.plateRunner){
    s.tagUpRunnerId=this.tagUp.id;s.airCatch=!this.throw;
    s.canTag=false;s.throwOptions=s.throwOptions.filter(o=>o.base==='HOME');
    const batter=s.runners.find(r=>r.id===this.context.batterId);
    batter.taggedAt=null;
    if(!this.throw){s.phase='caught';s.ballOwnerId=this.fielder.id;s.possession='fielding-glove';s.ball={...this.plan.point,z:6};}
    s.call=this.lastTag?'out':this.clock>=this.plateRunner.arriveAt?'safe':null;
    s.playType=this.lastTag?'doubleplay':null;
    return s;
   }
  }
  if(this.plan.airCatch){
   s.runners=s.runners.map(r=>r.id===this.context.batterId?{...r,out:this.clock>=this.plan.time}:this.context.outs<2?{...r,to:r.from,arriveAt:0,point:{...BASE_POINTS[['HOME','1B','2B','3B'][r.from]]}}:r);
   if(this.clock>=this.plan.time){s.ball={...this.plan.point,z:6};s.ballOwnerId=this.fielder.id;s.possession='fielding-glove';s.phase=this.finished?'complete':'caught';s.playOuts=1;s.call='out';}
  }
  if(this.plan.homeRun){s.phase=this.finished?'complete':this.clock>=this.plan.time?'homerun':'airborne';s.ball=battedBallAt(this.flight,this.clock);s.possession='free';s.ballOwnerId=null;s.call=this.clock>=this.plan.time?'homerun':null;s.runners=[];}
  return s;
 }
 get resolution(){if(!this.finished)return null;
  if(this.plateRunner)return{kind:'flyout',tagUp:{id:this.tagUp.id,safe:!this.lastTag},detail:this.lastTag?'The catcher tagged the runner before home.':'The runner tagged up and scored.'};
  if(this.plan.homeRun)return{kind:'homerun',detail:'The ball cleared the fence above the wall.'};if(this.plan.airCatch&&(!this.manual||Number.isFinite(this.touchAt)))return{kind:'flyout',detail:'Caught before the bounce. Runners held their bases.'};return super.resolution;}
}
