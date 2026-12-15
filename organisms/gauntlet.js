import { evaluateNetwork } from "./neural.js";
import { requestCombatIntent } from "./combat.js";
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const TICKS_PER_SECOND=20;
const EAT_TICKS=5*TICKS_PER_SECOND;
const RESPAWN_TICKS=10*TICKS_PER_SECOND;

export function createGauntletFruitSources(width,height){
 const insetX=width*.075,insetY=height*.075,radius=Math.max(.5,Math.min(width,height)*.018);
 return[
  {id:"northwest",x:insetX,y:insetY,radius,readyAt:0,consumed:0,eaterId:null,eatingTicks:0},
  {id:"northeast",x:width-insetX,y:insetY,radius,readyAt:0,consumed:0,eaterId:null,eatingTicks:0},
  {id:"southwest",x:insetX,y:height-insetY,radius,readyAt:0,consumed:0,eaterId:null,eatingTicks:0},
  {id:"southeast",x:width-insetX,y:height-insetY,radius,readyAt:0,consumed:0,eaterId:null,eatingTicks:0},
  {id:"centre",x:width/2,y:height/2,radius,readyAt:0,consumed:0,eaterId:null,eatingTicks:0}
 ];
}

export function gauntletBehaviour(agent,agents,sources,tick=0,agentIndex=null){
 const byId=id=>agentIndex?.get(id)??(agents||[]).find(a=>a.id===id);
 const boosted=(agent.speedBoostTicks||0)>0,terrainScale=agent.gauntletSticky?.25:1;
 const senses=agent.senses||[],rays=[0,2,4,6],input=[];
 for(const i of rays){const s=senses[i]||{};input.push(s.confidence||0,s.visible?1:0,clamp((s.distance||0)/220,0,1),clamp((s.bearing||0)/Math.PI,-1,1),clamp((s.vx||0)/2,-1,1),clamp((s.vy||0)/2,-1,1),clamp((s.size||0)/18,0,1),s.kind==="plant"?1:0)}
 input.push(agent.energy??0,agent.health??1,agent.injury??0,clamp(Math.hypot(agent.vx||0,agent.vy||0)/2,0,1),...(agent.antennaInputs||[0,0,0,0]));
 let neural=[.5,.55,.5,.25,.5];try{if(agent.neural?.nodes?.length)neural=evaluateNetwork(agent.neural,input)}catch{}
 let target=null,targetDistance=Infinity,targetKind="";
 const visible=senses.filter(s=>s.visible&&s.targetId!=null&&s.kind!=="plant");
 for(const sense of visible){const other=byId(sense.targetId);if(!other||other.dead||other.id===agent.gauntletPartnerId||other.hiddenInGrass&&sense.distance>16)continue;
  const score=(sense.distance||999)*(0.82+Math.max(0,other.health??1)*.28)/(1+Math.max(0,(other.mass||1)/(agent.mass||1)-1)*.08);
  if(score<targetDistance){target=other;targetDistance=score;targetKind="opponent"}
 }
 // Duo partners share target selection so both can pressure the same opponent.
 const partner=byId(agent.gauntletPartnerId);
 if(partner&&!partner.dead&&partner.gauntletDuo===agent.gauntletDuo&&partner.gauntletTargetId!=null){
  const shared=byId(partner.gauntletTargetId);
  if(shared&&!shared.dead&&shared.id!==agent.id&&shared.id!==agent.gauntletPartnerId){const d=Math.hypot(shared.x-agent.x,shared.y-agent.y);if(d<targetDistance*1.35||!target){target=shared;targetDistance=d;targetKind="opponent"}}
 }
 if(targetKind==="opponent")agent.gauntletTargetId=target.id;
 // If no enemy is available, stay near the assigned partner instead of wandering off alone.
 if(!target&&partner){const d=Math.hypot(partner.x-agent.x,partner.y-agent.y);if(d>18){return{turn:Math.atan2(partner.y-agent.y,partner.x-agent.x),thrust:Math.min(.7,(d-12)/24)}}}
 // A bounded local fallback prevents blind milling before the first vision refresh.
 if(!target)for(const other of agents||[]){if(other===agent||other.dead||other.id===agent.gauntletPartnerId||other.hiddenInGrass)continue;const d=Math.hypot(other.x-agent.x,other.y-agent.y);if(d<targetDistance){target=other;targetDistance=d;targetKind="opponent"}}
 const lowEnergy=(agent.energy||0)<.7;
 if(lowEnergy&&!boosted){let fruit=null,best=Infinity;for(const source of sources||[]){if((source.readyAt||0)>tick||source.eaterId!=null&&source.eaterId!==agent.id)continue;const d=Math.hypot(source.x-agent.x,source.y-agent.y);if(d<best){best=d;fruit=source}}if(fruit&&(!target||best<targetDistance*.8)){target=fruit;targetDistance=best;targetKind="fruit"}}
 if(!target){const heading=Math.atan2(agent.vy||0,agent.vx||1);return{turn:heading,thrust:(.35+neural[1]*.7)*terrainScale}}
 const dx=target.x-agent.x,dy=target.y-agent.y,angle=Math.atan2(dy,dx);
 if(targetKind==="fruit"){if(targetDistance<=(agent.radius||3)*(agent.massScale||1)+target.radius)return{turn:angle,thrust:0,stop:true};return{turn:angle+(neural[0]-.5)*.22,thrust:(.7+neural[1]*.6)*terrainScale}}
 const distance=Math.hypot(dx,dy),health=agent.health??1,targetHealth=target.health??1;
 const retreat=health<.28&&targetHealth>health*1.4&&neural[3]>.55;
 const flankSide=agent.id%2?1:-1,flankDistance=Math.min(Math.max(1.5,(target.radius||3)*.45),distance*.12);
 const aimX=target.x-Math.sin(angle)*flankDistance*flankSide,aimY=target.y+Math.cos(angle)*flankDistance*flankSide;
 const turn=retreat?Math.atan2(agent.y-target.y,agent.x-target.x):Math.atan2(aimY-agent.y,aimX-agent.x);
 if(distance<Math.max(28,(agent.radius||3)*5)&&neural[2]>.32)requestCombatIntent(agent,target,"predation",tick,36);
 const thrust=(retreat?1.05:boosted?1.5:.55+neural[1]*.9)*terrainScale;
 return{turn,thrust};
}

/**
 * Fruit is head-fed: the organism's head must remain in direct contact for
 * five seconds. Combat during that interval cancels the meal without consuming
 * the fruit or starting its respawn clock.
 */
export function updateGauntletFruit(world,sources,dt=1){
 let eaten=0;
 const events=(world.combatEvents||[]).filter(event=>event.tick===world.tick);
 const interrupted=new Set();
 for(const event of events){if(event.attackerId!=null)interrupted.add(event.attackerId);if(event.targetId!=null)interrupted.add(event.targetId)}
 for(const source of sources||[]){
  if(source.eaterId!=null){
   const eater=world.agents.find(agent=>agent.id===source.eaterId&&!agent.dead);
   if(!eater||interrupted.has(eater.id)){
    if(eater){eater.fruitEatingTicks=0;eater.fruitEatingSource=null}
    source.eaterId=null;source.eatingTicks=0;
    continue;
   }
   const headDistance=Math.hypot(eater.x-source.x,eater.y-source.y);
   if(headDistance>(eater.radius||3)*(eater.massScale||1)+source.radius){
    eater.fruitEatingTicks=0;eater.fruitEatingSource=null;source.eaterId=null;source.eatingTicks=0;
    continue;
   }
   source.eatingTicks+=dt;eater.fruitEatingTicks=source.eatingTicks;
   if(source.eatingTicks>=EAT_TICKS){
    eater.speedBoostTicks=Math.max(eater.speedBoostTicks||0,100);
    eater.attackBoostTicks=Math.max(eater.attackBoostTicks||0,100);
    eater.energy=Math.min(2.8,(eater.energy||0)+.45);eater.lastFruitSource=source.id;eater.fruitBuffs=(eater.fruitBuffs||0)+1;
    eater.fruitEatingTicks=0;eater.fruitEatingSource=null;
    source.eaterId=null;source.eatingTicks=0;source.readyAt=world.tick+RESPAWN_TICKS;source.consumed=(source.consumed||0)+1;eaten++;
   }
  }
 }
 for(const agent of world.agents||[]){
  if(agent.dead||agent.fruitEatingSource!=null)continue;
  if(interrupted.has(agent.id))continue;
  for(const source of sources||[]){
   if((source.readyAt||0)>world.tick||source.eaterId!=null)continue;
   // Head position is agent.x/y. Body-segment contact does not count.
   const reach=(agent.radius||3)*(agent.massScale||1)+source.radius;
   if(Math.hypot(agent.x-source.x,agent.y-source.y)>reach)continue;
   source.eaterId=agent.id;source.eatingTicks=0;agent.fruitEatingSource=source.id;agent.fruitEatingTicks=0;
   break;
  }
 }
 return eaten;
}
