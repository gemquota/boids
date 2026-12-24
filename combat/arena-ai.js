/** Deterministic arena opponent steering. Returns a desired heading and thrust. */
export function chooseArenaPursuit(actor,target,tick=0){
 if(!actor||!target||actor.dead||target.dead)return null;
 const dx=(target.x||0)-(actor.x||0),dy=(target.y||0)-(actor.y||0),distance=Math.hypot(dx,dy);
 const traits=actor.traits||{},aggression=Math.max(0,Math.min(1.5,traits.aggression??.5));
 const defence=Math.max(0,Math.min(2.5,traits.defense??1));
 const manoeuvrability=Math.max(0,Math.min(2.5,traits.maneuverability??1));
 const radius=(actor.radius||3)+(target.radius||3);
 const preferred=12+radius*.42+(1-aggression)*4;
 const lowHealth=(actor.health??1)<.3;
 const retreat=lowHealth&&defence<1.1;
 const side=(Math.floor((tick||0)/72)+Math.abs(Number(actor.id)||0))%2?1:-1;
 const angle=Math.atan2(dy,dx);
 if(distance>preferred+7){
  const heading=angle,thrust=Math.min(1.5,1.02+aggression*.2);
  return{heading,thrust,mode:"pursue",telegraph:{kind:"approach",heading,intensity:Math.min(1,distance/Math.max(1,preferred*3)),expiresAt:(tick||0)+12}};
 }
 if(retreat&&distance<preferred+15){
  const heading=angle+Math.PI;
  return{heading,thrust:.72,mode:"retreat",telegraph:{kind:"retreat",heading,intensity:.8,expiresAt:(tick||0)+12}};
 }
 const radial=distance<preferred-4?-0.42:distance>preferred+3?.3:0;
 const tangent=side*(.62+Math.min(.28,manoeuvrability*.11));
 const heading=angle+Math.atan2(tangent,radial||.0001);
 return{heading,thrust:distance<preferred-7?.8:.48,mode:"circle",telegraph:{kind:"circle",heading,intensity:.55,expiresAt:(tick||0)+12}};
}

/** A short recovery cue sourced only from a confirmed combat hit. */
export function arenaCombatTelegraph(actor,target,tick=0){
 if(!actor||!target||actor.dead||target.dead||String(actor.lastAttack)!==String(target.id))return null;
 const hitTick=Number(actor.lastAttackTick);
 if(!Number.isFinite(hitTick))return null;
 const age=(Number(tick)||0)-hitTick;
 if(age<0||age>9)return null;
 const heading=Math.atan2((target.y||0)-(actor.y||0),(target.x||0)-(actor.x||0));
 return{kind:"recovery",heading,intensity:Math.max(.2,1-age/10),expiresAt:hitTick+9};
}

/** Predictive strike warning, gated by the same range/readiness conditions as live predation. */
export function arenaAttackTelegraph(actor,target,tick=0){
 if(!actor||!target||actor.dead||target.dead)return null;
 if((actor.traits?.carnivory||0)<=.18||(actor.attackCooldown||0)>0||(actor.combatStun||0)>0||actor.combatRiding||actor.combatMount||actor.combatRoll||actor.combatJawLatch||actor.grappledBy)return null;
 const dx=(target.x||0)-(actor.x||0),dy=(target.y||0)-(actor.y||0),distance=Math.hypot(dx,dy);
 const contact=(actor.radius||3)+(target.radius||3);
 const warningRange=contact+9;
 if(distance>warningRange)return null;
 const heading=Math.atan2(dy,dx);
 return{kind:"windup",heading,intensity:Math.max(.25,1-distance/(warningRange*1.35)),expiresAt:(tick||0)+6};
}


/** Player-facing parry prompt tied to the opponent's live strike cue. */
export function arenaParryPrompt(actor,target,opponentCue,tick=0){
 if(!actor||!target||actor.dead||target.dead||(actor.combatStun||0)>0||actor.burrowed)return null;
 const heading=Math.atan2((target.y||0)-(actor.y||0),(target.x||0)-(actor.x||0));
 if((target.combatStun||0)>0&&String(target.parryStunnedBy)===String(actor.id)&&(target.parryStunUntilTick??-1)>=(Number(tick)||0))return{kind:"riposte-open",heading,intensity:Math.min(1,(target.combatStun||0)/18),remainingFrames:Math.ceil(Math.min(target.combatStun,target.parryStunUntilTick-(Number(tick)||0))),expiresAt:target.parryStunUntilTick};
 const activeFrames=Math.max(0,actor.parryFrames||0);
 if(activeFrames>0){
  if(actor.parryTargetId!=null&&String(actor.parryTargetId)!==String(target.id))return null;
  return{kind:"parry-active",heading,intensity:Math.min(1,activeFrames/12),remainingFrames:Math.ceil(activeFrames),expiresAt:(Number(tick)||0)+Math.ceil(activeFrames)};
 }
 if(opponentCue?.kind!=="windup"||(opponentCue.expiresAt??-1)<=(Number(tick)||0))return null;
 return{kind:"parry-now",heading,intensity:Math.max(.25,opponentCue.intensity||.5),remainingFrames:Math.max(0,Math.ceil(opponentCue.expiresAt-(Number(tick)||0))),expiresAt:opponentCue.expiresAt};
}
