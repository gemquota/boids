
const combatClamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function centipedeArmorFactor(agent){
 const defense=Math.max(.2,Number(agent?.traits?.defense)||1);
 const branch=agent?.morphology?.branch===0?1.28:agent?.morphology?.branch===5?1.16:1;
 const tier=Number(agent?.ascensionTier)||0,tierArmor=tier>=3?1.85:tier===2?1.45:tier>=1.5?1.22:1;
 return (1.65+defense*.95)*branch*tierArmor;
}
export function centipedeMaxHealth(agent){
 const segments=Math.max(1,Number(agent?.segments)||1),defense=Math.max(.2,Number(agent?.traits?.defense)||1),tier=Number(agent?.ascensionTier)||0;
 const tierMult=tier>=3?2.6:tier===2?1.85:tier>=1.5?1.4:1;
 return Math.max(2,(2.2+segments*.14)*(.85+defense*.35)*tierMult);
}
export function ensureSegmentHealth(agent){
 const count=Math.max(1,Math.min(128,Number(agent?.segments)||1));
 if(!Array.isArray(agent.segmentHealth))agent.segmentHealth=new Array(count).fill(1);
 else if(agent.segmentHealth.length<count)while(agent.segmentHealth.length<count)agent.segmentHealth.push(1);
 else if(agent.segmentHealth.length>count)agent.segmentHealth.length=count;
 return agent.segmentHealth;
}
export function ensureCombatVitality(agent){
 if(!agent||agent.kind!=="centipede")return agent;
 const maxHp=centipedeMaxHealth(agent);agent.maxHp=maxHp;
 if(!Number.isFinite(agent.hp))agent.hp=combatClamp((agent.health??1)*maxHp,0,maxHp);
 else agent.hp=combatClamp(agent.hp,0,maxHp);
 agent.health=combatClamp(agent.hp/Math.max(.01,maxHp),0,1);
 ensureSegmentHealth(agent);return agent;
}
export function damageCentipedeSegment(agent,damage,hitIndex=null){
 if(!agent||agent.kind!=="centipede"||(agent.segments||1)<=1||damage<.025)return {brokenIndex:-1,wear:0};
 const health=ensureSegmentHealth(agent),count=health.length;
 let index=Number.isInteger(hitIndex)?combatClamp(hitIndex,0,count-1):count-1;
 const headFocus=index===0?.42:1;if(index===0)index=Math.min(count-1,1);
 const frontFactor=1+(1-index/Math.max(2,count))*.9;
 const resistance=centipedeArmorFactor(agent)*frontFactor;
 const wear=Math.max(.035,(damage*1.65*headFocus)/Math.max(.9,resistance*.52));
 health[index]=Math.max(0,(health[index]??1)-wear);
 if(index>1)health[index-1]=Math.max(.05,(health[index-1]??1)-wear*.25);
 if(index+1<count)health[index+1]=Math.max(.05,(health[index+1]??1)-wear*.25);
 for(let i=1;i<count;i++)if(health[i]<=0)return {brokenIndex:i,wear};
 return {brokenIndex:-1,wear};
}
