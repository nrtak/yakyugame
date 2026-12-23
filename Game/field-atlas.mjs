import {fieldDisplayScale} from './field-scaling.mjs';
// Pose coordinates belong to a movement template; appearance variants share
// them only after their own image and camera review. Never reflect a template.
export const FIELD_TEMPLATE_R_FRONT={
 id:'right-throw-front-v2',throws:'R',gloveHand:'L',sourceWidth:1254,
 poses:{
  ready:{rect:[35,25,405,398],anchor:[225,390],glove:[238,310],hand:[220,293]},
  runA:{rect:[475,0,325,405],anchor:[651,395],glove:[740,150],hand:[560,165]},
  runB:{rect:[890,0,316,416],anchor:[1055,390],glove:[1115,194],hand:[944,172]},
  gather:{rect:[25,505,417,320],anchor:[225,789],glove:[235,770],hand:[225,712]},
  // The row below starts between the two cleats. Leave room for both
  // soles while excluding its cap and raised glove, even on Avery's sheet.
  transfer:{rect:[475,405,345,432],anchor:[636,805],glove:[605,570],hand:[586,540],mask:[[475,405],[820,405],[820,837],[748,837],[715,790],[580,790],[580,837],[475,837]]},
  throw:{rect:[830,413,424,425],anchor:[1175,805],glove:[1096,600],hand:[1206,513],direction:'right',mask:[[830,413],[1254,413],[1254,838],[1130,838],[1130,795],[950,795],[950,838],[830,838]]},
  receive:{rect:[55,825,360,425],anchor:[220,1235],glove:[299,925],hand:[167,954]},
  catch:{rect:[475,795,345,459],anchor:[630,1235],glove:[662,851],hand:[567,912],mask:[[580,795],[719,795],[749,838],[820,838],[820,1254],[475,1254],[475,838],[580,838]]},
  recovery:{rect:[900,795,325,459],anchor:[1052,1235],glove:[1070,1040],hand:[980,1050],mask:[[960,795],[1135,795],[1135,838],[1225,838],[1225,1254],[900,1254],[900,838],[960,838]]}
 }
};
export const FIELD_TEMPLATES={[FIELD_TEMPLATE_R_FRONT.id]:FIELD_TEMPLATE_R_FRONT};
// Review gallery only until the complete sheet passes glove and camera checks.
export const FIELD_REVIEW_CAST={
 'navy-stars-ken':{template:FIELD_TEMPLATE_R_FRONT.id,asset:'assets/scene-navy-ken-field-atlas-v2.png',status:'camera-review-pending'}
};
// Exact sheet approved by the user on October 22. Camera selection is guarded
// separately; approval of this drawing never authorizes reflecting its hands.
export const APPROVED_FIELD_CAST={
 'navy-stars-ken':{template:FIELD_TEMPLATE_R_FRONT.id,asset:'navyKenField',scale:.34},
 'navy-stars-dylan':{template:FIELD_TEMPLATE_R_FRONT.id,asset:'navyDylanField',scale:.34},
 'coral-club-ken':{template:FIELD_TEMPLATE_R_FRONT.id,asset:'coralKenField',scale:.34},
 'coral-club-noah':{template:FIELD_TEMPLATE_R_FRONT.id,asset:'coralNoahField',scale:.34}
};
// Appearance-only variants of the same approved front-facing movement model.
export const APPROVED_FIELD_ASSETS={};
export const FIELD_STANDBY_CAST={
 "coral-club-sora":{"rear":{"asset":"coral-club-sora-field-idle-rear","rect":[0,0,478,668],"sourceWidth":478,"anchor":[239,665],"glove":[72,267],"scale":0.11976047904191617,"action":"ready","source":"field-standby"}},
 "navy-stars-lily":{"rear":{"asset":"navy-stars-lily-field-idle-rear","rect":[0,0,478,669],"sourceWidth":478,"anchor":[239,666],"glove":[72,268],"scale":0.11958146487294469,"action":"ready","source":"field-standby"}},
 "coral-club-mia":{"front":{"asset":"coral-club-mia-field-idle-front","rect":[0,0,431,649],"sourceWidth":431,"anchor":[216,646],"glove":[65,350],"scale":0.17257318952234207,"action":"ready","source":"field-standby"},"rear":{"asset":"coral-club-mia-field-idle-rear","rect":[0,0,373,685],"sourceWidth":373,"anchor":[186,682],"glove":[310,370],"scale":0.1635036496350365,"action":"ready","source":"field-standby"}},
 "coral-club-emi":{"front":{"asset":"coral-club-emi-field-idle-front","rect":[0,0,432,651],"sourceWidth":432,"anchor":[216,648],"glove":[65,352],"scale":0.17204301075268819,"action":"ready","source":"field-standby"},"rear":{"asset":"coral-club-emi-field-idle-rear","rect":[0,0,373,685],"sourceWidth":373,"anchor":[186,682],"glove":[310,370],"scale":0.1635036496350365,"action":"ready","source":"field-standby"}},
 "coral-club-emma":{"front":{"asset":"coral-club-emma-field-idle-front","rect":[0,0,433,651],"sourceWidth":433,"anchor":[216,648],"glove":[65,352],"scale":0.17204301075268819,"action":"ready","source":"field-standby"},"rear":{"asset":"coral-club-emma-field-idle-rear","rect":[0,0,372,685],"sourceWidth":372,"anchor":[186,682],"glove":[309,370],"scale":0.1635036496350365,"action":"ready","source":"field-standby"}},
 "navy-stars-mia":{"front":{"asset":"navy-stars-mia-field-idle-front","rect":[0,0,431,651],"sourceWidth":431,"anchor":[216,648],"glove":[65,352],"scale":0.17204301075268819,"action":"ready","source":"field-standby"},"rear":{"asset":"navy-stars-mia-field-idle-rear","rect":[0,0,373,684],"sourceWidth":373,"anchor":[186,681],"glove":[310,369],"scale":0.16374269005847952,"action":"ready","source":"field-standby"}}
};
for(const views of Object.values(FIELD_STANDBY_CAST))for(const pose of Object.values(views))APPROVED_FIELD_ASSETS[pose.asset]="assets/"+pose.asset+".png";
for(const [id,file] of [
 ['coral-club-dylan','coral-club-dylan-field-atlas-v1'],
 ['coral-club-lily','coral-club-lily-field-atlas-v1'],
 ['coral-club-theo','coral-club-theo-field-atlas-v1'],
 ['navy-stars-noah','navy-stars-noah-field-atlas-v1'],
 ['navy-stars-theo','navy-stars-theo-field-atlas-v1'],
 ['navy-stars-sora','navy-stars-sora-field-atlas-v1'],
 ['navy-stars-emma','navy-stars-emma-field-atlas-v1'],
 ['navy-stars-ryan','navy-stars-ryan-field-atlas-v1']
]){
 const asset='field'+id.replaceAll('-','');
 APPROVED_FIELD_ASSETS[asset]='assets/scene-'+file+'.png';
 APPROVED_FIELD_CAST[id]={template:FIELD_TEMPLATE_R_FRONT.id,asset,scale:.34,poses:{}};
 if(['coral-club-lily','navy-stars-emma','navy-stars-ryan'].includes(id)){
  const front=FIELD_TEMPLATE_R_FRONT.poses;
  APPROVED_FIELD_CAST[id].poses={
   runA:{...front.runA,rect:[475,0,325,414]},
   transfer:{...front.transfer,rect:[475,414,345,423]},
   throw:{...front.throw,rect:[830,417,424,421]}
  };
 }
}
// The new left-throwing sheet currently supplies the inspected fly-catch view.
// Its other actions remain unavailable until clean, isolated crops are ready.
const leftCatch={rect:[1005,0,531,1024],anchor:[1170,1000],glove:[1120,110],hand:[1435,225],
 mask:[[1005,0],[1536,0],[1536,1024],[1080,1024],[1080,920],[1100,820],[1050,600],[1005,520]]};
FIELD_TEMPLATES['left-throw-catch-front-v3']={id:'left-throw-catch-front-v3',throws:'L',gloveHand:'R',sourceWidth:1536,poses:{catch:leftCatch}};
for(const [id,version]of [['coral-club-emi',3],['coral-club-emma',1],['coral-club-mia',3],['navy-stars-mia',3]]){
 const asset='field'+id.replaceAll('-','');APPROVED_FIELD_ASSETS[asset]='assets/scene-'+id+'-field-three-v'+version+'.png';
 APPROVED_FIELD_CAST[id]={template:'left-throw-catch-front-v3',asset,scale:.14};
}
APPROVED_FIELD_ASSETS.navyClaraGather='assets/scene-navy-stars-mia-field-front-gather-capfix-v2.png';
APPROVED_FIELD_CAST['navy-stars-mia'].poses={gather:{asset:'navyClaraGather',sourceWidth:1317,rect:[0,0,1317,1194],anchor:[690,1120],glove:[665,1000],hand:[835,980],scale:.11}};
// October30 approved isolated left-throw transfers. Each full image has its own
// registration; the baked single baseball remains in the external LEFT fingers.
for(const [id,asset,anchor,glove,hand]of [
 ['coral-club-emma','coralEmmaTransfer',[670,1618],[590,685],[635,680]],
 ['coral-club-mia','coralMiaTransfer',[660,1608],[520,660],[574,660]],
 ['coral-club-emi','coralEmiTransfer',[670,1608],[600,750],[656,736]],
 ['navy-stars-mia','navyClaraTransfer',[680,1615],[620,700],[710,697]]
]){
 APPROVED_FIELD_ASSETS[asset]='assets/scene-'+id+'-transfer-short-hair-v1.png';
 APPROVED_FIELD_CAST[id].poses={...APPROVED_FIELD_CAST[id].poses,transfer:{asset,sourceWidth:1280,rect:[0,0,1280,1792],anchor,glove,hand,scale:.1,containsBall:true,camera:'front'}};
}
APPROVED_FIELD_ASSETS.navyClaraThrow='assets/scene-navy-stars-mia-throw-short-hair-v1.png';
APPROVED_FIELD_CAST['navy-stars-mia'].poses.throw={asset:'navyClaraThrow',sourceWidth:1450,rect:[0,0,1450,1573],anchor:[500,1415],glove:[480,590],hand:[1280,430],scale:.114,direction:'right',camera:'front'};
// Approved October30 own Coral variants of the same LEFT-throw construction.
// The live selector still rejects targets on the opposite side of this view.
for(const [id,key,height,anchor,glove,hand]of [
 ['coral-club-emma','coralEmmaThrow',1508,[510,1325],[490,590],[1235,425]],
 ['coral-club-mia','coralMiaThrow',1507,[510,1305],[490,590],[1210,440]],
 ['coral-club-emi','coralEmiThrow',1507,[500,1330],[480,590],[1230,440]]
]){
 APPROVED_FIELD_ASSETS[key]='assets/scene-'+id+'-field-throw-10-30-v1.png';
 APPROVED_FIELD_CAST[id].poses.throw={asset:key,sourceWidth:1403,rect:[0,0,1403,height],anchor,glove,hand,scale:.12,direction:'right',camera:'front'};
}
// Two independently drawn strides viewed from behind, running toward right field.
for(const [id,asset,file,sourceWidth,scale,frames] of [
 ['navy-stars-ryan','navyRyanRunRearRight','scene-navy-stars-ryan-rear-right-v2.png',1586,.157,[
  {rect:[246,95,386,805],anchor:[391,891],glove:[289,477],hand:[601,330]},
  {rect:[1048,95,349,797],anchor:[1152,891],glove:[1321,299],hand:[1248,530]}]],
 ['coral-club-dylan','coralDylanRunRearRight','scene-coral-club-dylan-rear-right-v2.png',1774,.154,[
  {rect:[299,45,387,822],anchor:[427,859],glove:[316,370],hand:[661,273]},
  {rect:[1173,45,342,804],anchor:[1251,859],glove:[1452,235],hand:[1396,476]}]]
]){
 APPROVED_FIELD_ASSETS[asset]='assets/'+file;
 const poses=APPROVED_FIELD_CAST[id].poses;
 for(const [i,action] of ['runRearRightA','runRearRightB'].entries()){
  poses[action]={...frames[i],asset,sourceWidth,scale,camera:'rear-right'};
 }
}
export function approvedFieldPose(id,throwHand,action){
 const cast=APPROVED_FIELD_CAST[id],template=FIELD_TEMPLATES[cast?.template],pose=cast?.poses?.[action]??template?.poses[action];
 if(!cast||template.throws!==throwHand||!pose)return null;
 const asset=pose.asset??cast.asset,scale=fieldDisplayScale(asset,action,pose.scale??cast.scale,pose.asset?null:template.id);
 return{...pose,asset,sourceWidth:pose.sourceWidth??template.sourceWidth,scale,throws:template.throws,gloveHand:template.gloveHand,action};
}
export function fieldAtlasPose(id,throwHand,action){
 const cast=FIELD_REVIEW_CAST[id],template=FIELD_TEMPLATES[cast?.template];
 if(!cast||template.throws!==throwHand||!template.poses[action])return null;
 return {...template.poses[action],asset:cast.asset,sourceWidth:template.sourceWidth,throws:template.throws,gloveHand:template.gloveHand};
}
export function atlasLandmark(pose,ground,which='glove',scale=.34){
 const at=pose[which];if(!at)return null;
 return{x:ground.x+(at[0]-pose.anchor[0])*scale,y:ground.y+(at[1]-pose.anchor[1])*scale};
}
