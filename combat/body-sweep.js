import { createCombatCommand } from "./adapter-contract.js";
import { locateBodyImpact } from "./hit-location.js";
const finite=(v,f=0)=>Number.isFinite(v)?v:f;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,finite(v,a)));
/** Build a directional, segment-addressed body sweep from a live contact. */
export function createSegmentSweepCommand(actor,target,{tick=0,damage=.08,reach=12}={}){
 if(!actor||!target||actor.dead||target.dead||actor.id==null||target.id==null||actor.kind!=="centipede"||target.kind!=="centipede"||!Array.isArray(target.bodySegments)||target.bodySegments.length<2||(actor.segmentSweepCooldown||0)>0)return null;
 const impact=locateBodyImpact(target,finite(actor.x),finite(actor.y)),limit=clamp(reach,1,40);
 if(impact.segmentIndex==null||impact.distance>limit)return null;
 const point=target.bodySegments[impact.segmentIndex];let dx=finite(point.x)-finite(actor.x),dy=finite(point.y)-finite(actor.y),length=Math.hypot(dx,dy);if(length<.5){dx=finite(target.x)-finite(actor.x);dy=finite(target.y)-finite(actor.y);length=Math.hypot(dx,dy)||1;}
 const command=createCombatCommand("segment-sweep",actor.id,target.id,{segmentIndex:impact.segmentIndex,segmentCount:impact.segmentCount,impactX:finite(actor.x),impactY:finite(actor.y),reach:limit,direction:{x:dx/length,y:dy/length},damage:clamp(damage,0,.35)});
 command.id="segment-sweep:"+Math.floor(finite(tick))+":"+actor.id+":"+target.id+":"+impact.segmentIndex;
 return command;
}
