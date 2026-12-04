// Ready poses use the approved MOUND+THIRD camera, with each batter registered at the lead cleat.
import{SWING_LEAD}from'./engine.mjs';
export const DEFENSE_BATTING_ASSETS={};
const phases=['ready','contact','follow'];
export const DEFENSE_BATTING_CAST={};
const readyStances=[
  ["navy-stars-mia","clara","R",331,707,[63,704],[1221,570],0.5615275813295615],
  ["navy-stars-lily","violet","R",331,707,[63,704],[1220,570],0.5615275813295615],
  ["navy-stars-noah","marcus","R",335,706,[64,704],[1221,570],0.5623229461756374],
  ["navy-stars-ryan","ryan","R",317,707,[60,705],[1219,570],0.5615275813295615],
  ["navy-stars-emma","avery","R",366,702,[65,699],[1222,570],0.5655270655270656],
  ["navy-stars-sora","celeste","R",371,701,[63,698],[1221,570],0.5663338088445078],
  ["navy-stars-theo","elliot","R",375,701,[65,698],[1222,570],0.5663338088445078],
  ["navy-stars-ken","jasper","R",377,700,[64,697],[1221,570],0.5671428571428572],
  ["coral-club-lily","lily","R",373,719,[66,716],[1221,570],0.5521557719054242],
  ["coral-club-dylan","dylan","R",387,720,[84,717],[1231,570],0.5513888888888889],
  ["coral-club-noah","noah","R",385,718,[65,715],[1221,570],0.552924791086351],
  ["coral-club-ken","ken","R",409,721,[74,718],[1226,570],0.550624133148405],
  ["coral-club-emi","emi","R",353,732,[57,729],[1216,570],0.5423497267759563],
  ["coral-club-sora","sora","R",356,730,[57,727],[1216,570],0.5438356164383562],
  ["coral-club-mia","mia","R",359,732,[57,729],[1216,570],0.5423497267759563],
  ["coral-club-emma","emma","R",361,737,[57,734],[1216,570],0.5386702849389416],
  ["coral-club-theo","theo","L",422,709,[81,706],[792,570],0.5599435825105783],
  ["navy-stars-dylan","felix","L",428,708,[77,705],[790,570],0.5607344632768362]
];
for(const [id,name,hand,width,height,anchor,world,scale] of readyStances){
 DEFENSE_BATTING_CAST[id]={
  hand, prefix:'defenseBat'+name, world,
  ready:{file:'assets/scene-defense-'+name+'-bat-ready-pitcher-facing.png',sourceWidth:width,rect:[0,0,width,height],anchor,world,scale}
 };
}
Object.assign(DEFENSE_BATTING_CAST['coral-club-mia'],{
 world:[1224,568],
 contact:{"file":"assets/scene-defense-mia-bat-contact-third-v1.png","sourceWidth":724,"rect":[0,0,724,724],"anchor":[170,700],"scale":0.56},
 follow:{"file":"assets/scene-defense-mia-bat-follow-third-v1.png","sourceWidth":724,"rect":[0,0,724,724],"anchor":[153,702],"scale":0.56}
});
Object.assign(DEFENSE_BATTING_CAST['coral-club-ken'],{
 world:[1224,568],
 contact:{"file":"assets/scene-defense-ken-bat-contact-third-v1.png","sourceWidth":716,"rect":[0,0,716,732],"anchor":[170,702],"scale":0.54},
 follow:{"file":"assets/scene-defense-ken-bat-follow-third-v1.png","sourceWidth":717,"rect":[0,0,717,732],"anchor":[153,702],"scale":0.54}
});
Object.assign(DEFENSE_BATTING_CAST['navy-stars-ken'],{
 world:[1224,568],
 contact:{"file":"assets/scene-defense-jasper-bat-contact-third-v1.png","sourceWidth":724,"rect":[0,0,724,724],"anchor":[180,699],"scale":0.54},
 follow:{"file":"assets/scene-defense-jasper-bat-follow-third-v1.png","sourceWidth":724,"rect":[0,0,724,724],"anchor":[165,700],"scale":0.54}
});
Object.assign(DEFENSE_BATTING_CAST['navy-stars-ryan'],{
 world:[1230,568],
 contact:{"file":"assets/scene-defense-ryan-bat-contact-third-v1.png","sourceWidth":935,"rect":[0,0,935,841],"anchor":[322,819],"scale":0.44},
 follow:{"file":"assets/scene-defense-ryan-bat-follow-third-v1.png","sourceWidth":935,"rect":[0,0,935,841],"anchor":[135,820],"scale":0.44}
});
const pitcherFacingSwings={
 "navy-stars-mia":{"contact":{"file":"assets/scene-defense-clara-contact.png","sourceWidth":394,"rect":[0,0,394,443],"anchor":[217,442],"scale":0.7787810383747178,"world":[1221,570]},"follow":{"file":"assets/scene-defense-clara-follow.png","sourceWidth":238,"rect":[0,0,238,463],"anchor":[40,461],"scale":0.7787810383747178,"world":[1221,570]}},
 "navy-stars-lily":{"contact":{"file":"assets/scene-defense-violet-contact.png","sourceWidth":387,"rect":[0,0,387,445],"anchor":[214,443],"scale":0.7752808988764045,"world":[1220,570]},"follow":{"file":"assets/scene-defense-violet-follow.png","sourceWidth":229,"rect":[0,0,229,461],"anchor":[41,460],"scale":0.7752808988764045,"world":[1220,570]}},
 "navy-stars-noah":{"contact":{"file":"assets/scene-defense-marcus-contact.png","sourceWidth":392,"rect":[0,0,392,448],"anchor":[219,446],"scale":0.7700892857142857,"world":[1221,570]},"follow":{"file":"assets/scene-defense-marcus-follow.png","sourceWidth":231,"rect":[0,0,231,470],"anchor":[44,468],"scale":0.7700892857142857,"world":[1221,570]}},
 "navy-stars-emma":{"contact":{"file":"assets/scene-defense-avery-contact.png","sourceWidth":398,"rect":[0,0,398,460],"anchor":[169,458],"scale":0.75,"world":[1222,570]},"follow":{"file":"assets/scene-defense-avery-follow.png","sourceWidth":282,"rect":[0,0,282,470],"anchor":[45,469],"scale":0.75,"world":[1222,570]}},
 "navy-stars-sora":{"contact":{"file":"assets/scene-defense-celeste-contact.png","sourceWidth":406,"rect":[0,0,406,460],"anchor":[173,458],"scale":0.75,"world":[1221,570]},"follow":{"file":"assets/scene-defense-celeste-follow.png","sourceWidth":284,"rect":[0,0,284,471],"anchor":[47,469],"scale":0.75,"world":[1221,570]}},
 "navy-stars-theo":{"contact":{"file":"assets/scene-defense-elliot-contact.png","sourceWidth":407,"rect":[0,0,407,461],"anchor":[176,459],"scale":0.7483731019522777,"world":[1222,570]},"follow":{"file":"assets/scene-defense-elliot-follow.png","sourceWidth":285,"rect":[0,0,285,470],"anchor":[47,469],"scale":0.7483731019522777,"world":[1222,570]}},
 "coral-club-lily":{"contact":{"file":"assets/scene-defense-lily-contact.png","sourceWidth":419,"rect":[0,0,419,477],"anchor":[171,475],"scale":0.7232704402515723,"world":[1221,570]},"follow":{"file":"assets/scene-defense-lily-follow.png","sourceWidth":302,"rect":[0,0,302,477],"anchor":[48,475],"scale":0.7232704402515723,"world":[1221,570]}},
 "coral-club-dylan":{"contact":{"file":"assets/scene-defense-dylan-contact.png","sourceWidth":448,"rect":[0,0,448,477],"anchor":[182,475],"scale":0.7232704402515723,"world":[1231,570]},"follow":{"file":"assets/scene-defense-dylan-follow.png","sourceWidth":316,"rect":[0,0,316,483],"anchor":[50,481],"scale":0.7232704402515723,"world":[1231,570]}},
 "coral-club-noah":{"contact":{"file":"assets/scene-defense-noah-contact.png","sourceWidth":451,"rect":[0,0,451,477],"anchor":[187,475],"scale":0.7232704402515723,"world":[1221,570]},"follow":{"file":"assets/scene-defense-noah-follow.png","sourceWidth":315,"rect":[0,0,315,484],"anchor":[50,482],"scale":0.7232704402515723,"world":[1221,570]}},
 "coral-club-emi":{"contact":{"file":"assets/scene-defense-emi-contact.png","sourceWidth":425,"rect":[0,0,425,466],"anchor":[175,464],"scale":0.740343347639485,"world":[1216,570]},"follow":{"file":"assets/scene-defense-emi-follow.png","sourceWidth":367,"rect":[0,0,367,481],"anchor":[43,479],"scale":0.740343347639485,"world":[1216,570]}},
 "coral-club-sora":{"contact":{"file":"assets/scene-defense-sora-contact.png","sourceWidth":425,"rect":[0,0,425,464],"anchor":[175,462],"scale":0.7435344827586207,"world":[1216,570]},"follow":{"file":"assets/scene-defense-sora-follow.png","sourceWidth":367,"rect":[0,0,367,481],"anchor":[43,479],"scale":0.7435344827586207,"world":[1216,570]}},
 "coral-club-emma":{"contact":{"file":"assets/scene-defense-emma-contact.png","sourceWidth":425,"rect":[0,0,425,464],"anchor":[175,462],"scale":0.7435344827586207,"world":[1216,570]},"follow":{"file":"assets/scene-defense-emma-follow.png","sourceWidth":367,"rect":[0,0,367,480],"anchor":[43,479],"scale":0.7435344827586207,"world":[1216,570]}},
 "coral-club-theo":{"contact":{"file":"assets/scene-defense-theo-contact-v2.png","sourceWidth":770,"rect":[0,0,770,834],"anchor":[95,832],"scale":0.4136690647482014,"world":[792,570]},"follow":{"file":"assets/scene-defense-theo-follow-v2.png","sourceWidth":547,"rect":[0,0,547,847],"anchor":[97,845],"scale":0.4136690647482014,"world":[792,570]}},
 "navy-stars-dylan":{"contact":{"file":"assets/scene-defense-felix-contact-v2.png","sourceWidth":742,"rect":[0,0,742,865],"anchor":[103,863],"scale":0.3988439306358382,"world":[790,570]},"follow":{"file":"assets/scene-defense-felix-follow-v2.png","sourceWidth":537,"rect":[0,0,537,868],"anchor":[102,866],"scale":0.3988439306358382,"world":[790,570]}}
};
for(const [id,poses] of Object.entries(pitcherFacingSwings))Object.assign(DEFENSE_BATTING_CAST[id],poses);
for(const cast of Object.values(DEFENSE_BATTING_CAST))for(const phase of phases)if(cast[phase])DEFENSE_BATTING_ASSETS[cast.prefix+phase]=cast[phase].file;
export function defenseBatterPose(id,hand,frame){
 const cast=DEFENSE_BATTING_CAST[id],phase=frame===3?'follow':frame===1||frame===2?'contact':'ready',p=cast?.[phase];
 if(!p||cast.hand!==hand)return null;
 return{...p,asset:cast.prefix+phase,hand,phase,camera:cast.camera??'MOUND+THIRD',gaze:'toward-pitcher',world:p.world??cast.world,scale:p.scale??cast.scale};
}
export function defenseBatterKeys(id){const cast=DEFENSE_BATTING_CAST[id];return cast?phases.filter(p=>cast[p]).map(p=>cast.prefix+p):[];}
// Source pixels on the approved contact drawings. The first two points
// mark the usable barrel; the third sits at the belt.
const contactLandmarks = {
 'coral-club-mia': {barrel:[[37,234],[132,236]], handle:207, belt:[385,328], followBelt:[335,329]},
 'coral-club-ken': {barrel:[[43,281],[137,277]], handle:202, belt:[426,352], followBelt:[357,356]},
 'navy-stars-ryan':{barrel:[[65,250],[180,251]], handle:306, belt:[585,365], followBelt:[361,368]},
 'navy-stars-ken': {barrel:[[39,288],[133,281]], handle:204, belt:[428,346], followBelt:[354,340]}
};
Object.assign(contactLandmarks,{
 "navy-stars-mia":{"barrel":[[4,165],[126,162]],"handle":148,"belt":[310,187],"followBelt":[117,197]},
 "navy-stars-lily":{"barrel":[[7,165],[128,161]],"handle":151,"belt":[307,186],"followBelt":[123,197]},
 "navy-stars-noah":{"barrel":[[10,168],[129,164]],"handle":152,"belt":[313,185],"followBelt":[125,202]},
 "navy-stars-emma":{"barrel":[[5,169],[120,164]],"handle":137,"belt":[278,192],"followBelt":[157,195]},
 "navy-stars-sora":{"barrel":[[7,170],[123,165]],"handle":144,"belt":[288,200],"followBelt":[153,197]},
 "navy-stars-theo":{"barrel":[[7,170],[120,166]],"handle":141,"belt":[292,195],"followBelt":[154,194]},
 "coral-club-lily":{"barrel":[[4,179],[115,175]],"handle":142,"belt":[277,202],"followBelt":[163,200]},
 "coral-club-dylan":{"barrel":[[9,177],[114,173]],"handle":144,"belt":[305,203],"followBelt":[165,204]},
 "coral-club-noah":{"barrel":[[10,179],[119,174]],"handle":147,"belt":[302,201],"followBelt":[159,204]},
 "coral-club-emi":{"barrel":[[4,173],[120,169]],"handle":141,"belt":[292,194],"followBelt":[177,207]},
 "coral-club-sora":{"barrel":[[4,171],[117,168]],"handle":139,"belt":[299,187],"followBelt":[173,207]},
 "coral-club-emma":{"barrel":[[2,170],[124,167]],"handle":148,"belt":[304,187],"followBelt":[173,207]},
 "coral-club-theo":{"barrel":[[743,291],[532,299]],"handle":465,"belt":[247,373],"followBelt":[210,382]},
 "navy-stars-dylan":{"barrel":[[705,313],[498,333]],"handle":454,"belt":[219,390],"followBelt":[154,407]}
});
export function pitchingViewSwingFit(s, pose, platePoint) {
 const marks = contactLandmarks[s.batterId];
 if (!marks || !pose || pose.phase === 'ready' || !platePoint) return null;
 const impact = defenseBatterPose(s.batterId, s.batterHand, 2);
 if (!impact) return null;
 const [hipX, hipY] = marks.belt;
 const localX = (platePoint.x-impact.world[0])/impact.scale + impact.anchor[0];
 let localY = (platePoint.y-impact.world[1])/impact.scale + impact.anchor[1];
 // A swinging strike passes visibly over or under the ball.
 if (s.pitchOutcome?.kind === 'miss') localY += platePoint.y < impact.world[1]-180 ? 38/impact.scale : -38/impact.scale;
 const [[x0,y0],[x1,y1]] = marks.barrel;
 const distance = Math.hypot(localX-hipX, localY-hipY);
 const outerRadius = Math.hypot(x0-hipX, y0-hipY);
 const innerRadius = Math.hypot(x1-hipX, y1-hipY);
 const fraction = Math.max(0,Math.min(1,(outerRadius-distance)/(outerRadius-innerRadius)));
 const bx = x0+(x1-x0)*fraction-hipX, by = y0+(y1-y0)*fraction-hipY;
 // Weight transfer toward the lead foot is limited. The ball's path and
 // strike location remain independent, including pitches beyond reach.
 const dy = localY-hipY;
 const reach = Math.sqrt(Math.max(0,bx*bx+by*by-dy*dy));
 const barrelDirection = Math.sign(x0-x1);
 const shiftTowardBall = barrelDirection*(localX-hipX)-reach;
 const shift = barrelDirection*Math.max(-12/impact.scale,Math.min(82/impact.scale,shiftTowardBall));
 const dx = localX-hipX-shift;
 const rotation = Math.atan2(bx*dy-by*dx,bx*dx+by*dy);
 const angle = barrelDirection*Math.max(-.32,Math.min(.83,barrelDirection*rotation));
 const follow = pose.phase === 'follow';
 const age = s.elapsed-s.swingAt+(s.phase==='hit'||s.phase==='result'?s.clock:0);
 const fade = follow ? Math.max(0,Math.min(1,(.48-age)/.24)) : 1;
 // At impact the same bat appears longer across the screen as it turns
 // broadside. Project the wood from the grip; both painted hands stay together.
 let batPlane=null;
 if (!follow && s.pitchOutcome?.kind !== 'miss') {
  const cos=Math.cos(angle), sin=Math.sin(angle);
  const targetX=hipX+cos*dx+sin*dy, targetY=hipY-sin*dx+cos*dy;
  const sampleX=Math.max(Math.min(x0,x1),Math.min(Math.max(x0,x1),targetX));
  const sampleY=y0+(sampleX-x0)*(y1-y0)/(x1-x0);
  const lever=sampleX-marks.handle;
  batPlane={handle:marks.handle, span:Math.max(.72,Math.min(1.72,(targetX-marks.handle)/lever)),
   tilt:Math.max(-.4,Math.min(.4,(targetY-sampleY)/lever))};
 }
 return {belt:follow?marks.followBelt:marks.belt, angle:angle*fade, shift:shift*fade,batPlane};
}
// These authored drawings represent impact and the later finish. A contact
// drawing is not a loading pose95ms before the scoring instant.
export function defensiveBatterFrame(s){
 if(s.swingAt===null||s.swingAt===undefined)return 0;
 const t=s.elapsed-s.swingAt+(['hit','result'].includes(s.phase)?s.clock:0)+1e-8;
 return t<SWING_LEAD?0:t<.24?2:t<.64?3:0;
}
