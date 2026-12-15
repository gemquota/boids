const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
export const ANCIENT_GROWTH_DURATION=288000;
export const DEVELOPMENT_STAGES=Object.freeze([
 {id:"hatchling",start:0,end:3600},
 {id:"juvenile",start:3600,end:14400},
 {id:"subadult",start:14400,end:36000},
 {id:"adult",label:"Adult",start:36000,end:72000},
 {id:"greater",label:"Greater",start:72000,end:144000},
 {id:"elder",label:"Elder",start:144000,end:288000},
 {id:"ancient",label:"Ancient",start:288000,end:Infinity}
]);
const STAGE_GROWTH_MULTIPLIERS=Object.freeze([2,1.5,1.5,1.5,1.5,1.5,2]);
export function developmentalStage(age=0){
 const value=Math.max(0,Number(age)||0);
 return DEVELOPMENT_STAGES.find(stage=>value>=stage.start&&value<stage.end)?.id||"ancient";
}
export function updateDevelopment(agent,dt=1){
 if(!agent||agent.dead)return agent;
 const age=Math.max(0,Number(agent.age)||0);
 const previous=agent.developmentStage;
 const index=DEVELOPMENT_STAGES.findIndex(item=>item.id===developmentalStage(age));
 const definition=DEVELOPMENT_STAGES[index];
 const stage=definition.id;
 agent.developmentStage=stage;
 agent.developmentProgress=stage==="ancient"
  ?clamp((age-definition.start)/ANCIENT_GROWTH_DURATION,0,1)
  :clamp((age-definition.start)/(definition.end-definition.start),0,1);
 // Offspring start at half the reference body scale, reach 1x by the end
 // of Hatchling, then gain 50% per stage. Ancient doubles its entry size.
 if(agent.parents||Number.isFinite(agent.developmentBaseScale)){
  if(!Number.isFinite(agent.developmentBaseScale))agent.developmentBaseScale=Number.isFinite(agent.juvenileScale)?Math.max(.05,agent.juvenileScale):.3;
  const base=agent.developmentBaseScale;
  let completed=1;
  for(let i=0;i<index;i++)completed*=STAGE_GROWTH_MULTIPLIERS[i];
  const stageMultiplier=STAGE_GROWTH_MULTIPLIERS[index];
  const growthRate=clamp((Number(agent.traits?.growthEfficiency??1)*Number(agent.traits?.maturationRate??1)*Number(agent.traits?.developmentalFlexibility??1)*Number(agent.traits?.juvenileGrowth??1)),.35,3.5);
  const growthProgress=Math.pow(agent.developmentProgress,1/growthRate);
  const currentMultiplier=1+(stageMultiplier-1)*growthProgress;
  agent.juvenileScale=base*completed*currentMultiplier*(Number(agent.sexExpression)||1);
  agent.developmentGrowthCap=base*completed*stageMultiplier*(Number(agent.sexExpression)||1);
 }
 if(previous&&previous!==stage)agent.developmentTransition={from:previous,to:stage,age};
 return agent;
}
