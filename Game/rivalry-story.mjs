import {TEAMS} from './rosters.mjs';
export const STORY_TITLE='Story Mode';
export const STORY_FOCUSES={contact:{id:'contact',title:'Find the barrel',short:'Contact',detail:'Put three fair balls in play. Fielded outs count too.',target:3},teamwork:{id:'teamwork',title:'Pass the spotlight',short:'Teammates',detail:'Get hits with two different teammates.',target:2},defense:{id:'defense',title:'Finish the inning',short:'Outs',detail:'Record three outs while your club is on defense.',target:3}};
STORY_FOCUSES.featured={id:'featured',short:'Teammate',title:'Teammate challenge',target:1};
const fairPlays=new Set(['single','double','triple','homerun','groundout','flyout','fielderschoice']);
function storyOuts(event){
 const retired=event.retired?.length??(['groundout','flyout','strikeout'].includes(event.kind)?1:0);
 return retired+Number(event.steal?.safe===false)+Number(event.tagUp?.safe===false);
}
// Keep a drawn chapter's featured player unchanged when the venue rotates.
export function featuredGoal(teamId,chapter=1){
 const club=team(teamId),position=chapter===1?(teamId==='coral-club'?'1B':'CF'):chapter===2?'P':'C';
 const player=club.players.find(p=>p.position===position);
 const task=position==='P'?'Strike out a batter or reach base':position==='C'?'Catch strike three or reach base':position==='1B'?'Get an out at first or reach base':'Catch a fly or reach base';
 return {...STORY_FOCUSES.featured,actorId:player.id,short:player.name,title:player.name+'’s moment',detail:task+' with '+player.name+'.'};
}
function reached(e){
 return e.kind==='homerun'||(e.atBatEnded&&e.afterBases?.includes(e.batter));
}
function contribution(e,side,player){
 if(e.team===side)return e.batter===player.id&&reached(e);
 if(player.position==='P'||player.position==='C')return e.kind==='strikeout';
 if(player.position==='CF')return e.kind==='flyout'&&e.putouts?.includes(player.id);
 return e.retired?.some((r,i)=>r.base==='1B'&&e.putouts?.[i]===player.id);
}
export function storyFocusProgress(match,teamId,focusId='contact',chapter=1){
 const focus=Object.hasOwn(STORY_FOCUSES,focusId)?STORY_FOCUSES[focusId]:null;
 if(!focus)throw Error('Unknown story focus');
 const side=match?.teamIds?.indexOf(teamId);
 if(![0,1].includes(side)||!Array.isArray(match.log))throw Error('Invalid story goal context');
 if(focusId==='featured'){
  const goal=featuredGoal(teamId,chapter),player=team(teamId).players.find(p=>p.id===goal.actorId);
  const complete=match.log.some(e=>contribution(e,side,player));
  return {...goal,value:Number(complete),complete};
 }
 let value;
 if(focusId==='contact')value=match.log.filter(e=>e.team===side&&fairPlays.has(e.kind)).length;
 else if(focusId==='teamwork')value=team(teamId).players.filter(p=>match.stats?.[p.id]?.h>0).length;
 else value=match.log.reduce((n,event)=>event.team===side?n:n+storyOuts(event),0);
 return{...focus,value,complete:value>=focus.target};
}
export const STORY_AWARDS={'story-ball-in-play':'Find Your Swing','story-shared-spotlight':'Shared Spotlight','story-hold-the-line':'Hold the Line','story-opening-day':'Opening Day Together','story-showcase-host':'Showcase Host Pennant'};
Object.assign(STORY_AWARDS,{'story-focus-featured':'Teammate of the Game','story-showcase-played':'Opening Day All-Stars','story-focus-contact':'Find the Barrel','story-focus-teamwork':'Pass the Spotlight','story-focus-defense':'Finish the Inning','story-spotlight-mia':'Mia Holds the Corner','story-spotlight-clara':'Clara’s Call'});
export function storyMatchSeed(s){if(!s?.story||typeof s.pendingMatchId!=='string'||!s.pendingMatchId)throw Error('Prepare a story game first');let n=2166136261;for(const char of s.id+':'+s.pendingMatchId){n^=char.charCodeAt(0);n=Math.imul(n,16777619);}return n>>>0;}
const team=id=>TEAMS.find(t=>t.id===id),captain=id=>team(id)?.players.find(p=>p.captain),count=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000;
// Lines are generated only from settled events. No extra stoppage or score changes.
export function storyMoment(e,teamId,side,chapter=1){
 const club=team(teamId),goal=featuredGoal(teamId,chapter),star=club.players.find(p=>p.id===goal.actorId);
 const own=e.team===side,cap=captain(teamId),coral=teamId==='coral-club';
 const byId=id=>club.players.find(p=>p.id===id);
 const batter=byId(e.batter),fielder=byId(e.putouts?.[0]);
 const moment=(p,rank,play,line)=>({actorId:p.id,rank,play,line,inning:e.inning});
 const featured=contribution(e,side,star);
 if(own&&batter&&e.walkOff)return moment(batter,100,e.kind==='homerun'?'Walk-off home run':'Walk-off win','That’s the winning run!');
 if(!own&&e.playType==='tripleplay')return moment(fielder??cap,98,'Triple play','All three! What an inning.');
 if(!own&&e.playType==='doubleplay'){
  const finisher=byId(e.putouts?.[1]);
  if(e.tagUp&&finisher&&fielder)return moment(finisher,92,'Double play at home',fielder.name+', right on the glove! I got the tag.');
  return moment(fielder??cap,92,'Double play',e.tagUp?'Out at home!':'Two outs on one play!');
 }
 if(own&&batter&&e.kind==='homerun')return moment(batter,95,'Home run','That one’s over the fence!');
 if(!own&&fielder&&e.kind==='flyout'){
  const pressure=e.beforeBases?.some(Boolean)&&!e.runs;
  if(e.pickupAction==='dive')return moment(fielder,pressure?91:82,'Diving catch','I felt it hit the pocket just before I hit the grass.');
  if(e.flightType==='Line drive')return moment(fielder,pressure?88:featured?74:50,'Line drive caught',pressure?'Nobody’s moving on that one.':'That was coming right at me!');
  return moment(fielder,pressure?88:featured?74:46,'Fly ball caught',pressure?'I’ve got it! Nobody scores.':fielder.name==='Clara'?'I called it early, Ryan.':'Right in the pocket!');
 }
 if(!own&&fielder&&e.retired?.length){
  const first=e.retired[0].base==='1B'&&e.retired[0].force;
  return moment(fielder,featured?78:52,first?'Out at first':'Infield out',first?'Got the bag!':'We got the out!');
 }
 if(own&&e.steal?.safe&&byId(e.steal.runnerId))return moment(byId(e.steal.runnerId),76,e.steal.to===3?'Stole third':'Stole second','I saw the opening!');
 if(own&&batter&&e.runs)return moment(batter,83,e.runs===1?'Run scored':e.runs+' runs in','Keep that line moving!');
 if(!own&&e.kind==='strikeout'){
  const speaker=chapter===3?star:cap;
  return moment(speaker,e.halfEnded?77:featured?68:41,e.halfEnded?'Inning-ending strikeout':'Strikeout',chapter===3?'Right where I called it.':coral?'Trust the mitt. One at a time.':'That’s the pitch I wanted.');
 }
 if(own&&batter&&reached(e))return moment(batter,featured?73:38,e.kind==='walk'?'Drew a walk':e.kind==='double'?'Double':e.kind==='triple'?'Triple':e.kind==='single'?'Single':'Reached base','I’m on. Bring me home!');
 if(!own&&e.runs&&!e.gameEnded)return moment(cap,10,'Runs allowed',coral?'Deep breath. Let’s get the next one.':'New plan. Start with one out.');
 return null;
}
export function chapterReaction(match,teamId,chapter){
 const side=match.teamIds.indexOf(teamId),e=match.log.at(-1);
 if(!e)return null;
 const m=storyMoment(e,teamId,side,chapter);
 if(!m)return null;
 // Reserve the live strip for the first notable play each inning and big moments.
 const goal=featuredGoal(teamId,chapter),player=team(teamId).players.find(p=>p.id===goal.actorId);
 const previous=match.log.slice(0,-1);
 const firstCredit=contribution(e,side,player)&&!previous.some(x=>contribution(x,side,player));
 if(m.rank<80&&!firstCredit&&previous.some(x=>x.inning===e.inning&&storyMoment(x,teamId,side,chapter)))return null;
 return team(teamId).players.find(p=>p.id===m.actorId).name+' · '+m.line;
}
export function storyGameSummary(match,teamId,matchId,focusId='contact',chapter=1){
 const side=match?.teamIds?.indexOf(teamId),club=team(teamId);
 if(!club||![0,1].includes(side)||!match.over||!Array.isArray(match.log)||!Array.isArray(match.score)||match.score.length!==2||!match.score.every(count)||typeof matchId!=='string'||!matchId)throw Error('A completed story game is required');
 const contacts=storyFocusProgress(match,teamId,'contact').value;
 const hitters=club.players.filter(p=>match.stats?.[p.id]?.h>0).map(p=>p.id);
 const fieldOuts=storyFocusProgress(match,teamId,'defense').value;
 const highlight=[...match.log].reverse().find(e=>e.team===side&&(e.runs>0||e.steal?.safe)||e.team!==side&&(e.playType==='doubleplay'||e.playType==='tripleplay'));
 const score=[match.score[side],match.score[1-side]];
 let memory=match.log.map(e=>storyMoment(e,teamId,side,chapter)).filter(m=>m&&m.rank>10).reduce((best,m)=>!best||m.rank>=best.rank?m:best,null);
 if(!memory){
  const turningPoint=match.log.find(e=>e.team!==side&&e.runs&&e.batterName);
  if(turningPoint){
   const name=turningPoint.batterName;
   memory={actorId:captain(teamId).id,inning:turningPoint.inning,play:'Rival rally',line:turningPoint.kind==='homerun'?name+' took that one deep. I’ll change speeds next time.':name+' brought a run in. I’ll mix up the next sequence.'};
  }
 }
 return{matchId,score,contacts,hitters,fieldOuts,focus:storyFocusProgress(match,teamId,focusId,chapter),...(memory?{memory}:{}),highlight:memory?club.players.find(p=>p.id===memory.actorId).name+' · '+memory.play:highlight?.title??(contacts?'You kept putting the ball in play.':'Every inning gave the club something to learn.')};
}
export function validateStorySeries(s){
 if(s.story===undefined)return;
 const a=s.story;if(a?.version!==1||s.innings!==3||!team(s.userTeamId)||!s.teamIds.every(id=>team(id))||!Array.isArray(a.recaps)||a.recaps.length!==s.games.length)throw Error('Invalid story chapters');
 if(a.showcase!==undefined){
  const r=a.showcase;
  if(s.status!=='complete'||!r||typeof r.matchId!=='string'||!r.matchId||typeof r.highlight!=='string'||r.highlight.length>500||!Array.isArray(r.score)||r.score.length!==2||!r.score.every(count))throw Error('Invalid Opening Day record');
 }
 if(a.focus!==undefined&&!Object.hasOwn(STORY_FOCUSES,a.focus))throw Error('Invalid story focus');
 if(a.spotlights!==undefined){if(!Array.isArray(a.spotlights)||a.spotlights.length>10000)throw Error('Invalid spotlight history');const seen=new Set(),id=s.userTeamId==='coral-club'?'mia-corner':'clara-read';for(const r of a.spotlights){if(!r||typeof r.attemptId!=='string'||!r.attemptId||seen.has(r.attemptId)||r.challengeId!==id||typeof r.success!=='boolean')throw Error('Invalid spotlight result');seen.add(r.attemptId);}}
 const allowed=new Set(team(s.userTeamId).players.map(p=>p.id)),side=s.teamIds.indexOf(s.userTeamId);
 let chapter=1;
 for(let i=0;i<a.recaps.length;i++){const r=a.recaps[i],g=s.games[i];if(!r||r.matchId!==g.matchId||!Array.isArray(r.score)||r.score.length!==2||r.score[0]!==g.score[side]||r.score[1]!==g.score[1-side]||!count(r.contacts)||!count(r.fieldOuts)||!Array.isArray(r.hitters)||new Set(r.hitters).size!==r.hitters.length||r.hitters.some(id=>!allowed.has(id))||typeof r.highlight!=='string'||r.highlight.length>500)throw Error('Invalid story game record');if(r.memory&&(!allowed.has(r.memory.actorId)||!Number.isInteger(r.memory.inning)||r.memory.inning<1||r.memory.inning>3||[r.memory.play,r.memory.line].some(v=>typeof v!=='string'||v.length>120)))throw Error('Invalid game memory');
 if(r.focus?.id==='featured'){
  if(r.focus.actorId!==featuredGoal(s.userTeamId,chapter).actorId||![0,1].includes(r.focus.value)||r.focus.target!==1||r.focus.complete!==Boolean(r.focus.value))throw Error('Invalid teammate goal');
 }else if(r.focus){const f=Object.hasOwn(STORY_FOCUSES,r.focus.id)?STORY_FOCUSES[r.focus.id]:null,value=r.focus.id==='contact'?r.contacts:r.focus.id==='teamwork'?r.hitters.length:r.fieldOuts;if(!f||r.focus.value!==value||r.focus.target!==f.target||r.focus.complete!==(value>=f.target))throw Error('Invalid chapter goal record');}
 if(g.score[0]!==g.score[1])chapter++;
 }
}
export function storyGoals(s){
 const recaps=s?.story?.recaps??[],hitters=new Set(recaps.flatMap(r=>r.hitters));
 return[
  {id:'story-ball-in-play',title:'Find your swing',detail:'Put four fair balls in play. Hits and fielded outs both count.',value:recaps.reduce((n,r)=>n+r.contacts,0),target:4},
  {id:'story-shared-spotlight',title:'Share the spotlight',detail:'Get hits with three different teammates across the story.',value:hitters.size,target:3},
  {id:'story-hold-the-line',title:'Hold the line',detail:'Record six outs while your club is on defense.',value:recaps.reduce((n,r)=>n+r.fieldOuts,0),target:6}
 ].map(g=>({...g,complete:g.value>=g.target}));
}
export function storyChapter(s,teamId=s?.userTeamId??'coral-club'){
 const coral=teamId==='coral-club',name=captain(teamId).name,rival=coral?'Ryan':'Emma',support=coral?'Mia':'Clara',games=s?.games??[],side=s?.teamIds.indexOf(teamId)??0,wins=s?s.teamIds.map((_,i)=>games.filter(g=>g.score[i]>g.score[1-i]).length):[0,0],decisive=wins[0]+wins[1],last=games.at(-1),tied=last&&last.score[0]===last.score[1],lastLost=last&&last.score[side]<last.score[1-side];
 let title='Find your voice',theme=coral?'Emma has the ball. Mia wants a say in the game.':'Ryan has a plan for every pitch. Clara has a better view from center.';
 let lines=coral?[[name,'I promised the kids we’d bring Opening Day to Coral Field.'],[support,'Then send one my way, Emma. I’ve got first.'],[rival,'First club to two wins hosts. We will bring a proper challenge.'],[name,'Deal. Let’s make them remember the whole lineup.']]:[[name,'Every route, every relay. I’ve got it all written down.'],[support,'What if the wind changes? Let me call it from center.'],[rival,'First club to two wins hosts. No shortcuts, Ryan.'],[name,'Agreed. I will trust the player closest to the play.']];
 if(decisive===1){title=lastLost?'When plans break':'Trust the next player';theme=lastLost?'Down a game, the captain asks the dugout for a new plan.':'One win away. The captain has to trust the defense.';lines=[[support,lastLost?'We lost a game, not our place on this team. Let us carry the next play.':'We earned one. Let’s not spend the next game protecting the last one.'],[name,coral?'I keep thinking I have to fix every mistake myself. I will call the play, then trust you to finish it.':'I can prepare a plan. I cannot play every position. Make the read; I will back you up.'],[rival,'The other field is ready. Bring all nine of you.']];}
 if(decisive>=2){title='The ninth voice';theme='Series tied. The catcher calls the game that decides the host.';lines=[[support,'One game left. No one has to be the hero on every pitch.'],[name,'Get on base. Back up the throw. Keep the next teammate in the game.'],[rival,'Whatever the score, both clubs are showing up for Opening Day.'],[name,'Then let’s give them a game worth showing up for.']];}
 if(decisive===2&&!tied)lines.unshift([coral?'Sora':'Violet',coral?'Emma, keep your eyes on my glove. We’ll get through this together.':'Ryan, leave the notebook here. I’ll give you the signs.']);
 if(tied){title='Still unfinished';theme='The draw leaves the series score unchanged. Your milestones carry over.';lines=[[rival,'Apparently neither club was ready to leave.'],[support,'We found a few things that worked. Let’s take those into the replay.'],[name,'Same chapter. A new chance to finish it together.']];}
 const previous=s?.story?.recaps.at(-1);
 if(previous?.memory&&s.status!=='complete'){
  const p=team(teamId).players.find(x=>x.id===previous.memory.actorId);
  const play=previous.memory.play;
  const recall={
   'Rival rally':'I’ve been thinking about that run. Let’s try a different first pitch.',
   'Walk-off home run':'That ball is still somewhere beyond the fence.',
   'Walk-off win':'I can still hear the crowd when that last run came in.',
   'Home run':'They’ll pitch me differently after that homer. I’ll wait for my pitch.',
   'Triple play':'Three outs on one play. I’m keeping that ball.',
   'Double play':'That double play worked because we knew who had the bag.',
   'Double play at home':'I called for the ball, and it was right there. Let’s practice that throw again.',
   'Diving catch':'I still have grass in my glove from that dive.',
   'Line drive caught':'That liner got to me fast. I’m keeping my glove up today.',
   'Fly ball caught':'I called that fly early. I could hear everyone else peel away.',
   'Out at first':'I heard the ball hit leather just before the runner hit first.',
   'Infield out':'We got the out. Next time, I want to turn two.',
   'Stole second':'I got a good jump on that steal. Watch the pitcher with me.',
   'Stole third':'That steal put me ninety feet from home. Watch for another chance.',
   'Strikeout':'I want to show you what the batter saw on strike three.',
   'Inning-ending strikeout':'I kept the ball from that inning-ending strikeout.',
   'Drew a walk':'Making them throw four balls gave the next hitter a look.',
   'Single':'I liked that single. A little daylight is all we need.',
   'Double':'Next time I get to second, I’ll look for your sign.',
   'Triple':'I’m still catching my breath from that triple.',
   'Reached base':'Once I got on, they had to watch me and the hitter.'
  }[play]??'We found a way to score. Let’s get another rally started.';
  lines.unshift([p.name,recall]);
 }
 if(s?.status!=='complete'&&s?.story?.spotlights?.some(r=>r.success))lines.push([support,coral?'You trusted me at first. Keep letting us finish the play.':'You let me call that fly. Keep trusting the read from out there.']);
 return{title,theme,lines,number:Math.min(3,decisive+1),wins,ownWins:wins[side],rivalWins:wins[1-side],teamId,rivalId:coral?'navy-stars':'coral-club',captain:name,support,complete:s?.status==='complete'};
}
export function storyAfterword(s){
 validateStorySeries(s);const c=storyChapter(s),last=s.story.recaps.at(-1),won=last.score[0]>last.score[1],draw=last.score[0]===last.score[1],coral=s.userTeamId==='coral-club';
 if(s.story.showcase)return{title:'The next nine',theme:'The stands are empty now. Nine kids are still waiting by the dugout.',lines:[[c.support,'They came to see us play. Now they want to try it.'],[c.captain,'Pass me the spare gloves. We’ve got time for one more inning.']],highlight:s.story.showcase.highlight};
 if(s.status==='complete')return{title:s.winnerId===s.userTeamId?'The pennant comes home':'Still part of the lineup',theme:team(s.winnerId).name+' hosts Opening Day. Both teams have one inning to put on a show for the neighborhood.',lines:[[c.captain,s.winnerId===s.userTeamId?'We earned the pennant. It has all nine of our names on it.':'We wanted to host. We did not get that result. I am still proud of the team we brought.'],[c.support,'There are new players waiting at the gate. Which station are we taking?'],[coral?'Ryan':'Emma','You take hitting. We will set up the fielding station.'],[c.captain,'Next time we play, they might be in the lineup too.']],highlight:last.highlight};
 return{title:draw?'Nobody goes home empty':c.number===3?'One game for the pennant':won?'One win from hosting':'Stay in the game',theme:draw?'The series score holds. Play this chapter again with your milestones intact.':won?'One more win brings Opening Day to '+team(s.userTeamId).name+'.':c.number===3?'The series is tied. The next winner hosts Opening Day.':'Win the next game to keep the series alive.',lines:[[c.support,draw?'We made them work for every inning.':won?'That was a team win. Remember the plays that got us there.':'We know what needs work now. Give us a chance to answer.'],[c.captain,coral?'A captain can start a play. The team has to finish it.':'The next decision belongs to whoever can see the play. I will trust that.']],highlight:last.highlight};
}
