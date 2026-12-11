import {TEAMS} from './rosters.mjs';
export const STORY_TITLE='Story Mode';
export const STORY_FOCUSES={contact:{id:'contact',title:'Find the barrel',short:'Contact',detail:'Put three fair balls in play. Fielded outs count too.',target:3},teamwork:{id:'teamwork',title:'Pass the spotlight',short:'Teammates',detail:'Get hits with two different teammates.',target:2},defense:{id:'defense',title:'Finish the inning',short:'Outs',detail:'Record three outs while your club is on defense.',target:3}};
const fairPlays=new Set(['single','double','triple','homerun','groundout','flyout','fielderschoice']);
function storyOuts(event){
 const retired=event.retired?.length??(['groundout','flyout','strikeout'].includes(event.kind)?1:0);
 return retired+Number(event.steal?.safe===false)+Number(event.tagUp?.safe===false);
}
export function storyFocusProgress(match,teamId,focusId='contact'){
 const focus=Object.hasOwn(STORY_FOCUSES,focusId)?STORY_FOCUSES[focusId]:null;
 if(!focus)throw Error('Unknown story focus');
 const side=match?.teamIds?.indexOf(teamId);
 if(![0,1].includes(side)||!Array.isArray(match.log))throw Error('Invalid story goal context');
 let value;
 if(focusId==='contact')value=match.log.filter(e=>e.team===side&&fairPlays.has(e.kind)).length;
 else if(focusId==='teamwork')value=team(teamId).players.filter(p=>match.stats?.[p.id]?.h>0).length;
 else value=match.log.reduce((n,event)=>event.team===side?n:n+storyOuts(event),0);
 return{...focus,value,complete:value>=focus.target};
}
export const STORY_AWARDS={'story-ball-in-play':'Find Your Swing','story-shared-spotlight':'Shared Spotlight','story-hold-the-line':'Hold the Line','story-opening-day':'Opening Day Together','story-showcase-host':'Showcase Host Pennant'};
Object.assign(STORY_AWARDS,{'story-focus-contact':'Find the Barrel','story-focus-teamwork':'Pass the Spotlight','story-focus-defense':'Finish the Inning','story-spotlight-mia':'Mia Holds the Corner','story-spotlight-clara':'Clara’s Call'});
export function storyMatchSeed(s){if(!s?.story||typeof s.pendingMatchId!=='string'||!s.pendingMatchId)throw Error('Prepare a story game first');let n=2166136261;for(const char of s.id+':'+s.pendingMatchId){n^=char.charCodeAt(0);n=Math.imul(n,16777619);}return n>>>0;}
const team=id=>TEAMS.find(t=>t.id===id),captain=id=>team(id)?.players.find(p=>p.captain),count=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000;
export function storyGameSummary(match,teamId,matchId,focusId='contact'){
 const side=match?.teamIds?.indexOf(teamId),club=team(teamId);
 if(!club||![0,1].includes(side)||!match.over||!Array.isArray(match.log)||!Array.isArray(match.score)||match.score.length!==2||!match.score.every(count)||typeof matchId!=='string'||!matchId)throw Error('A completed story game is required');
 const contacts=storyFocusProgress(match,teamId,'contact').value;
 const hitters=club.players.filter(p=>match.stats?.[p.id]?.h>0).map(p=>p.id);
 const fieldOuts=storyFocusProgress(match,teamId,'defense').value;
 const highlight=[...match.log].reverse().find(e=>e.team===side&&(e.runs>0||e.steal?.safe)||e.team!==side&&(e.playType==='doubleplay'||e.playType==='tripleplay'));
 const score=[match.score[side],match.score[1-side]];
 return{matchId,score,contacts,hitters,fieldOuts,focus:storyFocusProgress(match,teamId,focusId),highlight:highlight?.title??(contacts?'You kept putting the ball in play.':'Every inning gave the club something to learn.')};
}
export function validateStorySeries(s){
 if(s.story===undefined)return;
 const a=s.story;if(a?.version!==1||s.innings!==3||!team(s.userTeamId)||!s.teamIds.every(id=>team(id))||!Array.isArray(a.recaps)||a.recaps.length!==s.games.length)throw Error('Invalid story chapters');
 if(a.focus!==undefined&&!Object.hasOwn(STORY_FOCUSES,a.focus))throw Error('Invalid story focus');
 if(a.spotlights!==undefined){if(!Array.isArray(a.spotlights)||a.spotlights.length>10000)throw Error('Invalid spotlight history');const seen=new Set(),id=s.userTeamId==='coral-club'?'mia-corner':'clara-read';for(const r of a.spotlights){if(!r||typeof r.attemptId!=='string'||!r.attemptId||seen.has(r.attemptId)||r.challengeId!==id||typeof r.success!=='boolean')throw Error('Invalid spotlight result');seen.add(r.attemptId);}}
 const allowed=new Set(team(s.userTeamId).players.map(p=>p.id)),side=s.teamIds.indexOf(s.userTeamId);
 for(let i=0;i<a.recaps.length;i++){const r=a.recaps[i],g=s.games[i];if(!r||r.matchId!==g.matchId||!Array.isArray(r.score)||r.score.length!==2||r.score[0]!==g.score[side]||r.score[1]!==g.score[1-side]||!count(r.contacts)||!count(r.fieldOuts)||!Array.isArray(r.hitters)||new Set(r.hitters).size!==r.hitters.length||r.hitters.some(id=>!allowed.has(id))||typeof r.highlight!=='string'||r.highlight.length>500)throw Error('Invalid story game record');if(r.focus){const f=Object.hasOwn(STORY_FOCUSES,r.focus.id)?STORY_FOCUSES[r.focus.id]:null,value=r.focus.id==='contact'?r.contacts:r.focus.id==='teamwork'?r.hitters.length:r.fieldOuts;if(!f||r.focus.value!==value||r.focus.target!==f.target||r.focus.complete!==(value>=f.target))throw Error('Invalid chapter goal record');}}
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
 let title='Find your voice',theme=coral?'Emma wants Coral to be known as a whole team, not just a captain with a good arm.':'Ryan wants Navy to keep its composure when a careful plan stops working.';
 let lines=coral?[[name,'The showcase invitation has room for one host. I want everyone to see what Coral can do.'],[support,'Then give us a part in the plan. You cannot pitch, field, and hit for all nine of us.'],[rival,'First club to two wins hosts. We will bring a proper challenge.'],[name,'Deal. Let’s make them remember the whole lineup.']]:[[name,'We have practiced every route and every relay. Hosting the showcase would mean something to this club.'],[support,'We have practiced the plan. Now let us make a few decisions when it changes.'],[rival,'First club to two wins hosts. No shortcuts, Ryan.'],[name,'Agreed. I will trust the player closest to the play.']];
 if(decisive===1){title=lastLost?'When plans break':'Trust the next player';theme=lastLost?'A setback asks the captain to listen. The next game starts with a clean score.':'A lead is an opportunity to trust the rest of the lineup.';lines=[[support,lastLost?'We lost a game, not our place on this team. Let us carry the next play.':'We earned one. Let’s not spend the next game protecting the last one.'],[name,coral?'I keep thinking I have to fix every mistake myself. I will call the play, then trust you to finish it.':'I can prepare a plan. I cannot play every position. Make the read; I will back you up.'],[rival,'The other field is ready. Bring all nine of you.']];}
 if(decisive>=2){title='The ninth voice';theme='One win each. The host is decided here, but neither captain can finish it alone.';lines=[[support,'One game left. No one has to be the hero on every pitch.'],[name,'Get on base. Back up the throw. Keep the next teammate in the game.'],[rival,'Whatever the score, both clubs are showing up for Opening Day.'],[name,'Then let’s give them a game worth showing up for.']];}
 if(tied){title='Still unfinished';theme='The draw keeps the series level. Replay this chapter; every earned team milestone stays.';lines=[[rival,'Apparently neither club was ready to leave.'],[support,'We found a few things that worked. Let’s take those into the replay.'],[name,'Same chapter. A new chance to finish it together.']];}
 if(s?.status!=='complete'&&s?.story?.spotlights?.some(r=>r.success))lines.push([support,coral?'You trusted me at first. Keep letting us finish the play.':'You let me call that fly. Keep trusting the read from out there.']);
 return{title,theme,lines,number:Math.min(3,decisive+1),wins,ownWins:wins[side],rivalWins:wins[1-side],teamId,rivalId:coral?'navy-stars':'coral-club',captain:name,support,complete:s?.status==='complete'};
}
export function storyAfterword(s){
 validateStorySeries(s);const c=storyChapter(s),last=s.story.recaps.at(-1),won=last.score[0]>last.score[1],draw=last.score[0]===last.score[1],coral=s.userTeamId==='coral-club';
 if(s.status==='complete')return{title:s.winnerId===s.userTeamId?'A pennant, not a finish line':'Still part of the lineup',theme:'Opening Day arrives. The winning club hosts; both teams run the community baseball day together.',lines:[[c.captain,s.winnerId===s.userTeamId?'We earned the pennant. It has all nine of our names on it.':'We wanted to host. We did not get that result. I am still proud of the team we brought.'],[c.support,'There are new players waiting at the gate. Which station are we taking?'],[coral?'Ryan':'Emma','You take hitting. We will set up the fielding station.'],[c.captain,'Next time we play, they might be in the lineup too.']],highlight:last.highlight};
 return{title:draw?'Nobody goes home empty':won?'Someone else made the difference':'Stay in the game',theme:draw?'The chapter will replay. Your team milestones are kept.':won?'The win moves the club closer to hosting. The next chapter follows the team’s response.':'The loss changes the conversation. The goal is still two wins, and earned milestones stay.',lines:[[c.support,draw?'We made them work for every inning.':won?'That was a team win. Remember the plays that got us there.':'We know what needs work now. Give us a chance to answer.'],[c.captain,coral?'A captain can start a play. The team has to finish it.':'The next decision belongs to whoever can see the play. I will trust that.']],highlight:last.highlight};
}
