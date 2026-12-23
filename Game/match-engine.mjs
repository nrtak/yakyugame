import { seededRandom,PITCH_WINDUP_SECONDS } from './engine.mjs';
import { TEAMS, allPlayers, playerById } from './rosters.mjs';
import {PITCH_TYPES,PITCH_FLIGHT_SECONDS,pitcherRepertoire,pitchMovement} from './pitch-types.mjs';
import {cpuDifficulty} from './cpu-difficulty.mjs';
import {tagContactValid,liveHitCredit} from './defense-tags.mjs';

// Fresh exhibitions vary, while explicit story/drill seeds and saved matches
// keep their original deterministic sequence.
export function newMatchSeed(source=globalThis.crypto){
 if(!source?.getRandomValues)throw Error('Match randomness is unavailable');
 return source.getRandomValues(new Uint32Array(1))[0]||1;
}

export function createMatch({innings=3,seed=211,homeTeamId='navy-stars'}={}) {
  if(!Number.isInteger(innings)||innings<1||innings>9)throw Error('Choose 1–9 regulation innings');
  if(!TEAMS.some(t=>t.id===homeTeamId))throw Error('Unknown home team');
  const teamIds=[TEAMS.find(t=>t.id!==homeTeamId).id,homeTeamId];
  return {innings,seed,teamIds,inning:1,half:0,outs:0,balls:0,strikes:0,bases:[null,null,null],score:[0,0],hits:[0,0],
    lineScore:[Array(innings).fill(null),Array(innings).fill(null)],order:[0,0],pitchNumber:0,over:false,winner:null,
    lastPitch:null,lastPitchByPitcher:{},log:[],stats:Object.fromEntries(allPlayers().map(p=>[p.id,{ab:0,h:0,r:0,rbi:0,bb:0,k:0}]))};
}
export const matchTeams = m => m.teamIds?m.teamIds.map(id=>TEAMS.find(t=>t.id===id)):TEAMS;
export const battingTeam = m => TEAMS.indexOf(matchTeams(m)[m.half]);
export const fieldingTeam = m => TEAMS.indexOf(matchTeams(m)[1-m.half]);
export const currentBatter = m => TEAMS[battingTeam(m)].players[m.order[m.half]%9];
export const currentPitcher = m => TEAMS[fieldingTeam(m)].players.find(p=>p.position==='P');
export function stealChoices(match){return match.bases.flatMap((id,i)=>id&&i<2&&!match.bases[i+1]?[{runnerId:id,from:i+1,to:i+2,name:playerById(id).name}]:[]);}
export function makeStealAttempt(match,runnerId,startedAt,pitchDuration){
 const choice=stealChoices(match).find(c=>c.runnerId===runnerId);if(!choice||!Number.isFinite(startedAt)||startedAt<0||startedAt>PITCH_WINDUP_SECONDS||!Number.isFinite(pitchDuration)||pitchDuration<=0||pitchDuration>3)throw Error('Invalid steal attempt');
 const runner=playerById(runnerId),catcher=matchTeams(match)[1-match.half].players.find(p=>p.position==='C'),speed=18+(runner.speed-50)*.13,lead=choice.from===1?14:16;
 const departAt=startedAt+.08,runDuration=(90-lead)/speed,arrivalAt=departAt+runDuration,throwDistance=choice.to===2?90*Math.sqrt(2):90,throwSpeed=95+(catcher.power-60)*.65,releaseAt=PITCH_WINDUP_SECONDS+pitchDuration+.45,controlAt=releaseAt+throwDistance/throwSpeed,tagAt=Math.max(controlAt+.10,arrivalAt-2/speed);
 return{...choice,startedAt,pitchDuration,departAt,runDuration,lead,speed,arrivalAt,releaseAt,controlAt,tagAt,safe:arrivalAt<=tagAt+1e-8,clock:startedAt,endAt:Math.max(arrivalAt,tagAt)+.45,catcherId:catcher.id};
}
export const GROUND_PLAY={arrival:1.05,transfer:.12,flight:.58,runner:1.95,contactHold:.1,maxDelay:.75};
export function throwAtFirst(outcome,delay=0){
  if(outcome.kind!=='groundout')return {...outcome};
  const receive=GROUND_PLAY.arrival+GROUND_PLAY.transfer+GROUND_PLAY.flight+Math.max(0,delay);
  return receive>=GROUND_PLAY.runner-1e-8?
    {...outcome,kind:'single',detail:'Late throw. The batter beats the ball to first; other runners advance one base.'}:
    {...outcome,detail:'The throw reaches first before the runner. Other runners hold.'};
}
export const halfLabel = m => `${m.half===0?'Top':'Bottom'} ${m.inning}`;

function addRun(m,runner,event){
  // On a non-HR walk-off, scoring stops when the winning runner crosses home.
  if(event.kind!=='homerun'&&m.inning===m.innings&&m.half===1&&m.score[1]>m.score[0])return;
  m.score[m.half]++;m.lineScore[m.half][m.inning-1]++;m.stats[runner].r++;event.runs++;
}
function advanceOnHit(m,batter,bases,event){
  const next=[null,null,null];
  for(let i=2;i>=0;i--)if(m.bases[i]){
    if(i+bases>=3)addRun(m,m.bases[i],event);else next[i+bases]=m.bases[i];
  }
  if(bases===4)addRun(m,batter.id,event);else next[bases-1]=batter.id;
  m.bases=next;
}
function advanceOnWalk(m,batter,event){
  if(m.bases[0]){
    if(m.bases[1]){if(m.bases[2])addRun(m,m.bases[2],event);m.bases[2]=m.bases[1];}
    m.bases[1]=m.bases[0];
  }
  m.bases[0]=batter.id;
}
function finish(m){m.over=true;m.winner=m.score[0]===m.score[1]?null:m.score[0]>m.score[1]?0:1;}
function switchHalf(m,event){
  event.halfEnded=true;event.completedHalf=halfLabel(m);
  m.outs=0;m.balls=0;m.strikes=0;m.bases=[null,null,null];
  if(m.half===0){
    if(m.inning===m.innings&&m.score[1]>m.score[0]){finish(m);return;}
    m.half=1;
  }else if(m.inning===m.innings){finish(m);return;}else{m.inning++;m.half=0;}
}

// A completed assisted ground play carries runner identities, not just an
// animation's generic "out" label. Recheck forces and destinations at the rules boundary.
function applyDefense(m,outcome,event,batter,stats){
  const c=outcome.context;
  if(!c||c.teamId!==TEAMS[fieldingTeam(m)].id||c.batterId!==batter.id||c.outs!==m.outs||JSON.stringify(c.bases)!==JSON.stringify(m.bases))throw Error('Stale defensive play context');
  for(const [id,to] of Object.entries(c.runnerAdvances??{}))if(!m.bases.includes(id)||to!==m.bases.indexOf(id)+2||to>3||m.bases[to-1])throw Error('Invalid runner advance context');
  for(const [id,q] of Object.entries(c.runnerStarts??{}))if(!m.bases.includes(id)||!Number.isFinite(q)||q<0||q>=1)throw Error('Invalid runner lead context');
  const forces={'1B':batter.id};let chain=true;
  for(let i=0;i<3;i++){chain=chain&&Boolean(m.bases[i]);if(chain)forces[['2B','3B','HOME'][i]]=m.bases[i];}
  const paths=new Map();
  for(const [id,legs] of Object.entries(c.extraLegs??{})){
   const origin=id===batter.id?0:m.bases.indexOf(id)+1;
   if(!origin&&id!==batter.id||!Array.isArray(legs)||!legs.length)throw Error('Invalid extra-base runner');
   const moving=id===batter.id||forces[['1B','2B','3B','HOME'][origin]]===id||c.runnerAdvances?.[id]===origin+1;
   let base=origin+Number(moving),arrival=moving?(id===batter.id?c.runnerTime:c.runnerTimes?.[id]??Math.max(.4,c.runnerTime-.55)):0;
   const duration=c.runnerTime*(75/playerById(id).speed)**.35*.92;
   for(const leg of legs){
    if(leg.from!==base||leg.to!==base+1||leg.to>(id===batter.id?3:4)||!Number.isFinite(leg.startAt)||!Number.isFinite(leg.arriveAt)||leg.startAt<arrival-1e-8||Math.abs(leg.arriveAt-leg.startAt-duration)>1e-7)throw Error('Invalid extra-base path');
    base=leg.to;arrival=leg.arriveAt;
   }
   paths.set(id,legs);
  }
  const retired=outcome.retired;
  if(!Array.isArray(retired)||retired.length>3-m.outs)throw Error('Too many defensive outs');
  const checked=new Set(),hasTags=retired.some(r=>r.force===false);let previousAt=-1;
  if(hasTags&&(!Number.isFinite(c.runnerTime)||c.runnerTime<=0))throw Error('Missing tag runner clock');
  for(const r of retired){
    const from=m.bases.indexOf(r.id),behind=r.id===batter.id?[]:[batter.id,...m.bases.slice(0,from).filter(Boolean)];
    if(r.force===true){if(forces[r.base]!==r.id||checked.has(r.id)||behind.some(id=>checked.has(id)))throw Error('Invalid or removed force');}
    else if(r.force===false){
     const to=['1B','2B','3B','HOME'].indexOf(r.base)+1,leg=paths.get(r.id)?.at(-1),arriveAt=leg?.arriveAt??c.runnerTimes?.[r.id]??Math.max(.4,c.runnerTime-.55),d=90/Math.sqrt(2),points=[{x:0,y:0},{x:d,y:d},{x:0,y:2*d},{x:-d,y:d},{x:0,y:0}];
     const startAt=leg?.startAt??c.runnerDepartures?.[r.id]??0,lead=leg?0:c.runnerStarts?.[r.id]??0,q=lead+(1-lead)*(r.at-startAt)/(arriveAt-startAt);
     const validLeg=leg?leg.to===to&&r.at>=startAt:from>=0&&to===from+2&&(c.runnerAdvances?.[r.id]===to||forces[r.base]===r.id&&behind.some(id=>checked.has(id)));
     if(checked.has(r.id)||!validLeg)throw Error('Invalid tag runner or active force');
     const start=points[leg?.from??from+1],end=points[to],expected={x:start.x+(end.x-start.x)*q,y:start.y+(end.y-start.y)*q},tag=r.tag;
     if(!tag||!Number.isFinite(tag.controlAt)||tag.controlAt>r.at||!TEAMS[fieldingTeam(m)].players.some(p=>p.id===tag.holderId)||!tagContactValid({at:r.at,arriveAt,holderPoint:tag.holderPoint,runnerPoint:tag.runnerPoint,startPoint:start})||Math.hypot(tag.runnerPoint.x-expected.x,tag.runnerPoint.y-expected.y)>1e-6)throw Error('Tag lacks controlled runner contact');
     const zone=c.tagZoneById?.[tag.holderId];
     if(zone?.base===r.base){
      if(!tag.zone||['radius','windupSeconds'].some(k=>tag.zone[k]!==zone[k])||tag.zone.base!==zone.base||tag.zone.offset?.x!==zone.offset?.x||tag.zone.offset?.y!==zone.offset?.y||!Number.isFinite(tag.motionStartedAt)||tag.motionStartedAt<tag.controlAt+(zone.secureSeconds??.18)-1e-8||r.at<tag.motionStartedAt+zone.windupSeconds-1e-8||!tagContactValid({at:r.at,arriveAt,holderPoint:{x:tag.holderPoint.x+zone.offset.x,y:tag.holderPoint.y+zone.offset.y},runnerPoint:tag.runnerPoint,startPoint:start,reach:zone.radius}))throw Error('Tag does not match authored glove contact');
     }
    }else throw Error('Invalid or removed force');
    if(hasTags&&(!Number.isFinite(r.at)||r.at<previousAt))throw Error('Invalid retirement clock');previousAt=r.at;checked.add(r.id);
  }
  const retiredIds=new Set(retired.map(r=>r.id)),third=m.outs+retired.length===3?retired.at(-1):null,cancelRuns=third&&third.force;
  const movements=[{id:batter.id,base:1},...m.bases.map((id,i)=>id?{id,base:forces[['2B','3B','HOME'][i]]===id||c.runnerAdvances?.[id]===i+2?i+2:i+1}:null).filter(Boolean)].filter(r=>!retiredIds.has(r.id));
  for(const runner of movements)runner.base=paths.get(runner.id)?.at(-1).to??runner.base;
  const homeTime=r=>paths.get(r.id)?.at(-1).arriveAt??c.runnerTimes?.[r.id]??Math.max(.4,c.runnerTime-.55);
  const destinations=movements.filter(r=>r.base<4),runs=cancelRuns?[]:movements.filter(r=>r.base===4&&(!third||homeTime(r)<third.at-1e-8)).sort((a,b)=>homeTime(a)-homeTime(b)).map(r=>r.id);
  if(new Set(destinations.map(r=>r.base)).size!==destinations.length)throw Error('Runners cannot share a base');
  const same=(a,b)=>JSON.stringify(a.slice().sort((x,y)=>JSON.stringify(x).localeCompare(JSON.stringify(y))))===JSON.stringify(b.slice().sort((x,y)=>JSON.stringify(x).localeCompare(JSON.stringify(y))));
  if(!Array.isArray(outcome.destinations)||!Array.isArray(outcome.runs)||!same(outcome.destinations,destinations)||!same(outcome.runs,runs))throw Error('Invalid defensive runner destinations');
  const kind=liveHitCredit(c,retired);
  if(outcome.recordAs!==kind)throw Error('Defensive scoring does not match the play');
  m.bases=[null,null,null];for(const r of destinations)m.bases[r.base-1]=r.id;
  m.outs+=retired.length;stats.ab++;if(['single','double','triple'].includes(kind)){stats.h++;m.hits[m.half]++;}
  event.kind=kind;event.atBatEnded=true;event.retired=structuredClone(retired);event.tagOuts=retired.filter(r=>!r.force).length;
  for(const id of runs)addRun(m,id,event);
  event.title=kind==='groundout'?`${batter.name} grounds out`:kind==='fielderschoice'?`${batter.name} reaches on a fielder's choice`:`${batter.name} reaches safely`;
  if(kind==='double'||kind==='triple')event.title=`${batter.name} hits a ${kind}`;
  if(retiredIds.has(batter.id)&&paths.has(batter.id))event.title=`${batter.name} hits a ${kind} and is tagged stretching it`;
  if(retired.length>=2){event.playType=retired.length===3?'tripleplay':'doubleplay';event.title=retired.length===3?'Triple play!':`${batter.name} hits into a double play`;}
}

// Pure transition: never mutate a caller's match. Only completed plays enter here.
export function applyOutcome(match,outcome){
  if(match.over)throw new Error('Game already complete');
  const m=structuredClone(match),team=m.half,batter=currentBatter(m);
  if(m.lineScore[team][m.inning-1]===null)m.lineScore[team][m.inning-1]=0;
  const event={kind:outcome.kind,title:'',runs:0,team,batter:batter.id,batterName:batter.name,
    beforeBases:[...m.bases],afterBases:null,atBatEnded:false,halfEnded:false,gameEnded:false,walkOff:false,detail:outcome.detail??''};
  m.pitchNumber++;
  if(outcome.pitchKind){
    const pitcher=currentPitcher(m);
    if(!pitcherRepertoire(pitcher.id).includes(outcome.pitchKind))throw Error('Invalid completed pitch type');
    m.lastPitch=outcome.pitchKind;m.lastPitchByPitcher??={};m.lastPitchByPitcher[pitcher.id]=outcome.pitchKind;
    event.pitchKind=outcome.pitchKind;event.pitcherId=pitcher.id;
  }
  const stats=m.stats[batter.id];
  switch(outcome.kind){
    case 'defensiveplay':applyDefense(m,outcome,event,batter,stats);break;
    case 'ball':m.balls++;event.title=`Ball ${m.balls}`;if(m.balls===4){advanceOnWalk(m,batter,event);stats.bb++;event.title=`${batter.name} walks`;event.kind='walk';event.atBatEnded=true;}break;
    case 'strike':
    case 'miss':m.strikes++;event.title=outcome.kind==='miss'?'Swing and miss':'Called strike';if(m.strikes===3){m.outs++;stats.k++;stats.ab++;event.title=`${batter.name} strikes out`;event.kind='strikeout';event.atBatEnded=true;}break;
    case 'foul':m.strikes=Math.min(2,m.strikes+1);event.title='Foul ball';break;
    case 'groundruledouble':case 'single':case 'double':case 'triple':case 'homerun':{
      if(outcome.kind==='groundruledouble'){event.kind='double';event.groundRule=true;}
      const n={single:1,double:2,triple:3,homerun:4}[event.kind];
      advanceOnHit(m,batter,n,event);stats.h++;stats.ab++;m.hits[team]++;event.atBatEnded=true;
      event.title=event.groundRule?'Ground-rule double':outcome.kind==='homerun'?'Home run!':`${batter.name} hits a ${outcome.kind}`;break;
    }
    case 'groundout':case 'flyout':{
      const tag=outcome.tagUp;
      if(tag&&(outcome.kind!=='flyout'||!tag.id||m.bases[2]!==tag.id||m.outs>=2||typeof tag.safe!=='boolean'))throw Error('Invalid tag-up at home');
      m.outs++;event.atBatEnded=true;
      event.title=outcome.kind==='flyout'?(outcome.flightType==='Line drive'?`${batter.name} lines out`:`${batter.name} flies out`):`${batter.name} grounds out`;
      if(!tag?.safe)stats.ab++;
      if(tag){
        m.bases[2]=null;event.tagUp={...tag};
        if(tag.safe){addRun(m,tag.id,event);event.title=`${batter.name} hits a sacrifice fly`;}
        else{m.outs++;event.playType='doubleplay';event.title='Double play at home';}
      }
      break;
    }
    default:throw new Error(`Unknown outcome ${outcome.kind}`);
  }
  // Resolve the steal on this pitch, once. Fouls and an inning-ending pitch
  // return/cancel the attempt; forced advancement on a walk is not a steal.
  if(outcome.steal&&!['foul','single','double','triple','homerun','groundout','flyout','defensiveplay','groundruledouble'].includes(outcome.kind)&&m.outs<3){
    const a=makeStealAttempt(match,outcome.steal.runnerId,outcome.steal.startedAt,outcome.steal.pitchDuration);
    if(m.bases[a.from-1]===a.runnerId&&!m.bases[a.to-1]){m.bases[a.from-1]=null;if(a.safe)m.bases[a.to-1]=a.runnerId;else m.outs++;event.steal={runnerId:a.runnerId,from:a.from,to:a.to,safe:a.safe,arrivalAt:a.arrivalAt,controlAt:a.controlAt,tagAt:a.tagAt};event.detail+=(event.detail?' ':'')+a.name+(a.safe?' steals ':' is caught stealing ')+(a.to===2?'second.':'third.');event.title+=' · '+(a.safe?a.name+' steals '+(a.to===2?'second':'third'):a.name+' is caught stealing');}
  }
  if(event.runs&&event.playType!=='doubleplay'&&event.playType!=='tripleplay')stats.rbi+=event.runs;
  event.afterBases=[...m.bases];event.outsAfterPlay=m.outs;event.countAfterPlay=[m.balls,m.strikes];
  if(event.atBatEnded){m.order[team]=(m.order[team]+1)%9;m.balls=0;m.strikes=0;}
  // Walk-off ends immediately, including a bases-loaded walk. Home runs score all runners.
  if(m.inning===m.innings&&m.half===1&&m.score[1]>m.score[0]){event.walkOff=true;finish(m);}
  else if(m.outs===3)switchHalf(m,event);
  if(outcome.flightType)event.flightType=outcome.flightType;
  if(outcome.pickupAction)event.pickupAction=outcome.pickupAction;
  event.gameEnded=m.over;m.log.push({...event,inning:match.inning,half:match.half});
  return {match:m,event};
}

export function makeMatchPitch(m,{speed=null,kind=null,aim=null,releaseError=0,difficulty='standard'}={}){
  const skill=cpuDifficulty(difficulty);speed??=skill.pitchSpeed;
  const rand=seededRandom(m.seed+m.pitchNumber*179+37);
  const pitcher=currentPitcher(m),repertoire=pitcherRepertoire(pitcher.id),choices=['fast',...repertoire];
  const pitchKind=kind??choices[Math.floor(rand()*choices.length)];
  if(!repertoire.includes(pitchKind))throw Error('Pitch is not in this pitcher’s repertoire');
  let x,y;
  if(aim){const scatter=.08+releaseError*.7;x=aim.x+(rand()-.5)*scatter*2;y=aim.y+(rand()-.5)*scatter*2;}
  else{const outside=rand()<.23;x=(rand()-.5)*1.55;y=(rand()-.5)*1.5;if(outside){if(rand()<.5)x=(x>=0?1:-1)*(1.18+rand()*.35);else y=(y>=0?1:-1)*(1.15+rand()*.3);}}
  return {kind:pitchKind,pitcherId:pitcher.id,throws:pitcher.throws,speedClass:speed,x,y,duration:(PITCH_FLIGHT_SECONDS[speed]??PITCH_FLIGHT_SECONDS.standard)*PITCH_TYPES[pitchKind].duration,
    movement:pitchMovement(pitchKind,pitcher.throws,rand()),bend:pitchKind==='curve'?(pitcher.throws==='R'?1:-1)*.9:0,inZone:Math.abs(x)<=1&&Math.abs(y)<=1,releaseError};
}

export function contactOutcome(m,contact){
  const batter=currentBatter(m),rand=seededRandom(m.seed+m.pitchNumber*397+991),roll=rand();
  const q=Math.min(1,Math.max(0,contact.quality+(batter.power-75)*.0015));
  let kind;
  const homeRun=q>.83?.30:q>.75?.08:0;
  const triple=q>.70?.025:.005;
  const double=q>.65?.20:q>.45?.09:.015;
  const single=q>.75?.33:q>.50?.28:q>.28?.20:.06;
  if(roll<homeRun)kind='homerun';
  else if(roll<homeRun+triple)kind='triple';
  else if(roll<homeRun+triple+double)kind='double';
  else if(roll<homeRun+triple+double+single)kind='single';
  else kind=rand()<.5?'groundout':'flyout';
  const direction=typeof contact.timingMs==='number'?Math.max(-.8,Math.min(.8,contact.timingMs/140*(batter.bats==='L'?-1:1))):(rand()-.5)*1.5;
  return {kind,quality:q,direction,distance:kind==='homerun'?1.23:kind==='double'||kind==='triple'?.82:kind==='single'?.62:.43,
    detail:kind==='groundout'?'The infield makes the play at first. Other runners hold.':kind==='flyout'?'Caught in the field. Runners hold.':kind==='homerun'?'Over the fence! Everyone comes home.':`Safe! Runners advance ${kind==='single'?'one base':kind==='double'?'two bases':'three bases'}.`};
}

export function cpuBat(m,pitch,{difficulty='standard'}={}){
  const skill=cpuDifficulty(difficulty);
  const rand=seededRandom(m.seed+m.pitchNumber*811+149),batter=currentBatter(m);
  const protect=m.strikes===2;
  const edge=Math.max(Math.abs(pitch.x),Math.abs(pitch.y));
  const swings=rand()<(pitch.inZone?(protect?.985:.94):skill.chase*(protect&&edge>1.18?.65:1));
  if(!swings)return {kind:pitch.inZone?'strike':'ball',detail:pitch.inZone?'The batter watches it cross the zone.':'The batter lets it go outside.'};
  const previous=m.lastPitchByPitcher?.[currentPitcher(m).id]??null;
  // Shorten the swing with two strikes. Repeating a pitch is easier to
  // read, while a new pitch on the edge can still finish the at-bat.
  const variation=previous===pitch.kind?-.055:previous?.04:0;
  const whiff=.185+skill.missAdjustment+Math.max(0,edge-.55)*.17+variation+(pitch.inZone?0:.15);
  if(rand()<Math.max(.035,whiff*(protect?.78:1)))return {kind:'miss',detail:'A swing through the pitch.'};
  if(rand()<(protect?.27:.23))return {kind:'foul',detail:'Fouled away. Keep changing the pitch location.'};
  const repeated=previous===pitch.kind?.08:0;
  const quality=Math.max(.1,Math.min(.97,.285+skill.qualityAdjustment+rand()*.515+(batter.contact-75)*.002+pitch.releaseError*.10+repeated-Math.max(0,edge-.4)*.12));
  return contactOutcome(m,{quality,timingMs:(rand()-.5)*210});
}

export function resultHeadline(m){return m.winner===null?'A friendly draw':`${matchTeams(m)[m.winner].short} wins!`;}
export function playerOfGame(m){return allPlayers().slice().sort((a,b)=>{
  const value=p=>m.stats[p.id].h*2+m.stats[p.id].rbi*2+m.stats[p.id].r+m.stats[p.id].bb*.5;
  return value(b)-value(a);
})[0];}
export {TEAMS,playerById};
