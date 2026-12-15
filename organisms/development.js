// Explicit post-hatching developmental stages and gradual body growth.
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
export const DEVELOPMENT_STAGES=Object.freeze([
 {id:"hatchling",start:0,end:720},
 {id:"juvenile",start:720,end:1800},
 {id:"subadult",start:1800,end:3600},
 {id:"adult",label:"Adult",start:3600,end:7200},
 {id:"greater",label:"Greater",start:7200,end:12000},
 {id:"elder",label:"Elder",start:12000,end:18000},
 {id:"ancient",label:"Ancient",start:18000,end:Infinity}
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
 const stageDefinition=DEVELOPMENT_STAGES.find(item=>item.id===stage);
 agent.developmentProgress=Number.isFinite(stageDefinition.end)?clamp((age-stageDefinition.start)/(stageDefinition.end-stageDefinition.start),0,1):1;
 // Hatchlings grow over the full juvenile-to-adult interval rather than reaching
 // full size almost immediately. Mature scenario organisms remain unchanged.
 if(Number.isFinite(agent.juvenileScale)||age<3600&&agent.parents){
  const target=.3+.7*clamp(age/3600,0,1);
  const current=Number.isFinite(agent.juvenileScale)?agent.juvenileScale:.3;
  agent.juvenileScale=Math.max(current,target);
 }
 if(previous&&previous!==stage)agent.developmentTransition={from:previous,to:stage,age};
 return agent;
}
