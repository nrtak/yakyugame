export const PLAY_TIPS={
 batting:{title:'Batting',picture:'swing',steps:['Drag to aim.','Tap Swing as the ball arrives.','Choose Steal or Hold with a runner on base.']},
 pitching:{title:'Pitching',picture:'release',steps:['Choose a pitch.','Drag to aim.','Tap Pitch to throw.']},
 fielding:{title:'Fielding',picture:'chase',steps:['Your fielder runs to the ball.','Tap a teammate to switch or the grass to move.','Tap a base to throw.']}
};
export function tipForGame(game){
 if(['menu','review','final','steal'].includes(game.phase))return null;
 return game.phase==='field'?(game.userBatting?null:'fielding'):game.userBatting?'batting':'pitching';
}
// A new match and a restored checkpoint both wait in the menu until start().
// Live play can only open the guide by explicit request from Pause.
export function controlGuide(game,completed,{replay=false}={}){
 const roles=Object.keys(PLAY_TIPS);
 if(replay&&!game.paused)return null;
 if(!replay&&(game.phase!=='menu'||roles.every(role=>completed.includes(role))))return null;
 const first=tipForGame(game)??(game.userBatting?'batting':'pitching');
 return [first,...roles.filter(role=>role!==first)];
}
export function defenseFeedback(s){
 if(!s)return{possession:'',call:'',tone:''};
 const owner=s.players?.find(p=>p.id===s.ballOwnerId),base={'1B':'1st','2B':'2nd','3B':'3rd',HOME:'home'}[s.target];
 const possession=s.call==='homerun'?'Over the fence':s.possession!=='free'&&owner?owner.name+' · '+(s.phase==='tag-ready'?'Ready to tag':s.phase==='tag'?'Tag made':s.possession==='throwing-hand'?'Transferring ball':s.phase==='gather'?'Securing ball':'Ball in glove'):s.phase==='throw'?'Ball in flight'+(base?' → '+base:''):'Ball in play';
 let call=s.call==='out'?(s.callKind==='tag'?'TAG OUT':'OUT'):s.call==='safe'?'SAFE':s.call==='no-force'?(s.canTag?'TAG RUNNER':'NO FORCE'):s.call==='homerun'?'HOME RUN':'';
 if(s.call==='out'){
  if(s.playType==='tripleplay')call='TRIPLE PLAY';
  else if(s.playType==='doubleplay')call='DOUBLE PLAY';
  else if(s.airCatch)call=s.pickupAction==='dive'?'DIVING CATCH':s.flightType==='Line drive'?'LINE OUT':'FLY OUT';
 }
 const slidingStop=s.pickupAction==='slide'&&owner?.id===s.fielderId&&['gather','secured'].includes(s.phase);
 return{possession:slidingStop?owner.name+' · Sliding stop':possession,call,tone:s.call==='out'?'out':s.call==='safe'?'safe':'neutral'};
}
