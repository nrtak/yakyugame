export const GAME_EFFECTS={
 single:{title:'SINGLE',subtitle:'A base hit!',color:'#55c1a0',duration:1.25,bases:1},
 double:{title:'DOUBLE',subtitle:'Into scoring position!',color:'#5aa9e9',duration:1.4,bases:2},
 triple:{title:'TRIPLE',subtitle:'All the way to third!',color:'#a38be7',duration:1.5,bases:3},
 homerun:{title:'HOME RUN!',subtitle:'Around the bases!',color:'#ffc75c',duration:1.8,bases:4,burst:true},
 groundRuleDouble:{title:'GROUND-RULE DOUBLE',subtitle:'Two bases awarded',color:'#5aa9e9',duration:1.6,bases:2},
 strikeout:{title:'STRIKEOUT',subtitle:'Three strikes!',color:'#6eaee1',duration:1.15,stamp:'K'},
 doubleplay:{title:'DOUBLE PLAY!',subtitle:'Two outs on one play',color:'#4fc7ab',duration:1.5,stamp:'2'},
 tripleplay:{title:'TRIPLE PLAY!',subtitle:'Three outs on one play',color:'#ffc75c',duration:1.8,stamp:'3',burst:true},
 inning:{title:'CHANGE SIDES',subtitle:'A new half inning',color:'#80b9dc',duration:1},
 start:{title:'PLAY BALL!',subtitle:'Coral Club vs. Navy Stars',color:'#ff8776',duration:.7},
 end:{title:'FINAL',subtitle:'Thanks for playing!',color:'#ffc75c',duration:1.6,burst:true},
 fastball:{title:'HEAT!',subtitle:'Exceptional fastball',color:'#ff9b62',duration:.7,compact:true,speed:true},
 divingCatch:{title:'DIVING CATCH!',subtitle:'What a play!',color:'#78d1ba',duration:1.5,speed:true},
 crowd:{title:"LET’S GO!",subtitle:'The crowd is cheering',color:'#ffb096',duration:1.1,compact:true}
};
export function effectForEvent(event){
 if(!event)return null;
 if(['doubleplay','tripleplay'].includes(event.playType))return event.playType;
 if(event.kind==='double'&&event.groundRule===true)return 'groundRuleDouble';
 if(event.kind==='flyout'&&(event.diving===true||event.pickupAction==='dive'))return 'divingCatch';
 return ['single','double','triple','homerun','strikeout'].includes(event.kind)?event.kind:null;
}
export function isExceptionalFastball(pitch){return pitch?.kind==='fast'&&Number.isFinite(pitch.duration)&&pitch.duration>0&&(pitch.speedClass?pitch.speedClass==='quick':pitch.duration<=1);}

// A call belongs to the completed play. Use the review clock so a queued
// crowd cheer or speed effect cannot delay it into the following pitch.
const calls={
 walkoff:['WALK-OFF!','#ffdc64'],
 strikeout:['STRIKEOUT!','#ff634b'],foul:['FOUL BALL','#ffb638'],
 single:['SINGLE!','#53edc7'],double:['DOUBLE!','#5ee1ff'],triple:['TRIPLE!','#c8a3ff'],
 groundRuleDouble:['GROUND-RULE DOUBLE','#5ee1ff'],homerun:['HOME RUN!','#ffd043'],
 doubleplay:['DOUBLE PLAY!','#55ecc5'],tripleplay:['TRIPLE PLAY!','#ffd043'],
 divingCatch:['DIVING CATCH!','#62ddff'],walk:['WALK','#59dfc9'],
 steal:['STOLEN BASE!','#53edc7'],caughtStealing:['CAUGHT STEALING!','#ff8161'],
 groundout:['OUT!','#ff8161'],flyout:['CAUGHT!','#62ddff'],sacrifice:['SAC FLY!','#ffdc56'],
 fielderschoice:["FIELDER'S CHOICE",'#62ddff']
};
export function playCallFrame(event,time){
 if(!event||!Number.isFinite(time)||time<0)return null;
 const steal=event.steal?(event.steal.safe?'steal':'caughtStealing'):null;
 const kind=event.walkOff?'walkoff':event.kind==='flyout'&&event.tagUp?.safe?'sacrifice':effectForEvent(event)??steal??event.kind;
 if(!Object.hasOwn(calls,kind))return null;
 const foul=kind==='foul',big=['walkoff','strikeout','homerun','tripleplay','doubleplay','divingCatch'].includes(kind);
 const elapsed=time-(foul?.16:.04),duration=foul?.82:big?1.18:.92;
 if(elapsed<0||elapsed>=duration)return null;
 const [title,color]=calls[kind];
 return {kind,title,color,big,progress:elapsed/duration,bases:GAME_EFFECTS[kind]?.bases??0};
}

export function drawPlayCall(canvas,call,{reducedMotion=false,field=false,batting=false,leftBatter=false}={}){
 if(!call)return;
 const c=canvas.getContext('2d'),{title,color,progress:q,big,bases}=call;
 const enter=reducedMotion?1:clamp(q/.15),end=reducedMotion?0:clamp((q-.83)/.17);
 const size=big?166:call.kind==='foul'?103:128;
 const aspect=canvas.clientWidth&&canvas.clientHeight?canvas.clientWidth/canvas.clientHeight:5/3;
 c.save();
 // Leave the center of the infield clear. At the plate bias short calls
 // toward the empty batter's box, away from the hitter's front leg.
 const offset=field||!batting?0:(leftBatter?-1:1)*(big?96:270);
 const y=field?(big?127:103):batting?775:842;
 c.translate(800+offset-(1-enter)**3*150+end**3*62,y);
 const scale=reducedMotion?1:1-.23*(1-enter)**2+.045*Math.sin(Math.PI*enter);
 c.scale(scale*Math.min(1,(5/3)/aspect),scale*Math.min(1,aspect/(5/3)));
 c.rotate(-.048);
 c.globalAlpha=Math.min(1,enter*2)*(1-end);
 c.font='italic 1000 '+size+'px system-ui, sans-serif';
 c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
 const width=Math.min(1160,c.measureText(title).width),edge=width/2;
 const ink='#081f39';
 if(!reducedMotion&&['homerun','walkoff'].includes(call.kind)){
  for(const side of [-1,1])for(let i=0;i<18;i++){
   const t=clamp((q-(i%3)*.065)*1.35),a=i*2.4,r=220*t;
   c.save();c.globalAlpha*=1-t*t;
   c.translate(side*490+r*Math.cos(a),r*Math.sin(a)+90*t*t);
   c.rotate(a+t*4);c.fillStyle=[color,'#ffffff','#52f2cb'][i%3];
   c.fillRect(-6,-16,12,32);c.restore();
  }
 }
 if(call.kind==='strikeout'||call.kind==='doubleplay'){
  for(const side of [-1,1]){
   c.save();c.translate((edge+139)*side,0);c.rotate(Math.PI/4);
   c.fillStyle=color;c.strokeStyle=ink;c.lineWidth=9;
   c.fillRect(-43,-43,86,86);c.strokeRect(-43,-43,86,86);
   c.rotate(-Math.PI/4);c.fillStyle=ink;c.font='1000 64px system-ui';
   c.fillText(call.kind==='strikeout'?'K':side<0?'1':'2',0,0);c.restore();
  }
 }
 // Tapered, offset stripes frame the letters without a rectangular panel.
 for(const side of [-1,1]){
  c.save();c.scale(side,1);
  for(let i=0;i<3;i++){
   const x=edge-24,y=(i-1)*size*.23,reach=(i===1?142:97)*enter;
   c.beginPath();c.moveTo(x,y-9);c.lineTo(x+reach,y-7);c.lineTo(x+reach-28,y+4);c.lineTo(x,y+9);c.closePath();
   c.lineWidth=9;c.strokeStyle=ink;c.stroke();c.fillStyle=i===1?'white':color;c.fill();
  }
  c.restore();
 }
 if(big&&!reducedMotion){
  for(let i=0;i<12;i++){
   const a=(i+.5)*Math.PI/6,d=enter+q*.65;
   c.save();c.translate(Math.cos(a)*(edge+93)*d,Math.sin(a)*(size*.54+42)*d);
   c.rotate(a);c.fillStyle=i%2?'#fff8cc':color;c.fillRect(0,-4,32*(1-q),8);c.restore();
  }
 }
 c.strokeStyle=ink;c.lineWidth=26;c.strokeText(title,0,12,width);
 c.lineWidth=20;c.strokeText(title,0,0,width);
 c.lineWidth=7;c.strokeStyle=color;c.strokeText(title,0,5,width);
 const fill=c.createLinearGradient(0,-size*.42,0,size*.39);
 fill.addColorStop(0,'#ffffff');fill.addColorStop(.58,'#fffef5');
 fill.addColorStop(1,call.kind==='homerun'?'#ffe169':'#daefff');
 c.fillStyle=fill;c.fillText(title,0,0,width);
 if(bases){
  for(let i=0;i<4;i++){
   c.save();c.translate((i-1.5)*35,size*.52+12);c.rotate(Math.PI/4);
   c.fillStyle=i<bases?color:ink;c.strokeStyle=ink;c.lineWidth=6;
   c.strokeRect(-10,-10,20,20);c.fillRect(-10,-10,20,20);c.restore();
  }
 }
 c.restore();
}
export class GameEffects{
 constructor(){this.clear();}
 clear(){this.current=null;this.queue=[];this.time=0;this.seen=new Set();}
 play(kind,options={}){
  if(!GAME_EFFECTS[kind])throw Error('Unknown game effect');
  if(options.key&&this.seen.has(options.key))return false;
  if(options.key)this.seen.add(options.key);
  // Bound memory even in a longer match. Keys only guard recent presentation.
  if(this.seen.size>128)this.seen.delete(this.seen.values().next().value);
  const effect={kind,...GAME_EFFECTS[kind],...options};
  if(!this.current){this.current=effect;this.time=0;}else if(this.queue.length<3)this.queue.push(effect);
  return true;
 }
 step(dt,{paused=false}={}){
  if(!Number.isFinite(dt)||dt<0)throw Error('Invalid animation time');
  if(paused||!this.current)return;
  this.time+=dt;
  while(this.current&&this.time>=this.current.duration){this.time-=this.current.duration;this.current=this.queue.shift()??null;}
 }
 get frame(){if(!this.current)return null;return{...this.current,progress:Math.min(1,this.time/this.current.duration),elapsed:this.time};}
}
const clamp=v=>Math.max(0,Math.min(1,v));
// Slow only a settled outcome. Live throws, tags and runner choices keep
// their real-time input window even on a very close play.
export function highlightRate(s,reduced=false){
 if(!s||reduced||s.canThrow||s.canTag||s.moveEnabled||s.tagUpRunnerId||s.sendHomeAvailable||s.tagPending)return 1;
 const dive=s.phase==='caught'&&s.pickupAction==='dive';
 const at=dive?s.fieldingTouchAt:s.throwControlAt;
 if(!Number.isFinite(at)||s.clock<at||s.clock>=at+.22)return 1;
 if(!dive&&!(s.phase==='received'&&['safe','out'].includes(s.call)&&
   s.runners?.some(r=>['HOME','1B','2B','3B','HOME'][r.to]===s.target&&Math.abs(r.arriveAt-at)<.12)))return 1;
 return .48+.52*clamp((s.clock-at-.1)/.12);
}

// Short synthesized cues. No network, music stream or audio session at launch.
export function stadiumAudio(host){
 let ctx,noise,enabled=true;
 const active=new Set();
 function stop(){
  for(const node of active)try{node.stop();}catch{}
  active.clear();
 }
 function unlock(){
  if(!enabled)return;
  try{
   ctx??=new (host.AudioContext||host.webkitAudioContext)();
   if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{});
  }catch{} // Silent gameplay is supported on devices without Web Audio.
 }
 function play(kind){
  if(!enabled||!ctx||ctx.state!=='running')return;
  const start=ctx.currentTime;
  function note(offset,duration,hz,volume,texture=false){
   const at=start+offset,gain=ctx.createGain();
   let source;
   if(texture){
    if(!noise){
     noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
     const samples=noise.getChannelData(0);
     for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    }
    source=ctx.createBufferSource();source.buffer=noise;
    const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.frequency.value=hz;
    source.connect(filter);filter.connect(gain);
   }else{
    source=ctx.createOscillator();source.type='triangle';source.frequency.value=hz;source.connect(gain);
   }
   gain.connect(ctx.destination);
   gain.gain.setValueAtTime(.0001,at);
   gain.gain.linearRampToValueAtTime(volume,at+(duration>1?.26:.004));
   gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
   active.add(source);source.onended=()=>{active.delete(source);gain.disconnect();};
   source.start(at);source.stop(at+duration);
  }
  if(kind==='bat'||kind==='foul'){note(0,.085,3200,.33,true);note(0,.14,kind==='bat'?860:1280,.11);}
  if(kind==='glove'||kind==='strike'||kind==='ball'||kind==='miss'||kind==='strikeout'){
   note(0,.11,460,.43,true);note(0,.085,145,.13);
  }
  const melody={strikeout:[587,392],doubleplay:[392,523,784],tripleplay:[392,523,659,784],
   homerun:[523,659,784,1047],walkoff:[523,659,784,1047,1319],victory:[392,523,659,784,1047]}[kind];
  if(melody)melody.forEach((hz,i)=>note(.08+i*.105,.34,hz,.059));
  if(melody||['single','double','triple','divingCatch','flyout','groundout'].includes(kind)){
   note(.02,melody?1.9:1.15,960,melody?.19:.084,true);
   for(let i=0;i<(melody?14:5);i++)note(.11+i*.061+(i%3)*.014,.07,1670+i*51,.08,true);
  }
 }
 return{unlock,stop,play,setEnabled(value){enabled=value;if(!value)stop();}};
}
export function drawGameEffect(canvas,frame,{reducedMotion=false}={}){
 const c=canvas.getContext('2d');c.clearRect(0,0,1600,960);if(!frame)return;
 const q=frame.progress,fade=clamp(q/.12)*clamp((1-q)/.16),compact=frame.compact;
 const settle=1-(1-clamp(q/.2))**3,scale=reducedMotion?1:.88+.12*settle;
 const x=compact?1260:800,y=compact?205:260,w=compact?470:frame.title.length>16?1090:900,h=compact?130:170;
 c.save();c.globalAlpha=fade;c.translate(x,y);c.scale(scale,scale);
 if(!reducedMotion&&frame.burst){
  for(let i=0;i<14;i++){const angle=i*Math.PI/7-.8,d=130+frame.elapsed*75;c.save();c.rotate(angle);c.fillStyle=i%2?'#fff3bd':'#ffc75c';c.globalAlpha=fade*.8;c.fillRect(d,-4,24,8);c.restore();}
 }
 if(frame.speed&&!reducedMotion){c.strokeStyle=frame.color;c.lineWidth=5;for(let i=0;i<5;i++){const dx=((frame.elapsed*700+i*91)%500)-250;c.beginPath();c.moveTo(dx-230,-65+i*25);c.lineTo(dx-130,-65+i*25);c.stroke();}}
 c.shadowColor='#0a273973';c.shadowBlur=18;c.shadowOffsetY=7;
 c.beginPath();c.moveTo(-w/2+18,-h/2);c.lineTo(w/2,-h/2);c.lineTo(w/2-18,h/2);c.lineTo(-w/2,h/2);c.closePath();c.fillStyle='#173e5af5';c.fill();c.shadowBlur=0;c.shadowOffsetY=0;
 c.strokeStyle=frame.color;c.lineWidth=4;c.stroke();c.fillStyle=frame.color;c.fillRect(-w/2+26,-h/2+18,7,h-36);
 c.textAlign='center';c.textBaseline='middle';c.font=`italic 900 ${compact?44:frame.title.length>16?48:64}px system-ui`;c.lineWidth=3;c.strokeStyle='#0b283b';c.strokeText(frame.title,0,-13,w-90);c.fillStyle='#fffdf0';c.fillText(frame.title,0,-13,w-90);
 c.font=`700 ${compact?18:23}px system-ui`;c.fillStyle=frame.color;c.fillText(frame.subtitle,0,compact?35:42,w-90);
 if(frame.bases){
  const active=Math.min(4,Math.floor(q*5)+1),r=15;
  for(let n=0;n<4;n++){const at=[[-w/2+72,4],[-w/2+91,-15],[-w/2+72,-34],[-w/2+53,-15]][n];c.save();c.translate(...at);c.rotate(Math.PI/4);c.fillStyle=n<frame.bases&&(reducedMotion||n<active)?frame.color:'#567080';c.fillRect(-r/2,-r/2,r,r);c.restore();}
 }
 if(frame.stamp){c.font='900 30px system-ui';c.fillStyle=frame.color;c.fillText(frame.stamp,w/2-54,4);}
 c.restore();
}
export function drawPitchSpeedTrail(canvas,points){
 if(points.length<2)return;const c=canvas.getContext('2d');c.save();c.lineCap='round';
 for(let i=1;i<points.length;i++){c.globalAlpha=i/points.length*.55;c.strokeStyle=i%2?'#ffbe73':'#fff2bb';c.lineWidth=2+i;c.beginPath();c.moveTo(points[i-1].x,points[i-1].y);c.lineTo(points[i].x,points[i].y);c.stroke();}
 c.restore();
}
