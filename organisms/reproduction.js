// Behaviour-driven sexual reproduction: mate choice, courtship, gestation and parental care.
import { requestCombatIntent } from "./combat.js";
import { createKinshipIndex } from "./kinship.js";
import { speciesSharedFitness } from "./selection.js";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const living=(a)=>a&&!a.dead;
// Capture the sire at conception so gestation is not genetically rewritten if he dies
// or his live state changes before birth. Neural genomes are immutable in the runtime.
const snapshotParent=(a)=>({id:a.id,traits:{...(a.traits||{})},genome:a.genome||"",neural:a.neural||null,fitness:a.fitness,energy:a.energy,parents:[...(a.parents||[])],morphology:a.morphology??null});
const adult=(a)=>living(a)&&a.age>=(a.traits?.maturity??1)*900&&a.age<18000*clamp(a.traits?.reproductiveLongevity??1,.5,2)&&a.energy>1.02&&(a.health??1)>.4;
const clearPair=(a,b)=>{if(a){a.matePartner=null;a.courtshipProgress=0;a.matePairTicks=0;a.reproductiveTarget=null;a.reproductiveState=null}if(b?.matePartner===a?.id){b.matePartner=null;b.courtshipProgress=0;b.matePairTicks=0;b.reproductiveTarget=null;b.reproductiveState=null}};
export function updateReproduction(world,dt=1,{maxPopulation=800,birthInterval=48,broodSize=1,random=Math.random,inheritTraits=(a)=>({...a}),inheritOrganism=()=>({}),environmentAt=null,findBirthSite=null,maxKinship=0.0625,selectionScore=null,expressTraits=null,pairingTimeout=1800,mateSearchRadius=260,enabled=true}={}){
 if(!enabled)return{births:0,pregnancies:0,courting:0};
 const agents=world.agents.filter(living),byId=new Map(agents.map(a=>[a.id,a])),kinship=createKinshipIndex(world.agents);
 let births=0;
 world.nests??=[];world.nextNestId??=1;world.nextEggId??=1;
 // Eggs incubate in persistent nests. Temperature and moisture affect development
 // and viability; hatchlings begin life attached to a parent rather than spawning apart.
 for(const nest of [...world.nests]){
  const mother=byId.get(nest.motherId),motherRecord=mother||nest.motherSnapshot,father=byId.get(nest.fatherId)||nest.fatherSnapshot;
  const livingFather=byId.get(nest.fatherId),caregiver=mother||livingFather;
  // A nest is an environmental structure, not a live-parent-owned timer. Keep
  // incubating after both parents die; the clutch can still hatch if conditions hold.
  if(!mother&&livingFather){livingFather.nestRole="incubator";livingFather.reproductiveState="incubating";livingFather.activity="incubating"}
  const environment=environmentAt?.(nest)||environmentAt?.(caregiver)||{};
  const temperature=Number(environment.temperature??.5),moisture=Number(environment.moisture??.5);
  // Parents weave a protective nest shell from local environmental resources.
  // Construction is persistent state, not a cosmetic timer, and orphaned nests retain
  // whatever shelter they had already built.
  nest.constructionProgress=clamp(Number(nest.constructionProgress??nest.coverage??0),0,1);
  const builders=[mother,livingFather].filter(parent=>parent&&!parent.dead);
  let constructionWork=0;
  for(const builder of builders){
   const care=clamp(Number(builder.traits?.parentalCare??.8),0,2),construction=clamp(Number(builder.traits?.nestConstruction??1),0,2),investment=clamp(Number(builder.traits?.reproductiveInvestment??1),.25,2);
   const energy=clamp(((Number(builder.energy)||0)-.2)/1.1,0,1);
   const roleFactor=builder.nestRole==="patroller"?.58:1;
   constructionWork+=dt*(.00072+care*.00052)*energy*roleFactor*construction*investment;
  }
  const resourceFactor=clamp(Number(environment.nutrients??.5),0,1);
  constructionWork*=.55+resourceFactor*.45;
  nest.constructionProgress=clamp(nest.constructionProgress+constructionWork,0,1);
  nest.coverage=nest.constructionProgress;
  nest.materialUnits=Math.max(Number(nest.materialUnits)||0,nest.constructionProgress*8);
  nest.constructionLayers=Math.min(5,Math.floor(nest.constructionProgress*5));
  for(const builder of builders)if(constructionWork>0)builder.energy=Math.max(0,builder.energy-constructionWork*.012*(builder.nestRole==="patroller"?.25:.75));
  nest.patrolAngle=(nest.patrolAngle||0)+dt*.035;
  // Parents actively defend viable clutches. A nearby predator or highly aggressive
  // outsider raises a short-lived alarm and gives the nearest available parent a
  // defensive combat intent; the nest itself never attacks or deals damage.
  nest.defenceCooldown=Math.max(0,(nest.defenceCooldown||0)-dt);
  const nestThreats=agents.filter(candidate=>{
   if(!candidate||candidate.dead||candidate.id===nest.motherId||candidate.id===nest.fatherId)return false;
   const predatory=Number(candidate.traits?.carnivory)||0,aggression=Number(candidate.traits?.aggression)||0;
   return (predatory>.18||aggression>.82)&&distance(candidate,nest)<=(76+nest.constructionProgress*24);
  }).sort((a,b)=>distance(a,nest)-distance(b,nest));
  if(nestThreats.length&&nest.defenceCooldown<=0){
   const threat=nestThreats[0],guardians=[mother,livingFather].filter(parent=>parent&&!parent.dead&&parent.energy>.28)
    .sort((a,b)=>distance(a,nest)-distance(b,nest));
   const defender=guardians[0];
   if(defender&&requestCombatIntent(defender,threat,"defense",world.tick,72)){
    nest.alert=true;nest.alertUntil=(world.tick||0)+72;nest.threatId=threat.id;
    defender.nestDefending=true;defender.nestThreatId=threat.id;
    defender.reproductiveState="defending";defender.activity="defending-nest";
    defender.energy=Math.max(0,defender.energy-.006*dt);
    nest.defenceCooldown=36;
    world.nestDefenceEvents=(world.nestDefenceEvents||0)+1;
   }
  }else if(!nestThreats.length){
   nest.alert=false;nest.threatId=null;
   for(const parent of [mother,livingFather])if(parent?.nestDefending){
    parent.nestDefending=false;parent.nestThreatId=null;
    if(parent.nestRole==="incubator"){parent.reproductiveState="incubating";parent.activity="incubating"}
    else if(parent.nestRole==="patroller"){parent.reproductiveState="patrolling";parent.activity="patrolling"}
   }
  }
  for(const egg of [...nest.eggs]){
   const rawStress=Math.max(0,.28-temperature)+Math.max(0,.24-moisture);
   const shelter=clamp(nest.coverage??nest.constructionProgress??0,0,1);
   const defence=clamp(((Number(mother?.traits?.nestDefence)||0)+(Number(livingFather?.traits?.nestDefence)||0))*.25,0,1);const protection=clamp(((Number(motherRecord?.traits?.eggProtection)||0)+(Number(father?.traits?.eggProtection)||0))*.25,0,1);const shellProtection=clamp(((Number(motherRecord?.traits?.eggshellThickness??1)+Number(father?.traits?.eggshellThickness??1))*.25)-.2,0,.8);const stress=rawStress*(1-shelter*(.35+defence*.25))*(1-protection*.2)*(1-shellProtection*.18);
   // Harsh conditions drain viability and slow development. An egg that loses
   // viability is removed immediately rather than remaining dormant forever.
   egg.viability=Math.max(0,(egg.viability??1)-stress*.004*dt);
   if(egg.viability<.12){nest.eggs=nest.eggs.filter(item=>item!==egg);world.failedEggs=(world.failedEggs||0)+1;continue}
   egg.incubationAge=(egg.incubationAge||0)+dt*clamp(1-stress*1.6,0,1.15);
   if(egg.incubationAge<egg.incubationDuration)continue;
   const site={x:nest.x+(random()-.5)*8,y:nest.y+(random()-.5)*8};
   const inherited=inheritOrganism(motherRecord||caregiver,father||caregiver)||{};
   const baseTraits=inheritTraits((motherRecord||caregiver).traits||{},father?.traits||(motherRecord||caregiver).traits||{});
   const traits=expressTraits?expressTraits(inherited.genome,baseTraits,{temperature:clamp(temperature*2-1,-1,1),light:clamp((Number(environment.daylight)||0)*2-1,-1,1),moisture:clamp(moisture*2-1,-1,1),nutrients:clamp((Number(environment.nutrients??environment.food)||0)*2-1,-1,1),stress:clamp(Number(caregiver?.stress??caregiver?.coldStress??0),-1,1),development:-1}):baseTraits;
   const carrier=mother||livingFather||null;
   const sex=random()<.5?"female":"male";const independence=clamp(Number(traits.juvenileIndependence??1),0,2);const child={...(carrier||{}),...inherited,id:world.nextId++,x:site.x,y:site.y,vx:(carrier?.vx||0)*.2,vy:(carrier?.vy||0)*.2,energy:.55,age:0,traits,parents:[nest.motherId,nest.fatherId],motherId:nest.motherId,fatherId:nest.fatherId,inbreedingCoefficient:nest.inbreedingCoefficient,sex,pregnancy:null,matePartner:null,courtshipProgress:0,reproductiveTarget:null,reproductiveState:carrier?"infant":"juvenile",reproductiveCooldown:0,careUntil:1200/clamp(.5+independence*.5,.5,2),juvenileGrowthRate:clamp(Number(traits.juvenileGrowth??1),.5,2),broodId:nest.id,broodCohesion:clamp(Number(traits.broodCohesion??.5),0,2),sexExpression:1+(sex==="male"?1:-1)*(clamp(Number(traits.sexualDimorphism??.5),0,2)-.5)*.12,juvenileScale:.3,massScale:.3,bornInitialized:false,infantStage:!!carrier,infantCarrierId:carrier?.id??null,infantUntil:720*clamp(Number(traits.infantAttachment??1),.25,2),nestId:null,nestRole:null,nestingPose:false,activity:carrier?"riding":null,activityTarget:null,activityNodeTarget:null};
   world.agents.push(child);births++;world.births=(world.births||0)+1;nest.eggs=nest.eggs.filter(item=>item!==egg);
  }
  const activeEggs=nest.eggs.length;
  if(!activeEggs){
   for(const id of [nest.motherId,nest.fatherId]){const parent=byId.get(id);if(parent&&parent.nestId===nest.id){parent.nestId=null;parent.nestRole=null;parent.nestingPose=false;parent.activity=null;parent.reproductiveState="parent"}}
   world.nests=world.nests.filter(item=>item!==nest);
  }
 }
 // Infant centipedes cling to the maternal dorsum, then detach as their bodies grow.
 for(const infant of agents){
  if(!infant.infantStage)continue;
  let carrier=byId.get(infant.infantCarrierId);
  if(!carrier){
   // Transfer a back-rider to the surviving parent before releasing it.
   carrier=[infant.motherId,infant.fatherId].map(id=>byId.get(id)).find(living)||null;
   if(carrier)infant.infantCarrierId=carrier.id;
  }
  if(!carrier||infant.age>=(infant.infantUntil??720)){
   infant.infantStage=false;infant.infantCarrierId=null;infant.activity=null;infant.reproductiveState="juvenile";continue;
  }
  const body=carrier.bodySegments||[],anchor=body[Math.min(3,Math.max(1,body.length-1))]||carrier;
  const side=infant.id%2?1:-1,heading=Math.atan2(carrier.vy||0,carrier.vx||1),offset=side*(carrier.radius||3)*.55;
  infant.x=anchor.x-Math.sin(heading)*offset;infant.y=anchor.y+Math.cos(heading)*offset;
  infant.vx=carrier.vx||0;infant.vy=carrier.vy||0;infant.activity="riding";
 }
 // Gestation progresses independently of the mating search. Developing offspring cost energy.
 for(const mother of agents){
  if(!mother.pregnancy)continue;
  const pregnancy=mother.pregnancy;
  mother.energy-=.00018*dt;
  pregnancy.remaining-=dt;
  mother.reproductiveState="gestating";
  const livingFather=byId.get(pregnancy.fatherId);
  const father=pregnancy.fatherSnapshot||livingFather;
  if(pregnancy.remaining>0)continue;
  if(mother.energy<.3){mother.pregnancy=null;mother.reproductiveState=null;mother.reproductiveCooldown=900;continue}
  const count=Math.max(1,Math.min(12,pregnancy.clutchSize||1));
  const birthSite=findBirthSite?.(mother,random);
  const nestX=Number.isFinite(birthSite?.x)?birthSite.x:mother.x,nestY=Number.isFinite(birthSite?.y)?birthSite.y:mother.y;
  const nest={id:world.nextNestId++,x:nestX,y:nestY,motherId:mother.id,motherSnapshot:snapshotParent(mother),fatherId:pregnancy.fatherId,fatherSnapshot:father,inbreedingCoefficient:pregnancy.inbreedingCoefficient??kinship.coefficient(mother,father||mother),createdAt:world.tick||0,patrolAngle:0,constructionProgress:0,coverage:0,materialUnits:0,constructionLayers:0,eggs:Array.from({length:count},()=>{const eggSize=clamp(Number(mother.traits?.eggSize??1),.5,2),shell=clamp(Number(mother.traits?.eggshellThickness??1),.4,2),sync=clamp(Number(mother.traits?.broodSynchrony??.5),0,1),spread=(random()-.5)*180*(1-sync);return{id:world.nextEggId++,size:eggSize,shellThickness:shell,incubationAge:0,incubationDuration:clamp((360+random()*180+spread)*Math.sqrt(eggSize)*(.8+.2*shell),180,900),viability:1}})};
  world.nests.push(nest);mother.nestId=nest.id;mother.nestRole="incubator";mother.reproductiveState="incubating";mother.activity="incubating";
  if(livingFather){livingFather.nestId=nest.id;livingFather.nestRole="patroller";livingFather.reproductiveState="patrolling";livingFather.activity="patrolling"}
  mother.energy=Math.max(0,mother.energy-.12);mother.pregnancy=null;
  const recoveryRate=Math.max(.35,Number(mother.traits?.fertility??1));mother.reproductiveCooldown=(birthInterval*45.833333)/recoveryRate;
  if(livingFather)livingFather.reproductiveCooldown=(birthInterval*45.833333)/Math.max(.35,Number(livingFather.traits?.fertility??1));
 }
 const current=world.agents.filter(living),currentById=new Map(current.map(a=>[a.id,a]));
 // Mate discovery is spatially bounded. Preserve world-array order within each query so
 // seeded tie-breaking remains reproducible when the index is enabled.
 const mateRadius=Math.max(1,Number(mateSearchRadius)||260),mateCellSize=Math.max(32,mateRadius),mateGrid=new Map(),mateOrder=new Map(),mateCellReach=Math.ceil(mateRadius/mateCellSize);
 for(let i=0;i<current.length;i++){
  const agent=current[i],gx=Math.floor(agent.x/mateCellSize),gy=Math.floor(agent.y/mateCellSize),key=gx+":"+gy;
  mateOrder.set(agent.id,i);if(!mateGrid.has(key))mateGrid.set(key,[]);mateGrid.get(key).push(agent);
 }
 const mateCandidates=(agent)=>{
  const gx=Math.floor(agent.x/mateCellSize),gy=Math.floor(agent.y/mateCellSize),found=[];
  for(let y=gy-mateCellReach;y<=gy+mateCellReach;y++)for(let x=gx-mateCellReach;x<=gx+mateCellReach;x++)for(const candidate of mateGrid.get(x+":"+y)||[])found.push(candidate);
  found.sort((a,b)=>mateOrder.get(a.id)-mateOrder.get(b.id));return found;
 };
 for(const agent of current)agent.matingConflictCooldown=Math.max(0,(agent.matingConflictCooldown||0)-dt);
 // Young organisms receive a small, explicit energy subsidy from nearby parents.
 for(const child of current){
  if(!(child.age<(child.careUntil??0))||!child.parents)continue;
  const caregivers=child.parents.map(id=>currentById.get(id)).filter(p=>p&&distance(p,child)<105&&p.energy>.45);
  if(caregivers.length){const careDrive=caregivers.reduce((n,p)=>n+(p.traits?.parentalCare??.8)*(p.traits?.offspringRecognition??.5)*2,0)/caregivers.length;const care=Math.min(.00022*dt*clamp(careDrive,0,2),caregivers.reduce((n,p)=>n+Math.max(0,p.energy-.4)*.00008*dt*clamp(p.traits?.parentalCare??.8,0,2),0));child.energy=Math.min(1.5,child.energy+care);for(const p of caregivers)p.energy-=care/caregivers.length*.35;child.parentalCare=clamp((child.parentalCare||0)+.001*dt,0,1)}
  else child.parentalCare=Math.max(0,(child.parentalCare||0)-.0007*dt);
 }
 // Expire invalid pairings and find nearby, unrelated, opposite-sex partners.
 for(const a of current){
  a.reproductiveCooldown=Math.max(0,(a.reproductiveCooldown||0)-dt);
  if(a.pregnancy||a.nestId!=null||a.infantStage)continue;
  if(!adult(a)||a.reproductiveCooldown>0){if(a.matePartner!=null)clearPair(a,currentById.get(a.matePartner));continue}
  const partner=currentById.get(a.matePartner);
  if(partner&&(!adult(partner)||partner.sex===a.sex||partner.pregnancy||partner.matePartner!==a.id)){clearPair(a,partner)}
  if(a.matePartner!=null)continue;
  let best=null,bestScore=-Infinity;
  for(const b of mateCandidates(a)){
   if(b===a||b.matePartner!=null||b.pregnancy||b.sex===a.sex||!adult(b)||b.reproductiveCooldown>0)continue;
   if(a.parents?.includes(b.id)||b.parents?.includes(a.id)||(a.parents||[]).some(id=>(b.parents||[]).includes(id)))continue;
   if(kinship.coefficient(a,b)>=maxKinship){world.kinshipRejections=(world.kinshipRejections||0)+1;continue;}
   const d=distance(a,b);if(d>mateRadius)continue;
   const climateA=environmentAt?.(a),climateB=environmentAt?.(b);if((a.traits?.seasonality??0)>.5&&(climateA?.temperature??1)<.38)continue;if((b.traits?.seasonality??0)>.5&&(climateB?.temperature??1)<.38)continue;const attraction=(a.traits?.sexDrive??1)*(b.traits?.sexDrive??1)*(b.traits?.fertility??1);const compatibilityTraits=["size","speed","metabolism","bodyLength","bodyWidth","segmentCount"];const divergence=compatibilityTraits.reduce((sum,key)=>sum+Math.abs(Math.log(Math.max(.1,Number(a.traits?.[key]??1))/Math.max(.1,Number(b.traits?.[key]??1)))),0)/compatibilityTraits.length;const compatibility=clamp(1-divergence*.35,0,1);const compatibilityPreference=clamp(Number(a.traits?.geneticCompatibility??1),0,2)*clamp(Number(a.traits?.mateSelectivity??.5),0,2);const diversityPreference=clamp(Number(a.traits?.geneticDiversityPreference??.5),0,2);
   const sharedFitness=selectionScore?Math.max(0,Number(selectionScore(b))||0):(world.speciesState?speciesSharedFitness(b,world.speciesState,{models:["natural"]}):1);const score=attraction*sharedFitness/(1+d/70)*(1+compatibilityPreference*(compatibility-.5)+diversityPreference*(1-compatibility)*.25)+(random()-.5)*.04;
   if(score>bestScore){best=b;bestScore=score}
  }
  if(best){a.matePartner=best.id;best.matePartner=a.id;a.courtshipProgress=0;best.courtshipProgress=0;a.matePairTicks=0;best.matePairTicks=0;a.reproductiveState="seeking";best.reproductiveState="seeking"}
 }
 // Partners approach and court. Mating requires sustained close contact, not a timer that births organisms.
 for(const a of current){
  if(a.matePartner==null||a.pregnancy||a.id>a.matePartner)continue;
  const b=currentById.get(a.matePartner);if(!b||b.matePartner!==a.id)continue;
  const d=distance(a,b);
  a.matePairTicks=(a.matePairTicks||0)+dt;b.matePairTicks=a.matePairTicks;
  if(a.matePairTicks>pairingTimeout){clearPair(a,b);continue}
  // A nearby same-sex rival can contest access to an actively courting partner.
  // Conflict is explicit and time-bounded; it does not change mate eligibility or imply predation.
  if(d<=42&&a.matingConflictCooldown<=0){
   const rival=current.find(candidate=>candidate.id!==a.id&&candidate.id!==b.id&&candidate.sex===a.sex&&!candidate.pregnancy&&candidate.matePartner==null&&adult(candidate)&&candidate.matingConflictCooldown<=0&&(Number(candidate.traits?.aggression)||0)>.48&&(Number(a.traits?.aggression)||0)>.48&&distance(candidate,a)<34&&distance(candidate,b)<48);
   if(rival){
    requestCombatIntent(rival,a,"mating",world.tick,36);
    if((Number(a.traits?.aggression)||0)>.62)requestCombatIntent(a,rival,"mating",world.tick,36);
    rival.matingConflictCooldown=90;a.matingConflictCooldown=90;
   }
  }
  if(d>22){a.reproductiveTarget=b.id;b.reproductiveTarget=a.id;a.reproductiveState="courtship";b.reproductiveState="courtship";a.courtshipProgress=Math.max(0,(a.courtshipProgress||0)-dt*.15);b.courtshipProgress=a.courtshipProgress;continue}
  a.reproductiveTarget=null;b.reproductiveTarget=null;
  const courtshipDuration=180/Math.max(.4,((a.traits?.courtship??1)+(b.traits?.courtship??1))*.5);const progress=Math.min(courtshipDuration,(Math.min(a.courtshipProgress||0,b.courtshipProgress||0)+dt));
  a.courtshipProgress=progress;b.courtshipProgress=progress;a.reproductiveState="courting";b.reproductiveState="courting";
  if(progress<courtshipDuration)continue;
  const mother=a.sex==="female"?a:b,father=mother===a?b:a;
  if(mother.pregnancy||father.pregnancy||mother.energy<.5||father.energy<.5){clearPair(a,b);continue}
  const fertility=(Number(mother.traits?.fertility??1)+Number(father.traits?.fertility??1))*.5;
  const gestationScale=clamp(mother.traits?.gestation??1,.5,2);const fertilisation=clamp((Number(mother.traits?.fertilisationEfficiency??1)+Number(father.traits?.fertilisationEfficiency??1))*.5,.1,2);if(random()>clamp(fertilisation,0,1)){mother.reproductiveCooldown=90;father.reproductiveCooldown=90;clearPair(a,b);continue}
  const clutchSize=Math.round(clamp(broodSize*(Number(mother.traits?.clutchSize??1.35)/1.35),1,12));
  mother.energy-=.13*clamp(Number(mother.traits?.reproductiveInvestment??1),.25,2);father.energy-=.09*clamp(Number(father.traits?.reproductiveInvestment??1),.25,2);
  mother.pregnancy={fatherId:father.id,fatherSnapshot:snapshotParent(father),inbreedingCoefficient:kinship.coefficient(mother,father),remaining:Math.max(240,900*gestationScale/Math.max(.65,fertility*.5+.5)),clutchSize};
  mother.reproductiveState="gestating";father.reproductiveState="mated";
  mother.matePartner=null;father.matePartner=null;mother.reproductiveTarget=null;father.reproductiveTarget=null;
  mother.courtshipProgress=0;father.courtshipProgress=0;mother.matePairTicks=0;father.matePairTicks=0;const breedingRate=Math.max(.35,(Number(mother.traits?.fertility??1)+Number(father.traits?.fertility??1))*.5);mother.reproductiveCooldown=(birthInterval*37.5)/breedingRate;father.reproductiveCooldown=(birthInterval*37.5)/breedingRate;
 }
 const courting=current.filter(a=>a.reproductiveState==="seeking"||a.reproductiveState==="courtship"||a.reproductiveState==="courting").length;
 return{births,pregnancies:current.filter(a=>a.pregnancy).length,courting};
}
