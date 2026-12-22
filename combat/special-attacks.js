import { createCombatCommand } from "./adapter-contract.js";

const finite=(v,f=0)=>Number.isFinite(v)?v:f;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,finite(v,a)));

/**
 * Selects a renderer-free special strike from inherited capabilities.
 * The host revalidates range, life state and damage before applying it.
 */
export function createSpecialAttackCommand(actor,target,{tick=0,random=Math.random}={}){
  if(!actor||!target||actor.dead||target.dead||actor.id==null||target.id==null)return null;
  if(actor.kind!=="centipede"||target.kind!=="centipede")return null;
  if((actor.specialAttackCooldown||0)>0)return null;
  const distance=Math.hypot(finite(target.x)-finite(actor.x),finite(target.y)-finite(actor.y));
  const reach=Math.max(2,finite(actor.radius,3)+finite(target.radius,3)*1.25);
  if(distance>reach)return null;
  const traits=actor.traits||{};
  let kind=null;
  if(finite(traits.venom)>0&&random()<clamp(finite(traits.venom)*.12,0,.45))kind="venom";
  else if(finite(traits.pounce)>0&&random()<clamp(finite(traits.pounce)*.10,0,.35))kind="pounce";
  if(!kind)return null;
  const damage=Math.max(.005,finite(traits.damage,.4)*finite(traits.attack,1)*.16);
  const dx=finite(target.x)-finite(actor.x),dy=finite(target.y)-finite(actor.y),length=Math.hypot(dx,dy)||1;
  const command=createCombatCommand("special-impact",actor.id,target.id,{
    kind,damage,reach:reach+2,direction:{x:dx/length,y:dy/length},
    toxinDps:kind==="venom"?clamp(finite(traits.venom)*.006,.001,.04):0,
    toxinFrames:kind==="venom"?clamp(80+finite(traits.venom)*24,80,360):0,
    launch:kind==="pounce"?clamp(1.5+finite(traits.pounce)*.8,1.5,8):0,
    stunFrames:kind==="pounce"?clamp(5+finite(traits.pounce)*3,5,36):0
  });
  command.id=`special:${Math.floor(finite(tick))}:${actor.id}:${target.id}:${kind}`;
  return command;
}

/** Applies bounded toxin damage and expires effects on the simulation clock. */
export function advanceCombatToxins(world,dt=1){
  if(!world?.agents)return{active:0,damage:0};
  const byId=new Map(world.agents.map(a=>[String(a.id),a]));
  const step=clamp(dt,0,8);let active=0,damage=0;
  for(const target of world.agents){
    const effects=Array.isArray(target.combatToxins)?target.combatToxins:[];
    const remaining=[];
    for(const effect of effects){
      const source=byId.get(String(effect.sourceId));
      if(target.dead||effect.remaining<=0)continue;
      const amount=clamp(effect.dps,0,.04)*step;
      target.health=Math.max(0,(Number.isFinite(target.health)?target.health:1)-amount);
      target.injury=clamp((target.injury||0)+amount*.65,0,1);
      target.lastDamage=amount;
      if(source)target.lastAttacker=source.id;
      effect.remaining=Math.max(0,effect.remaining-step);
      damage+=amount;
      if(effect.remaining>0)remaining.push(effect);
    }
    target.combatToxins=remaining;
    active+=remaining.length;
    if(target.health<=0&&!target.dead){
      target.dead=true;target.deathTick=finite(world.tick);
      target.consumedBy=target.lastAttacker??null;
      target.vx=0;target.vy=0;
    }
  }
  return{active,damage};
}
