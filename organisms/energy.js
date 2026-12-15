// Per-organism energy economics. Costs are explicit and observable, not hidden in one metabolism scalar.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?v:lo));
export function calculateEnergyCost(agent,dt=1,tick=0){
 const t=agent.traits||{},p=agent.phenotype||{},speed=Math.hypot(agent.vx||0,agent.vy||0),mass=Math.max(.2,agent.mass||p.mass||1);
 const hunger=agent.energy<.55?1+(.55-agent.energy)*3.2:1;
 const metabolicEfficiency=clamp(t.metabolicEfficiency??1,.5,1.8);
 const maintenanceEfficiency=clamp(t.maintenanceEfficiency??1,.5,1.8);
 const locomotorEfficiency=clamp(t.locomotorEfficiency??1,.5,1.8);
 const metabolicLoad=(t.metabolism??1)/metabolicEfficiency;
 const basal=.00009*metabolicLoad*hunger*dt/Math.sqrt(maintenanceEfficiency);
 const tissue=.00003*mass*dt/maintenanceEfficiency;
 const nodes=agent.neural?.nodes?.length||0,connections=agent.neural?.connections?.filter(c=>c.enabled!==false).length||0;
 const brain=(nodes*.000001+connections*.0000005)*dt/metabolicEfficiency;
 const vision=(agent.senses?.length||0)*.00001*(t.visionRange??1)*dt/metabolicEfficiency;
 const movement=.000026*speed*speed*mass*hunger*dt/locomotorEfficiency;
 const aggression=.000003*(t.aggression??0)*dt/metabolicEfficiency;
 const attack=agent.lastAttackTick===tick?.000012*(t.attackCost??1)*dt/metabolicEfficiency:0;
 const reproduction=.000008*(t.sexDrive??1)*(t.reproductiveInvestment??1)*dt/metabolicEfficiency;
 const armourLoad=1+Math.max(0,(t.exoskeletonThickness??1)-1)*.12+Math.max(0,t.armourCoverage??0)*.08;
 const maintenance=.00003*mass*hunger*dt*armourLoad/maintenanceEfficiency;
 const glow=(t.bioluminescence??0)*.000012*dt;
 const fluorescence=(t.fluorescence??0)*.000002*dt;
 const total=basal+tissue+brain+vision+movement+aggression+attack+reproduction+maintenance+glow+fluorescence;
 return{total,basal,tissue,brain,vision,movement,aggression,attack,reproduction,maintenance,glow,fluorescence};
}
export function addEnergyLedger(world,costs){
 world.energySpent||={};for(const [key,value] of Object.entries(costs||{}))if(key!=="total")world.energySpent[key]=(world.energySpent[key]||0)+value;
 world.energySpent.total=(world.energySpent.total||0)+(costs?.total||0);
}
export function energySummary(world){return{...(world.energySpent||{}),total:(world.energySpent||{}).total||0}}
