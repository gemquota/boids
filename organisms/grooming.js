// General self-grooming maintenance. This is separate from parasite-removal grooming:
// it removes accumulated surface debris and reduces irritation, without healing wounds.
const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number.isFinite(value)?value:min));
const ACTIVE_PRIORITIES=new Set(["feeding","drinking","mating","courting","incubating","patrolling","parasitic","fleeing","hunting","attacking","fusing"]);

export function updateGrooming(world,dt=1,{environmentAt=()=>null}={}){
 const agents=world?.agents||[],step=Math.max(0,Number(dt)||0);
 world.groomingEvents??=[];
 let started=0,completed=0,active=0;
 for(const agent of agents){
  if(!agent||agent.dead)continue;
  const traits=agent.traits||{},drive=clamp(Number(traits.grooming??.45),0,1);
  const environment=environmentAt(agent)||{};
  const moisture=clamp(Number(environment.moisture??0),0,1);
  const injury=clamp(Number(agent.injury??0),0,1);
  const irritation=clamp(Number(agent.parasiteIrritation??0),0,1);
  // Wet substrate, injuries and parasite irritation create visible surface-maintenance need.
  agent.surfaceDebris=clamp((agent.surfaceDebris||0)+step*(Math.max(0,moisture-.38)*.00022+injury*.00012+irritation*.00035),0,1);
  agent.groomingNeed=clamp((agent.groomingNeed||0)+step*(Math.max(0,moisture-.38)*.00012+injury*.00008+irritation*.00022),0,1);
  agent.groomingCooldown=Math.max(0,(agent.groomingCooldown||0)-step);

  if(agent.activity==="grooming"){
   agent.groomingProgress=(agent.groomingProgress||0)+step;
   agent.vx=(agent.vx||0)*Math.pow(.9,step);
   agent.vy=(agent.vy||0)*Math.pow(.9,step);
   active++;
   if(agent.groomingProgress>=28){
    const efficiency=.7+drive*.6;
    agent.surfaceDebris=Math.max(0,agent.surfaceDebris-.42*efficiency);
    agent.groomingNeed=Math.max(0,agent.groomingNeed-.34*efficiency);
    agent.parasiteIrritation=Math.max(0,(agent.parasiteIrritation||0)-.025*efficiency);
    agent.groomingProgress=0;agent.groomingCooldown=120+ (1-drive)*100;
    agent.activity=agent.groomingPreviousActivity||null;
    agent.groomingPreviousActivity=null;
    agent.visualEvents??=[];
    agent.visualEvents.push({id:"grooming",tick:Number(world.tick)||0,strength:1});
    if(agent.visualEvents.length>24)agent.visualEvents.splice(0,agent.visualEvents.length-24);
    world.groomingEvents.push({type:"completed",organismId:agent.id,tick:Number(world.tick)||0,removed:Math.min(.42*efficiency,.42)});
    completed++;
   }
   continue;
  }
  if(agent.groomingCooldown>0||agent.groomingNeed<(.28-drive*.1)||agent.energy<.24)continue;
  if(ACTIVE_PRIORITIES.has(agent.activity)||agent.combatIntent||agent.jawLatch||agent.nestRole)continue;
  agent.groomingPreviousActivity=agent.activity==="resting"?null:agent.activity;
  agent.activity="grooming";agent.groomingProgress=0;
  started++;active++;
 }
 if(world.groomingEvents.length>200)world.groomingEvents.splice(0,world.groomingEvents.length-200);
 return{started,completed,active,events:world.groomingEvents.length};
}
