const BASE_NAMES={'1B':'1st base','2B':'2nd base','3B':'3rd base',HOME:'home plate'};
export function defensiveControlGuide(s,canSwitch=true){
 const selected=s?.players?.find(p=>p.id===s.activeFielderId),owner=s?.players?.find(p=>p.id===s.ballOwnerId);
 const ballStatus=s?.phase==='gather'?'FIELDING':s?.phase==='transfer'?'TRANSFERRING':'BALL SECURED';
 const heading=s?.moveEnabled&&selected?'YOU · '+selected.name+' · '+selected.position:owner?owner.name+' · '+ballStatus:'DEFENSE';
 const hint=s?.tagPending?'Tag ready · Wait for the runner':s?.canTag?'Tap TAG RUNNER to make the out':s?.canThrow?'Tap a base to throw':s?.moveEnabled?s?.canFieldAction===false?'Recovering · Movement returns shortly':!canSwitch?'Tap grass to move '+(selected?.name??'your fielder')+' · Chase ball to follow':s.trackingTarget?'Tap a teammate to switch · Tap grass to move':'Tap Chase ball or drag Move':s?.phase==='throw'?'Throw on the way · Receiver takes over':s?.phase==='gather'||s?.phase==='transfer'?'Securing the ball':'Watch the ball · Players are covering the bases';
 return{heading,hint};
}
export function gameControls(game,defense=game.defense){
 const phase=game.phase,field=phase==='field'||phase==='steal',batting=game.userBatting,review=phase==='review',playing=!['menu','final'].includes(phase);
 const actionVisible=playing&&!field&&!review;
 const actionEnabled=actionVisible&&!game.paused&&(batting?phase==='flight'&&game.swingAt===null:phase==='pitch-ready');
 const aimEnabled=actionVisible&&!game.paused&&game.swingAt===null&&(batting?['windup','flight'].includes(phase):phase==='pitch-ready');
 const guide=defensiveControlGuide(defense,typeof game.selectFielder==='function');
 if(defense?.tagUpRunnerId&&!batting){
  guide.heading=defense.call?'PLAY AT HOME':defense.throwFromId?'THROW HOME':'RUNNER TAGGING UP';
  guide.hint=defense.call?'Play at the plate':defense.throwFromId?'Watch the tag at home':defense.canThrow?'Tap Home to throw':'Securing the catch';
 }
 const caught=defense?.airCatch&&defense.call==='out';
 const runnerDecision=defense?.sendHomeAvailable?'Send Home or hold at third':defense?.tagUpRunnerId?'Watch the play at home':caught?'The batter is out':null;
 const battingHeading=defense?.sendHomeAvailable?'RUNNER ON THIRD':defense?.tagUpRunnerId?'PLAY AT HOME':
  caught?'BALL CAUGHT':defense?.call==='homerun'?'HOME RUN':defense?.phase==='airborne'?'BALL IN PLAY':'RUNNERS ADVANCING';
 return{
  paused:!!game.paused,
  heading:phase==='steal'?'STEAL ATTEMPT':field?(batting?battingHeading:guide.heading):review?(game.event?.kind==='foul'?'FOUL BALL':'PLAY COMPLETE'):batting?'BATTING':'PITCHING',
  hint:field?(game.userBatting?runnerDecision??'Your runners advance automatically':guide.hint):review?(game.match?.over?'Final score':game.event?.halfEnded?'Changing sides':'The pitcher is getting ready for the next pitch'):batting?(game.swingAt!==null?'Swing committed · Watch the play':phase==='flight'?'Tap Swing as the ball arrives':'Aim now · Swing when the ball arrives'):phase==='pitch-ready'?'Choose a pitch · Drag Aim · Tap Pitch':'Pitch in progress · Watch the batter',
  actionVisible,actionEnabled,actionLabel:batting?'SWING':'PITCH',
  actionDetail:batting?(game.swingAt!==null?'SWUNG':phase==='flight'?'':'GET READY'):phase==='pitch-ready'?'TAP TO THROW':phase==='windup'?'WINDUP':phase==='contact'?'IN PLAY':'IN FLIGHT',
  aimVisible:actionVisible,aimEnabled,pitchesVisible:!batting&&phase==='pitch-ready',throwsVisible:field&&!batting&&!!defense?.canThrow,
  moveVisible:field&&!batting&&!!defense?.moveEnabled,moveEnabled:field&&!batting&&!game.paused&&!!defense?.moveEnabled,
  fieldActionVisible:field&&!batting&&!!defense?.moveEnabled,fieldActionEnabled:field&&!batting&&!game.paused&&!!defense?.canFieldAction,fieldActionLabel:defense?.moveEnabled&&!defense?.canFieldAction?'RECOVER':defense?.fieldActionLabel??'DIVE',
  tagVisible:field&&!batting&&!defense?.tagUpRunnerId&&!!(defense?.canTag||defense?.tagPending),tagEnabled:field&&!batting&&!game.paused&&!!defense?.canTag,tagLabel:defense?.tagPending?'READY TO TAG':'TAG RUNNER',
  bases:['2B','3B','1B','HOME'].map(base=>{const option=defense?.throwOptions?.find(o=>o.base===base),enabled=field&&!batting&&!game.paused&&!!defense?.canThrow&&option?.available!==false;
   return{base,label:base==='HOME'?'HOME':base.slice(0,1)+({1:'ST',2:'ND',3:'RD'}[base[0]]),available:!defense?.tagUpRunnerId||base==='HOME',enabled:enabled&&(!defense?.tagUpRunnerId||base==='HOME'),recommended:enabled&&defense?.recommendation===base,
    detail:!defense?.canThrow?'Wait for ball':option?.available===false?'Already here':option?.force?(option.out?'Force out':'Runner ahead'):option?.tagRequired?'Tag needed':option?'No force':'Throw',
    ariaLabel:option?.available===false?'Ball already at '+BASE_NAMES[base]:'Throw to '+BASE_NAMES[base]+(enabled&&defense?.recommendation===base?', suggested target':'')+(option?.force?(option.out?', force out available':', runner ahead'):option?.tagRequired?', tag required':option?', no force':'')};
  })
 };
}
