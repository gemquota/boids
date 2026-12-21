// Physical combat and predator/prey resolution. Conflict intent validation is shared across motives.
import { getCombatIntent, clearCombatIntent, canEngageCombat } from "./combat.js";
import { ensureCombatVitality, centipedeArmorFactor, damageCentipedeSegment } from "./combat-physiology.js";
import { triggerCentipedeWave } from "./centipedes.js?v=20261222-centipede-wave-export";
import { decodeChromosome, encodeChromosome } from "./genome.js";
import { phenotype } from "./genetics.js";

export const MEAT_CHUNK_PHASE_DURATIONS = Object.freeze({
 fresh: 360,
 spoiled: 360,
 brown: 360
});

export function initMeatChunkState(chunk) {
 if (!chunk) return chunk;
 if (!chunk.stage) chunk.stage = "fresh";
 const dur = MEAT_CHUNK_PHASE_DURATIONS[chunk.stage] || MEAT_CHUNK_PHASE_DURATIONS.fresh;
 if (!Number.isFinite(chunk.phaseDuration) || chunk.phaseDuration <= 0) chunk.phaseDuration = dur;
 if (!Number.isFinite(chunk.phaseRemaining)) chunk.phaseRemaining = chunk.phaseDuration;
 chunk.initialMass ??= chunk.mass;
 return chunk;
}

export function activateCarnivoryGene(agent, world = null, random = Math.random, minStrength = 0.34) {
 if (!agent || agent.dead) return false;
 const current = Number(agent.traits?.carnivory) || 0;
 if (current >= 0.28) return false;
 const newCarn = clamp(Math.max(minStrength, 0.3 + random() * 0.36), 0.28, 1.0);
 const newAgg = clamp(Math.max(Number(agent.traits?.aggression) || 0.2, 0.48 + random() * 0.22), 0, 2);
 const newAtk = clamp(Math.max(Number(agent.traits?.attack) || 0.55, 0.72), 0.15, 2.5);
 const wasFrozen = Boolean(agent.traits && Object.isFrozen(agent.traits));
 const updated = { ...(agent.traits || {}), carnivory: newCarn, aggression: newAgg, attack: newAtk };
 agent.traits = wasFrozen ? Object.freeze(updated) : updated;
 agent.phenotype = phenotype(agent.traits);
 if (typeof agent.genome === "string" && agent.genome.length >= 10) {
  try {
   const genes = decodeChromosome(agent.genome);
   let hasCarn = false, hasAgg = false;
   for (let i = 0; i < genes.length; i++) {
    const g = genes[i];
    if (g.type === "trait" && g.name === "carnivory") { g.value = newCarn; hasCarn = true; }
    if (g.type === "trait" && g.name === "aggression") { g.value = newAgg; hasAgg = true; }
   }
   if (!hasCarn) genes.push({ type: "trait", locus: genes.length, name: "carnivory", value: newCarn });
   if (!hasAgg) genes.push({ type: "trait", locus: genes.length, name: "aggression", value: newAgg });
   agent.genome = encodeChromosome(genes);
  } catch {}
 }
 agent.carnivoryActivatedTick = world?.tick ?? 0;
 if (world) world.carnivoryActivations = (world.carnivoryActivations || 0) + 1;
 return true;
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const radius=a=>Math.max(2,(a.radius||a.traits?.size||3)*(a.massScale||1));
const randOf=(rng)=>rng();
export function updateCombat(world,dt=1,{random=Math.random,collisionRestitution=.42,injuryRecovery=.0016,consumeRate=.012,environmentAt=null,onChunkDisintegrate=null}={}){
 const agents=world.agents,byId=new Map(agents.map(a=>[a.id,a])),events=world.combatEvents||(world.combatEvents=[]);
 let hits=0,kills=0,consumed=0;world.detritus??=0;world.sicknessEvents??=0;world.meatChunks??=[];const cell=28,cols=Math.max(1,Math.ceil(world.width/cell)),rows=Math.max(1,Math.ceil(world.height/cell)),grid=new Map();for(const a of agents){if(a.dead)continue;const add=(x,y)=>{const key=Math.floor(x/cell)+":"+Math.floor(y/cell);if(!grid.has(key))grid.set(key,[]);grid.get(key).push(a)};add(a.x,a.y);for(const part of a.bodySegments||[])add(part.x,part.y)}const nearby=(x,y,r)=>{const out=[];for(let gy=Math.floor((y-r)/cell);gy<=Math.floor((y+r)/cell);gy++)for(let gx=Math.floor((x-r)/cell);gx<=Math.floor((x+r)/cell);gx++)for(const a of grid.get((((gx%cols)+cols)%cols)+":"+(((gy%rows)+rows)%rows))||[])out.push(a);return out};
 for(const a of agents){
  a.health??=1;a.injury??=0;a.dead??=false;a.attackCooldown=Math.max(0,(a.attackCooldown||0)-dt);
  if(a.dead){a.vx=0;a.vy=0;a.energy=0;a.rot??=0;a.sickness??=0;if(a.consumedBy!=null&&a.consumedBy!==-1){const killer=byId.get(a.consumedBy);if(killer){a.headMass??=(a.initialMass||a.mass||1)*.12;const bite=Math.min(a.mass||1,consumeRate*dt*(killer.traits?.attackSpeed||1)),headBite=Math.min(a.headMass,bite);a.headMass=Math.max(0,a.headMass-headBite);a.mass=Math.max(0,(a.mass||1)-bite);killer.acquiredMass=(killer.acquiredMass||0)+bite*.82;killer.mass=(killer.mass||1)+bite*.82;killer.massScale=Math.cbrt(killer.mass/Math.max(.01,killer.baseMass||1));killer.energy=Math.min(3,(killer.energy||0)+bite*.72);killer.health=Math.min(1,(killer.health||1)+bite*.08);consumed+=bite;if(a.kind==="centipede"&&!a.headConsumed&&a.headMass<=.0001){a.headConsumed=true;assimilateHead(killer,a);killer.headMeals=(killer.headMeals||0)+1;world.headMeals=(world.headMeals||0)+1}if(a.mass<=.015){killer.consumedMass=(killer.consumedMass||0)+(a.initialMass||1);killer.attachedPrey=null;a.consumedBy=-1}}}if(a.consumedBy==null&&a.mass>.015&&world.tick-(a.deathTick||world.tick)<900){const scavenger=nearby(a.x,a.y,radius(a)+12).find(k=>!k.dead&&k.id!==a.id&&Math.hypot(k.x-a.x,k.y-a.y)<radius(k)+radius(a)+5);if(scavenger){const bite=Math.min(a.mass,.006*dt*(scavenger.traits?.tracking||1));a.mass-=bite;scavenger.energy=Math.min(3,(scavenger.energy||0)+bite*.62);scavenger.mass=(scavenger.mass||1)+bite*.3;scavenger.massScale=Math.cbrt(scavenger.mass/Math.max(.01,scavenger.baseMass||1));consumed+=bite}}const age=Math.max(0,world.tick-(a.deathTick||world.tick));a.rot=Math.min(1,Math.max(0,(age-900)/5200));if(a.rot>0){const decay=Math.min(a.mass||0,(a.initialMass||1)*(.000025+.00011*a.rot)*dt);a.mass=Math.max(0,(a.mass||0)-decay);world.detritus+=decay;if(a.mass<=.01){a.consumedBy=-1;a.decomposed=true}}if(a.rot>.12&&random()<(.000015+a.rot*.00012)*dt){a.sickness=Math.min(1,(a.sickness||0)+.12);world.sicknessEvents++}continue}
  a.injury=Math.max(0,a.injury-injuryRecovery*dt);a.health=Math.min(1,a.health+injuryRecovery*.30*dt);a.headSenseBoost=Math.max(0,(a.headSenseBoost||0)-dt);
  if(a.kind==="centipede"&&(a.segments||1)>1&&a.energy<.16){a.starvationShedding=(a.starvationShedding||0)+dt;const interval=clamp(34+Math.max(0,a.energy)*110,34,52);if(a.starvationShedding>=interval){a.starvationShedding-=interval;dropTailSegments(world,a,1,true)}}else a.starvationShedding=Math.max(0,(a.starvationShedding||0)-dt*.5);
  for(let i=world.meatChunks.length-1;i>=0;i--){const chunk=initMeatChunkState(world.meatChunks[i]);if(Math.hypot(a.x-chunk.x,a.y-chunk.y)<=radius(a)+chunk.radius){const bite=Math.min(chunk.mass,.018*dt*(a.traits?.attackSpeed||1));const stage=chunk.stage||"fresh",nutrMult=stage==="brown"?.45:stage==="spoiled"?.72:1;chunk.mass-=bite;a.energy=Math.min(2.8,(a.energy||0)+bite*.8*nutrMult);a.mass=(a.mass||a.baseMass||1)+bite*.65*nutrMult;a.acquiredMass=(a.acquiredMass||0)+bite*.65*nutrMult;a.massScale=Math.cbrt(a.mass/Math.max(.01,a.baseMass||1));a.eatAnim=Math.max(a.eatAnim||0,.7);a.eatColor=stage==="brown"?"#c48d56":stage==="spoiled"?"#83ec6b":"#ff7d73";consumed+=bite;if((a.traits?.carnivory||0)<=.2&&bite>0){const baseChance=stage==="fresh"?.34:stage==="spoiled"?.22:.14;if(random()<baseChance)activateCarnivoryGene(a,world,random)}if((stage==="spoiled"||stage==="brown")&&bite>0){const resist=a.traits?.toxinResistance??(a.traits?.defense||1)*.5;const risk=(stage==="spoiled"?.14:.08)*Math.max(.15,1-resist*.65);if(random()<risk){a.sickness=Math.min(1,(a.sickness||0)+.08);world.sicknessEvents++}}if(chunk.mass<=.002)world.meatChunks.splice(i,1)}}
  if(a.attachedPrey!=null){const corpse=byId.get(a.attachedPrey);if(corpse?.dead){a.x=corpse.x;a.y=corpse.y;a.vx=0;a.vy=0}else a.attachedPrey=null}

  if(a.jawLatch){
   const latch=a.jawLatch,latched=byId.get(latch.targetId);
   const release=()=>{a.jawLatch=null;a.jawLatchId=null;if(latched?.jawLatch?.targetId===a.id){latched.jawLatch=null;latched.jawLatchId=null}};
   if(!latched||latched.dead||latch.remaining<=0){release()}
   else if(latch.initiator!==false){
    latch.age=(latch.age||0)+dt;
    const wrestling=latch.mode==="wrestle";
    const targetPt=wrestling?latched:(latched.bodySegments?.[Math.min((latched.bodySegments.length||1)-1,latch.segIdx||0)]||latched);
    const dx=targetPt.x-a.x,dy=targetPt.y-a.y,distance=Math.hypot(dx,dy)||.01;
    const maxStretch=radius(a)+radius(latched)+(wrestling?28:22);
    if(distance>maxStretch*1.55){release()}
    else{
     const ux=dx/distance,uy=dy/distance,mA=Math.max(.2,a.mass||1),mB=Math.max(.2,latched.mass||1),total=mA+mB;
     const targetSep=wrestling?(radius(a)+radius(latched))*.92:radius(a)*.72;
     const pull=clamp((distance-targetSep)*.06,-.35,.55)*dt;
     a.vx=(a.vx||0)+ux*pull*(mB/total);a.vy=(a.vy||0)+uy*pull*(mB/total);
     latched.vx=(latched.vx||0)-ux*pull*(mA/total);latched.vy=(latched.vy||0)-uy*pull*(mA/total);
     if(wrestling){
      const thrash=Math.sin((world.tick||0)*.65+a.id*.9)*.14;
      a.spin=(a.spin||0)+thrash*.28*dt;
      a.eatAnim=Math.max(a.eatAnim||0,.65);a.eatColor="#ff9652";
      const previous=Math.floor((latch.age-dt)/5),current=Math.floor(latch.age/5);
      if(current>previous){
       const powerA=(a.traits?.attack||1)*mA*(.65+random()*.7);
       const powerB=(latched.traits?.attack||1)*mB*(.65+random()*.7);
       const winner=powerA>=powerB?a:latched,loser=winner===a?latched:a;
       const neckIndex=Math.min(1,Math.max(0,(loser.segments||1)-1));
       strike(winner,loser,random,2.05,world.tick,world,"predation");
       loser.lastHitSegIdx=neckIndex;
       const severed=damageBody(loser,winner,loser.lastDamage||0,world);
       if(severed)markSevered(world,loser,severed,world.tick);
       if(loser.kind==="centipede"&&(loser.segments||1)>1)triggerCentipedeWave(loser,neckIndex,-uy,ux,Math.min(radius(loser)*1.35,3.2),{radius:radius(loser),force:true});
       world.combatEvents.push({x:(winner.x+loser.x)*.5,y:(winner.y+loser.y)*.5,tick:world.tick||0,motive:"predation",wrestleNeckBite:true,attackerId:winner.id,targetId:loser.id,damage:loser.lastDamage||.2,radius:Math.max(6,radius(loser)*1.25),angle:Math.atan2(loser.y-winner.y,loser.x-winner.x),severed:!!severed});
       hits++;
      }
     }
     latch.remaining-=dt;
     if(latched.jawLatch && a.id!=null && latched.jawLatch.targetId===a.id)latched.jawLatch.remaining=latch.remaining;
     else { release(); }
     if(latch.remaining<=0)release();
    }
   }else{
    // The initiator owns the shared timer. The mirrored latch is a read-only
    // participant marker; decrementing it here makes agent iteration order
    // consume the duration twice and can clear it before the initiator syncs.
   }
  }else a.jawLatchId=null;
 }
 // Spatial hash prevents an all-pairs cost as the ecosystem grows.
 const seen=new Set();
 for(const a of agents){if(a.dead)continue;const gx=Math.floor(a.x/cell),gy=Math.floor(a.y/cell);
  for(let y=gy-1;y<=gy+1;y++)for(let x=gx-1;x<=gx+1;x++)for(const b of grid.get((((x%cols)+cols)%cols)+":"+(((y%rows)+rows)%rows))||[]){
   if(a.id>=b.id)continue;const key=a.id+":"+b.id;if(seen.has(key))continue;seen.add(key);
   let dx=b.x-a.x,dy=b.y-a.y;if(dx>world.width/2)dx-=world.width;if(dx< -world.width/2)dx+=world.width;if(dy>world.height/2)dy-=world.height;if(dy< -world.height/2)dy+=world.height;let d=Math.hypot(dx,dy)||.001,min=radius(a)+radius(b);const aBodyContact=(b.bodySegments||[]).some((part,index)=>index>0&&Math.hypot(part.x-a.x,part.y-a.y)<radius(a)+radius(b)*.72),bBodyContact=(a.bodySegments||[]).some((part,index)=>index>0&&Math.hypot(part.x-b.x,part.y-b.y)<radius(b)+radius(a)*.72);if(d>=min&&(aBodyContact||bBodyContact))d=min-.001;if(d>=min)continue;
   const nx=dx/d,ny=dy/d,overlap=min-d;
   // Mass-weighted positional correction and damped elastic response.
   const ma=Math.max(.2,a.mass||1),mb=Math.max(.2,b.mass||1),sum=ma+mb;
   a.x-=nx*overlap*(mb/sum);a.y-=ny*overlap*(mb/sum);b.x+=nx*overlap*(ma/sum);b.y+=ny*overlap*(ma/sum);a.x=(a.x+world.width)%world.width;a.y=(a.y+world.height)%world.height;b.x=(b.x+world.width)%world.width;b.y=(b.y+world.height)%world.height;
   const rel=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
   if(rel<0){const impulse=-(1+collisionRestitution)*rel/(1/ma+1/mb);a.vx-=impulse*nx/ma;a.vy-=impulse*ny/ma;b.vx+=impulse*nx/mb;b.vy+=impulse*ny/mb}
   const ta=a.traits||{},tb=b.traits||{},aTarget=(a.senses||[]).some(s=>s.visible&&s.targetId===b.id),bTarget=(b.senses||[]).some(s=>s.visible&&s.targetId===a.id);
   const aAgg=ta.aggression||0,bAgg=tb.aggression||0;
   const aIntent=getCombatIntent(a,b,world.tick),bIntent=getCombatIntent(b,a,world.tick);
   const aPredation=(aTarget||aBodyContact)&&(ta.carnivory||0)>.18;
   const bPredation=(bTarget||bBodyContact)&&(tb.carnivory||0)>.18;
   if((aPredation||canEngageCombat(a,b,aIntent,world.tick))&&a.attackCooldown<=0&&!b.dead){strike(a,b,random,1,world.tick,world,aIntent?.motive||(aPredation?"bite":"defense"));const severed=damageBody(b,a,b.lastDamage||0,world);if(severed)markSevered(world,b,severed,world.tick);a.attackCooldown=(aPredation?19:14)/Math.max(.35,ta.attackSpeed||1);if(aIntent)clearCombatIntent(a,b.id);hits++}
   if((bPredation||canEngageCombat(b,a,bIntent,world.tick))&&b.attackCooldown<=0&&!a.dead){strike(b,a,random,1,world.tick,world,bIntent?.motive||(bPredation?"bite":"defense"));const severed=damageBody(a,b,a.lastDamage||0,world);if(severed)markSevered(world,a,severed,world.tick);b.attackCooldown=(bPredation?19:14)/Math.max(.35,tb.attackSpeed||1);if(bIntent)clearCombatIntent(b,a.id);hits++}
   // Head-on defensive clashes: both commit to the contact; the better attack/defence balance wins probabilistically.
   if((ta.carnivory||0)>.18&&(tb.carnivory||0)>.18&&aAgg>.55&&bAgg>.55&&((a.vx*nx+a.vy*ny)/(Math.hypot(a.vx,a.vy)||1)>.5)&&((b.vx*-nx+b.vy*-ny)/(Math.hypot(b.vx,b.vy)||1)>.5)&&randOf(random)<.22){
    const sa=(ta.attack||1)*(0.5+randOf(random))-(tb.defense||1)*.35,sb=(tb.attack||1)*(0.5+randOf(random))-(ta.defense||1)*.35;
    if(sa>sb){strike(a,b,random,.65,world.tick,world);const severed=damageBody(b,a,b.lastDamage||0,world);if(severed)markSevered(world,b,severed,world.tick)}else if(sb>sa){strike(b,a,random,.65,world.tick,world);const severed=damageBody(a,b,a.lastDamage||0,world);if(severed)markSevered(world,a,severed,world.tick)}else{strike(a,b,random,.3,world.tick,world);const severedA=damageBody(b,a,b.lastDamage||0,world);if(severedA)markSevered(world,b,severedA,world.tick);strike(b,a,random,.3,world.tick,world);const severedB=damageBody(a,b,a.lastDamage||0,world);if(severedB)markSevered(world,a,severedB,world.tick)}hits++;
   }
  }
 }
 applyConstriction(agents,world,dt,nearby);
 const corpseGrid=new Map();for(const corpse of agents){if(!corpse.dead||corpse.rot<=.12)continue;const key=Math.floor(corpse.x/cell)+":"+Math.floor(corpse.y/cell);if(!corpseGrid.has(key))corpseGrid.set(key,[]);corpseGrid.get(key).push(corpse)}const nearbyCorpse=(x,y)=>{const out=[];for(let gy=Math.floor((y-18)/cell);gy<=Math.floor((y+18)/cell);gy++)for(let gx=Math.floor((x-18)/cell);gx<=Math.floor((x+18)/cell);gx++)for(const corpse of corpseGrid.get((((gx%cols)+cols)%cols)+":"+(((gy%rows)+rows)%rows))||[])if(Math.hypot(corpse.x-x,corpse.y-y)<18)out.push(corpse);return out};const killerByTarget=new Map();for(const hunter of agents){if(hunter.dead)continue;for(const sense of hunter.senses||[])if(sense.visible)killerByTarget.set(sense.targetId,hunter)}
 for(const a of agents){if(!a.dead&&nearbyCorpse(a.x,a.y).length&&random()<.000018*dt){a.sickness=Math.min(1,(a.sickness||0)+.08);a.health=Math.max(0,(a.health||1)-.003)}if(a.sickness>.05&&!a.dead){a.health=Math.max(0,(a.health||1)-a.sickness*.00008*dt);a.energy=Math.max(0,(a.energy||0)-a.sickness*.00012*dt)}if(a.health<=0&&!a.dead){if(a.kind==="centipede"){a.segments=1;a.bodySegments=(a.bodySegments||[]).slice(0,1);a.segmentTrail=(a.segmentTrail||[]).slice(0,2)}a.dead=true;a.vx=0;a.vy=0;a.deathTick=world.tick;a.rot=0;a.sickness??=0;a.mass??=1;a.initialMass??=a.mass;a.headMass??=a.kind==="centipede"?a.initialMass*.12:0;world.deaths=(world.deaths||0)+1;kills++;const killer=killerByTarget.get(a.id)||byId.get(a.lastAttacker);if(killer){a.consumedBy=killer.id;killer.attachedPrey=a.id;killer.energy=Math.min(3,killer.energy+.28)}}}
 let mWrite=0;for(let i=0;i<world.meatChunks.length;i++){const chunk=initMeatChunkState(world.meatChunks[i]);chunk.x+=chunk.vx||0;chunk.y+=chunk.vy||0;chunk.vx=(chunk.vx||0)*.94;chunk.vy=(chunk.vy||0)*.94;chunk.age=(chunk.age||0)+dt;const chunkEnv=environmentAt?environmentAt(chunk.x,chunk.y):null;const chunkDecompMult=chunkEnv?(.78+(chunkEnv.moisture??.5)*.35+(chunkEnv.temperature??.5)*.22):1;chunk.phaseRemaining-=dt*chunkDecompMult;let disintegrated=false;while(chunk.phaseRemaining<=0){const overshoot=-chunk.phaseRemaining;if(chunk.stage==="fresh"){chunk.stage="spoiled";chunk.phaseDuration=MEAT_CHUNK_PHASE_DURATIONS.spoiled;chunk.phaseRemaining=chunk.phaseDuration-overshoot}else if(chunk.stage==="spoiled"){chunk.stage="brown";chunk.phaseDuration=MEAT_CHUNK_PHASE_DURATIONS.brown;chunk.phaseRemaining=chunk.phaseDuration-overshoot}else{chunk.phaseRemaining=0;disintegrated=true;break}}const phaseProg=1-clamp(chunk.phaseRemaining/Math.max(1,chunk.phaseDuration||360),0,1);chunk.rot=chunk.stage==="fresh"?phaseProg*.333:chunk.stage==="spoiled"?.333+phaseProg*.334:disintegrated?1:.667+phaseProg*.333;const minPreservedMass=Math.min(chunk.mass,Math.max(.004,(chunk.initialMass||chunk.mass)*.25));const passiveDecayCap=Math.max(0,chunk.mass-minPreservedMass);const chunkDecay=Math.min(passiveDecayCap,(.000018+.00005*chunk.rot)*chunkDecompMult*dt);if(chunkDecay>0){chunk.mass-=chunkDecay;world.detritus+=chunkDecay}if(!disintegrated&&chunk.mass>.002){world.meatChunks[mWrite++]=chunk}else{if(chunk.mass>0)world.detritus+=chunk.mass;if(disintegrated&&onChunkDisintegrate)onChunkDisintegrate(chunk,chunkEnv)}}world.meatChunks.length=mWrite;
 world.totalPredation=(world.totalPredation||0)+hits;world.totalKills=(world.totalKills||0)+kills;world.totalConsumed=(world.totalConsumed||0)+consumed;world.combat={hits,kills,consumed,totalPredation:world.totalPredation,totalKills:world.totalKills,population:agents.filter(a=>!a.dead).length,injured:agents.filter(a=>!a.dead&&a.injury>.05).length,biomass:agents.filter(a=>a.dead).reduce((n,a)=>n+(a.mass||0),0)};
 for(let i=events.length-1;i>=0;i--)if(world.tick-events[i].tick>24)events.splice(i,1);if(events.length>500)events.splice(0,events.length-500);
 return world.combat;
}

function applyConstriction(agents,world,dt,nearby){
 const living=agents.filter(a=>!a.dead&&a.kind==="centipede"&&(a.bodySegments||[]).length>=5);
 const active=new Set(),maxReach=Math.max(7,...living.map(a=>(a.radius||3)*2.7));
 for(const hunter of living){
  const body=hunter.bodySegments||[],candidates=new Set();
  // Query the combat spatial hash around the hunter's body instead of comparing
  // every hunter with every other organism on every simulation tick.
  for(let i=1;i<body.length;i++)for(const candidate of nearby(body[i].x,body[i].y,maxReach)){
   if(candidate!==hunter&&!candidate.dead&&candidate.kind==="centipede")candidates.add(candidate);
  }
  for(const prey of candidates){
   if((hunter.mass||1)<(prey.mass||1)*1.45||(hunter.segments||1)<(prey.segments||1)*1.2)continue;
   const reach=Math.max(7,(prey.radius||3)*2.7),bins=new Set(),angles=[];
   for(let i=1;i<body.length;i++){
    const part=body[i],dx=part.x-prey.x,dy=part.y-prey.y,d=Math.hypot(dx,dy);
    if(d<=reach){const angle=Math.atan2(dy,dx);angles.push(angle);bins.add(Math.floor((angle+Math.PI)/(Math.PI*2)*8)%8)}
   }
   if(bins.size<4)continue;
   angles.sort((a,b)=>a-b);let largestGap=0;
   for(let i=0;i<angles.length;i++){const next=i===angles.length-1?angles[0]+Math.PI*2:angles[i+1];largestGap=Math.max(largestGap,next-angles[i])}
   if(Math.PI*2-largestGap<Math.PI*1.35)continue;
   active.add(prey.id);
   if(prey.constriction?.attackerId!==hunter.id)prey.constriction={attackerId:hunter.id,ticks:0};
   prey.constriction.ticks+=dt;
   const pressure=clamp(prey.constriction.ticks/90,.15,1);
   const damage=(.00022+.00048*pressure)*dt*Math.min(1.8,(hunter.mass||1)/Math.max(.1,prey.mass||1));
   prey.health=Math.max(0,(prey.health??1)-damage);
   prey.injury=Math.min(1,(prey.injury||0)+damage*1.4);
   prey.vx=(prey.vx||0)*Math.max(.88,1-.035*pressure*dt);
   prey.vy=(prey.vy||0)*Math.max(.88,1-.035*pressure*dt);
   prey.lastAttacker=hunter.id;
   if(Math.floor(prey.constriction.ticks/20)!==Math.floor((prey.constriction.ticks-dt)/20)){
    world.combatEvents??=[];world.combatEvents.push({x:prey.x,y:prey.y,tick:world.tick,motive:"constriction",attackerId:hunter.id,targetId:prey.id,damage,radius:Math.max(5,(prey.radius||3)*1.5),angle:0,severed:false});
   }
  }
 }
 for(const prey of living)if(prey.constriction&&!active.has(prey.id))prey.constriction=null;
}
function strike(attacker,prey,random,multiplier=1,tick=0,world=null,motive="predation"){
 if(prey.kind==="centipede")ensureCombatVitality(prey);
 const at=attacker.traits||{},pt=prey.traits||{},armor=prey.kind==="centipede"?centipedeArmorFactor(prey):1+(pt.defense||1)*.55,fusionProtection=prey.fusionTopology==="7C-modular" ? 0.72 : prey.fusionTopology==="4C-serial" ? 0.76 : prey.fusionTopology==="2C-hierarchical" ? 0.78 : prey.fusionTopology==="1B-shared-trunk" ? 0.82 : prey.fusionTopology==="1A-parallel" ? 0.88 : 1,damage=Math.max(.008,(at.damage||.4)*(at.attack||1)*(attacker.attackBoostTicks>0?2:1)*multiplier*(prey.kind==="centipede"?.95:(motive==="bite"?.34:.24))*fusionProtection/(prey.kind==="centipede"?Math.max(.8,armor*.82):armor));
 if(prey.kind==="centipede"){prey.hp=Math.max(0,(prey.hp??prey.maxHp??1)-damage);prey.health=prey.hp/Math.max(.01,prey.maxHp||1)}else prey.health=Math.max(0,(prey.health??1)-damage);prey.injury=Math.min(1,(prey.injury||0)+damage*.8);prey.lastDamage=damage;prey.lastAttacker=attacker.id;
 // A strike is a real momentum exchange: the target is knocked away, the attacker
 // recoils, and an off-centre body hit adds angular velocity instead of a canned shove.
 const dx=prey.x-attacker.x,dy=prey.y-attacker.y,distance=Math.hypot(dx,dy)||1,nx=dx/distance,ny=dy/distance;
 const attackerMass=Math.max(.1,attacker.mass||1),preyMass=Math.max(.1,prey.mass||1),closing=Math.max(0,-((prey.vx||0)-(attacker.vx||0))*nx-((prey.vy||0)-(attacker.vy||0))*ny);
 const impulse=damage*(.32+Math.min(5,closing)*.16)*Math.min(attackerMass,preyMass);
 prey.vx=(prey.vx||0)+nx*impulse/preyMass;prey.vy=(prey.vy||0)+ny*impulse/preyMass;
 attacker.vx=(attacker.vx||0)-nx*impulse/attackerMass;attacker.vy=(attacker.vy||0)-ny*impulse/attackerMass;
 const segments=prey.bodySegments||[];
 const contact=segments.slice(1).reduce((best,part,index)=>{const d=Math.hypot(part.x-attacker.x,part.y-attacker.y);return !best||d<best.d?{part,d,index:index+1}:best},null);
 const hitSegIdx=contact?.index??0;
 if(contact){prey.lastHitSegIdx=hitSegIdx;const armX=contact.part.x-prey.x,armY=contact.part.y-prey.y,inertia=Math.max(.05,preyMass*Math.max(4,(prey.segments||1)*Math.pow(prey.radius||3,2))/12);prey.spin=(prey.spin||0)+(armX*(ny*impulse)-armY*(nx*impulse))/inertia}const heading=Math.atan2(prey.vy||0,prey.vx||1),side=Math.sin(Math.atan2(ny,nx)-heading);prey.spin=(prey.spin||0)+side*damage*(contact?.12:.055);

 if(prey.kind==="centipede"&&(prey.segments||1)>1){
  const preyRad=radius(prey),attackerRad=radius(attacker);
  triggerCentipedeWave(prey,hitSegIdx,nx,ny,Math.min(preyRad*1.35,.75+damage*2),{radius:preyRad,force:true});
  if(hitSegIdx>=Math.max(2,Math.floor(segments.length*.6))&&(prey.segments||1)>=6&&preyMass>=attackerMass*.65){
   triggerCentipedeWave(prey,Math.max(0,segments.length-1),-nx,-ny,Math.min(preyRad*1.35,.8+preyRad*.28),{radius:preyRad});
   attacker.vx=(attacker.vx||0)-nx*.32;attacker.vy=(attacker.vy||0)-ny*.32;
  }
  if(attacker.kind==="centipede"&&(attacker.segments||1)>1){
   triggerCentipedeWave(attacker,0,-nx,-ny,Math.min(attackerRad*1.2,.5+damage),{radius:attackerRad});
  }
 }
 if(attacker.kind==="centipede"&&prey.kind==="centipede"&&!attacker.jawLatch&&!prey.jawLatch&&hitSegIdx<=2
   &&(attacker.segments||1)>=2&&(prey.segments||1)>=2&&prey.health>0
   &&attackerMass<=preyMass*4&&preyMass<=attackerMass*4&&random()<.36){
  const duration=26+Math.round(random()*14),neck=Math.min(1,Math.max(0,(prey.segments||1)-1));
  attacker.jawLatch={targetId:prey.id,segIdx:neck,mode:"wrestle",remaining:duration,age:0,initiator:true};
  prey.jawLatch={targetId:attacker.id,segIdx:Math.min(1,Math.max(0,(attacker.segments||1)-1)),mode:"wrestle",remaining:duration,age:0,initiator:false};
  attacker.jawLatchId=prey.id;prey.jawLatchId=attacker.id;
 }else if(motive==="bite"&&attacker.kind==="centipede"&&(at.carnivory||0)>.22&&!attacker.jawLatch
   &&(prey.segments||1)>2&&prey.health>0&&attackerMass<=preyMass*3.5&&random()<.35){
  attacker.jawLatch={targetId:prey.id,segIdx:hitSegIdx,mode:"grip",remaining:16+Math.round(random()*10),age:0};
  attacker.jawLatchId=prey.id;
 }
 if(world)recordImpact(world,attacker,prey,damage,tick,motive);
 const flee=Math.max(0,(pt.flee||1)*(pt.speed||1)-at.tracking*.2);
 if(random()<clamp(.18+flee*.13,0,.78)){prey.fleeing=true;prey.vx+=(prey.x-attacker.x)*.012;prey.vy+=(prey.y-attacker.y)*.012}
 attacker.energy=Math.max(0,attacker.energy-.00035*(at.attackCost||1));attacker.lastAttack=prey.id;attacker.lastAttackTick=tick;
}

function recordImpact(world,attacker,prey,damage,tick,motive="predation"){
 const parts=prey.bodySegments||[];let point=null,best=Infinity;for(let i=1;i<parts.length;i++){const d=Math.hypot(parts[i].x-attacker.x,parts[i].y-attacker.y);if(d<best){best=d;point=parts[i]}}
 const x=point?.x??(attacker.x+prey.x)*.5,y=point?.y??(attacker.y+prey.y)*.5;world.combatEvents??=[];world.combatEvents.push({x,y,tick,motive,attackerId:attacker.id,targetId:prey.id,damage,radius:Math.max(4,(prey.radius||3)*.9),angle:Math.atan2(prey.y-attacker.y,prey.x-attacker.x),severed:false});
}
function markSevered(world,prey,count,tick){const event=[...(world.combatEvents||[])].reverse().find(e=>e.targetId===prey.id&&e.tick===tick);if(event){event.severed=true;event.segments=count;event.radius*=1.45}}
function assimilateHead(killer,prey){
 const candidates=["tracking","perception","visionRange","attack","defense","maneuverability"],key=candidates.filter(k=>Number.isFinite(prey.traits?.[k])).sort((a,b)=>(prey.traits[b]||0)-(prey.traits[a]||0))[0];
 if(key){const current=killer.traits?.[key]??1,donor=prey.traits[key],gain=Math.max(0,donor-current)*.22;if(gain>0){killer.traits[key]=Math.min(key==="attack"?2.5:key==="defense"?2.5:2.2,current+gain);killer.headTraitAssimilation=key;killer.headTraitAssimilations=(killer.headTraitAssimilations||0)+1}}
 killer.headSenseBoost=Math.max(killer.headSenseBoost||0,2400);
}
function dropTailSegments(world,prey,count=1,selfConsume=false){
 const before=Math.max(1,prey.segments||1),loss=Math.min(before-1,Math.max(1,count));if(!loss)return 0;
 const points=prey.bodySegments||[],tail=points.slice(Math.max(1,before-loss)),point=tail[0]||points[points.length-1]||{x:prey.x,y:prey.y};
 const scale=Math.max(.35,prey.juvenileScale||1),mass=Math.max(.012,(prey.baseMass||prey.mass||1)*loss*.055*scale**3);
 if(!selfConsume){world.meatChunks??=[];const keepSegs=Math.max(1,before-loss),baseAngle=Math.atan2(prey.vy||0,prey.vx||1)+Math.PI,segRadius=Math.max(2,(prey.radius||3)*.38),unitMass=mass/Math.max(1,loss);for(let i=0;i<loss;i++){const segIdx=keepSegs+i,pt=points[segIdx]||point,burstAng=baseAngle+(i-loss*.5)*.55+(i%2?.65:-.65),burstSpd=.28+(i%3)*.14,chunkMass=Math.max(.012,unitMass*(.95-.25*(segIdx/Math.max(1,before-1))));if(world.meatChunks.length>=300){const oldest=world.meatChunks[0];if(oldest){oldest.mass+=chunkMass;oldest.initialMass=(oldest.initialMass||oldest.mass)+chunkMass;oldest.radius=Math.min(8,(oldest.radius||2.5)+.18);continue}}world.meatChunks.push({id:world.nextMeatId=(world.nextMeatId||0)+1,x:pt.x+Math.cos(burstAng)*1.6,y:pt.y+Math.sin(burstAng)*1.6,vx:(prey.vx||0)*.25+Math.cos(burstAng)*burstSpd,vy:(prey.vy||0)*.25+Math.sin(burstAng)*burstSpd,mass:chunkMass,initialMass:chunkMass,radius:Math.max(1.8,segRadius*(.95-.22*(segIdx/Math.max(1,before-1)))),age:0,rot:0,stage:"fresh",phaseDuration:MEAT_CHUNK_PHASE_DURATIONS.fresh,phaseRemaining:MEAT_CHUNK_PHASE_DURATIONS.fresh,sourceId:prey.id})}}
 prey.segments=before-loss;prey.lostSegments=(prey.lostSegments||0)+loss;prey.mass=Math.max(.02,(prey.mass||prey.baseMass||1)-mass);prey.acquiredMass=Math.max(0,(prey.acquiredMass||0)-mass);const keep=Math.max(1,prey.segments);prey.segmentTrail=prey.segmentTrail?.slice(0,Math.max(2,Math.floor(prey.segmentTrail.length*keep/before)));prey.bodySegments=points.slice(0,keep);
 if(selfConsume){prey.energy=Math.min(.24,(prey.energy||0)+mass*.8);prey.selfCannibalisedMass=(prey.selfCannibalisedMass||0)+mass}return loss;
}
function damageBody(prey,attacker,damage,world){
 if(prey.kind!=="centipede"||(prey.segments||1)<=1||damage<.025)return 0;
 const result=damageCentipedeSegment(prey,damage,prey.lastHitSegIdx);
 if(result.brokenIndex<1)return 0;
 return dropTailSegments(world,prey,Math.max(1,(prey.segments||1)-result.brokenIndex));
}

export function combatSummary(agents){const living=agents.filter(a=>!a.dead),dead=agents.filter(a=>a.dead),mean=k=>living.length?living.reduce((n,a)=>n+(a.traits?.[k]||0),0)/living.length:0;return{living:living.length,dead:dead.length,injured:living.filter(a=>a.injury>.05).length,meanHealth:living.length?living.reduce((n,a)=>n+(a.health??1),0)/living.length:0,meanAttack:mean("attack"),meanDefense:mean("defense"),meanAggression:mean("aggression")}}
