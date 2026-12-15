const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
export const ANCIENT_GROWTH_DURATION=72000;
export const DEVELOPMENT_STAGES=Object.freeze([
 {id:"hatchling",start:0,end:7200},
 {id:"juvenile",start:7200,end:28800},
 {id:"subadult",start:28800,end:72000},
 {id:"adult",label:"Adult",start:72000,end:172800},
 {id:"greater",label:"Greater",start:172800,end:345600},
 {id:"elder",label:"Elder",start:345600,end:576000},
 {id:"ancient",label:"Ancient",start:576000,end:Infinity}
]);
export function developmentalStage(age=0){
 const value=Math.max(0,Number(age)||0);
 return DEVELOPMENT_STAGES.find(stage=>value>=stage.start&&value<stage.end)?.id||"ancient";
}
export function updateDevelopment(agent,dt=1){
 if(!agent||agent.dead)return agent;
 const age=Math.max(0,Number(agent.age)||0);
 const previous=agent.developmentStage;
 const stage=developmentalStage(age);
 const index=DEVELOPMENT_STAGES.findIndex(item=>item.id===stage);
 const definition=DEVELOPMENT_STAGES[index];
 agent.developmentStage=stage;
 agent.developmentProgress=stage==="ancient"
  ?clamp((age-definition.start)/ANCIENT_GROWTH_DURATION,0,1)
  :clamp((age-definition.start)/(definition.end-definition.start),0,1);
 // Only offspring enter the developmental growth curve. Preset adults retain
 // their authored scale, while offspring accumulate 75% growth per stage.
 if(agent.parents||Number.isFinite(agent.developmentBaseScale)){
  if(!Number.isFinite(agent.developmentBaseScale))agent.developmentBaseScale=Number.isFinite(agent.juvenileScale)?Math.max(.05,agent.juvenileScale):.3;
  const base=agent.developmentBaseScale;
  const stageMultiplier=1.75;
  let completed=1;
  for(let i=0;i<index;i++)completed*=stageMultiplier;
  const currentMultiplier=stage==="ancient"?1+agent.developmentProgress:1+(stageMultiplier-1)*agent.developmentProgress;
  agent.juvenileScale=base*completed*currentMultiplier;
  agent.developmentGrowthCap=base*completed*(stage==="ancient"?2:stageMultiplier);
 }
 if(previous&&previous!==stage)agent.developmentTransition={from:previous,to:stage,age};
 return agent;
}
