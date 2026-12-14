// Bounded field-based ecology. Work scales with habitat fields + plants + carcass chunks,
// never with every plant/carcass pair.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const indexAt=(env,x,y)=>{
 const gx=clamp(Math.floor((x/Math.max(1,env.width))*env.cols),0,env.cols-1);
 const gy=clamp(Math.floor((y/Math.max(1,env.height))*env.rows),0,env.rows-1);
 return gy*env.cols+gx;
};
export function applyPlantNutrientUptake(env,plant,amount=0){
 if(!env?.fields?.length||!plant||!(amount>0))return 0;
 const field=env.fields[indexAt(env,plant.x,plant.y)];
 if(!field||field.water)return 0;
 const available=Math.max(0,field.nutrients||0),taken=Math.min(available,amount);
 field.nutrients=available-taken;
 plant.localNutrients=field.nutrients;
 return taken;
}
export function advanceFieldEcology(env,plants=[],carcasses=[],dt=1){
 if(!env?.fields?.length||!(dt>0))return{rainfall:0,detritus:0,canopy:0,fungalBiomass:0,mycelialLinks:0,fungalDecay:0};
 const fields=env.fields,cols=env.cols,rows=env.rows,count=fields.length;
 for(const f of fields){
  f.canopyShade=0;f.detritusBoost=0;
  f.humus=Math.max(0,(f.humus||0)*Math.max(0,1-.000012*dt));
  f.detritus=Math.max(0,(f.detritus||0)*Math.max(0,1-.00008*dt));
  f.mycelium=Math.max(0,(f.mycelium||0)*Math.max(0,1-.000018*dt));
  f.windX=Number.isFinite(f.windX)?f.windX:0;f.windY=Number.isFinite(f.windY)?f.windY:0;
 }
 let rainfall=0,detritus=0,canopy=0,fungalDecay=0;
 const clouds=env.clouds||[];
 for(const cloud of clouds){
  const phase=env.clock*.00007+(cloud.id||0)*1.7,windX=.035+Math.sin(phase)*.025,windY=Math.cos(phase*.73)*.018;
  cloud.vx=(cloud.vx||0)*.96+windX*.04;cloud.vy=(cloud.vy||0)*.96+windY*.04;
  cloud.x+=cloud.vx*dt;cloud.y+=cloud.vy*dt;
  if(cloud.x<0)cloud.x+=env.width;if(cloud.x>env.width)cloud.x-=env.width;
  if(cloud.y<0)cloud.y+=env.height;if(cloud.y>env.height)cloud.y-=env.height;
  const moisture=clamp(cloud.moisture||0,0,1),rain=Math.max(0,moisture-.52)*.0009*dt;
  if(rain>0){
   const index=indexAt(env,cloud.x,cloud.y),gx=index%cols,gy=Math.floor(index/cols);
   for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){
    const x=gx+ox,y=gy+oy;if(x<0||x>=cols||y<0||y>=rows)continue;
    const f=fields[y*cols+x],weight=ox===0&&oy===0?1:.35;
    if(!f.water)f.moisture=clamp(f.moisture+rain*weight,.02,1);
    f.windX=windX;f.windY=windY;
   }
   cloud.moisture=Math.max(.2,moisture-rain*.12);rainfall+=rain;
  }
 }
 // Canopy shading is spatially accumulated, not evaluated plant against plant.
 for(const plant of plants){
  if(!plant||plant.energy<=.015)continue;
  const index=indexAt(env,plant.x,plant.y),gx=index%cols,gy=Math.floor(index/cols);
  const height=plant.traits?.canopyHeight??.75,biomass=Math.min(1.8,(plant.nodes?.length||1)*.035+height*.12),radius=height>1.2?2:1;
  for(let oy=-radius;oy<=radius;oy++)for(let ox=-radius;ox<=radius;ox++){
   const x=gx+ox,y=gy+oy;if(x<0||x>=cols||y<0||y>=rows)continue;
   const f=fields[y*cols+x];if(f.water)continue;
   const weight=Math.max(0,1-Math.hypot(ox,oy)/(radius+1));
   f.canopyShade=clamp(f.canopyShade+biomass*weight*.16,0,.92);
  }
  canopy+=biomass;
  // Saprotrophic guilds seed their local soil with a persistent hyphal network.
  const saprotrophy=clamp(plant.traits?.saprotrophy||0,0,2);
  if((plant.guild==="sporecap-fungus"||plant.guild==="shelf-mycelium"||saprotrophy>.95)&&!fields[index].water){
   fields[index].mycelium=clamp(fields[index].mycelium+(.000035+saprotrophy*.000035)*dt,0,1);
  }
 }
 // Existing hyphae spread into moist neighbouring soil cells.
 const previous=Float32Array.from(fields,f=>f.water?0:clamp(f.mycelium||0,0,1)),next=Float32Array.from(previous);
 for(let i=0;i<count;i++){
  const source=fields[i];if(source.water||previous[i]<.0001)continue;
  const x=i%cols,y=Math.floor(i/cols),moisture=clamp(source.moisture||0,0,1);
  if(moisture<.28)continue;
  const neighbours=[];
  if(x>0)neighbours.push(i-1);if(x+1<cols)neighbours.push(i+1);
  if(y>0)neighbours.push(i-cols);if(y+1<rows)neighbours.push(i+cols);
  const spread=Math.min(previous[i]*.12,.00022*dt*moisture);
  for(const j of neighbours)if(!fields[j].water)next[j]=clamp(next[j]+spread/neighbours.length,0,1);
 }
 for(let i=0;i<count;i++)if(!fields[i].water)fields[i].mycelium=next[i];
 // Mycelium moves a small amount of mineral nutrient from richer connected soil
 // into poorer connected soil. Snapshot deltas keep the exchange order-independent.
 const nutrientDelta=new Float32Array(count);let mycelialLinks=0;
 for(let i=0;i<count;i++){
  const a=fields[i];if(a.water||a.mycelium<.01)continue;
  const x=i%cols,y=Math.floor(i/cols),neighbours=[];
  if(x+1<cols)neighbours.push(i+1);if(y+1<rows)neighbours.push(i+cols);
  for(const j of neighbours){
   const b=fields[j];if(b.water||b.mycelium<.01)continue;
   const difference=(a.nutrients||0)-(b.nutrients||0);if(Math.abs(difference)<.00001)continue;
   const amount=Math.min(Math.abs(difference)*.018*dt*Math.min(a.mycelium,b.mycelium),.00045*dt);
   if(amount<=0)continue;
   nutrientDelta[i]-=Math.sign(difference)*amount;nutrientDelta[j]+=Math.sign(difference)*amount;mycelialLinks++;
  }
 }
 for(let i=0;i<count;i++)if(!fields[i].water)fields[i].nutrients=clamp((fields[i].nutrients||0)+nutrientDelta[i],0,1);
 // Carcass loss enters the detrital pool. Established mycelium accelerates decay,
 // returning additional biomass directly to humus and mineral nutrients.
 for(const chunk of carcasses){
  if(!chunk||!Number.isFinite(chunk.x)||!Number.isFinite(chunk.y))continue;
  const index=indexAt(env,chunk.x,chunk.y),f=fields[index];if(f.water)continue;
  const previousMass=Number.isFinite(chunk.ecologyMass)?chunk.ecologyMass:(chunk.initialMass??chunk.mass??0);
  const eatenLoss=Math.max(0,previousMass-(chunk.mass||0));
  if(eatenLoss>0){const returned=eatenLoss*.72;f.detritus=(f.detritus||0)+returned;f.humus=(f.humus||0)+returned*.18;detritus+=returned}
  const fungal=clamp(f.mycelium||0,0,1),wet=clamp((f.moisture||0)-.22,0,1);
  if(fungal>.015&&wet>0&&chunk.mass>.002){
   chunk.fungalColonization=clamp((chunk.fungalColonization||0)+fungal*wet*.0009*dt,0,1);
   const decay=Math.min(Math.max(0,chunk.mass-.002),chunk.mass*chunk.fungalColonization*.0007*dt);
   if(decay>0){
    chunk.mass-=decay;const returned=decay*.82;
    f.humus=(f.humus||0)+returned*.32;f.detritus=(f.detritus||0)+returned*.68;
    f.nutrients=clamp((f.nutrients||0)+returned*.08,0,1);
    fungalDecay+=decay;detritus+=returned;
   }
  }
  chunk.ecologyMass=chunk.mass||0;
 }
 let fungalBiomass=0;
 for(const f of fields){
  if(f.water)continue;
  fungalBiomass+=f.mycelium||0;
  f.detritusBoost=clamp((f.detritus||0)*.8+(f.humus||0)*.35,0,1.5);
  f.nutrients=clamp((f.nutrients||0)+(f.humus||0)*.000018*dt,0,1);
 }
 for(const plant of plants){
  if(!plant)continue;
  const f=fields[indexAt(env,plant.x,plant.y)];
  plant.localShade=f?.canopyShade||0;
  plant.localDetritusBoost=f?.detritusBoost||0;
  plant.localMycelium=f?.mycelium||0;
  plant.localNutrients=f?.nutrients||0;
 }
 env.myceliumSummary={biomass:fungalBiomass,links:mycelialLinks,decay:fungalDecay};
 return{rainfall,detritus,canopy,fungalBiomass,mycelialLinks,fungalDecay};
}
