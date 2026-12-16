import {DeviceGame} from './device-game.mjs';
import {TEAMS,allPlayers} from './rosters.mjs';
import {pitcherRepertoire} from './pitch-types.mjs';
import {stealChoices} from './match-engine.mjs';
export const MATCH_SAVE_KEY='yakyugame.match-saves.v1';
const clone=v=>structuredClone(v),uint=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000;
export function captureMatchCheckpoint(game){
 if(['menu','final'].includes(game.phase)||game.match.over)return null;
 return{version:1,kind:'pitch-checkpoint',settings:{teamId:game.teamId,homeTeamId:game.homeTeamId,seed:game.seed,innings:game.regulationInnings,assisted:game.assisted,difficulty:game.difficulty,pitchKind:game.pitchKind,manualFielding:game.manualFielding,stealIntent:game.steal?.runnerId??game.stealIntent??null},match:clone(game.match)};
}
export function resumeMatchCheckpoint(value){
 const s=value?.settings,m=value?.match;
 if(value?.version!==1||value.kind!=='pitch-checkpoint'||!s||!m||JSON.stringify(value).length>2000000||![1,3,7,9].includes(s.innings)||!Number.isSafeInteger(s.seed)||typeof s.assisted!=='boolean')throw Error('Saved game is unavailable');
 const game=new DeviceGame(s),ids=game.match.teamIds;
 if(m.lastPitchByPitcher!==undefined&&(!m.lastPitchByPitcher||Array.isArray(m.lastPitchByPitcher)||typeof m.lastPitchByPitcher!=='object'||Object.entries(m.lastPitchByPitcher).some(([id,kind])=>!TEAMS.some(t=>t.players.some(p=>p.id===id&&p.position==='P'))||!pitcherRepertoire(id).includes(kind))))throw Error('Invalid saved pitch history');
 if(m.over!==false||m.winner!==null||m.innings!==s.innings||m.seed!==s.seed||JSON.stringify(m.teamIds)!==JSON.stringify(ids)||!Number.isInteger(m.inning)||m.inning<1||m.inning>m.innings||![0,1].includes(m.half)||![0,1,2].includes(m.outs)||![0,1,2,3].includes(m.balls)||![0,1,2].includes(m.strikes)||!uint(m.pitchNumber))throw Error('Invalid saved count');
 const offense=TEAMS.find(t=>t.id===ids[m.half]),bases=m.bases;
 if(!Array.isArray(bases)||bases.length!==3||bases.some(id=>id!==null&&!offense.players.some(p=>p.id===id))||new Set(bases.filter(Boolean)).size!==bases.filter(Boolean).length)throw Error('Invalid saved runners');
 for(const key of ['score','hits','order'])if(!Array.isArray(m[key])||m[key].length!==2||!m[key].every(uint))throw Error('Invalid saved score');
 if(m.order.some(n=>n>8)||!Array.isArray(m.lineScore)||m.lineScore.length!==2||m.lineScore.some((line,i)=>!Array.isArray(line)||line.length!==m.innings||line.some(n=>n!==null&&!uint(n))||line.reduce((sum,n)=>sum+(n??0),0)!==m.score[i]))throw Error('Invalid saved innings');
 if(!Array.isArray(m.log)||m.log.length!==m.pitchNumber||m.log.some(e=>!e||typeof e.kind!=='string'||typeof e.title!=='string'))throw Error('Invalid saved play history');
 for(const p of allPlayers())for(const key of ['ab','h','r','rbi','bb','k'])if(!uint(m.stats?.[p.id]?.[key]))throw Error('Invalid saved player statistics');
 for(let side=0;side<2;side++){
  const players=TEAMS.find(t=>t.id===ids[side]).players;
  if(players.reduce((n,p)=>n+m.stats[p.id].h,0)!==m.hits[side]||players.reduce((n,p)=>n+m.stats[p.id].r,0)!==m.score[side]||players.some(p=>m.stats[p.id].h+m.stats[p.id].k>m.stats[p.id].ab))throw Error('Saved statistics do not match the score');
  for(let inning=0;inning<m.innings;inning++){
   const past=inning<m.inning-1||(inning===m.inning-1&&side<m.half),future=inning>m.inning-1||(inning===m.inning-1&&side>m.half);
   if((past&&m.lineScore[side][inning]===null)||(future&&m.lineScore[side][inning]!==null))throw Error('Invalid saved inning chronology');
  }
 }
 game.inning.match=clone(m);game.pitchKind=game.repertoire.includes(s.pitchKind)?s.pitchKind:'fast';
 if(s.manualFielding!==undefined&&typeof s.manualFielding!=='boolean'||s.stealIntent!=null&&!stealChoices(m).some(c=>c.runnerId===s.stealIntent))throw Error('Invalid saved fielding or steal choice');game.stealIntent=s.stealIntent??null;
 // Active pitch/field animation is intentionally restarted. Completed outcomes
 // already in match are never replayed or awarded again.
 return game;
}
function saveMode(save){
 return save?.showcase?'showcase':save?.series?'series':save?.cup?'cup':'single';
}
export function createMatchSaveStore(storage){
 const slots={single:Object.create(null),series:Object.create(null),cup:Object.create(null),showcase:Object.create(null)};
 let notice='',writable=true,guest=null;
 try{
  const raw=storage.getItem(MATCH_SAVE_KEY);
  if(raw!==null){
   const parsed=JSON.parse(raw);
   if(raw.length>4000000||parsed?.version!==1||!parsed.saves)throw Error('Unknown saves');
   const groups=[parsed.saves,parsed.seriesSaves??{},parsed.cupSaves??{},parsed.showcaseSaves??{}];
   if(groups.some(group=>Array.isArray(group)||typeof group!=='object'))throw Error('Invalid saves');
   // Older releases stored the last game of any mode in the same profile slot.
   for(const group of groups)for(const [id,save] of Object.entries(group)){
    slots[saveMode(save)][id]=save;
   }
  }
 }catch{
  writable=false;notice='Saved games could not be opened. New saves will last for this session.';
 }
 function persist(){
  if(!writable)return;
  try{
   const raw=JSON.stringify({version:1,saves:slots.single,seriesSaves:slots.series,cupSaves:slots.cup,showcaseSaves:slots.showcase});
   if(raw.length>4000000)throw Error('Storage limit');
   storage.setItem(MATCH_SAVE_KEY,raw);
  }catch{
   writable=false;notice='This game could not be saved to the device. Keep the app open to continue.';
  }
 }
 return{
  get notice(){return notice;},
  read(profileId,mode){
   if(mode!==undefined&&!Object.hasOwn(slots,mode))return null;
   let save=guest;
   if(profileId){
    save=mode?slots[mode][profileId]:Object.values(slots).map(slot=>slot[profileId])
     .filter(Boolean).sort((a,b)=>b.savedAt-a.savedAt)[0];
   }
   if(!save||mode&&saveMode(save)!==mode)return null;
   try{
    if(typeof save.runId!=='string'||!save.runId||typeof save.series!=='boolean'||(save.cup!==undefined&&typeof save.cup!=='boolean')||(save.cup&&save.series)||(save.showcase!==undefined&&(typeof save.showcase!=='string'||!save.showcase||save.series||save.cup)))throw Error('Invalid saved game');
    resumeMatchCheckpoint(save.checkpoint);
    return clone(save);
   }catch{
    notice='This saved game is unavailable. You can start a new game.';return null;
   }
  },
  save(profileId,{runId,series=false,cup=false,showcase=null,game}){
   const checkpoint=captureMatchCheckpoint(game);
   if(!checkpoint)return false;
   if(typeof runId!=='string'||!runId)throw Error('Match ID required');
   if(typeof series!=='boolean'||typeof cup!=='boolean'||series&&cup||showcase!==null&&(typeof showcase!=='string'||!showcase||series||cup))throw Error('Invalid competition save');
   const value={runId,series,...(showcase?{showcase}:{}),...(cup?{cup:true}:{}),checkpoint,savedAt:Date.now()};
   if(profileId){slots[saveMode(value)][profileId]=value;persist();}
   else guest=value;
   return true;
  },
  clear(profileId,runId){
   if(!profileId){
    if(!guest||guest.runId!==runId)return false;
    guest=null;return true;
   }
   const slot=Object.values(slots).find(group=>group[profileId]?.runId===runId);
   if(!slot)return false;
   delete slot[profileId];persist();return true;
  }
 };
}
