const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number.isFinite(Number(value))?Number(value):min));
const MAX_ENERGY=2.8;

export function growthAllocation(agent){
 const traits=agent?.traits||{},energy=clamp(agent?.energy??0,0,MAX_ENERGY);
 const reserve=MAX_ENERGY*clamp(traits.energyReserve??.35,.1,.8);
 const available=Math.max(0,energy-reserve);
 const fraction=available/Math.max(.1,MAX_ENERGY-reserve);
 return clamp(fraction*clamp(traits.growthEfficiency??1,.4,2),0,1);
}

export function updatePhysiology(world,dt=1){
 const step=Math.max(0,Number(dt)||0),ledger=world.physiologyLedger||(world.physiologyLedger={repaired:0,energySpent:0,repairEvents:0});
 let repaired=0,energySpent=0,events=0;
 for(const agent of world.agents||[]){
  if(agent.dead)continue;
  const t=agent.traits||{},energy=clamp(agent.energy??0,0,MAX_ENERGY);
  const reserve=MAX_ENERGY*clamp(t.energyReserve??.35,.1,.8);
  const available=Math.max(0,energy-reserve);
  if(available<=0||step<=0)continue;
  const deficit=Math.max(clamp(agent.injury??0,0,1),1-clamp(agent.health??1,0,1));
  if(deficit<=.0001)continue;
  const repairPower=clamp(t.repairEfficiency??1,0,2)*clamp(t.regenerationRate??1,0,2)*clamp(t.regenerationCapacity??1,0,2);
  if(repairPower<=0)continue;
  const requested=Math.min(deficit,.000012*repairPower*step);
  const cost=Math.min(available,requested*.08);
  const amount=Math.min(requested,cost/.08);
  if(amount<=0)continue;
  agent.energy=Math.max(reserve,energy-cost);
  agent.injury=Math.max(0,(Number(agent.injury)||0)-amount);
  agent.health=Math.min(1,(Number(agent.health)||1)+amount);
  repaired+=amount;energySpent+=cost;events++;
 }
 ledger.repaired=(ledger.repaired||0)+repaired;
 ledger.energySpent=(ledger.energySpent||0)+energySpent;
 ledger.repairEvents=(ledger.repairEvents||0)+events;
 ledger.lastStep={repaired,energySpent,events};
 return ledger.lastStep;
}
