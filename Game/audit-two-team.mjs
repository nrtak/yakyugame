import {DeviceGame} from './device-game.mjs';
import {SWING_LEAD} from './engine.mjs';
import {TEAMS} from './rosters.mjs';
import {liveFieldPose,liveBallPoint,fieldPoseDefinition} from './live-field-art.mjs';
import {liveRunnerPose} from './running-art.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

// Deterministic controller inputs only. No injected hit types, scores or outs.
const samples=new Map();
const games=[],plays={},outcomes={},misses={},changes={},clips=new Set(),batters=new Set();
const count=(dict,k)=>dict[k]=(dict[k]??0)+1;
const positions=Object.fromEntries(TEAMS.flatMap(t=>t.players.map(p=>[p.id,{name:p.name,position:p.position,moving:0,staticWhileMoving:0,held:0,unregisteredHold:0,runner:0}])));
for(const innings of [1,3,7,9])for(const {id:teamId} of TEAMS)for(const {id:homeTeamId} of TEAMS){
 const seed=6589+games.length*2371;
 const g=new DeviceGame({seed,innings,teamId,homeTeamId,manualFielding:true});
 g.start();let last=null,tracked=false;
 for(let i=0;i<120000&&g.phase!=='final';i++){
  const n=g.match.pitchNumber;
  batters.add(g.batter.id);
  if(g.phase==='pitch-ready'){
   g.setAim(Math.sin(n)*.74,Math.cos(n*3.52)*.77);
   assert.ok(g.choosePitch(g.repertoire[n%g.repertoire.length]));assert.ok(g.releasePitch());
  }
  if(g.userBatting&&g.phase==='windup')g.setAim(g.pitch.x+.25*Math.cos(n),g.pitch.y+.43*Math.sin(n*2.47));
  if(g.userBatting&&g.phase==='flight'&&g.swingAt===null&&Math.abs(g.pitch.x)<1.22&&Math.abs(g.pitch.y)<1.13&&g.elapsed>=g.pitch.duration-SWING_LEAD+.09*Math.sin(n*4.1))g.swing();
  if(g.phase==='field'){
   const s=g.defense;
   if(!last)count(plays,s.flightType);
   const poses=new Map();
   for(const p of s.players){
    const f=fieldPoseDefinition(liveFieldPose(s,p)),row=positions[p.id];
    if(f){
     poses.set(p.id,f);clips.add(f.asset);
     if(process.argv[3]){
      const type=p.moving?'move':s.ballOwnerId===p.id?'hold':'ready';
      const key=p.id+'/'+type;
      if(!samples.has(key)||type==='ready'&&f.action==='ready'&&samples.get(key).pose.action!=='ready')
       samples.set(key,{id:p.id,name:p.name,type,position:p.position,pose:f});
     }
     if(f.throws)assert.equal(p.throws,f.throws,p.id);
     if(f.gloveHand)assert.equal(p.gloveHand,f.gloveHand,p.id);
    }
    if(p.moving){row.moving++;if(!f)row.staticWhileMoving++}
    if(s.ballOwnerId===p.id){
     row.held++;if(!f){row.unregisteredHold++;count(misses,[p.id,s.phase,s.target].join('/'))}
    }
   }
   for(const r of s.runners)if(!r.out){
    positions[r.id].runner++;
    assert.ok(liveRunnerPose(s,r),r.id+' '+r.from+' to '+r.to);
   }
   const b=liveBallPoint(s,poses);assert.ok(Number.isFinite(b.x+b.y));
   if(last){
    const delta=Math.hypot(b.x-last.x,b.y-last.y);
    if(delta>50)count(changes,[last.phase,s.phase,s.ballOwnerId??s.throwFromId??s.fielderId].join('/'));
   }
   last={...b,phase:s.phase};
   if(!g.userBatting){
    if(!tracked&&s.moveEnabled)tracked=g.trackFieldingTarget();
    if(s.canTag)g.tagRunner();else if(s.canThrow&&s.recommendation)g.throwTo(s.recommendation);
   } // Hold at third in this repeatable series. Tag-ups have separate tests.
  }
  if(g.phase==='review'){
   count(outcomes,g.event.kind);
   last=null;tracked=false;g.next();
  }else g.step(1/30);
 }
 assert.equal(g.phase,'final',JSON.stringify({seed,innings,teamId,homeTeamId}));
 for(const side of [0,1]){
  assert.equal(g.match.score[side],g.match.lineScore[side].reduce((sum,x)=>sum+(x??0),0));
  assert.equal(g.match.score[side],g.teams[side].players.reduce((sum,p)=>sum+g.match.stats[p.id].r,0));
 }
 games.push({seed,teamId,homeTeamId,innings,score:g.match.score,pitches:g.match.pitchNumber});
}
const report={games,pitches:games.reduce((n,g)=>n+g.pitches,0),batters:batters.size,plays,outcomes,positions,misses,changes,clips:[...clips].sort()};
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify([...samples.values()]));
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n');
console.log({games:games.length,pitches:report.pitches,batters:batters.size,plays,outcomes,misses,changes});
