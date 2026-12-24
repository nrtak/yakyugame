import test from'node:test';import assert from'node:assert/strict';
import{RIG_FIELD_RECEIVE_CAST,FIELD_RECEIVE_ASSETS,fieldReceiveDirection,sampleFieldReceive}from'./field-receive-art.mjs';
import{liveBallPoint,poseLandmark,poseGround,fieldProject}from'./live-field-art.mjs';import{GroundDefense}from'./defense-play.mjs';
const clip={id:'coral-club-mia',teamId:'coral-club',throws:'L',gloveHand:'R',bagContactFoot:'L',scale:.96,asset:'review',atlasSize:[2688,1280],receiveDuration:.48,secureDuration:.22,directions:{'second-third':{yawDegrees:-45}},frames:['receive','secure'].flatMap((action,row)=>[0,.5,1].map((phase,index)=>({action,phase,index,direction:'second-third',cell:[index*128,row*160,128,160],anchor:[60,140],glove:[40+index*3,80+row*12],hand:[70,75]})))};
const p={id:clip.id,position:'1B',covering:'1B',point:{x:59,y:63},bagContact:{x:63,y:63},motionEndAt:0,throws:'L',gloveHand:'R'},s={teamId:'coral-club',phase:'throw',clock:2.9,target:'1B',throwToId:p.id,throwStart:{x:20,y:20},throwReleaseAt:2,throwCatchAt:3,players:[p],ball:{x:63,y:63,z:4},throwProgress:.9};
test('first-base catches tuck the ball behind the sleeve without shifting the planted foot',()=>{
 for(const c of Object.values(RIG_FIELD_RECEIVE_CAST)){
  const actor={...p,id:c.id,position:c.receiverPosition??'1B',throws:c.throws,gloveHand:c.gloveHand};
  const state={...s,teamId:c.teamId,phase:'received',throwToId:c.id,throwFromId:'sender',
   players:[actor,{id:'sender',position:c.fromPositions?.[0]??'SS'}],throwStart:{x:0,y:126}};
  const at=(q,throwStart=state.throwStart)=>sampleFieldReceive(c,{...state,throwStart,clock:s.throwCatchAt+q*c.secureDuration},actor);
  const contact=at(0),held=at(1);
  assert.equal(contact.pocketBehindBody,c.gloveHand==='R',c.id);
  assert.equal(held.pocketBehindBody,true,c.id);
  assert.deepEqual(poseGround(held,actor),poseGround(contact,actor));
  assert.deepEqual(held.catchOffset,contact.catchOffset);
  if(actor.position==='1B')assert.equal(at(1,{x:0,y:63}).pocketBehindBody,false);
 }
});
test('first baseman can plant during flight in time for the full receiving motion',()=>{
 const actor={...p,motionEndAt:2.45};
 assert.equal(sampleFieldReceive(clip,s,actor).action,'receive');
 assert.equal(sampleFieldReceive(clip,{...s,throwFromId:actor.id},actor),null);
});
test('receiving retains exact approved mappings and uses each actual first baseman’s hand assignment',()=>{assert.ok(Object.keys(RIG_FIELD_RECEIVE_CAST).length>0);assert.ok(Object.keys(FIELD_RECEIVE_ASSETS).length>0);const pose=sampleFieldReceive(clip,s,p);assert.equal(pose.gloveHand,'R');assert.equal(pose.bagContactFoot,'L');assert.equal(pose.source,'shared-3d-field-receive');const c={...clip,id:'navy-stars-sora',teamId:'navy-stars',throws:'R',gloveHand:'L',bagContactFoot:'R'};assert.equal(sampleFieldReceive(c,{...s,teamId:c.teamId,throwToId:c.id},{...p,id:c.id,throws:'R',gloveHand:'L'}).bagContactFoot,'R');});
test('receive guards reject late arrivals, off-bag catches, tags, wrong identity and unsupported incoming directions',()=>{for(const actor of[{...p,id:'navy-stars-mia'},{...p,throws:'R'},{...p,gloveHand:'L'},{...p,moving:true},{...p,bagContact:null},{...p,tagging:true},{...p,motionEndAt:s.throwCatchAt-clip.receiveDuration+.01},{...p,position:'2B'}])assert.equal(sampleFieldReceive(clip,s,actor),null);for(const state of[{...s,target:'2B'},{...s,airCatch:true},{...s,throwStart:{x:100,y:100}},{...s,throwCatchAt:null}])assert.equal(sampleFieldReceive(clip,state,p),null);assert.equal(fieldReceiveDirection({x:0,y:0},clip),null);});
test('bag contact is the drawing anchor and incoming endpoint stays frozen while the glove secures',()=>{const a=sampleFieldReceive(clip,{...s,clock:2.7},p),b=sampleFieldReceive(clip,{...s,clock:3.1},p);assert.deepEqual(a.catchOffset,b.catchOffset);assert.deepEqual(poseGround(a,p),fieldProject(p.bagContact));const end=fieldProject(p.bagContact),expected={x:end.x+a.catchOffset[0],y:end.y+a.catchOffset[1]},flight={...s,throwProgress:1};assert.deepEqual(liveBallPoint(flight,new Map([[p.id,a]])),expected);assert.deepEqual(liveBallPoint(flight,new Map([[p.id,b]])),expected);const secure={...s,phase:'received',possession:'receiving-glove',ballOwnerId:p.id};assert.deepEqual(liveBallPoint(secure,new Map([[p.id,b]])),poseLandmark(b,poseGround(b,p)));});
test('catch and control clocks expose committed simulation timing without changing default force decisions',()=>{const play=new GroundDefense();while(!play.canThrow)play.step(.01);play.throwTo('1B');assert.equal(play.state.throwReleaseAt,play.throw.releaseAt);assert.equal(play.state.throwCatchAt,play.throw.catchAt);assert.equal(play.state.throwControlAt,play.throw.controlAt);assert.equal(play.state.transferEndAt,play.throw.releaseAt);});
test('receiver bag anchor can use the inside edge without moving the committed live-ball endpoint',()=>{const c={...clip,bagGroundOffset:{x:-.4,y:.4}},pose=sampleFieldReceive(c,s,p),bag=fieldProject({x:62.6,y:63.4});assert.deepEqual(poseGround(pose,p),bag);assert.deepEqual(liveBallPoint({...s,throwProgress:1},new Map([[p.id,pose]])),{x:bag.x+pose.catchOffset[0],y:bag.y+pose.catchOffset[1]});});
