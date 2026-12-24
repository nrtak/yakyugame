// Run after build-game.mjs. The test bridge is added only to the in-memory HTML.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {catcherFieldPose} from '../Game/opposing-art.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../',import.meta.url)),web=join(root,'App/Web');
const out=resolve(process.argv[2]??join(root,'build/visual-review'));
await mkdir(out,{recursive:true});
const report=join(out,'games.json'),samples=join(out,'poses.json');
execFileSync(process.execPath,[join(root,'Game/audit-two-team.mjs'),report,samples],{stdio:'inherit'});
const games=JSON.parse(await readFile(report)),frames=JSON.parse(await readFile(samples));
assert.equal(games.games.length,16);assert.equal(games.batters,18);
assert.deepEqual(games.misses,{});assert.deepEqual(games.changes,{});
for(const [id,p] of Object.entries(games.positions)){
 assert.ok(p.moving&&p.runner&&p.staticWhileMoving===0&&!p.unregisteredHold,id);
 assert.ok(frames.some(f=>f.id===id&&f.type==='move'),id);
 // The scripted hitters hold at third. Check the catcher transfer used
 // on a steal separately, without crediting a play to the replay.
 if(p.position==='C'&&!p.held)frames.push({id,name:p.name,position:p.position,type:'hold',pose:catcherFieldPose(id,'R','transfer')});
}

async function sheet(frames){
 const {SCENE_ASSETS}=__gameModules['scene-render.mjs'];
 const {LIVE_FIELD_SCALE}=__gameModules['live-field-art.mjs'];
 const art=document.createElement('canvas'),c=art.getContext('2d');
 const ids=[...new Set(frames.map(f=>f.id))].sort(),rows=[];
 art.width=1170;art.height=6*166;c.fillStyle='#a0c782';c.fillRect(0,0,art.width,art.height);
 for(const [i,id] of ids.entries()){
  let x=390*(i%3),y=166*Math.floor(i/3);
  const samples=frames.filter(f=>f.id===id);
  c.fillStyle=i<9?'#9b3337':'#103658';c.fillRect(x,y,389,24);
  c.font='bold 15px system-ui';c.fillStyle='#fff';c.fillText(samples[0].name+'   '+samples[0].position,x+12,y+17);
  for(const [j,type] of ['ready','move','hold'].entries()){
   const f=samples.find(s=>s.type===type);if(!f)continue;
   const p=f.pose,img=new Image();img.src=SCENE_ASSETS[p.asset];await img.decode();
   const k=img.naturalWidth/(p.sourceWidth??1536),[sx,sy,w,h]=p.rect.map(n=>n*k);
   if(sx<-.01||sy<-.01||sx+w>img.naturalWidth+.1||sy+h>img.naturalHeight+.1)throw Error(id+' outside '+p.asset);
   const cell=document.createElement('canvas');cell.width=Math.ceil(w);cell.height=Math.ceil(h);
   const g=cell.getContext('2d',{willReadFrequently:true});g.drawImage(img,sx,sy,w,h,0,0,w,h);
   const pixels=g.getImageData(0,0,cell.width,cell.height).data;
   let top=cell.height,bottom=-1,left=cell.width,right=-1;
   const ink=[];
   for(let v=0;v<cell.height;v++)for(let u=0;u<cell.width;u++){
    if(pixels[(v*cell.width+u)*4+3]<128)continue;
    top=Math.min(top,v);bottom=Math.max(bottom,v);left=Math.min(left,u);right=Math.max(right,u);
    ink[v]=(ink[v]||0)+1;
   }
   if(bottom<=top||right<=left)throw Error(id+' empty '+p.asset);
   const height=bottom-top+1,width=right-left+1,scale=p.scale??LIVE_FIELD_SCALE;
   const worldHeight=Math.round(height*scale/k),bands=[0,1,2,3].map(j=>{
    const slice=ink.slice(top+Math.floor(height*j/4),top+Math.floor(height*(j+1)/4));
    return Math.round(100*slice.reduce((a,b)=>a+b,0)/(width*slice.length));
   });
   if(Math.min(...bands)<3||worldHeight<25||worldHeight>215)throw Error(id+' implausible body '+worldHeight+' / '+bands);
   rows.push({id,type,worldHeight,bands,asset:p.asset});
   const d=Math.min(120/width,117/height);
   c.drawImage(cell,left,top,width,height,x+65+130*j-width*d/2,y+145-height*d,width*d,height*d);
   c.fillStyle='#0f3546';c.font='bold 12px system-ui';c.fillText(type,x+49+130*j,y+159);
  }
 }
 return {png:art.toDataURL().split(',')[1],rows};
}

async function replay(teamId,scene){
 if(scene==='win'){
  // A separate scripted walk-off exercises the results UI in this disposable profile.
  matchProfileId=profiles.current.id;matchRunId='phone-check-'+innerWidth;
  game=new DeviceGame({teamId,homeTeamId:teamId,innings:1,seed:211});
  lastField=null;uiSignature='';game.start();
  for(let i=0;i<9;i++){game.finishPitch({kind:'miss'});game.next();}
  game.beginFair({quality:1,direction:0,launchAngle:35});
  for(let i=0;i<400&&game.phase==='field';i++)game.step(.05);
  if(!game.match.over||!game.event?.walkOff)throw Error('Expected a walk-off');
  game.next();update();
  if($('results').hidden||!$('results').querySelector('[data-won=true]'))throw Error('Missing winner');
  return {count:1};
 }
 const {liveBallPoint,liveFieldPose,fieldPoseDefinition,poseGround,poseLandmark}=__gameModules['live-field-art.mjs'];
 const {fieldProject}=__gameModules['field-camera.mjs'];
 const batting=scene==='bat';
 game=new DeviceGame({teamId:batting?(teamId==='navy-stars'?'coral-club':'navy-stars'):teamId,homeTeamId:teamId,innings:1,seed:211,manualFielding:true});
 lastField=null;uiSignature='';activeTip=null;pacing.clear();game.start();
 await Promise.all([renderer.prepareBatter(game.batter.id,game.batter.bats),renderer.prepareDefense(teamId,{runnerIds:[game.batter.id]}),
  renderer.prepareVenue(teamId),renderer.prepareOpposing(game.batter.id,game.teams[1].players.find(p=>p.position==='C').id)]);
 update();draw();
 if(batting)return {count:1};
 if(scene==='pitch')return {count:document.querySelectorAll('#pitches [data-pitch]').length};
 const [launchAngle,quality]=({popup:[57,.2],liner:[15,.54],ground:[-5,.6],first:[-6,.34],fly:[34,.67]})[scene];
 game.beginFair({launchAngle,quality,direction:scene==='first'?-.25:.15});
 game.trackFieldingTarget();
 let count=0,receipt=false,thrown=false,ball,glove,feet,actor,view;
 for(let i=0;i<320&&game.phase==='field';i++){
  game.step(1/30);if(game.phase!=='field')break;
  const s=game.defense;
  if(i%4!==0&&!s.canThrow&&s.phase!=='received'&&s.phase!=='caught')continue;
  lastField=s;update();draw();
  const v=renderer.metrics.defenseCamera;
  const poses=new Map(s.players.map(p=>[p.id,liveFieldPose(s,p)]));
  const b=liveBallPoint(s,poses);
  const unit=p=>[(p.x-v.x)/v.width,(p.y-v.y)/v.height];
  ball=unit(b);view=v;
  if(!ball.every(n=>n>=0&&n<=1))throw Error(scene+' ball outside view '+s.clock+' '+ball);
  const p=s.players.find(p=>p.id===(s.ballOwnerId??s.activeFielderId??s.fielderId));
  const pose=fieldPoseDefinition(poses.get(p?.id));
  actor=p?.name;feet=p&&unit(fieldProject(p.point));
  glove=pose?.glove&&unit(poseLandmark(pose,poseGround(pose,p)));
  if(scene==='first'&&s.phase==='received'&&(!pose||!glove))throw Error(teamId+' missing receiver');
  count++;
  if(scene==='first'&&s.canThrow&&!thrown){thrown=game.throwTo('1B');continue;}
  if(scene==='first'&&s.phase==='received'){receipt=true;break;}
  if(scene==='ground'&&s.canThrow)break;
  if(!['ground','first'].includes(scene)&&s.clock>=s.landingAt*.68)break;
 }
 if(!count||renderer.metrics.failures||scene==='first'&&!receipt||scene==='ground'&&!game.defense?.canThrow)
  throw Error(teamId+' '+scene+' did not reach expected play '+game.phase+' '+game.defense?.phase);
 return {count,ball,glove,feet,actor,view,receipt};
}

const errors=[],checks=[];
const browser=await chromium.launch({headless:true,executablePath:process.env.GAME_CHROME||undefined});
try{
 const page=await browser.newPage({viewport:{width:874,height:402},isMobile:true,hasTouch:true});
 page.on('pageerror',e=>errors.push(e.message));
 const html=(await readFile(join(web,'index.html'),'utf8')).replaceAll('requestAnimationFrame(frame)','void 0')
  .replace('window.GameLifecycle={pause};',()=> 'window.GameLifecycle={pause};window.replay='+replay.toString()+';window.sheet='+sheet.toString()+';window.isReady=()=>loaded;');
 await page.route('**/*',r=>{
  const url=new URL(r.request().url());
  if(url.origin!=='http://game.test')return r.abort();
  if(url.pathname==='/index.html')return r.fulfill({body:html,contentType:'text/html'});
  if(!/^\/assets\/[\w-]+\.png$/.test(url.pathname))return r.abort();
  return r.fulfill({path:join(web,url.pathname.slice(1)),contentType:'image/png'});
 });
 await page.goto('http://game.test/index.html');
 await page.waitForFunction(()=>window.isReady?.(),null,{timeout:15000});
 await page.screenshot({path:join(out,'menu.png'),animations:'disabled'});
 await page.click('#open-settings');
 await page.selectOption('#stadium-sound','off');
 await page.selectOption('#stadium-sound','on');
 await page.click('#settings-back');
 await page.click('#play-ball');
 await page.screenshot({path:join(out,'matchup.png'),animations:'disabled'});
 const {png,rows}=await page.evaluate(f=>window.sheet(f),frames);
 await writeFile(join(out,'fielders.png'),Buffer.from(png,'base64'));
 await writeFile(join(out,'silhouettes.json'),JSON.stringify(rows,null,2));
 // First number is height in field units. The other four are coverage
 // percentages from head to feet, tolerant of small raster differences.
 const expected=JSON.parse(await readFile(new URL('./field-silhouettes.json',import.meta.url)));
 assert.equal(rows.length,54);
 for(const {id,type,worldHeight,bands} of rows){
  const key=id+'/'+type,ref=expected[key];
  assert.ok(ref&&Math.abs(worldHeight-ref[0])<=4&&bands.every((v,i)=>Math.abs(v-ref[i+1])<=5),
   key+' silhouette changed. Inspect fielders.png before updating the reference.');
 }
 for(const [width,height] of [[874,402],[667,375]]){
  await page.setViewportSize({width,height});
  for(const team of ['coral-club','navy-stars'])for(const scene of ['bat','pitch','popup','liner','fly','ground','first',...(team==='navy-stars'?['win']:[])]){
   const name=width+'-'+team+'-'+scene;
   const frame=await page.evaluate(([t,s])=>window.replay(t,s),[team,scene]);
   const issues=await page.evaluate(({ball,glove,feet,scene})=>{
    const rect=document.querySelector('#field').getBoundingClientRect(),issues=[];
    if(scene==='win'){
     for(const el of document.querySelectorAll('#winner,#final-score,#again,#results-home')){
      const r=el.getBoundingClientRect();
      if(!r.width||r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight)issues.push(el.id+' clipped');
     }
     return issues;
    }
    const hud=document.querySelector('#hud #coral');
    if(getComputedStyle(hud).color!=='rgb(255, 255, 255)')issues.push('team score contrast');
    if(Math.abs(document.querySelector('#live-layout').getBoundingClientRect().left)>1)issues.push('shifted play area');
    const controls=[...document.querySelectorAll('#live-layout button,#move-pad,#pad')].filter(el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
    const boxes=[];
    for(const el of controls){
     const r=el.getBoundingClientRect(),id=el.id||el.textContent.trim();
     if(r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5)issues.push(id+' outside screen '+r.x+','+r.y);
     for(const b of boxes)if(Math.min(b.r.right,r.right)-Math.max(b.r.left,r.left)>2&&Math.min(b.r.bottom,r.bottom)-Math.max(b.r.top,r.top)>2)issues.push(id+' overlaps '+b.id);
     boxes.push({r,id});
     for(const [key,point] of Object.entries({ball,glove,feet})){
      if(!point)continue;
      const x=rect.x+rect.width*point[0],y=rect.y+rect.height*point[1];
      if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)issues.push(id+' covers '+key);
     }
    }
    return issues;
   },{...frame,scene});
   checks.push({name,...frame,issues});
   await page.screenshot({path:join(out,name+'.png'),animations:'disabled'});
   if(scene==='pitch')assert.ok(frame.count>=3,name);
  }
 }
 await writeFile(join(out,'checks.json'),JSON.stringify({checks,errors},null,2));
 assert.deepEqual(errors,[]);assert.deepEqual(checks.filter(c=>c.issues.length).map(c=>[c.name,c.issues]),[]);
 console.log(rows.length+' registered poses, '+checks.length+' phone scenes, '+checks.reduce((s,c)=>s+c.count,0)+' samples');
}finally{await browser.close();}
