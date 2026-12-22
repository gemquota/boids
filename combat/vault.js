import { createCombatCommand } from "./adapter-contract.js";
import { createSegmentSweepCommand } from "./body-sweep.js";
import { applyCombatCommands, createCombatHostState } from "./host-adapter.js";
const finite=(v,f=0)=>Number.isFinite(v)?v:f;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,finite(v,a)));
/** Request a short, deterministic vault toward a grounded target point. */
export function createVaultCommand(actor,{targetX,targetY,tick=0,launchSpeed=2.8,verticalSpeed=3.4,range=48}={}){
 if(!actor||actor.dead||actor.kind!=="centipede"||actor.airborne||finite(actor.vaultCooldown)>0||
    ![actor.x,actor.y,targetX,targetY].every(Number.isFinite))return null;
 const dx=targetX-actor.x,dy=targetY-actor.y,distance=Math.hypot(dx,dy);
 if(distance<2||distance>clamp(range,2,80))return null;
 const command=createCombatCommand("vault-start",actor.id,null,{
  direction:{x:dx/distance,y:dy/distance},launchSpeed:clamp(launchSpeed,.5,6),
  verticalSpeed:clamp(verticalSpeed,1,7),travelDistance:distance,range:clamp(range,2,80)
 });
 command.id="vault:"+Math.floor(finite(tick))+":"+actor.id;
 return command;
}
/** Resolve a grounded landing into a bounded radial impact. */
export function resolveVaultLanding(world,actor,{radius=18,damage=.08,knockback=2.2,stunFrames=14,sampleTerrain=null}={}){
 if(!world||!actor||!actor.landingImpactPending)return [];
 actor.landingImpactPending=false;
 const surface=typeof sampleTerrain==="function"?(sampleTerrain(actor.x,actor.y)||{}):{};
 const water=surface.water===true,moisture=clamp(surface.moisture,0,1);
 const impactScale=water ? .55 : 1-moisture*.12;
 const affected=[];
 let segmentImpactApplied=false;
 for(const target of world.agents||[]){
  if(target===actor||target.dead)continue;
  const dx=target.x-actor.x,dy=target.y-actor.y,distance=Math.hypot(dx,dy);
  const verticalGap=Math.abs(finite(target.z)-finite(actor.z));
  const verticalReach=Math.max(1,finite(actor.radius,2)+finite(target.radius,2));
  if(distance>clamp(radius,1,40)||verticalGap>verticalReach)continue;
  const scale=(1-distance/clamp(radius,1,40))*impactScale,length=distance||1;
  const force=clamp(knockback,0,6)*scale;
  target.vx=finite(target.vx)+dx/length*force;
  target.vy=finite(target.vy)+dy/length*force;
  target.combatStun=Math.max(finite(target.combatStun),clamp(stunFrames,0,60)*scale);
  target.health=Math.max(0,finite(target.health,1)-clamp(damage,0,.25)*scale);
  target.injury=clamp(finite(target.injury)+clamp(damage,0,.25)*scale*.8,0,1);
  target.lastAttacker=actor.id;
  target.lastDamage=clamp(damage,0,.25)*scale;
  let segmentImpact=null;
  if(!segmentImpactApplied&&target.kind==="centipede"&&Array.isArray(target.bodySegments)&&target.bodySegments.length>1&&actor.kind==="centipede"){
   const command=createSegmentSweepCommand(actor,target,{tick:finite(world.tick),damage:clamp(target.lastDamage*.9,.01,.25),reach:clamp(radius,1,40)});
   if(command){
    world.combatHostState ||= createCombatHostState();
    const result=applyCombatCommands(world,[command],world.combatHostState).results[0];
    if(result?.status==="applied"){segmentImpact={segmentIndex:result.segmentIndex,segmentDamage:result.segmentDamage,severed:result.severed||0};segmentImpactApplied=true;}
   }
  }
  affected.push({targetId:target.id,damage:target.lastDamage,knockback:force,verticalGap,segmentImpact,surface:{water,moisture,impactScale}});
 }
 return affected;
}
