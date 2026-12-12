const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const TICKS_PER_SECOND=20;
const EAT_TICKS=5*TICKS_PER_SECOND;
const RESPAWN_TICKS=10*TICKS_PER_SECOND;

export function createGauntletFruitSources(width,height){
 const insetX=width*.18,insetY=height*.22,radius=Math.max(3,Math.min(width,height)*.018);
 return[
  {id:"northwest",x:insetX,y:insetY,radius,readyAt:0,consumed:0,eaterId:null,eatingTicks:0},
  {id:"northeast",x:width-insetX,y:insetY,radius,readyAt:0,consumed:0,eaterId:null,eatingTicks:0},
  {id:"southwest",x:insetX,y:height-insetY,radius,readyAt:0,consumed:0,eaterId:null,eatingTicks:0},
  {id:"southeast",x:width-insetX,y:height-insetY,radius,readyAt:0,consumed:0,eaterId:null,eatingTicks:0},
  {id:"centre",x:width/2,y:height/2,radius,readyAt:0,consumed:0,eaterId:null,eatingTicks:0}
 ];
}

export function gauntletBehaviour(agent,agents,sources,tick=0){
 const boosted=(agent.speedBoostTicks||0)>0;
 let target=null,targetDistance=Infinity,targetKind="";
 if(!boosted)for(const source of sources||[]){
  if((source.readyAt||0)>tick||source.eaterId!=null&&source.eaterId!==agent.id)continue;
  const d=Math.hypot(source.x-agent.x,source.y-agent.y);
  if(d<targetDistance){target=source;targetDistance=d;targetKind="fruit"}
 }
 if(!target)for(const other of agents||[]){if(other===agent||other.dead||other.gauntletTeam===agent.gauntletTeam)continue;const d=Math.hypot(other.x-agent.x,other.y-agent.y);if(d<targetDistance){target=other;targetDistance=d;targetKind="opponent"}}
 if(!target){const heading=Math.atan2(agent.vy||0,agent.vx||1)+Math.sin(tick*.017+agent.id)*.2;return{turn:heading,thrust:.225}}
 const dx=target.x-agent.x,dy=target.y-agent.y,turn=Math.atan2(dy,dx);
 if(targetKind==="fruit"&&targetDistance<=(agent.radius||3)*(agent.massScale||1)+target.radius)return{turn,thrust:0,stop:true}
 return{turn,thrust:targetKind==="fruit"?.3375:.375};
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
