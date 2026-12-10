export const PLAY_TIPS={
 batting:{title:'At the plate',steps:[['aim','Drag to aim'],['swing','Tap Swing at contact'],['steal','Choose Steal or Hold']],note:''},
 pitching:{title:'On the mound',steps:[['pitch','Choose your pitch'],['aim','Drag to aim'],['release','Tap Pitch to throw']],note:''},
 fielding:{title:'Make the play',steps:[['chase','Tap a teammate'],['move','Tap grass to move'],['throw','Tap a base to throw']],note:'Your nearest fielder chases automatically. Dive or slide for extra reach.'}
};
export function tipForGame(game){
 if(['menu','review','final','steal'].includes(game.phase))return null;
 return game.phase==='field'?(game.userBatting?null:'fielding'):game.userBatting?'batting':'pitching';
}
export function defenseFeedback(s){
 if(!s)return{possession:'',call:'',tone:''};
 const owner=s.players?.find(p=>p.id===s.ballOwnerId),base={'1B':'1st','2B':'2nd','3B':'3rd',HOME:'home'}[s.target];
 const possession=s.call==='homerun'?'Over the fence':s.possession!=='free'&&owner?owner.name+' · '+(s.phase==='tag-ready'?'Ready to tag':s.phase==='tag'?'Tag made':s.possession==='throwing-hand'?'Transferring ball':s.phase==='gather'?'Securing ball':'Ball in glove'):s.phase==='throw'?'Ball in flight'+(base?' → '+base:''):'Ball in play';
 let call=s.call==='out'?(s.callKind==='tag'?'TAG OUT':'OUT'):s.call==='safe'?'SAFE':s.call==='no-force'?(s.canTag?'TAG RUNNER':'NO FORCE'):s.call==='homerun'?'HOME RUN':'';
 if(s.call==='out'){
  if(s.playType==='tripleplay')call='TRIPLE PLAY';
  else if(s.playType==='doubleplay')call='DOUBLE PLAY';
  else if(s.airCatch)call=s.pickupAction==='dive'?'DIVING CATCH':'FLY OUT';
 }
 const slidingStop=s.pickupAction==='slide'&&owner?.id===s.fielderId&&['gather','secured'].includes(s.phase);
 return{possession:slidingStop?owner.name+' · Sliding stop':possession,call,tone:s.call==='out'?'out':s.call==='safe'?'safe':'neutral'};
}
