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
  return{heading:angle,thrust:Math.min(1.5,1.02+aggression*.2),mode:"pursue"};
 }
 if(retreat&&distance<preferred+15){
  return{heading:angle+Math.PI,thrust:.72,mode:"retreat"};
 }
 const radial=distance<preferred-4?-0.42:distance>preferred+3?.3:0;
 const tangent=side*(.62+Math.min(.28,manoeuvrability*.11));
 const heading=angle+Math.atan2(tangent,radial||.0001);
 return{heading,thrust:distance<preferred-7?.8:.48,mode:"circle"};
}
