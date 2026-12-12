const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function createGauntletFruitSources(width,height){
 const insetX=width*.18,insetY=height*.22,radius=Math.max(6,Math.min(width,height)*.018);
 return[
  {id:"northwest",x:insetX,y:insetY,radius,readyAt:0,consumed:0},
  {id:"northeast",x:width-insetX,y:insetY,radius,readyAt:0,consumed:0},
  {id:"southwest",x:insetX,y:height-insetY,radius,readyAt:0,consumed:0},
  {id:"southeast",x:width-insetX,y:height-insetY,radius,readyAt:0,consumed:0},
  {id:"centre",x:width/2,y:height/2,radius,readyAt:0,consumed:0}
 ];
}
export function gauntletBehaviour(agent,agents,sources,tick=0){
 const boosted=(agent.speedBoostTicks||0)>0;
 let target=null,targetDistance=Infinity,targetKind="";
 if(!boosted)for(const source of sources||[]){if((source.readyAt||0)>tick)continue;const d=Math.hypot(source.x-agent.x,source.y-agent.y);if(d<targetDistance){target=source;targetDistance=d;targetKind="fruit"}}
 if(!target)for(const other of agents||[]){if(other===agent||other.dead||other.gauntletTeam===agent.gauntletTeam)continue;const d=Math.hypot(other.x-agent.x,other.y-agent.y);if(d<targetDistance){target=other;targetDistance=d;targetKind="opponent"}}
 if(!target){const heading=Math.atan2(agent.vy||0,agent.vx||1)+Math.sin(tick*.017+agent.id)*.2;return{turn:heading,thrust:.9}}
 const dx=target.x-agent.x,dy=target.y-agent.y,turn=Math.atan2(dy,dx);
 if(targetKind==="fruit"&&targetDistance<=(agent.radius||3)*(agent.massScale||1)+target.radius+2)return{turn,thrust:0,stop:true};
 return{turn,thrust:targetKind==="fruit"?1.35:1.5};
}
export function updateGauntletFruit(world,sources,dt=1){
 let eaten=0;
 for(const agent of world.agents||[]){
  if(agent.dead)continue;
  for(const source of sources||[]){
   if((source.readyAt||0)>world.tick)continue;
   const reach=(agent.radius||3)*(agent.massScale||1)+source.radius+2;
   if(Math.hypot(agent.x-source.x,agent.y-source.y)>reach)continue;
   agent.speedBoostTicks=Math.max(agent.speedBoostTicks||0,100);
   agent.attackBoostTicks=Math.max(agent.attackBoostTicks||0,100);
   agent.energy=Math.min(2.8,(agent.energy||0)+.45);agent.lastFruitSource=source.id;agent.fruitBuffs=(agent.fruitBuffs||0)+1;
   source.readyAt=world.tick+30;source.consumed=(source.consumed||0)+1;eaten++;break;
  }
 }
 return eaten;
}
