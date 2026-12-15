// Explicit post-hatching developmental stages and gradual body growth.
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
export const DEVELOPMENT_STAGES=Object.freeze([
 {id:"hatchling",start:0,end:720},
 {id:"juvenile",start:720,end:1800},
 {id:"subadult",start:1800,end:3600},
 {id:"adult",start:3600,end:Infinity}
]);
export function developmentalStage(age=0){
 const value=Math.max(0,Number(age)||0);
 return DEVELOPMENT_STAGES.find(stage=>value>=stage.start&&value<stage.end)?.id||"adult";
}
export function updateDevelopment(agent,dt=1){
 if(!agent||agent.dead)return agent;
 const age=Math.max(0,Number(agent.age)||0);
 const previous=agent.developmentStage;
 const stage=developmentalStage(age);
 agent.developmentStage=stage;
 agent.developmentProgress=stage==="adult"?1:clamp((age-DEVELOPMENT_STAGES.find(item=>item.id===stage).start)/(DEVELOPMENT_STAGES.find(item=>item.id===stage).end-DEVELOPMENT_STAGES.find(item=>item.id===stage).start),0,1);
 // Hatchlings grow over the full juvenile-to-adult interval rather than reaching
 // full size almost immediately. Mature scenario organisms remain unchanged.
 if(Number.isFinite(agent.juvenileScale)||age<3600&&agent.parents){
  const target=.3+.7*clamp(age/3600,0,1);
  const current=Number.isFinite(agent.juvenileScale)?agent.juvenileScale:.3;
  const blend=clamp(Math.max(0,Number(dt)||0)*.08,0,1);
  agent.juvenileScale=current+(target-current)*blend;
 }
 if(previous&&previous!==stage)agent.developmentTransition={from:previous,to:stage,age};
 return agent;
}
