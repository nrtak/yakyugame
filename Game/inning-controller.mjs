import {createMatch,applyOutcome,currentBatter,currentPitcher,halfLabel,matchTeams} from './match-engine.mjs';
import {fieldPlay} from './field-camera.mjs';
import {GroundDefense} from './defense-play.mjs';
import {FlightDefense} from './flight-defense.mjs';
import {rigDefenseSettings} from './rig-defense-settings.mjs';

// Rules bridge for the one-inning game. Kept separate from the ten-pitch art
// review until every lineup/camera has its own inspected character artwork.
export class InningController {
 constructor(seed=211,{innings=1,homeTeamId='navy-stars'}={}){this.match=createMatch({innings,seed,homeTeamId});this.pending=null;this.events=[];}
 get view(){return this.match.over?'final':this.match.half===0?'batting':'pitching';}
 get actors(){return {batter:currentBatter(this.match),pitcher:currentPitcher(this.match)};}
 beginContact(contact){if(this.pending||this.match.over)throw Error('Cannot begin another play');this.pending={phase:'hit',clock:0,result:{...contact},applied:false};}
 beginDefense(options={}){if(this.pending||this.match.over)throw Error('Cannot begin another play');const teamId=matchTeams(this.match)[1-this.match.half].id;this.pending=new GroundDefense({...rigDefenseSettings(teamId),...options,teamId,batterId:this.actors.batter.id,bases:this.match.bases,outs:this.match.outs});return this.pending.state;}
 beginFlight(contact,{pitchKind,tagUpSide,manualFielding=false,runnerAdvances={},runnerStarts={},runnerTimes={}}={}){if(this.pending||this.match.over)throw Error('Cannot begin another play');const teamId=matchTeams(this.match)[1-this.match.half].id;this.pending=new FlightDefense({...rigDefenseSettings(teamId),contact,tagUpSide,teamId,runnerAdvances,runnerStarts,runnerTimes,batterId:this.actors.batter.id,bases:this.match.bases,outs:this.match.outs});if(manualFielding)this.pending.enableManualFielding().trackFieldingTarget();this.pending.pitchKind=pitchKind;return this.pending.state;}
 setFielderInput(x,y){return this.pending instanceof GroundDefense?this.pending.setFielderInput(x,y):false;}
 performFieldAction(){return this.pending instanceof GroundDefense?this.pending.performFieldAction():false;}
 throwTo(base){return this.pending instanceof GroundDefense?this.pending.throwTo(base):false;}
 tagRunner(id){return this.pending instanceof GroundDefense?this.pending.tagRunner(id):false;}
 get defenseState(){return this.pending instanceof GroundDefense?this.pending.state:null;}
 step(dt){if(!this.pending)return null;
  if(this.pending instanceof GroundDefense){this.pending.step(dt);if(!this.pending.finished)return null;const outcome={...this.pending.resolution,...(this.pending.pitchKind?{pitchKind:this.pending.pitchKind}:{})};// Record the actual glove on a catch or force, including a switched fielder.
   const play=this.pending;
   if(play instanceof FlightDefense){
    outcome.flightType=play.flight.ground?'Ground ball':play.flight.angle<25?'Line drive':'Fly ball';
    if(play.pickupAction)outcome.pickupAction=play.pickupAction;
   }
   const gloves=outcome.kind==='flyout'?[play.fielder.id]:(outcome.retired??[]).map(out=>
    out.tag?.holderId??play.throws.find(t=>t.settled&&t.out&&t.runnerId===out.id&&t.base===out.base)?.receiverId
   ).map(id=>id??null);
   if(outcome.tagUp&&!outcome.tagUp.safe&&play.lastTag?.holderId)gloves.push(play.lastTag.holderId);
   this.pending=null;
   const event=this.pitchResult(outcome);
   if(gloves.some(Boolean)){
    event.putouts=gloves;
    this.match.log.at(-1).putouts=[...gloves];
   }
   return event;}
  this.pending.clock+=Math.max(0,dt);const f=fieldPlay(this.pending);if(!f.call)return null;
  const kind=f.outcome==='out'?(this.pending.result.flyBall?'flyout':'groundout'):'single';
  this.pending=null;return this.pitchResult({kind});
 }
 pitchResult(outcome){if(this.pending)throw Error('Resolve live play before the next pitch');const oldHalf=halfLabel(this.match);const result=applyOutcome(this.match,outcome);this.match=result.match;const event={...result.event,view:this.view,previousHalf:oldHalf};this.events.push(event);return event;}
}
